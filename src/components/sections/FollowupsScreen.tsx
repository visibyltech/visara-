import React, { useState } from 'react';
import { CalendarClock, Plus, CheckCircle2, Ban } from 'lucide-react';
import type { FollowupDoc } from '../../types/visara';
import {
  createFollowupRecord,
  updateFollowupRecord,
} from '../../services/firestoreService';

interface FollowupsScreenProps {
  ownerId: string;
  workspaceId: string;
  followups: FollowupDoc[];
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const FollowupsScreen: React.FC<FollowupsScreenProps> = ({
  ownerId,
  workspaceId,
  followups,
  onLog,
}) => {
  const [contactName, setContactName] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [dueAt, setDueAt] = useState('');
  const [messageDraft, setMessageDraft] = useState('');
  const [stopOnReply, setStopOnReply] = useState(true);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !messageDraft.trim()) return;
    const id = await createFollowupRecord({
      ownerId,
      workspaceId,
      contactName: contactName.trim(),
      contactHandle: contactHandle.trim(),
      channel,
      messageDraft: messageDraft.trim(),
      dueAt: dueAt || new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      status: 'scheduled',
      stopOnReply,
    });
    await onLog('FOLLOWUP_SCHEDULED', 'followup', id, `Scheduled follow-up for ${contactName.trim()}.`);
    setContactName('');
    setContactHandle('');
    setMessageDraft('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
          Automation &amp; Follow-up Engine
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Persistent scheduled follow-ups executed by Firebase Cloud Functions · Auto-stops on reply or opt-out
        </p>
      </div>

      <form
        onSubmit={handleSchedule}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Contact / Business Name"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={contactHandle}
            onChange={(e) => setContactHandle(e.target.value)}
            placeholder="Email or Phone"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'email')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          >
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
          />
        </div>

        <textarea
          rows={2}
          required
          value={messageDraft}
          onChange={(e) => setMessageDraft(e.target.value)}
          placeholder="Follow-up message draft..."
          className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={stopOnReply}
              onChange={(e) => setStopOnReply(e.target.checked)}
              className="accent-blue-600"
            />
            <span>Automatically stop sequence if customer replies or opts out</span>
          </label>
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Follow-up</span>
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5">
        {followups.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <CalendarClock className="w-7 h-7 mx-auto text-slate-400" />
            <p>No follow-ups scheduled yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {followups.map((fup) => (
              <div
                key={fup.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {fup.contactName} {fup.contactHandle ? `(${fup.contactHandle})` : ''}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {fup.channel.toUpperCase()} · Due: {fup.dueAt} · Status: {fup.status.replace('_', ' ')}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{fup.messageDraft}</p>
                </div>

                {fup.status !== 'sent' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => updateFollowupRecord(fup.id, { status: 'stopped_replied' })}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Replied (Stop)</span>
                    </button>
                    <button
                      onClick={() => updateFollowupRecord(fup.id, { status: 'stopped_opted_out' })}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 inline-flex items-center gap-1"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Opted Out</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
