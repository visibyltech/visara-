import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  WorkspaceDoc,
  TaskDoc,
  LeadDoc,
  ConversationDoc,
  ConversationMessageDoc,
  SocialPostDoc,
  CampaignDoc,
  FollowupDoc,
  KnowledgeEntryDoc,
  PaymentProfileDoc,
  PaymentRecordDoc,
  AssistantMessageDoc,
  ActivityLogDoc,
  IntegrationAccountDoc,
  BusinessProfileDoc,
} from '../types/visara';
import { BLUEPRINT_LIMITS } from '../types/visara';

function clamp(val: string | undefined, max: number): string {
  if (!val) return '';
  return val.trim().slice(0, max);
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export async function ensureOwnerWorkspace(ownerId: string, ownerEmail: string): Promise<WorkspaceDoc> {
  const wsId = `ws_${ownerId}`.slice(0, 128);
  const ref = doc(db, 'workspaces', wsId);
  const payload = {
    ownerId,
    ownerEmail: clamp(ownerEmail, 200),
    companyName: 'VISIBYL TECHNOLOGIES',
    assistantName: 'VISARA',
    theme: 'dark' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // First try to load the existing workspace.
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as Omit<WorkspaceDoc, 'id'>;
        return { id: snap.id, ...data };
      }
    } catch (readError) {
      // Older published rules may deny a read of a not-yet-created document.
      // Try the owner-scoped create rule below; never silently stop after login.
      console.warn('Workspace lookup failed; attempting owner workspace creation:', readError);
    }

    // If no workspace exists, create it. Firestore rules validate ownerId == auth.uid.
    await setDoc(ref, payload);
    return {
      id: wsId,
      ownerId,
      ownerEmail: payload.ownerEmail,
      companyName: payload.companyName,
      assistantName: payload.assistantName,
      theme: payload.theme,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${wsId}`);
  }
}

export async function updateWorkspaceTheme(workspaceId: string, theme: 'light' | 'dark') {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateWorkspaceDetails(
  workspaceId: string,
  companyName: string,
  activeBusinessProfileId?: string
) {
  const path = `workspaces/${workspaceId}`;
  try {
    const patch: Record<string, unknown> = {
      companyName: clamp(companyName, BLUEPRINT_LIMITS.COMPANY_NAME_MAX) || 'VISIBYL TECHNOLOGIES',
      updatedAt: serverTimestamp(),
    };
    if (activeBusinessProfileId !== undefined) {
      patch.activeBusinessProfileId = clamp(activeBusinessProfileId, BLUEPRINT_LIMITS.ID_MAX);
    }
    await updateDoc(doc(db, 'workspaces', workspaceId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeOwnerCollection<T extends { id: string }>(
  colName: string,
  ownerId: string,
  onData: (items: T[]) => void
): Unsubscribe {
  const q = query(collection(db, colName), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
      list.sort((a, b) => {
        const ta = (a as unknown as { createdAt?: { seconds?: number } }).createdAt?.seconds || 0;
        const tb = (b as unknown as { createdAt?: { seconds?: number } }).createdAt?.seconds || 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  );
}

export async function createTaskRecord(
  input: Omit<TaskDoc, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeId('task');
  try {
    await setDoc(doc(db, 'tasks', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      description: clamp(input.description, BLUEPRINT_LIMITS.TASK_DESC_MAX),
      agentName: input.agentName,
      status: input.status,
      requiresApproval: Boolean(input.requiresApproval),
      actionType: clamp(input.actionType, 80),
      actionSummary: clamp(input.actionSummary, 1000),
      resultSummary: clamp(input.resultSummary, BLUEPRINT_LIMITS.RESULT_SUMMARY_MAX),
      errorMessage: clamp(input.errorMessage, BLUEPRINT_LIMITS.ERROR_MSG_MAX),
      history: (input.history || []).slice(0, 30),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `tasks/${id}`);
  }
}

export async function updateTaskStatus(
  task: TaskDoc,
  nextStatus: TaskDoc['status'],
  note: string,
  resultSummary?: string,
  errorMessage?: string
) {
  const path = `tasks/${task.id}`;
  try {
    const nextHistory = [
      ...(task.history || []).slice(-29),
      { at: new Date().toISOString(), status: nextStatus, note: clamp(note, 250) },
    ];
    await updateDoc(doc(db, 'tasks', task.id), {
      status: nextStatus,
      history: nextHistory,
      resultSummary: clamp(resultSummary ?? task.resultSummary, BLUEPRINT_LIMITS.RESULT_SUMMARY_MAX),
      errorMessage: clamp(errorMessage ?? task.errorMessage, BLUEPRINT_LIMITS.ERROR_MSG_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createLeadRecord(input: Omit<LeadDoc, 'id'>): Promise<string> {
  const id = makeId('lead');
  try {
    const payload: Record<string, unknown> = {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      placeId: clamp(input.placeId, 200),
      businessName: clamp(input.businessName, BLUEPRINT_LIMITS.LEAD_NAME_MAX),
      category: clamp(input.category, 100),
      location: clamp(input.location, 200),
      address: clamp(input.address, 300),
      phone: clamp(input.phone, 50),
      website: clamp(input.website, 300),
      googleMapsUri: clamp(input.googleMapsUri, 500),
      status: input.status,
      notes: clamp(input.notes, BLUEPRINT_LIMITS.LEAD_NOTES_MAX),
      optedOut: Boolean(input.optedOut),
      source: clamp(input.source, 60) || 'manual',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.rating === 'number' && input.rating >= 0 && input.rating <= 5) {
      payload.rating = input.rating;
    }
    await setDoc(doc(db, 'leads', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `leads/${id}`);
  }
}

export async function updateLeadRecord(
  leadId: string,
  patch: Partial<Pick<LeadDoc, 'status' | 'notes' | 'optedOut' | 'phone' | 'website'>>
) {
  const path = `leads/${leadId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.notes !== undefined) clean.notes = clamp(patch.notes, BLUEPRINT_LIMITS.LEAD_NOTES_MAX);
    if (patch.optedOut !== undefined) clean.optedOut = Boolean(patch.optedOut);
    if (patch.phone !== undefined) clean.phone = clamp(patch.phone, 50);
    if (patch.website !== undefined) clean.website = clamp(patch.website, 300);
    await updateDoc(doc(db, 'leads', leadId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDocByPath(colName: string, id: string) {
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
  }
}

export async function createConversationRecord(input: Omit<ConversationDoc, 'id'>): Promise<string> {
  const id = makeId('conv');
  try {
    await setDoc(doc(db, 'conversations', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      channel: input.channel,
      accountLabel: clamp(input.accountLabel, 120),
      contactName: clamp(input.contactName, 160),
      contactHandle: clamp(input.contactHandle, 160),
      lastMessage: clamp(input.lastMessage, 1000),
      aiSummary: clamp(input.aiSummary, 1500),
      humanTakeover: Boolean(input.humanTakeover),
      optedOut: Boolean(input.optedOut),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${id}`);
  }
}

export async function updateConversationRecord(
  conversationId: string,
  patch: Partial<Pick<ConversationDoc, 'lastMessage' | 'aiSummary' | 'humanTakeover' | 'optedOut'>>
) {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.lastMessage !== undefined) clean.lastMessage = clamp(patch.lastMessage, 1000);
    if (patch.aiSummary !== undefined) clean.aiSummary = clamp(patch.aiSummary, 1500);
    if (patch.humanTakeover !== undefined) clean.humanTakeover = Boolean(patch.humanTakeover);
    if (patch.optedOut !== undefined) clean.optedOut = Boolean(patch.optedOut);
    await updateDoc(doc(db, 'conversations', conversationId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function addConversationMessage(
  conversationId: string,
  ownerId: string,
  sender: ConversationMessageDoc['sender'],
  body: string,
  status: ConversationMessageDoc['status']
) {
  const id = makeId('msg');
  const path = `conversations/${conversationId}/messages/${id}`;
  try {
    await setDoc(doc(db, 'conversations', conversationId, 'messages', id), {
      ownerId,
      sender,
      body: clamp(body, BLUEPRINT_LIMITS.MESSAGE_BODY_MAX),
      status,
      createdAt: serverTimestamp(),
    });
    await updateConversationRecord(conversationId, { lastMessage: clamp(body, 1000) });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeConversationMessages(
  conversationId: string,
  ownerId: string,
  onData: (msgs: ConversationMessageDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    where('ownerId', '==', ownerId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ConversationMessageDoc, 'id'>),
      }));
      list.sort((a, b) => {
        const ta = (a as unknown as { createdAt?: { seconds?: number } }).createdAt?.seconds || 0;
        const tb = (b as unknown as { createdAt?: { seconds?: number } }).createdAt?.seconds || 0;
        return ta - tb;
      });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${conversationId}/messages`)
  );
}

export async function createSocialPostRecord(input: Omit<SocialPostDoc, 'id'>): Promise<string> {
  const id = makeId('post');
  try {
    await setDoc(doc(db, 'socialPosts', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      platform: input.platform,
      profileName: clamp(input.profileName, 120),
      caption: clamp(input.caption, BLUEPRINT_LIMITS.CAPTION_MAX),
      scheduledFor: clamp(input.scheduledFor, 64),
      status: input.status,
      externalPostId: clamp(input.externalPostId, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `socialPosts/${id}`);
  }
}

export async function updateSocialPostRecord(
  postId: string,
  patch: Partial<Pick<SocialPostDoc, 'caption' | 'scheduledFor' | 'status' | 'externalPostId'>>
) {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.caption !== undefined) clean.caption = clamp(patch.caption, BLUEPRINT_LIMITS.CAPTION_MAX);
    if (patch.scheduledFor !== undefined) clean.scheduledFor = clamp(patch.scheduledFor, 64);
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.externalPostId !== undefined) clean.externalPostId = clamp(patch.externalPostId, 200);
    await updateDoc(doc(db, 'socialPosts', postId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `socialPosts/${postId}`);
  }
}

export async function createCampaignRecord(input: Omit<CampaignDoc, 'id'>): Promise<string> {
  const id = makeId('camp');
  try {
    await setDoc(doc(db, 'campaigns', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      title: clamp(input.title, 160),
      channel: input.channel,
      templateName: clamp(input.templateName, 120),
      targetCount: Math.max(0, Number(input.targetCount) || 0),
      sentCount: Math.max(0, Number(input.sentCount) || 0),
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `campaigns/${id}`);
  }
}

export async function updateCampaignRecord(
  id: string,
  patch: Partial<Pick<CampaignDoc, 'status' | 'sentCount' | 'targetCount' | 'templateName'>>
) {
  try {
    await updateDoc(doc(db, 'campaigns', id), { ...patch, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `campaigns/${id}`);
  }
}

export async function createFollowupRecord(input: Omit<FollowupDoc, 'id'>): Promise<string> {
  const id = makeId('fup');
  try {
    await setDoc(doc(db, 'followups', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      contactName: clamp(input.contactName, 160),
      contactHandle: clamp(input.contactHandle, 160),
      channel: input.channel,
      messageDraft: clamp(input.messageDraft, 2000),
      dueAt: clamp(input.dueAt, 64),
      status: input.status,
      stopOnReply: Boolean(input.stopOnReply),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `followups/${id}`);
  }
}

export async function updateFollowupRecord(
  id: string,
  patch: Partial<Pick<FollowupDoc, 'status' | 'messageDraft' | 'dueAt' | 'stopOnReply'>>
) {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.messageDraft !== undefined) clean.messageDraft = clamp(patch.messageDraft, 2000);
    if (patch.dueAt !== undefined) clean.dueAt = clamp(patch.dueAt, 64);
    if (patch.stopOnReply !== undefined) clean.stopOnReply = Boolean(patch.stopOnReply);
    await updateDoc(doc(db, 'followups', id), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `followups/${id}`);
  }
}

export async function createKnowledgeEntry(input: Omit<KnowledgeEntryDoc, 'id'>): Promise<string> {
  const id = makeId('kb');
  try {
    await setDoc(doc(db, 'knowledgeBase', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      businessProfileId: clamp(input.businessProfileId, BLUEPRINT_LIMITS.ID_MAX),
      category: input.category,
      title: clamp(input.title, BLUEPRINT_LIMITS.KB_TITLE_MAX),
      content: clamp(input.content, BLUEPRINT_LIMITS.KB_CONTENT_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `knowledgeBase/${id}`);
  }
}

export async function createBusinessProfile(input: Omit<BusinessProfileDoc, 'id'>): Promise<string> {
  const id = makeId('biz');
  try {
    await setDoc(doc(db, 'businessProfiles', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      name: clamp(input.name, 120),
      industry: clamp(input.industry, 100),
      website: clamp(input.website, 240),
      servicesSummary: clamp(input.servicesSummary, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `businessProfiles/${id}`);
  }
}

export async function createPaymentProfile(input: Omit<PaymentProfileDoc, 'id'>): Promise<string> {
  const id = makeId('payp');
  try {
    await setDoc(doc(db, 'paymentProfiles', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      businessName: clamp(input.businessName, 160),
      bankName: clamp(input.bankName, 120),
      accountNumber: clamp(input.accountNumber, 40),
      accountName: clamp(input.accountName, 160),
      servicePrices: clamp(input.servicePrices, 1500),
      instructions: clamp(input.instructions, BLUEPRINT_LIMITS.PAYMENT_INST_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `paymentProfiles/${id}`);
  }
}

export async function createPaymentRecord(input: Omit<PaymentRecordDoc, 'id'>): Promise<string> {
  const id = makeId('payr');
  try {
    await setDoc(doc(db, 'paymentRecords', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      customerName: clamp(input.customerName, 160),
      amount: Math.max(1, Number(input.amount) || 1),
      currency: clamp(input.currency, 10) || 'USD',
      reference: clamp(input.reference, 120),
      evidenceNote: clamp(input.evidenceNote, 1000),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `paymentRecords/${id}`);
  }
}

export async function verifyPaymentRecord(
  id: string,
  status: 'verified' | 'rejected',
  evidenceNote?: string
) {
  try {
    const clean: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
    if (evidenceNote !== undefined) clean.evidenceNote = clamp(evidenceNote, 1000);
    await updateDoc(doc(db, 'paymentRecords', id), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `paymentRecords/${id}`);
  }
}

export async function deleteAssistantMessage(messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assistantMessages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assistantMessages/${messageId}`);
  }
}

export async function createAssistantMessage(input: Omit<AssistantMessageDoc, 'id'>): Promise<string> {
  const id = makeId('amsg');
  try {
    await setDoc(doc(db, 'assistantMessages', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      role: input.role,
      content: clamp(input.content, BLUEPRINT_LIMITS.ASSISTANT_MSG_MAX),
      ...(input.attachmentDataUrl ? { attachmentDataUrl: input.attachmentDataUrl.slice(0, 700000) } : {}),
      agentUsed: clamp(input.agentUsed, 100),
      taskId: clamp(input.taskId, BLUEPRINT_LIMITS.ID_MAX),
      inputMode: input.inputMode,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assistantMessages/${id}`);
  }
}

export async function logActivity(input: Omit<ActivityLogDoc, 'id'>): Promise<void> {
  const id = makeId('log');
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      actorEmail: clamp(input.actorEmail, 200),
      action: clamp(input.action, 120),
      targetType: clamp(input.targetType, 80),
      targetId: clamp(input.targetId, 128),
      details: clamp(input.details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `activityLogs/${id}`);
  }
}

export async function createIntegrationAccount(
  input: Omit<IntegrationAccountDoc, 'id'>
): Promise<string> {
  const id = makeId('int');
  try {
    await setDoc(doc(db, 'integrationAccounts', id), {
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      provider: input.provider,
      accountLabel: clamp(input.accountLabel, 120),
      externalIdentifier: clamp(input.externalIdentifier, 160),
      isEnabled: Boolean(input.isEnabled),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `integrationAccounts/${id}`);
  }
}
