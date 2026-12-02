import React, { useState } from 'react';
import { Calendar, Send, Sparkles, AlertCircle } from 'lucide-react';
import type {
  KnowledgeEntryDoc,
  ServerIntegrationStatus,
  SocialPostDoc,
} from '../../types/visara';
import {
  createSocialPostRecord,
  updateSocialPostRecord,
} from '../../services/firestoreService';
import type { PendingConfirmation } from '../ConfirmationModal';

interface SocialMediaScreenProps {
  ownerId: string;
  workspaceId: string;
  posts: SocialPostDoc[];
  knowledgeEntries: KnowledgeEntryDoc[];
  integrations: ServerIntegrationStatus | null;
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const SocialMediaScreen: React.FC<SocialMediaScreenProps> = ({
  ownerId,
  workspaceId,
  posts,
  knowledgeEntries,
  integrations,
  onRequestConfirm,
  onLog,
}) => {
  const [platform, setPlatform] = useState<'instagram' | 'facebook'>('instagram');
  const [profileName, setProfileName] = useState('VISIBYL Official');
  const [topic, setTopic] = useState('');
  const [caption, setCaption] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [generating, setGenerating] = useState(false);
  const [calendarOutput, setCalendarOutput] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const handleGenerateCaption = async () => {
    if (!topic.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: `${platform} Social Media Post Caption`,
          prompt: `Write an engaging, high-converting ${platform} caption for: ${topic}.`,
          knowledgeContext: knowledgeEntries,
        }),
      });
      const data = await res.json();
      if (data.text) setCaption(data.text);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateCalendar = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: '7-Day Content Calendar',
          prompt:
            'Create a 7-day Instagram Professional & Facebook Page content calendar tailored to our Knowledge Base.',
          knowledgeContext: knowledgeEntries,
        }),
      });
      const data = await res.json();
      if (data.text) setCalendarOutput(data.text);
    } finally {
      setGenerating(false);
    }
  };

  const handleSchedulePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    const id = await createSocialPostRecord({
      ownerId,
      workspaceId,
      platform,
      profileName: profileName.trim() || 'Official Profile',
      caption: caption.trim(),
      scheduledFor: scheduledFor || new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      status: scheduledFor ? 'scheduled' : 'draft',
    });
    await onLog('SOCIAL_SCHEDULED', 'socialPost', id, `Prepared ${platform} post for ${profileName}.`);
    setCaption('');
    setTopic('');
  };

  const handlePublishNow = (post: SocialPostDoc) => {
    onRequestConfirm({
      title: `Publish to ${post.platform === 'instagram' ? 'Instagram Professional' : 'Facebook Page'}`,
      description: `Publish this post under "${post.profileName}" via official Meta Graph API?`,
      details: post.caption,
      confirmLabel: 'Publish Post',
      onConfirm: async () => {
        setPublishError(null);
        const res = await fetch('/api/meta/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: post.platform,
            caption: post.caption,
            confirmed: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPublishError(data.error || 'Meta Graph API not configured.');
          return;
        }
        await updateSocialPostRecord(post.id, {
          status: 'published',
          externalPostId: data.externalPostId || '',
        });
        await onLog('SOCIAL_PUBLISHED', 'socialPost', post.id, `Published ${post.platform} post.`);
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
            Social Media (Facebook &amp; Instagram)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Official Meta Graph API · Multi-profile scheduling · Content calendar automation
          </p>
        </div>
        <button
          onClick={handleGenerateCalendar}
          disabled={generating}
          className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1730] text-xs font-semibold inline-flex items-center gap-2"
        >
          <Calendar className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <span>Generate 7-Day Calendar</span>
        </button>
      </div>

      {!integrations?.metaGraph.connected && (
        <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Meta Graph API status: <strong>Not Connected</strong>. Configure <code>META_PAGE_ACCESS_TOKEN</code> and <code>META_PAGE_ID</code> / <code>META_IG_USER_ID</code> for live publishing. Scheduled posts are saved to Firestore for Cloud Functions execution.
          </span>
        </div>
      )}

      {calendarOutput && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0B1B3A] dark:text-white">
              AI 7-Day Content Calendar
            </h2>
            <button
              onClick={() => setCalendarOutput(null)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
            {calendarOutput}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSchedulePost}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Prepare / Schedule Content
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {(['instagram', 'facebook'] as const).map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => setPlatform(p)}
                className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                  platform === p
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p === 'instagram' ? 'Instagram Professional' : 'Facebook Page'}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Business Profile Name"
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic or product for AI caption..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
            />
            <button
              type="button"
              onClick={handleGenerateCaption}
              disabled={generating || !topic.trim()}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>AI Caption</span>
            </button>
          </div>

          <textarea
            rows={5}
            required
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Post caption..."
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />

          <input
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
          />

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#0B1B3A] dark:bg-blue-600 text-white text-sm font-semibold"
          >
            Save to Social Queue
          </button>
        </form>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Scheduled &amp; Draft Posts ({posts.length})
          </h2>
          {publishError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{publishError}</p>
          )}
          {posts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No social posts queued yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {posts.map((post) => (
                <div key={post.id} className="py-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {post.platform.toUpperCase()} · {post.profileName}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {post.status} {post.scheduledFor ? `· ${post.scheduledFor}` : ''}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {post.caption}
                  </p>
                  {post.status !== 'published' && (
                    <button
                      onClick={() => handlePublishNow(post)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish via Meta API</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
