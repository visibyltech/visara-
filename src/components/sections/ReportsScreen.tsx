import React from 'react';
import { BarChart3 } from 'lucide-react';
import type {
  FollowupDoc,
  LeadDoc,
  PaymentRecordDoc,
  SocialPostDoc,
  TaskDoc,
} from '../../types/visara';
import { VISARA_AGENT_NAMES } from '../../types/visara';

interface ReportsScreenProps {
  tasks: TaskDoc[];
  leads: LeadDoc[];
  followups: FollowupDoc[];
  socialPosts: SocialPostDoc[];
  paymentRecords: PaymentRecordDoc[];
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  tasks,
  leads,
  followups,
  socialPosts,
  paymentRecords,
}) => {
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completionRate =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const verifiedRevenue = paymentRecords
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
          Operational Reports &amp; Analytics
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live metrics computed directly from your Firestore workspace records
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Task Completion Rate</p>
          <p className="font-display text-3xl font-bold font-mono-num text-[#0B1B3A] dark:text-white">
            {completionRate}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {completedCount} of {tasks.length} tasks
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Qualified / Converted Leads</p>
          <p className="font-display text-3xl font-bold font-mono-num text-[#0B1B3A] dark:text-white">
            {leads.filter((l) => l.status === 'qualified' || l.status === 'converted').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {leads.length} total saved
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled Social &amp; Follow-ups</p>
          <p className="font-display text-3xl font-bold font-mono-num text-[#0B1B3A] dark:text-white">
            {socialPosts.length + followups.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {socialPosts.length} posts · {followups.length} follow-ups
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Verified Payments Total</p>
          <p className="font-display text-3xl font-bold font-mono-num text-[#0B1B3A] dark:text-white">
            {verifiedRevenue.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {paymentRecords.filter((p) => p.status === 'verified').length} verified records
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Workload Distribution by Specialized Agent
          </h2>
        </div>

        <div className="space-y-3">
          {VISARA_AGENT_NAMES.map((agent) => {
            const count = tasks.filter((t) => t.agentName === agent).length;
            const pct = tasks.length > 0 ? Math.round((count / tasks.length) * 100) : 0;
            return (
              <div key={agent} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{agent}</span>
                  <span className="font-mono-num text-slate-500 dark:text-slate-400">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-[#071124] overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-sky-500 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
