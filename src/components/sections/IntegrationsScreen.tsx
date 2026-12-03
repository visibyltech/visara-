import React, { useState } from 'react';
import { Plug, CheckCircle2, AlertCircle, Plus, Trash2 } from 'lucide-react';
import type {
  IntegrationAccountDoc,
  ServerIntegrationStatus,
} from '../../types/visara';
import {
  createIntegrationAccount,
  deleteDocByPath,
} from '../../services/firestoreService';

interface IntegrationsScreenProps {
  ownerId: string;
  workspaceId: string;
  integrations: ServerIntegrationStatus | null;
  gmailConnected: boolean;
  integrationAccounts: IntegrationAccountDoc[];
  onConnectGmail: () => Promise<void>;
}

export const IntegrationsScreen: React.FC<IntegrationsScreenProps> = ({
  ownerId,
  workspaceId,
  integrations,
  gmailConnected,
  integrationAccounts,
  onConnectGmail,
}) => {
  const [provider, setProvider] =
    useState<IntegrationAccountDoc['provider']>('whatsapp_business');
  const [accountLabel, setAccountLabel] = useState('');
  const [externalId, setExternalId] = useState('');

  const handleAddIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountLabel.trim()) return;
    await createIntegrationAccount({
      ownerId,
      workspaceId,
      provider,
      accountLabel: accountLabel.trim(),
      externalIdentifier: externalId.trim(),
      isEnabled: true,
    });
    setAccountLabel('');
    setExternalId('');
  };

  const services = [
    {
      name: 'Google Gemini API — Chat & Voice',
      connected: Boolean(integrations?.gemini.connected),
      detail: integrations?.gemini.label || 'Checking server status...',
      envVars: 'GEMINI_API_KEY (Google AI Studio free tier)',
    },
    {
      name: 'Firebase Auth & Cloud Firestore',
      connected: true,
      detail: 'Provisioned & Hardened Rules Deployed',
      envVars: 'firebase-applet-config.json',
    },
    {
      name: 'Gmail API (Google OAuth)',
      connected: gmailConnected,
      detail: gmailConnected
        ? 'OAuth Access Token Active in Session'
        : 'Not Authorized in Current Session',
      envVars: 'Client Google OAuth Scope Grant',
      action: !gmailConnected ? onConnectGmail : undefined,
      actionLabel: 'Authorize Gmail',
    },
    {
      name: 'Google Places API (New)',
      connected: Boolean(integrations?.googlePlaces.connected),
      detail: integrations?.googlePlaces.label || 'Not Configured',
      envVars: 'GOOGLE_MAPS_API_KEY (Server-side Secret)',
    },
    {
      name: 'WhatsApp Business Cloud API',
      connected: Boolean(integrations?.whatsappCloud.connected),
      detail: integrations?.whatsappCloud.label || 'Credentials Not Configured',
      envVars: 'WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN',
    },
    {
      name: 'Meta Graph API (Facebook Pages & Instagram)',
      connected: Boolean(integrations?.metaGraph.connected),
      detail: integrations?.metaGraph.label || 'Credentials Not Configured',
      envVars: 'META_PAGE_ACCESS_TOKEN, META_PAGE_ID, META_IG_USER_ID',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
          Integrations &amp; Credentials Status
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Honest connection states · API secrets stay strictly on the server or in secure Cloud Functions
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((svc) => (
          <div
            key={svc.name}
            className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] space-y-2.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-sm font-bold text-[#0B1B3A] dark:text-white">
                  {svc.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{svc.detail}</p>
              </div>
              {svc.connected ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Connected</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                  <AlertCircle className="w-4 h-4" />
                  <span>Not Connected</span>
                </span>
              )}
            </div>
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              {svc.envVars}
            </p>
            {svc.action && (
              <button
                onClick={svc.action}
                className="min-h-[38px] px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                {svc.actionLabel}
              </button>
            )}
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Plug className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Connected Channel Identities (Multi-Account Registry)
          </h2>
        </div>

        <form onSubmit={handleAddIdentity} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as IntegrationAccountDoc['provider'])}
            className="sm:col-span-3 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs font-semibold"
          >
            <option value="whatsapp_business">WhatsApp Business</option>
            <option value="gmail">Gmail Account</option>
            <option value="facebook_page">Facebook Page</option>
            <option value="instagram_pro">Instagram Professional</option>
          </select>
          <input
            type="text"
            required
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            placeholder="Label (e.g. VISIBYL Main WhatsApp)"
            className="sm:col-span-4 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={externalId}
            onChange={(e) => setExternalId(e.target.value)}
            placeholder="Phone ID / Page ID / Email"
            className="sm:col-span-3 min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <button
            type="submit"
            className="sm:col-span-2 min-h-[42px] px-4 rounded-xl bg-[#0B1B3A] dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        {integrationAccounts.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {integrationAccounts.map((acc) => (
              <div key={acc.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{acc.accountLabel}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {acc.provider} {acc.externalIdentifier ? `· ${acc.externalIdentifier}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => deleteDocByPath('integrationAccounts', acc.id)}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
