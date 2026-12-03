import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  Mic,
  Users,
  MessageSquare,
  Share2,
  Mail,
  Megaphone,
  CalendarClock,
  ListTodo,
  BarChart3,
  Plug,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  subscribeAuthState,
  signOutOwner,
  getCachedGmailToken,
  signInOwnerWithGoogle,
} from './services/firebase';
import {
  ensureOwnerWorkspace,
  subscribeOwnerCollection,
  updateWorkspaceTheme,
  createAssistantMessage,
  deleteAssistantMessage,
  createTaskRecord,
  updateTaskStatus,
  createLeadRecord,
  createSocialPostRecord,
  createFollowupRecord,
  logActivity,
} from './services/firestoreService';
import { playVisaraTts } from './services/voiceEngine';
import type {
  WorkspaceDoc,
  BusinessProfileDoc,
  TaskDoc,
  LeadDoc,
  ConversationDoc,
  SocialPostDoc,
  CampaignDoc,
  FollowupDoc,
  KnowledgeEntryDoc,
  PaymentProfileDoc,
  PaymentRecordDoc,
  AssistantMessageDoc,
  ActivityLogDoc,
  IntegrationAccountDoc,
  ServerIntegrationStatus,
  NavSection,
  OrchestratorPlan,
} from './types/visara';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallPrompt } from './components/InstallPrompt';
import { AuthGate } from './components/AuthGate';
import { ConfirmationModal, type PendingConfirmation } from './components/ConfirmationModal';
import { HomeDashboard } from './components/sections/HomeDashboard';
import { AssistantScreen } from './components/sections/AssistantScreen';
import { LeadsScreen } from './components/sections/LeadsScreen';
import { ConversationsScreen } from './components/sections/ConversationsScreen';
import { EmailScreen } from './components/sections/EmailScreen';
import { SocialMediaScreen } from './components/sections/SocialMediaScreen';
import { CampaignsScreen } from './components/sections/CampaignsScreen';
import { FollowupsScreen } from './components/sections/FollowupsScreen';
import { TasksScreen } from './components/sections/TasksScreen';
import { ReportsScreen } from './components/sections/ReportsScreen';
import { IntegrationsScreen } from './components/sections/IntegrationsScreen';
import { SettingsScreen } from './components/sections/SettingsScreen';

