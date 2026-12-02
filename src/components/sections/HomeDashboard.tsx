import React, { useState } from 'react';
import {
  Mic,
  Send,
  ArrowRight,
  CheckCircle2,
  Clock,
  Bell,
  Users,
  Mail,
  MessageSquare,
  Share2,
  CalendarClock,
  ListTodo,
  Radio,
} from 'lucide-react';
import type {
  TaskDoc,
  FollowupDoc,
  LeadDoc,
  NavSection,
  ServerIntegrationStatus,
} from '../../types/visara';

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
  onQuickCommand: (command: string) => Promise<void>;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  ownerName,
  companyName,
  tasks,
  followups,
  leads,
  integrations,
  gmailConnected,
  isBusy,
  onNavigate,
  onStartVoiceAssistant,
  onQuickCommand,
}) => {
  const [commandInput, setCommandInput] = useState('');

  const pendingTasks = tasks.filter(
    (t) => t.status === 'pending' || t.status === 'awaiting_approval' || t.status === 'running'
  );
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const awaitingApproval = tasks.filter((t) => t.status === 'awaiting_approval');
  const upcomingFollowups = followups.filter(
    (f) => f.status === 'scheduled' || f.status === 'awaiting_approval'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || isBusy) return;
    setCommandInput('');
    await onQuickCommand(trimmed);
  };

  const quickShortcuts: Array<{ label: string; prompt: string; icon: React.ReactNode }> = [
    {
      label: 'Find Leads',
      prompt: 'Visara, find 15 electronics businesses in Lagos.',
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: 'Draft Email',
      prompt: 'Visara, draft a professional business proposal email for a new client.',
      icon: <Mail className="w-4 h-4" />,
    },
    {
      label: 'WhatsApp Follow-ups',
      prompt: 'Visara, prepare follow-up messages for pending leads who have not replied.',
      icon: <MessageSquare className="w-4 h-4" />,
    },
    {
      label: 'Social Post',
      prompt: 'Visara, prepare an Instagram product launch post for tomorrow morning.',
      icon: <Share2 className="w-4 h-4" />,
    },
  ];

  const connectedAccountsSummary = [
    {
      name: 'Gemini AI Core',
      ready: Boolean(integrations?.gemini.connected),
    },
    {
      name: 'Gmail OAuth',
      ready: gmailConnected,
    },
    {
      name: 'Google Places',
      ready: Boolean(integrations?.googlePlaces.connected),
    },
    {
      name: 'WhatsApp Cloud',
      ready: Boolean(integrations?.whatsappCloud.connected),
    },
    {
      name: 'Meta Social',
      ready: Boolean(integrations?.metaGraph.connected),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Voice-First Command Card (Single Focal Anchor) */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0B1B3A] via-[#102652] to-[#0A1733] text-white p-6 sm:p-8 border border-blue-900/50">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
              <span>{companyName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {integrations?.gemini.connected
                  ? 'VISARA AI Active'
                  : 'Gemini API Key Required'}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
              Good day, {ownerName.split(' ')[0]}. What should VISARA handle next?
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Speak naturally or type an instruction. VISARA delegates across 8 specialized agents and pauses for your approval before sending external messages.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder='e.g. "Visara, find 15 electronics businesses in Lagos"'
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={isBusy || !commandInput.trim()}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{isBusy ? 'Delegating...' : 'Instruct'}</span>
              </button>
            </form>
          </div>

          {/* Prominent Microphone Focal Button */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center gap-3 py-2">
            <button
              onClick={onStartVoiceAssistant}
              className="group relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-white flex flex-col items-center justify-center gap-2 shadow-2xl shadow-blue-950/60 transition-transform active:scale-95"
            >
              <Mic className="w-10 h-10" />
              <span className="text-xs font-bold tracking-wide">Talk to VISARA</span>
            </button>
            <div className="flex items-center gap-2 text-xs text-sky-200">
              <Radio className="w-3.5 h-3.5" />
              <span>Voice Command &amp; Gemini Live Ready</span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Action Shortcuts */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-600 dark:text-slate-400">
          Quick Instruction Shortcuts
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quickShortcuts.map((item) => (
            <button
              key={item.label}
              onClick={() => onQuickCommand(item.prompt)}
              disabled={isBusy}
              className="min-h-[56px] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] hover:border-blue-500 dark:hover:border-sky-500 text-left flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {item.label}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Core Operational KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('tasks')}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-left hover:border-blue-500 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>Pending Tasks</span>
            <ListTodo className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1B3A] dark:text-white font-mono-num">
            {pendingTasks.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {awaitingApproval.length} awaiting approval
          </div>
        </button>

        <button
          onClick={() => onNavigate('tasks')}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-left hover:border-blue-500 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>Completed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1B3A] dark:text-white font-mono-num">
            {completedTasks.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Executed by 8 agents
          </div>
        </button>

        <button
          onClick={() => onNavigate('followups')}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-left hover:border-blue-500 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>Upcoming Follow-ups</span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1B3A] dark:text-white font-mono-num">
            {upcomingFollowups.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Auto-stop on reply
          </div>
        </button>

        <button
          onClick={() => onNavigate('leads')}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-left hover:border-blue-500 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>Saved Leads</span>
            <Users className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1B3A] dark:text-white font-mono-num">
            {leads.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Places &amp; CRM pipeline
          </div>
        </button>
      </section>

      {/* Activities, Notifications & Connected Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Activities & Pending Approvals */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
              Today&apos;s Operations &amp; Approvals
            </h2>
            <button
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline min-h-[36px]"
            >
              Open Task Center
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="py-8 text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <Clock className="w-6 h-6 mx-auto text-slate-400" />
              <p>No operations queued yet. Tap the microphone or enter an instruction above.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.slice(0, 5).map((task) => (
                <button
                  key={task.id}
                  onClick={() => onNavigate('tasks')}
                  className="w-full py-3.5 text-left flex items-start justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {task.description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {task.agentName} · {task.status.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-blue-600 dark:text-sky-400 shrink-0">
                    {task.status === 'awaiting_approval' ? 'Review' : 'Details'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Important Notifications & Connected Accounts */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Important Notifications
              </h2>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              {awaitingApproval.length > 0 ? (
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
                  {awaitingApproval.length} AI action(s) awaiting your explicit approval in Task Center.
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  No urgent approvals pending.
                </p>
              )}
              {!integrations?.googlePlaces.connected && (
                <p className="text-slate-500 dark:text-slate-400">
                  Google Places API key is not configured yet for live business lead search.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Connected Accounts
              </h2>
              <button
                onClick={() => onNavigate('integrations')}
                className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {connectedAccountsSummary.map((acc) => (
                <div
                  key={acc.name}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {acc.name}
                  </span>
                  <span
                    className={
                      acc.ready
                        ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {acc.ready ? 'Connected' : 'Not Connected'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
