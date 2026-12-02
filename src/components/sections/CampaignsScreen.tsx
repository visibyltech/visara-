import React, { useState } from 'react';
import { Megaphone, Play, Pause, Plus } from 'lucide-react';
import type { CampaignDoc, LeadDoc } from '../../types/visara';
import {
  createCampaignRecord,
  updateCampaignRecord,
} from '../../services/firestoreService';

interface CampaignsScreenProps {
  ownerId: string;
  workspaceId: string;
  campaigns: CampaignDoc[];
  leads: LeadDoc[];
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const CampaignsScreen: React.FC<CampaignsScreenProps> = ({
  ownerId,
  workspaceId,
  campaigns,
  leads,
  onLog,
}) => {
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [templateName, setTemplateName] = useState('');
  const [targetCount, setTargetCount] = useState(
    String(leads.filter((l) => !l.optedOut).length || 10)
  );

  const eligibleLeadsCount = leads.filter((l) => !l.optedOut).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = await createCampaignRecord({
      ownerId,
      workspaceId,
      title: title.trim(),
      channel,
      templateName: templateName.trim(),
      targetCount: Number(targetCount) || 0,
      sentCount: 0,
      status: 'draft',
    });
    await onLog('CAMPAIGN_CREATED', 'campaign', id, `Created outreach campaign ${title.trim()}.`);
    setTitle('');
    setTemplateName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
          Approved Outreach Campaigns
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Template-approved WhatsApp &amp; Email campaigns · Eligible non-opted-out leads: <span className="font-mono-num">{eligibleLeadsCount}</span>
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Campaign Title"
          className="sm:col-span-4 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
        />
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'email')}
          className="sm:col-span-2 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
        >
          <option value="whatsapp">WhatsApp Template</option>
          <option value="email">Email</option>
        </select>
        <input
          type="text"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          placeholder="Approved Meta Template Name"
          className="sm:col-span-3 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
        />
        <input
          type="number"
          min={0}
          value={targetCount}
          onChange={(e) => setTargetCount(e.target.value)}
          placeholder="Targets"
          className="sm:col-span-1 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm font-mono-num"
        />
        <button
          type="submit"
          className="sm:col-span-2 min-h-[44px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Create</span>
        </button>
      </form>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5">
        {campaigns.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <Megaphone className="w-7 h-7 mx-auto text-slate-400" />
            <p>No campaigns created yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {camp.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {camp.channel.toUpperCase()} · {camp.templateName || 'Custom'} · {camp.sentCount}/{camp.targetCount} sent · {camp.status}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {camp.status === 'draft' && (
                    <button
                      onClick={() => updateCampaignRecord(camp.id, { status: 'approved' })}
                      className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Approve Campaign</span>
                    </button>
                  )}
                  {(camp.status === 'approved' || camp.status === 'running') && (
                    <button
                      onClick={() => updateCampaignRecord(camp.id, { status: 'paused' })}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
