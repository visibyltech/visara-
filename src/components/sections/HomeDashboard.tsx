import React, { useState } from 'react';
import { Mic, Send, ArrowRight, CheckCircle2, Clock3, Users, Mail, MessageSquare, Share2, CalendarClock, ListTodo, Sparkles, PlugZap, CircleAlert } from 'lucide-react';
import type { TaskDoc, FollowupDoc, LeadDoc, NavSection, ServerIntegrationStatus } from '../../types/visara';

interface HomeDashboardProps {
  ownerName: string;
  companyName: string;
  tasks: TaskDoc[];
  followups: FollowupDoc[];
  leads: LeadDoc[];
  integrations: ServerIntegrationStatus | null;
  gmailConnected: boolean;
  isBusy: boolean;
  onNavigate: (section: NavSection) => void;
  onStartVoiceAssistant: () => void;
  onStartNewChat: () => void;
  onQuickCommand: (command: string) => Promise<void>;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  ownerName, companyName, tasks, followups, leads, integrations, gmailConnected,
  isBusy, onNavigate, onStartVoiceAssistant, onStartNewChat, onQuickCommand,
}) => {
  const [commandInput, setCommandInput] = useState('');
  const pendingTasks = tasks.filter((t) => ['pending', 'awaiting_approval', 'running'].includes(t.status));
  const awaitingApproval = tasks.filter((t) => t.status === 'awaiting_approval');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const upcomingFollowups = followups.filter((f) => ['scheduled', 'awaiting_approval'].includes(f.status));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = commandInput.trim();
    if (!value || isBusy) return;
    setCommandInput('');
    await onQuickCommand(value);
  };

  const shortcuts = [
    { label: 'Find new leads', detail: 'Discover businesses and prospects', prompt: 'Visara, find 15 electronics businesses in Lagos.', icon: <Users className="w-5 h-5" /> },
    { label: 'Draft an email', detail: 'Prepare a client-ready message', prompt: 'Visara, draft a professional business proposal email for a new client.', icon: <Mail className="w-5 h-5" /> },
    { label: 'Customer follow-ups', detail: 'Prepare replies and reminders', prompt: 'Visara, prepare follow-up messages for pending leads who have not replied.', icon: <MessageSquare className="w-5 h-5" /> },
    { label: 'Create social content', detail: 'Plan your next post', prompt: 'Visara, prepare an Instagram product launch post for tomorrow morning.', icon: <Share2 className="w-5 h-5" /> },
  ];

  const connections = [
    { name: 'OpenAI AI', ready: Boolean(integrations?.openai.connected) },
    { name: 'Gmail', ready: gmailConnected },
    { name: 'Google Places', ready: Boolean(integrations?.googlePlaces.connected) },
    { name: 'WhatsApp Cloud', ready: Boolean(integrations?.whatsappCloud.connected) },
    { name: 'Meta Social', ready: Boolean(integrations?.metaGraph.connected) },
  ];

  const stats = [
    { label: 'Open tasks', value: pendingTasks.length, note: awaitingApproval.length ? `${awaitingApproval.length} need approval` : 'No approvals waiting', icon: <ListTodo className="w-5 h-5" />, action: 'tasks' as NavSection },
    { label: 'Completed', value: completedTasks.length, note: 'Tasks finished', icon: <CheckCircle2 className="w-5 h-5" />, action: 'tasks' as NavSection },
    { label: 'Follow-ups', value: upcomingFollowups.length, note: 'Scheduled reminders', icon: <CalendarClock className="w-5 h-5" />, action: 'followups' as NavSection },
    { label: 'Leads', value: leads.length, note: 'Saved prospects', icon: <Users className="w-5 h-5" />, action: 'leads' as NavSection },
  ];

  return (
    <div className="space-y-7 pb-4">
      <section className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-sky-400">{companyName || 'VISIBYL TECHNOLOGIES'} · YOUR WORKSPACE</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1B3A] dark:text-white">Good day, Boss.</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">What would you like to get done today?</p>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-3 sm:p-4 shadow-sm">
        <form onSubmit={submit}>
          <textarea
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(e as unknown as React.FormEvent); } }}
            rows={2}
            placeholder="Message VISARA. Ask it to research, plan, draft or organise something…"
            className="w-full resize-none bg-transparent px-2 py-2 text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onStartNewChat} className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-blue-600 dark:text-sky-400">+ New chat</button>
            <button type="button" onClick={onStartVoiceAssistant} className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 inline-flex items-center gap-2">
              <Mic className="w-4 h-4" /> Voice
            </button>
            <button type="submit" disabled={isBusy || !commandInput.trim()} className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
              {isBusy ? 'Working…' : 'Send'} <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {['Find customers', 'Prepare a follow-up', 'Organise my tasks'].map((label, i) => {
            const prompts = ['Find 15 potential customers for my business in Lagos.', 'Prepare a polite follow-up for customers who have not replied.', 'Review my pending tasks and suggest what I should do first.'];
            return <button key={label} onClick={() => void onQuickCommand(prompts[i])} disabled={isBusy} className="rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-sky-300 disabled:opacity-50">{label}</button>;
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Quick actions</h2><span className="text-xs text-slate-400">Choose a starting point</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {shortcuts.map((item) => (
            <button key={item.label} onClick={() => void onQuickCommand(item.prompt)} disabled={isBusy} className="group min-h-[78px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-4 text-left flex items-center gap-3 hover:border-blue-400 dark:hover:border-blue-500 transition-colors disabled:opacity-50">
              <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">{item.icon}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900 dark:text-white">{item.label}</span><span className="block mt-1 text-xs text-slate-500 dark:text-slate-400">{item.detail}</span></span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 shrink-0" />
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <button key={stat.label} onClick={() => onNavigate(stat.action)} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-4 text-left hover:border-blue-400 transition-colors">
            <span className="flex items-center justify-between text-slate-500 dark:text-slate-400"><span className="text-xs">{stat.label}</span><span className="text-blue-600 dark:text-sky-400">{stat.icon}</span></span>
            <span className="block mt-3 text-2xl font-bold font-mono-num text-[#0B1B3A] dark:text-white">{stat.value}</span>
            <span className="block mt-1 text-[11px] text-slate-500 dark:text-slate-400">{stat.note}</span>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5">
          <div className="flex items-center justify-between gap-3 mb-3"><div><h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Recent activity</h2><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Your latest VISARA operations</p></div><button onClick={() => onNavigate('tasks')} className="text-xs font-semibold text-blue-600 dark:text-sky-400">Open tasks</button></div>
          {tasks.length === 0 ? <div className="py-8 text-center"><Sparkles className="w-6 h-6 mx-auto text-blue-500 mb-2" /><p className="text-sm text-slate-600 dark:text-slate-300">Your workspace is ready.</p><p className="text-xs text-slate-400 mt-1">Send your first instruction to get started.</p></div> : <div className="divide-y divide-slate-100 dark:divide-slate-800">{tasks.slice(0,5).map((task) => <button key={task.id} onClick={() => onNavigate('tasks')} className="w-full py-3 text-left flex items-center justify-between gap-4"><span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{task.description}</span><span className="block mt-1 text-xs text-slate-400">{task.agentName} · {task.status.replace('_',' ')}</span></span><span className="text-xs font-semibold text-blue-600 dark:text-sky-400 shrink-0">{task.status === 'awaiting_approval' ? 'Review' : 'View'}</span></button>)}</div>}
          {awaitingApproval.length > 0 && <button onClick={() => onNavigate('tasks')} className="mt-3 w-full rounded-xl bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-left text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-2"><CircleAlert className="w-4 h-4" /> {awaitingApproval.length} task(s) need your approval</button>}
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5">
          <div className="flex items-center gap-2 mb-3"><PlugZap className="w-4 h-4 text-blue-600 dark:text-sky-400" /><h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Connections</h2></div>
          <div className="space-y-3">{connections.map((item) => <div key={item.name} className="flex items-center justify-between gap-2 text-xs"><span className="text-slate-600 dark:text-slate-300">{item.name}</span><span className={item.ready ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>{item.ready ? 'Connected' : 'Not connected'}</span></div>)}</div>
          <button onClick={() => onNavigate('integrations')} className="mt-5 text-xs font-semibold text-blue-600 dark:text-sky-400">Manage integrations <ArrowRight className="inline w-3.5 h-3.5 ml-1" /></button>
        </div>
      </section>
      <p className="text-center text-[11px] text-slate-400">VISARA keeps you in control. External actions wait for your approval.</p>
    </div>
  );
};
