import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  UserCheck,
  Ban,
  AlertCircle,
} from 'lucide-react';
import type {
  ConversationDoc,
  ConversationMessageDoc,
  IntegrationAccountDoc,
  KnowledgeEntryDoc,
  ServerIntegrationStatus,
} from '../../types/visara';
import {
  addConversationMessage,
  createConversationRecord,
  createIntegrationAccount,
  subscribeConversationMessages,
  updateConversationRecord,
} from '../../services/firestoreService';
import type { PendingConfirmation } from '../ConfirmationModal';

interface ConversationsScreenProps {
  ownerId: string;
  workspaceId: string;
  conversations: ConversationDoc[];
  integrationAccounts: IntegrationAccountDoc[];
  knowledgeEntries: KnowledgeEntryDoc[];
  integrations: ServerIntegrationStatus | null;
  onRequestConfirm: (pending: PendingConfirmation) => void;
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const ConversationsScreen: React.FC<ConversationsScreenProps> = ({
  ownerId,
  workspaceId,
  conversations,
  integrationAccounts,
  knowledgeEntries,
  integrations,
  onRequestConfirm,
  onLog,
}) => {
  const waAccounts = integrationAccounts.filter((a) => a.provider === 'whatsapp_business');
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessageDoc[]>([]);
  const [draftReply, setDraftReply] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [showNewThread, setShowNewThread] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [accountLabel, setAccountLabel] = useState('');

  const [showAddNumber, setShowAddNumber] = useState(false);
  const [newWaLabel, setNewWaLabel] = useState('');
  const [newWaPhoneId, setNewWaPhoneId] = useState('');

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(activeConvId, ownerId, setMessages);
    return () => unsub();
  }, [activeConvId, ownerId]);

  const handleAddWhatsAppAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWaLabel.trim()) return;
    await createIntegrationAccount({
      ownerId,
      workspaceId,
      provider: 'whatsapp_business',
      accountLabel: newWaLabel.trim(),
      externalIdentifier: newWaPhoneId.trim(),
      isEnabled: true,
    });
    setNewWaLabel('');
    setNewWaPhoneId('');
    setShowAddNumber(false);
  };

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactHandle.trim()) return;
    const id = await createConversationRecord({
      ownerId,
      workspaceId,
      channel: 'whatsapp',
      accountLabel: accountLabel.trim() || waAccounts[0]?.accountLabel || 'Primary WhatsApp Business',
      contactName: contactName.trim(),
      contactHandle: contactHandle.trim(),
      lastMessage: 'Thread opened',
      humanTakeover: false,
      optedOut: false,
    });
    setActiveConvId(id);
    setContactName('');
    setContactHandle('');
    setShowNewThread(false);
  };

  const handleAiDraft = async () => {
    if (!activeConv) return;
    setDrafting(true);
    try {
      const historyText = messages.map((m) => `${m.sender}: ${m.body}`).join('\n');
      const res = await fetch('/api/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'WhatsApp Business Reply',
          prompt: `Draft a helpful, policy-compliant WhatsApp Business reply to ${activeConv.contactName}.\nConversation so far:\n${historyText || 'No prior messages.'}`,
          knowledgeContext: knowledgeEntries,
        }),
      });
      const data = await res.json();
      if (data.text) setDraftReply(data.text);
    } finally {
      setDrafting(false);
    }
  };

  const handleSummarize = async () => {
    if (!activeConv) return;
    const historyText = messages.map((m) => `${m.sender}: ${m.body}`).join('\n');
    const res = await fetch('/api/ai/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'Conversation Summary',
        prompt: `Summarize this WhatsApp conversation with ${activeConv.contactName} in 2 sentences:\n${historyText}`,
      }),
    });
    const data = await res.json();
    if (data.text) {
      await updateConversationRecord(activeConv.id, { aiSummary: data.text });
    }
  };

  const handleSendWhatsApp = () => {
    if (!activeConv || !draftReply.trim()) return;
    if (activeConv.optedOut) {
      setSendError('Customer has opted out. Outbound WhatsApp messaging is blocked.');
      return;
    }

    const messageText = draftReply.trim();
    const matchedAccount = waAccounts.find((a) => a.accountLabel === activeConv.accountLabel);

    onRequestConfirm({
      title: 'Confirm WhatsApp Business Message',
      description: `Send message to ${activeConv.contactName} (${activeConv.contactHandle}) via ${activeConv.accountLabel}?`,
      details: messageText,
      confirmLabel: 'Send Message',
      onConfirm: async () => {
        setSendError(null);
        const res = await fetch('/api/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: activeConv.contactHandle,
            body: messageText,
            phoneNumberId: matchedAccount?.externalIdentifier,
            confirmed: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSendError(data.error || 'WhatsApp Cloud API is not configured.');
          await addConversationMessage(activeConv.id, ownerId, 'owner', messageText, 'draft');
          return;
        }
        await addConversationMessage(activeConv.id, ownerId, 'owner', messageText, 'sent');
        await onLog('WHATSAPP_SENT', 'conversation', activeConv.id, `Sent message to ${activeConv.contactHandle}`);
        setDraftReply('');
      },
    });
  };

  const visibleConversations = conversations.filter(
    (c) => selectedAccount === 'all' || c.accountLabel === selectedAccount
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
            Unified WhatsApp &amp; Messaging Inbox
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Official WhatsApp Business Platform · Multiple Business Numbers · Human Takeover &amp; Opt-Out Controls
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddNumber((v) => !v)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1730] text-xs font-semibold"
          >
            + WhatsApp Number
          </button>
          <button
            onClick={() => setShowNewThread((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Thread</span>
          </button>
        </div>
      </div>

      {!integrations?.whatsappCloud.connected && (
        <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            WhatsApp Business Cloud API status: <strong>Not Connected</strong>. Configure <code>WHATSAPP_ACCESS_TOKEN</code> and <code>WHATSAPP_PHONE_NUMBER_ID</code> in server secrets to dispatch live messages. Drafts and conversation records remain persisted in Firestore.
          </span>
        </div>
      )}

      {showAddNumber && (
        <form
          onSubmit={handleAddWhatsAppAccount}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            type="text"
            required
            value={newWaLabel}
            onChange={(e) => setNewWaLabel(e.target.value)}
            placeholder="Account Label (e.g. Sales Desk NG)"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={newWaPhoneId}
            onChange={(e) => setNewWaPhoneId(e.target.value)}
            placeholder="Meta Phone Number ID"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold"
          >
            Register Number Profile
          </button>
        </form>
      )}

      {showNewThread && (
        <form
          onSubmit={handleCreateConversation}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Customer Name"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            required
            value={contactHandle}
            onChange={(e) => setContactHandle(e.target.value)}
            placeholder="WhatsApp Phone (E.164)"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            placeholder="Business Account Label"
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold"
          >
            Create Thread
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Thread List */}
        <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-4 space-y-3">
          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs font-semibold"
          >
            <option value="all">All Business Accounts</option>
            {waAccounts.map((acc) => (
              <option key={acc.id} value={acc.accountLabel}>
                {acc.accountLabel}
              </option>
            ))}
          </select>

          {visibleConversations.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No active conversations yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleConversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`w-full py-3 px-2.5 text-left rounded-xl transition-colors space-y-1 ${
                    activeConvId === conv.id
                      ? 'bg-blue-50 dark:bg-blue-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {conv.contactName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {conv.optedOut ? 'Opted Out' : conv.humanTakeover ? 'Human' : 'AI'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {conv.accountLabel} · {conv.lastMessage}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Active Conversation Panel */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 flex flex-col min-h-[440px]">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
              <MessageSquare className="w-8 h-8 text-blue-600 dark:text-sky-400" />
              <p>Select a conversation thread or create one to draft AI-assisted responses.</p>
            </div>
          ) : (
            <>
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                    {activeConv.contactName} ({activeConv.contactHandle})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Account: {activeConv.accountLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleSummarize}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    Summarize
                  </button>
                  <button
                    onClick={() =>
                      updateConversationRecord(activeConv.id, {
                        humanTakeover: !activeConv.humanTakeover,
                      })
                    }
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                      activeConv.humanTakeover
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{activeConv.humanTakeover ? 'Human Takeover On' : 'Enable Takeover'}</span>
                  </button>
                  <button
                    onClick={() =>
                      updateConversationRecord(activeConv.id, {
                        optedOut: !activeConv.optedOut,
                      })
                    }
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{activeConv.optedOut ? 'Opted Out' : 'Mark Opt-Out'}</span>
                  </button>
                </div>
              </div>

              {activeConv.aiSummary && (
                <div className="my-3 p-3 rounded-xl bg-slate-50 dark:bg-[#071124] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                  <strong>VISARA Summary:</strong> {activeConv.aiSummary}
                </div>
              )}

              <div className="flex-1 py-4 space-y-3 overflow-y-auto max-h-72">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl text-sm max-w-[85%] ${
                      m.sender === 'customer'
                        ? 'bg-slate-100 dark:bg-[#071124] text-slate-900 dark:text-white'
                        : 'ml-auto bg-[#0B1B3A] dark:bg-blue-600 text-white'
                    }`}
                  >
                    <p>{m.body}</p>
                    <p className="text-[10px] opacity-75 mt-1">
                      {m.sender} · {m.status}
                    </p>
                  </div>
                ))}
              </div>

              {sendError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mb-2">{sendError}</p>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <textarea
                  rows={2}
                  value={draftReply}
                  onChange={(e) => setDraftReply(e.target.value)}
                  placeholder="Write or AI-draft a WhatsApp Business reply..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={handleAiDraft}
                    disabled={drafting}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                    <span>{drafting ? 'Drafting...' : 'AI Draft Reply'}</span>
                  </button>
                  <button
                    onClick={handleSendWhatsApp}
                    disabled={!draftReply.trim() || activeConv.optedOut}
                    className="min-h-[42px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send via Cloud API</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
