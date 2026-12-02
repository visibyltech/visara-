export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  COMPANY_NAME_MAX: 120,
  ASSISTANT_NAME_MAX: 60,
  TASK_DESC_MAX: 1000,
  RESULT_SUMMARY_MAX: 4000,
  ERROR_MSG_MAX: 1000,
  LEAD_NAME_MAX: 200,
  LEAD_NOTES_MAX: 1500,
  MESSAGE_BODY_MAX: 4000,
  CAPTION_MAX: 2200,
  KB_TITLE_MAX: 200,
  KB_CONTENT_MAX: 6000,
  PAYMENT_INST_MAX: 2000,
  ASSISTANT_MSG_MAX: 6000,
} as const;

export const VISARA_AGENT_NAMES = [
  'Personal Assistant Agent',
  'Sales and Lead Generation Agent',
  'WhatsApp Communication Agent',
  'Email Management Agent',
  'Social Media Management Agent',
  'Research Agent',
  'Administrative Agent',
  'Finance Operations Agent',
] as const;

export type AgentName = (typeof VISARA_AGENT_NAMES)[number];

export type NavSection =
  | 'home'
  | 'assistant'
  | 'leads'
  | 'conversations'
  | 'social'
  | 'email'
  | 'campaigns'
  | 'followups'
  | 'tasks'
  | 'reports'
  | 'integrations'
  | 'settings';

export type TaskStatus =
  | 'pending'
  | 'awaiting_approval'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  ownerEmail: string;
  companyName: string;
  assistantName: string;
  activeBusinessProfileId?: string;
  theme: 'light' | 'dark';
}

export interface BusinessProfileDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  name: string;
  industry?: string;
  website?: string;
  servicesSummary?: string;
}

export interface TaskHistoryEntry {
  at: string;
  status: TaskStatus;
  note: string;
}

export interface TaskDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  description: string;
  agentName: AgentName;
  status: TaskStatus;
  requiresApproval: boolean;
  actionType?: string;
  actionSummary?: string;
  resultSummary?: string;
  errorMessage?: string;
  history: TaskHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  placeId?: string;
  businessName: string;
  category?: string;
  location?: string;
  address?: string;
  phone?: string;
  website?: string;
  googleMapsUri?: string;
  rating?: number;
  status: 'new' | 'qualified' | 'contacted' | 'converted' | 'opted_out';
  notes?: string;
  optedOut: boolean;
  source: string;
}

export interface ConversationDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  channel: 'whatsapp' | 'email' | 'instagram' | 'facebook';
  accountLabel: string;
  contactName: string;
  contactHandle: string;
  lastMessage?: string;
  aiSummary?: string;
  humanTakeover: boolean;
  optedOut: boolean;
}

export interface ConversationMessageDoc {
  id: string;
  ownerId: string;
  sender: 'customer' | 'visara' | 'owner';
  body: string;
  status: 'received' | 'draft' | 'queued' | 'sent' | 'failed';
}

export interface SocialPostDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  platform: 'instagram' | 'facebook';
  profileName: string;
  caption: string;
  scheduledFor?: string;
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  externalPostId?: string;
}

export interface CampaignDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  title: string;
  channel: 'whatsapp' | 'email';
  templateName?: string;
  targetCount: number;
  sentCount: number;
  status: 'draft' | 'approved' | 'running' | 'completed' | 'paused';
}

export interface FollowupDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  contactName: string;
  contactHandle?: string;
  channel: 'whatsapp' | 'email';
  messageDraft: string;
  dueAt: string;
  status: 'scheduled' | 'awaiting_approval' | 'sent' | 'stopped_replied' | 'stopped_opted_out' | 'failed';
  stopOnReply: boolean;
}

export interface KnowledgeEntryDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  businessProfileId?: string;
  category: 'company' | 'services' | 'pricing' | 'faq' | 'sales_script' | 'product' | 'policy' | 'website';
  title: string;
  content: string;
}

export interface PaymentProfileDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  businessName: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  servicePrices?: string;
  instructions: string;
}

export interface PaymentRecordDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  customerName: string;
  amount: number;
  currency: string;
  reference: string;
  evidenceNote?: string;
  status: 'pending_verification' | 'verified' | 'rejected';
}

export interface AssistantMessageDoc {
  id: string;
  createdAt?: unknown;
  ownerId: string;
  workspaceId: string;
  role: 'owner' | 'visara';
  content: string;
  attachmentDataUrl?: string;
  agentUsed?: string;
  taskId?: string;
  inputMode: 'voice' | 'text' | 'live';
}

export interface ActivityLogDoc {
  id: string;
  createdAt?: unknown;
  ownerId: string;
  workspaceId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
}

export interface IntegrationAccountDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  provider: 'whatsapp_business' | 'gmail' | 'facebook_page' | 'instagram_pro' | 'google_places';
  accountLabel: string;
  externalIdentifier?: string;
  isEnabled: boolean;
}

export interface ServerIntegrationStatus {
  gemini: { connected: boolean; label: string };
  googlePlaces: { connected: boolean; label: string };
  whatsappCloud: { connected: boolean; label: string };
  metaGraph: { connected: boolean; label: string };
  ownerAllowlist: string | null;
}

export interface OrchestratorPlan {
  spokenReply: string;
  agentName: AgentName;
  taskDescription: string;
  actionType:
    | 'none'
    | 'lead_discovery'
    | 'draft_email'
    | 'send_email'
    | 'whatsapp_reply'
    | 'social_post'
    | 'schedule_followup'
    | 'prepare_payment_instructions'
    | 'research_summary'
    | 'create_task';
  requiresApproval: boolean;
  actionSummary: string;
  searchQuery?: string;
  targetRecipient?: string;
  draftSubject?: string;
  draftBody?: string;
  platform?: string;
  dueInHours?: number;
}