function timestampMs(value:any):number{if(value&&typeof value.toMillis==='function')return value.toMillis();if(value?.seconds)return value.seconds*1000;const n=value?new Date(value).getTime():0;return Number.isFinite(n)?n:0;}
const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
  { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
  { id: 'assistant', label: 'AI Assistant', icon: <Mic className="w-4 h-4" /> },
  { id: 'leads', label: 'Leads', icon: <Users className="w-4 h-4" /> },
  { id: 'conversations', label: 'Conversations', icon: <MessageSquare className="w-4 h-4" /> },
  { id: 'social', label: 'Social Media', icon: <Share2 className="w-4 h-4" /> },
  { id: 'email', label: 'Email', icon: <Mail className="w-4 h-4" /> },
  { id: 'campaigns', label: 'Campaigns', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'followups', label: 'Follow-ups', icon: <CalendarClock className="w-4 h-4" /> },
  { id: 'tasks', label: 'Tasks', icon: <ListTodo className="w-4 h-4" /> },
  { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'integrations', label: 'Integrations', icon: <Plug className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

function VisaraAppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceLoadingError, setWorkspaceLoadingError] = useState<string | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [selectedChatId,setSelectedChatId]=useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isOrchestrating, setIsOrchestrating] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null);
  const [integrations, setIntegrations] = useState<ServerIntegrationStatus | null>(null);

  const [businessProfiles, setBusinessProfiles] = useState<BusinessProfileDoc[]>([]);
  const [tasks, setTasks] = useState<TaskDoc[]>([]);
  const [leads, setLeads] = useState<LeadDoc[]>([]);
  const [conversations, setConversations] = useState<ConversationDoc[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPostDoc[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignDoc[]>([]);
  const [followups, setFollowups] = useState<FollowupDoc[]>([]);
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeEntryDoc[]>([]);
  const [paymentProfiles, setPaymentProfiles] = useState<PaymentProfileDoc[]>([]);
  const [paymentRecords, setPaymentRecords] = useState<PaymentRecordDoc[]>([]);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessageDoc[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogDoc[]>([]);
  const [integrationAccounts, setIntegrationAccounts] = useState<IntegrationAccountDoc[]>([]);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Apply Tailwind v4 .dark class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Keep Android/browser Back inside VISARA and restore the previous app section.
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const target = event.state?.visaraNav as NavSection | undefined;
      const next = target && NAV_ITEMS.some((item) => item.id === target) ? target : 'home';
      setActiveNav(next);
      // Maintain an in-app history entry so a second Back press does not exit the app.
      window.history.pushState({ visaraNav: next }, '', window.location.href);
    };
    window.history.replaceState({ ...(window.history.state || {}), visaraNav: activeNav }, '', window.location.href);
    window.history.pushState({ visaraNav: activeNav }, '', window.location.href);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    window.history.pushState({ visaraNav: activeNav }, '', window.location.href);
  }, [activeNav]);

  // Fetch server integration flags
  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => r.json())
      .then((data: ServerIntegrationStatus) => setIntegrations(data))
      .catch(() => {});
  }, []);

  // Auth listener & single-owner verification
  useEffect(() => {
    const unsub = subscribeAuthState(async (u) => {
      setAuthError(null);
      setUser(u);
      setGmailToken(getCachedGmailToken());
      setAuthReady(true);
    });
    return () => unsub();
  }, [integrations?.ownerAllowlist]);

  // Bootstrap workspace & live Firestore subscriptions
  useEffect(() => {
    if (!user) {
      setWorkspace(null);
      return;
    }
    let unsubs: Array<() => void> = [];
    setWorkspaceLoadingError(null);
    ensureOwnerWorkspace(user.uid, user.email || 'owner@visibyl.local').then((ws) => {
      setWorkspace(ws);
      if (ws.theme === 'light' || ws.theme === 'dark') {
        setTheme(ws.theme);
      }
      unsubs = [
        subscribeOwnerCollection<BusinessProfileDoc>('businessProfiles', user.uid, setBusinessProfiles),
        subscribeOwnerCollection<TaskDoc>('tasks', user.uid, setTasks),
        subscribeOwnerCollection<LeadDoc>('leads', user.uid, setLeads),
        subscribeOwnerCollection<ConversationDoc>('conversations', user.uid, setConversations),
        subscribeOwnerCollection<SocialPostDoc>('socialPosts', user.uid, setSocialPosts),
        subscribeOwnerCollection<CampaignDoc>('campaigns', user.uid, setCampaigns),
        subscribeOwnerCollection<FollowupDoc>('followups', user.uid, setFollowups),
        subscribeOwnerCollection<KnowledgeEntryDoc>('knowledgeBase', user.uid, setKnowledgeEntries),
        subscribeOwnerCollection<PaymentProfileDoc>('paymentProfiles', user.uid, setPaymentProfiles),
        subscribeOwnerCollection<PaymentRecordDoc>('paymentRecords', user.uid, setPaymentRecords),
        subscribeOwnerCollection<AssistantMessageDoc>('assistantMessages', user.uid, setAssistantMessages),
        subscribeOwnerCollection<ActivityLogDoc>('activityLogs', user.uid, setActivityLogs),
        subscribeOwnerCollection<IntegrationAccountDoc>('integrationAccounts', user.uid, setIntegrationAccounts),
      ];
    }).catch((err) => {
      console.error('VISARA workspace initialization failed:', err);
      setWorkspaceLoadingError(err instanceof Error ? err.message : 'Could not load your workspace. Please try again.');
    });
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user]);

  const chatMarkers=useMemo(()=>activityLogs.filter(l=>l.action==='ASSISTANT_NEW_CHAT'&&l.targetId).sort((a,b)=>timestampMs(a.createdAt)-timestampMs(b.createdAt)),[activityLogs]);
  const chatSessions=useMemo(()=>{const ranges:Array<{id:string;start:number;end:number}>=[{id:'legacy',start:0,end:chatMarkers.length?timestampMs(chatMarkers[0].createdAt):Number.POSITIVE_INFINITY}];chatMarkers.forEach((m,i)=>ranges.push({id:m.targetId as string,start:timestampMs(m.createdAt),end:chatMarkers[i+1]?timestampMs(chatMarkers[i+1].createdAt):Number.POSITIVE_INFINITY}));return ranges.map(r=>{const first=[...assistantMessages].sort((a,b)=>timestampMs(a.createdAt)-timestampMs(b.createdAt)).find(m=>timestampMs(m.createdAt)>=r.start&&timestampMs(m.createdAt)<r.end&&m.role==='owner');return{id:r.id,title:first?.content?.slice(0,58)||(r.id==='legacy'?'Earlier chats':'New chat'),start:r.start,end:r.end};}).filter(r=>r.id!=='legacy'||assistantMessages.some(m=>timestampMs(m.createdAt)<r.end));},[chatMarkers,assistantMessages]);
  const activeChatId=selectedChatId||chatSessions[chatSessions.length-1]?.id||'legacy';const activeSession=chatSessions.find(c=>c.id===activeChatId);
  const visibleAssistantMessages=assistantMessages.filter(m=>{const t=timestampMs(m.createdAt);return activeSession?t>=activeSession.start&&t<activeSession.end:true;});
  const responseRatings=useMemo(()=>{const out:Record<string,'positive'|'negative'>={};activityLogs.filter(l=>l.action==='ASSISTANT_RESPONSE_RATED'&&l.targetId).forEach(l=>{if(l.details==='positive'||l.details==='negative')out[l.targetId!]=l.details;});return out;},[activityLogs]);
  const handleStartNewChat=async()=>{if(!user||!workspace)return;const id='chat_'+Date.now().toString(36);await handleLog('ASSISTANT_NEW_CHAT','assistant_chat',id,'New chat');setSelectedChatId(id);setActiveNav('assistant');};

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (workspace) {
      await updateWorkspaceTheme(workspace.id, next);
    }
  };

  const handleLog = async (
    action: string,
    targetType: string,
    targetId: string,
    details: string
  ) => {
    if (!user || !workspace) return;
    await logActivity({
      ownerId: user.uid,
      workspaceId: workspace.id,
      actorEmail: user.email || 'owner',
      action,
      targetType,
      targetId,
      details,
    });
  };

  const executePlanAction = async (plan: OrchestratorPlan, task: TaskDoc) => {
    if (!user || !workspace) return;
    await updateTaskStatus(task, 'running', 'Owner approved action execution.');

    try {
      if (plan.actionType === 'lead_discovery' && plan.searchQuery) {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery: plan.searchQuery, maxResultCount: 15 }),
        });
        const data = await res.json();
        if (!res.ok) {
          await updateTaskStatus(
            task,
            'failed',
            'Places API not configured or failed.',
            undefined,
            data.error
          );
          return;
        }
        for (const item of data.leads || []) {
          await createLeadRecord({
            ownerId: user.uid,
            workspaceId: workspace.id,
            placeId: item.placeId,
            businessName: item.businessName,
            category: item.category,
            location: plan.searchQuery,
            address: item.address,
            phone: item.phone,
            website: item.website,
            googleMapsUri: item.googleMapsUri,
            rating: item.rating ?? undefined,
            status: 'new',
            notes: `Discovered via VISARA voice command: "${plan.searchQuery}"`,
            optedOut: false,
            source: 'google_places',
          });
        }
        await updateTaskStatus(
          task,
          'completed',
          `Saved ${(data.leads || []).length} leads from Google Places.`,
          `Saved ${(data.leads || []).length} permitted business records to Leads.`
        );
        return;
      }

      if (plan.actionType === 'social_post' && plan.draftBody) {
        const postId = await createSocialPostRecord({
          ownerId: user.uid,
          workspaceId: workspace.id,
          platform: plan.platform === 'facebook' ? 'facebook' : 'instagram',
          profileName: 'Official Business Profile',
          caption: plan.draftBody,
          scheduledFor: new Date(Date.now() + (plan.dueInHours || 24) * 3600000)
            .toISOString()
            .slice(0, 16),
          status: 'scheduled',
        });
        await updateTaskStatus(
          task,
          'completed',
          'Social post scheduled.',
          `Post ${postId} added to Social Media queue.`
        );
        return;
      }

      if (plan.actionType === 'schedule_followup') {
        const fId = await createFollowupRecord({
          ownerId: user.uid,
          workspaceId: workspace.id,
          contactName: plan.targetRecipient || 'Pending Leads',
          channel: plan.platform === 'email' ? 'email' : 'whatsapp',
          messageDraft:
            plan.draftBody || 'Following up on our previous conversation.',
          dueAt: new Date(Date.now() + (plan.dueInHours || 24) * 3600000)
            .toISOString()
            .slice(0, 16),
          status: 'scheduled',
          stopOnReply: true,
        });
        await updateTaskStatus(
          task,
          'completed',
          'Follow-up scheduled.',
          `Follow-up ${fId} scheduled in Automation Engine.`
        );
        return;
      }

      await updateTaskStatus(
        task,
        'completed',
        'Approved and finalized by owner.',
        plan.draftBody || plan.actionSummary
      );
    } catch (err) {
      await updateTaskStatus(
        task,
        'failed',
        'Execution encountered an error.',
        undefined,
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  };

  const handleInstruction = async (
    text: string,
    mode: 'voice' | 'text' | 'live',
    historyOverride?: AssistantMessageDoc[],
    imageDataUrl?: string,
    persistPrompt = true
  ) => {
    if (!user || !workspace) return;
    setIsOrchestrating(true);
    setActiveNav('assistant');

    try {
      if (persistPrompt) {
        await createAssistantMessage({
          ownerId: user.uid,
          workspaceId: workspace.id,
          role: 'owner',
          content: text,
          ...(imageDataUrl ? { attachmentDataUrl: imageDataUrl } : {}),
          inputMode: mode,
        });
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60000);
      let res: Response;
      let responseText = '';
      try {
        res = await fetch('/api/ai/orchestrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            command: text,
            ...(imageDataUrl ? { imageDataUrl } : {}),
            history: (historyOverride || assistantMessages).slice(0, 8).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            knowledgeContext: knowledgeEntries,
            paymentProfiles,
            integrationsStatus: {
              ...integrations,
              gmailConnected: Boolean(gmailToken),
            },
          }),
        });
        responseText = await res.text();
      } finally {
        window.clearTimeout(timeoutId);
      }
      let plan: (OrchestratorPlan & { error?: string }) | null = null;
      try {
        plan = responseText ? JSON.parse(responseText) : null;
      } catch {
        console.error('VISARA API returned a non-JSON response:', responseText.slice(0, 300));
        throw new Error(
          res.ok
            ? 'VISARA received an invalid response from its server. Please try again.'
            : 'VISARA server is temporarily unavailable. Your message is saved; please try again shortly.'
        );
      }
      if (!plan || typeof plan !== 'object') {
        throw new Error('VISARA received an empty response from its server. Please try again.');
      }
      if (!res.ok) {
        await createAssistantMessage({
          ownerId: user.uid,
          workspaceId: workspace.id,
          role: 'visara',
          content: plan.error || 'Unable to process command right now.',
          agentUsed: 'Personal Assistant Agent',
          inputMode: mode,
        });
        return;
      }

      // Normal questions and conversational replies are messages, not tasks.
      const shouldCreateTask = plan.requiresApproval || plan.actionType !== 'none';
      let taskId: string | undefined;
      if (shouldCreateTask) {
        const initialStatus = plan.requiresApproval ? 'awaiting_approval' : 'completed';
        taskId = await createTaskRecord({
          ownerId: user.uid,
          workspaceId: workspace.id,
          description: plan.taskDescription || text,
          agentName: plan.agentName,
          status: initialStatus,
          requiresApproval: plan.requiresApproval,
          actionType: plan.actionType,
          actionSummary: plan.actionSummary,
          resultSummary: plan.draftBody || plan.spokenReply,
          history: [
            {
              at: new Date().toISOString(),
              status: initialStatus,
              note: plan.requiresApproval
                ? 'Queued for owner confirmation.'
                : 'Completed by VISARA Orchestrator.',
            },
          ],
        });
      }

      await createAssistantMessage({
        ownerId: user.uid,
        workspaceId: workspace.id,
        role: 'visara',
        content: plan.spokenReply,
        agentUsed: plan.agentName,
        ...(taskId ? { taskId } : {}),
        inputMode: mode,
      });

      if (taskId) {
        await handleLog(
          'AI_ORCHESTRATED',
          'task',
          taskId,
          `${plan.agentName}: ${plan.taskDescription}`
        );
      }

      if (autoSpeak && plan.spokenReply) {
        playVisaraTts(plan.spokenReply).catch(() => {});
      }

      if (plan.requiresApproval) {
        const createdTask: TaskDoc = {
          id: taskId,
          ownerId: user.uid,
          workspaceId: workspace.id,
          description: plan.taskDescription || text,
          agentName: plan.agentName,
          status: 'awaiting_approval',
          requiresApproval: true,
          actionType: plan.actionType,
          actionSummary: plan.actionSummary,
          resultSummary: plan.draftBody || plan.spokenReply,
          history: [],
        };
        setPendingConfirm({
          title: `Approve ${plan.agentName} Action`,
          description: plan.actionSummary,
          details: plan.draftBody || (plan.searchQuery ? `Search query: ${plan.searchQuery}` : undefined),
          confirmLabel: 'Approve & Execute',
          onConfirm: async () => {
            await executePlanAction(plan, createdTask);
          },
        });
      }
    } catch (err) {
      const message = err instanceof Error && err.name === 'AbortError'
        ? 'The request took too long and was stopped after 60 seconds. Please tap Retry to try again.'
        : err instanceof Error ? err.message : 'VISARA could not reach its AI service. Please try again.';
      try {
        await createAssistantMessage({
          ownerId: user.uid,
          workspaceId: workspace.id,
          role: 'visara',
          content: `I couldn't complete that request. ${message}`,
          agentUsed: 'VISARA System',
          inputMode: mode,
        });
      } catch (saveError) {
        console.error('Could not save VISARA error message:', saveError);
        setWorkspaceLoadingError(message);
      }
      console.error('VISARA instruction failed:', err);
    } finally {
      setIsOrchestrating(false);
    }
  };

  const handleRetryAssistantResponse = async (messageId: string) => {
    if (!user || !workspace || isOrchestrating) return;
    const chronological = [...visibleAssistantMessages].reverse();
    const responseIndex = chronological.findIndex((message) => message.id === messageId);
    if (responseIndex < 0) return;
    let promptIndex = -1;
    for (let index = responseIndex - 1; index >= 0; index -= 1) {
      if (chronological[index].role === 'owner') {
        promptIndex = index;
        break;
      }
    }
    if (promptIndex < 0) return;
    const originalPrompt = chronological[promptIndex];
    const earlierHistory = chronological.slice(0, promptIndex).reverse();
    await handleInstruction(
      originalPrompt.content,
      originalPrompt.inputMode,
      earlierHistory,
      originalPrompt.attachmentDataUrl,
      false
    );
  };

  const handleDeleteAssistantMessage = async (messageId: string) => {
    await deleteAssistantMessage(messageId);
  };

  const handleEditAssistantMessage = async (messageId: string, revisedText: string) => {
    if (!user || !workspace || !revisedText.trim()) return;
    const chronological = [...assistantMessages].reverse();
    const index = chronological.findIndex((message) => message.id === messageId);
    const original = chronological[index];
    if (!original || original.role !== 'owner') return;
    // Replace only the selected prompt. Keep prior assistant replies and task history intact.
    await deleteAssistantMessage(original.id);
    const remainingHistory = assistantMessages.filter((message) => message.id !== original.id);
    await handleInstruction(revisedText.trim(), original.inputMode, remainingHistory);
  };

  const handleRateAssistantResponse = async (messageId: string, rating: 'positive' | 'negative') => {
    await handleLog('ASSISTANT_RESPONSE_RATED', 'assistant_message', messageId, rating);
  };

  const handleApproveTask = async (task: TaskDoc) => {
    await updateTaskStatus(task, 'completed', 'Approved by owner from Task Center.');
    await handleLog('TASK_APPROVED', 'task', task.id, task.description);
  };

  const handleRejectTask = async (task: TaskDoc) => {
    await updateTaskStatus(task, 'cancelled', 'Rejected by owner.');
    await handleLog('TASK_REJECTED', 'task', task.id, task.description);
  };

  const handleRetryTask = async (task: TaskDoc) => {
    await updateTaskStatus(task, 'awaiting_approval', 'Re-queued for execution.');
  };

  const handleCancelTask = async (task: TaskDoc) => {
    await updateTaskStatus(task, 'cancelled', 'Cancelled by owner.');
    await handleLog('TASK_CANCELLED', 'task', task.id, task.description);
  };

  const handleConfirmModalAction = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#050D1E] text-sm text-slate-500 dark:text-slate-400">
        Initializing VISARA...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        theme={theme}
        onToggleTheme={handleToggleTheme}
        ownerAllowlist={null}
        authError={authError}
        onSignedIn={(token) => setGmailToken(token)}
      />
    );
  }

  // A restored Firebase session can be ready before its Firestore workspace.
  // Keep the authenticated user on a neutral loading screen instead of briefly
  // showing the sign-in form while the workspace is being restored.
  if (!workspace) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#050D1E] text-sm text-slate-500 dark:text-slate-400">
        <div className="h-8 w-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
        <span>{workspaceLoadingError || 'Loading your VISARA workspace…'}</span>
      </div>
    );
  }

  const awaitingCount = tasks.filter((t) => t.status === 'awaiting_approval').length;

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-[#050D1E] text-slate-900 dark:text-slate-100 flex ${activeNav === 'assistant' ? 'overflow-hidden' : ''}`}>
      {/* Desktop Sidebar Navigation */}
      <aside className={`hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#081229] sticky top-0 h-screen ${activeNav === 'assistant' ? 'lg:hidden' : ''}`}>
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <img
            src="/assets/aistudio/file_00000000354881f486ec5ea68ab57c9e_4cfbd7c4.png"
            alt="VISARA Logo"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display font-bold text-base text-[#0B1B3A] dark:text-white leading-none">
              VISARA
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
              VISIBYL TECHNOLOGIES
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id)}
                className={`w-full min-h-[42px] px-3.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-[#0B1B3A] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.id === 'tasks' && awaitingCount > 0 && (
                  <span className="font-mono-num text-xs text-amber-400">
                    {awaitingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="truncate text-slate-500 dark:text-slate-400">{user.email}</span>
          <button
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar (Compact 54px) */}
        {activeNav !== 'assistant' && <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#081229]/90 backdrop-blur-md flex items-center justify-between">
          <button
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-base text-[#0B1B3A] dark:text-white truncate">
            {NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'VISARA'}
          </span>
          <button
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>}

        {/* Mobile Slide-Out Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#081229] h-full p-4 flex flex-col border-r border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/file_00000000354881f486ec5ea68ab57c9e_4cfbd7c4.png"
                    alt="VISARA"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-lg object-cover"
                  />
                  <span className="font-display font-bold text-base">VISARA</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto py-3 space-y-1">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-semibold flex items-center gap-3 ${
                      activeNav === item.id
                        ? 'bg-[#0B1B3A] dark:bg-blue-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>
        )}

        <main className={activeNav === 'assistant' ? 'flex-1 min-w-0 w-full max-w-none m-0 p-0 overflow-hidden' : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10'}>
          {activeNav === 'home' && (
            <HomeDashboard
              ownerName={user.displayName || 'Owner'}
              companyName={workspace.companyName}
              tasks={tasks}
              followups={followups}
              leads={leads}
              integrations={integrations}
              gmailConnected={Boolean(gmailToken)}
              isBusy={isOrchestrating}
              onNavigate={setActiveNav}
              onStartVoiceAssistant={() => setActiveNav('assistant')}
              onStartNewChat={handleStartNewChat}
              onQuickCommand={(cmd) => handleInstruction(cmd, 'text')}
            />
          )}

          {activeNav === 'assistant' && (
            <AssistantScreen
              messages={visibleAssistantMessages}
              theme={theme}
              chatSessions={chatSessions}
              activeChatId={activeChatId}
              responseRatings={responseRatings}
              onNewChat={handleStartNewChat}
              onSelectChat={setSelectedChatId}
              tasks={tasks}
              isBusy={isOrchestrating}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
              onSendInstruction={handleInstruction}
              onEditMessage={handleEditAssistantMessage}
              onDeleteMessage={handleDeleteAssistantMessage}
              onRateResponse={handleRateAssistantResponse}
              onRetryResponse={handleRetryAssistantResponse}
              onCreateLiveTask={async (args) => {
                await createTaskRecord({
                  ownerId: user.uid,
                  workspaceId: workspace.id,
                  description: args.description,
                  agentName: (args.agentName as TaskDoc['agentName']) || 'Personal Assistant Agent',
                  status: args.requiresApproval ? 'awaiting_approval' : 'pending',
                  requiresApproval: args.requiresApproval,
                  actionType: args.actionType,
                  actionSummary: args.description,
                  history: [
                    {
                      at: new Date().toISOString(),
                      status: args.requiresApproval ? 'awaiting_approval' : 'pending',
                      note: 'Created during OpenAI Live voice call.',
                    },
                  ],
                });
              }}
              onApproveTask={handleApproveTask}
              onCancelTask={handleCancelTask}
            />
          )}

          {activeNav === 'leads' && (
            <LeadsScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              leads={leads}
              integrations={integrations}
              onLog={handleLog}
            />
          )}

          {activeNav === 'conversations' && (
            <ConversationsScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              conversations={conversations}
              integrationAccounts={integrationAccounts}
              knowledgeEntries={knowledgeEntries}
              integrations={integrations}
              onRequestConfirm={setPendingConfirm}
              onLog={handleLog}
            />
          )}

          {activeNav === 'email' && (
            <EmailScreen
              gmailToken={gmailToken}
              onTokenUpdated={setGmailToken}
              knowledgeEntries={knowledgeEntries}
              onRequestConfirm={setPendingConfirm}
              onLog={handleLog}
            />
          )}

          {activeNav === 'social' && (
            <SocialMediaScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              posts={socialPosts}
              knowledgeEntries={knowledgeEntries}
              integrations={integrations}
              onRequestConfirm={setPendingConfirm}
              onLog={handleLog}
            />
          )}

          {activeNav === 'campaigns' && (
            <CampaignsScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              campaigns={campaigns}
              leads={leads}
              onLog={handleLog}
            />
          )}

          {activeNav === 'followups' && (
            <FollowupsScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              followups={followups}
              onLog={handleLog}
            />
          )}

          {activeNav === 'tasks' && (
            <TasksScreen
              tasks={tasks}
              onApprove={handleApproveTask}
              onReject={handleRejectTask}
              onRetry={handleRetryTask}
              onCancel={handleCancelTask}
            />
          )}

          {activeNav === 'reports' && (
            <ReportsScreen
              tasks={tasks}
              leads={leads}
              followups={followups}
              socialPosts={socialPosts}
              paymentRecords={paymentRecords}
            />
          )}

          {activeNav === 'integrations' && (
            <IntegrationsScreen
              ownerId={user.uid}
              workspaceId={workspace.id}
              integrations={integrations}
              gmailConnected={Boolean(gmailToken)}
              integrationAccounts={integrationAccounts}
              onConnectGmail={async () => {
                const res = await signInOwnerWithGoogle(true);
                setGmailToken(res.gmailAccessToken);
              }}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsScreen
              ownerId={user.uid}
              ownerEmail={user.email || ''}
              workspaceId={workspace.id}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onSignOut={signOutOwner}
              businessProfiles={businessProfiles}
              knowledgeEntries={knowledgeEntries}
              paymentProfiles={paymentProfiles}
              paymentRecords={paymentRecords}
              activityLogs={activityLogs}
              onLog={handleLog}
            />
          )}
        </main>

        {/* Mobile Thumb-Zone Bottom Tab Bar (5 Core Anchors <= 15% viewport height) */}
        {activeNav !== 'assistant' && <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#081229]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
          {(
            [
              { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
              { id: 'leads', label: 'Leads', icon: <Users className="w-5 h-5" /> },
              { id: 'assistant', label: 'VISARA', icon: <Mic className="w-5 h-5" /> },
              { id: 'tasks', label: 'Tasks', icon: <ListTodo className="w-5 h-5" /> },
              { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
            ] as const
          ).map((tab) => {
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveNav(tab.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  active
                    ? 'text-blue-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>}
      </div>

      <ConfirmationModal
        pending={pendingConfirm}
        busy={confirmBusy}
        onClose={() => setPendingConfirm(null)}
        onConfirm={handleConfirmModalAction}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <InstallPrompt />
      <VisaraAppShell />
    </ErrorBoundary>
  );
}
