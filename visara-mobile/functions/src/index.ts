import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

initializeApp();
const FIRESTORE_DATABASE_ID = 'ai-studio-b8862111-7079-4265-8b17-82d5d04da21e';
const db = getFirestore(undefined, FIRESTORE_DATABASE_ID);

/**
 * 1. Persistent Follow-up Engine (runs every 15 minutes even when mobile app is closed).
 *    Moves due follow-ups to 'awaiting_approval' or dispatches via configured channel,
 *    strictly skipping opted-out leads or replied threads.
 */
export const processScheduledFollowups = onSchedule('every 15 minutes', async () => {
  const nowIso = new Date().toISOString().slice(0, 16);
  const dueSnap = await db
    .collection('followups')
    .where('status', '==', 'scheduled')
    .where('dueAt', '<=', nowIso)
    .limit(50)
    .get();

  for (const docSnap of dueSnap.docs) {
    const fup = docSnap.data();
    if (!fup.contactHandle) {
      await docSnap.ref.update({ status: 'awaiting_approval', updatedAt: FieldValue.serverTimestamp() });
      continue;
    }

    // Check if customer has opted out
    const leadOptOut = await db
      .collection('leads')
      .where('ownerId', '==', fup.ownerId)
      .where('phone', '==', fup.contactHandle)
      .where('optedOut', '==', true)
      .limit(1)
      .get();

    if (!leadOptOut.empty) {
      await docSnap.ref.update({
        status: 'stopped_opted_out',
        updatedAt: FieldValue.serverTimestamp(),
      });
      continue;
    }

    await docSnap.ref.update({
      status: 'awaiting_approval',
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
});

/**
 * 2. Scheduled Social Media Publisher (runs every 15 minutes).
 */
export const processScheduledSocialPosts = onSchedule('every 15 minutes', async () => {
  const nowIso = new Date().toISOString().slice(0, 16);
  const snap = await db
    .collection('socialPosts')
    .where('status', '==', 'scheduled')
    .where('scheduledFor', '<=', nowIso)
    .limit(20)
    .get();

  const metaToken = process.env.META_PAGE_ACCESS_TOKEN;
  const pageId = process.env.META_PAGE_ID;

  for (const docSnap of snap.docs) {
    const post = docSnap.data();
    if (post.platform === 'facebook' && metaToken && pageId) {
      const res = await fetch(`https://graph.facebook.com/v21.0/${pageId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: post.caption, access_token: metaToken }),
      });
      if (res.ok) {
        const json = (await res.json()) as { id?: string };
        await docSnap.ref.update({
          status: 'published',
          externalPostId: json.id || '',
          updatedAt: FieldValue.serverTimestamp(),
        });
        continue;
      }
    }
    await docSnap.ref.update({
      status: 'failed',
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
});

/**
 * 3. WhatsApp Business Cloud API Webhook (automatically stops follow-ups on customer reply or STOP).
 */
export const whatsappCloudWebhook = onRequest(async (req, res) => {
  if (req.method === 'GET') {
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
    if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === verifyToken) {
      res.status(200).send(req.query['hub.challenge']);
      return;
    }
    res.sendStatus(403);
    return;
  }

  const entry = req.body?.entry?.[0]?.changes?.[0]?.value;
  const incomingMsg = entry?.messages?.[0];
  if (incomingMsg?.from && incomingMsg?.text?.body) {
    const fromPhone = String(incomingMsg.from);
    const textBody = String(incomingMsg.text.body).trim();
    const isOptOut = /^(stop|unsubscribe|opt out)$/i.test(textBody);

    const followupsSnap = await db
      .collection('followups')
      .where('contactHandle', '==', fromPhone)
      .where('status', '==', 'scheduled')
      .get();

    for (const fDoc of followupsSnap.docs) {
      await fDoc.ref.update({
        status: isOptOut ? 'stopped_opted_out' : 'stopped_replied',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  res.sendStatus(200);
});

/** Send a push notification to every registered phone belonging to the task owner. */
async function notifyTaskOwner(ownerId: string, taskId: string, title: string, body: string, status: string) {
  const devices = await db.collection('pushDevices').where('ownerId', '==', ownerId).get();
  const messages = devices.docs.map((device) => ({
    to: device.data().expoPushToken,
    title,
    body,
    sound: 'default',
    priority: 'high',
    channelId: 'task-updates',
    data: { taskId, status, screen: 'tasks' },
  })).filter((message) => typeof message.to === 'string' && message.to.length > 0);

  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    if (batch.length === 0) continue;
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(batch),
    });
    if (!response.ok) {
      console.error('VISARA push delivery failed:', response.status, await response.text());
    }
  }
}

/** Notify on creation when a task immediately requires owner approval. */
export const onTaskCreatedNotifyOwner = onDocumentCreated({ document: 'tasks/{taskId}', database: FIRESTORE_DATABASE_ID }, async (event) => {
  const task = event.data?.data();
  if (!task || !task.ownerId) return;
  const status = String(task.status || '');
  if (!['completed', 'failed', 'awaiting_approval'].includes(status)) return;

  const title = status === 'completed'
    ? 'VISARA task completed'
    : status === 'failed'
      ? 'VISARA task needs attention'
      : 'VISARA approval required';
  const detail = status === 'completed'
    ? (task.resultSummary || 'Your assigned task was completed successfully.')
    : status === 'failed'
      ? (task.errorMessage || 'A task failed. Open VISARA to review it.')
      : (task.description || 'A task is waiting for your approval.');

  await notifyTaskOwner(task.ownerId, event.params.taskId, title, detail, status);
});

/** Notify when a task transitions to completed, failed, or awaiting approval. */
export const onTaskStatusChangedNotifyOwner = onDocumentUpdated({ document: 'tasks/{taskId}', database: FIRESTORE_DATABASE_ID }, async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status || !after.ownerId) return;

  const status = String(after.status || '');
  if (!['completed', 'failed', 'awaiting_approval'].includes(status)) return;

  const title = status === 'completed'
    ? 'VISARA task completed'
    : status === 'failed'
      ? 'VISARA task needs attention'
      : 'VISARA approval required';
  const detail = status === 'completed'
    ? (after.resultSummary || 'Your assigned task was completed successfully.')
    : status === 'failed'
      ? (after.errorMessage || 'A task failed. Open VISARA to review it.')
      : (after.description || 'A task is waiting for your approval.');

  await notifyTaskOwner(after.ownerId, event.params.taskId, title, detail, status);
});
