import React, { useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Shield,
  Smartphone,
  Sun,
  Moon,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type {
  ActivityLogDoc,
  BusinessProfileDoc,
  KnowledgeEntryDoc,
  PaymentProfileDoc,
  PaymentRecordDoc,
} from '../../types/visara';
import {
  createBusinessProfile,
  createKnowledgeEntry,
  createPaymentProfile,
  createPaymentRecord,
  deleteDocByPath,
  verifyPaymentRecord,
} from '../../services/firestoreService';

interface SettingsScreenProps {
  ownerId: string;
  ownerEmail: string;
  workspaceId: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => Promise<void>;
  businessProfiles: BusinessProfileDoc[];
  knowledgeEntries: KnowledgeEntryDoc[];
  paymentProfiles: PaymentProfileDoc[];
  paymentRecords: PaymentRecordDoc[];
  activityLogs: ActivityLogDoc[];
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  ownerId,
  ownerEmail,
  workspaceId,
  theme,
  onToggleTheme,
  onSignOut,
  businessProfiles,
  knowledgeEntries,
  paymentProfiles,
  paymentRecords,
  activityLogs,
  onLog,
}) => {
  const [activeTab, setActiveTab] = useState<'knowledge' | 'payments' | 'security' | 'mobile'>(
    'knowledge'
  );

  // Business profile & KB state
  const [bizName, setBizName] = useState('');
  const [bizIndustry, setBizIndustry] = useState('');
  const [kbCategory, setKbCategory] = useState<KnowledgeEntryDoc['category']>('company');
  const [kbTitle, setKbTitle] = useState('');
  const [kbContent, setKbContent] = useState('');

  // Payment profile & verification state
  const [payBiz, setPayBiz] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [servicePrices, setServicePrices] = useState('');
  const [payInstructions, setPayInstructions] = useState('');

  const [custName, setCustName] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payCurrency, setPayCurrency] = useState('USD');
  const [payRef, setPayRef] = useState('');
  const [payEvidence, setPayEvidence] = useState('');

  const handleAddBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName.trim()) return;
    await createBusinessProfile({
      ownerId,
      workspaceId,
      name: bizName.trim(),
      industry: bizIndustry.trim(),
    });
    setBizName('');
    setBizIndustry('');
  };

  const handleAddKb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbTitle.trim() || !kbContent.trim()) return;
    await createKnowledgeEntry({
      ownerId,
      workspaceId,
      category: kbCategory,
      title: kbTitle.trim(),
      content: kbContent.trim(),
    });
    setKbTitle('');
    setKbContent('');
  };

  const handleAddPaymentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payBiz.trim() || !bankName.trim() || !accountNumber.trim() || !accountName.trim()) return;
    const id = await createPaymentProfile({
      ownerId,
      workspaceId,
      businessName: payBiz.trim(),
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      accountName: accountName.trim(),
      servicePrices: servicePrices.trim(),
      instructions: payInstructions.trim() || 'Transfer to the verified account above and share receipt.',
    });
    await onLog('PAYMENT_PROFILE_ADDED', 'paymentProfile', id, `Configured bank profile for ${payBiz.trim()}`);
    setPayBiz('');
    setBankName('');
    setAccountNumber('');
    setAccountName('');
    setServicePrices('');
    setPayInstructions('');
  };

  const handleAddPaymentRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !payAmount || !payRef.trim()) return;
    await createPaymentRecord({
      ownerId,
      workspaceId,
      customerName: custName.trim(),
      amount: Number(payAmount),
      currency: payCurrency.trim() || 'USD',
      reference: payRef.trim(),
      evidenceNote: payEvidence.trim(),
      status: 'pending_verification',
    });
    setCustName('');
    setPayAmount('');
    setPayRef('');
    setPayEvidence('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
            Settings, Knowledge Base &amp; Payments
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Owner: {ownerEmail} · VISIBYL TECHNOLOGIES
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleTheme}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1730] text-xs font-semibold inline-flex items-center gap-2"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Navy Theme'}</span>
          </button>
          <button
            onClick={onSignOut}
            className="min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1730] rounded-xl w-fit border border-slate-200 dark:border-slate-800">
        {[
          { id: 'knowledge', label: 'Knowledge Base', icon: <BookOpen className="w-3.5 h-3.5" /> },
          { id: 'payments', label: 'Payment Operations', icon: <CreditCard className="w-3.5 h-3.5" /> },
          { id: 'security', label: 'Security & Audit Logs', icon: <Shield className="w-3.5 h-3.5" /> },
          { id: 'mobile', label: 'Expo Native & EAS Builds', icon: <Smartphone className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'knowledge' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleAddBusiness}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3"
            >
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Business Profiles ({businessProfiles.length})
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Business Name"
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
                />
                <input
                  type="text"
                  value={bizIndustry}
                  onChange={(e) => setBizIndustry(e.target.value)}
                  placeholder="Industry"
                  className="w-28 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
              {businessProfiles.map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {b.name} {b.industry ? `· ${b.industry}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteDocByPath('businessProfiles', b.id)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </form>

            <form
              onSubmit={handleAddKb}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3"
            >
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Add Knowledge Base Entry
              </h2>
              <select
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value as KnowledgeEntryDoc['category'])}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs font-semibold"
              >
                <option value="company">Company Information</option>
                <option value="services">Services</option>
                <option value="pricing">Pricing</option>
                <option value="faq">FAQs</option>
                <option value="sales_script">Sales Scripts</option>
                <option value="product">Product Info</option>
                <option value="policy">Customer Service Policy</option>
                <option value="website">Website Link</option>
              </select>
              <input
                type="text"
                required
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder="Entry Title"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
              />
              <textarea
                rows={4}
                required
                value={kbContent}
                onChange={(e) => setKbContent(e.target.value)}
                placeholder="Details VISARA agents will reference when speaking to you or customers..."
                className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Save Knowledge Entry</span>
              </button>
            </form>
          </div>

          <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
              Active AI Knowledge Context ({knowledgeEntries.length})
            </h2>
            {knowledgeEntries.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No knowledge entries yet. Add your company details, services, pricing, and policies.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {knowledgeEntries.map((entry) => (
                  <div key={entry.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {entry.title}
                      </span>
                      <button
                        onClick={() => deleteDocByPath('knowledgeBase', entry.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-blue-600 dark:text-sky-400 font-semibold">
                      {entry.category.replace('_', ' ')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      {entry.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddPaymentProfile}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
              Verified Bank &amp; Payment Instructions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              VISARA strictly retrieves only your configured bank details and never fabricates account numbers.
            </p>
            <input
              type="text"
              required
              value={payBiz}
              onChange={(e) => setPayBiz(e.target.value)}
              placeholder="Business Name"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Bank Name"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Account Number"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm font-mono-num"
            />
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Account Holder Name"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <input
              type="text"
              value={servicePrices}
              onChange={(e) => setServicePrices(e.target.value)}
              placeholder="Service Pricing Summary"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <textarea
              rows={3}
              required
              value={payInstructions}
              onChange={(e) => setPayInstructions(e.target.value)}
              placeholder="Customer payment instructions..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[42px] rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              Save Payment Profile
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Configured Payment Accounts ({paymentProfiles.length})
              </h2>
              {paymentProfiles.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] flex items-start justify-between gap-3"
                >
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {p.businessName} · {p.bankName}
                    </p>
                    <p className="font-mono-num text-blue-600 dark:text-sky-400 font-semibold">
                      {p.accountNumber} · {p.accountName}
                    </p>
                    {p.servicePrices && <p className="text-slate-600 dark:text-slate-300">{p.servicePrices}</p>}
                    <p className="text-slate-500 dark:text-slate-400">{p.instructions}</p>
                  </div>
                  <button
                    onClick={() => deleteDocByPath('paymentProfiles', p.id)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                Payment Evidence &amp; Verification Queue
              </h2>
              <form onSubmit={handleAddPaymentRecord} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Customer"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Amount"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs font-mono-num"
                />
                <input
                  type="text"
                  value={payCurrency}
                  onChange={(e) => setPayCurrency(e.target.value)}
                  placeholder="Currency"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
                />
                <input
                  type="text"
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Receipt / Ref #"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                >
                  Log Evidence
                </button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {paymentRecords.map((rec) => (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {rec.customerName} · <span className="font-mono-num">{rec.currency} {rec.amount.toLocaleString()}</span>
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono-num">
                        Ref: {rec.reference} · Status: {rec.status.replace('_', ' ')}
                      </p>
                    </div>
                    {rec.status === 'pending_verification' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => verifyPaymentRecord(rec.id, 'verified')}
                          className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                        <button
                          onClick={() => verifyPaymentRecord(rec.id, 'rejected')}
                          className="min-h-[34px] px-2.5 rounded-lg border border-rose-200 text-rose-600 font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Immutable Security &amp; Activity Audit Logs ({activityLogs.length})
          </h2>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No audit logs recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activityLogs.slice(0, 25).map((log) => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono-num font-semibold text-blue-600 dark:text-sky-400">
                      {log.action}
                    </span>{' '}
                    <span className="text-slate-800 dark:text-slate-200">{log.details}</span>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400 font-mono-num">
                    {log.actorEmail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'mobile' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0B1B3A] dark:text-white">
            React Native + Expo + EAS Mobile Build Architecture
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The native cross-platform mobile codebase for Android (APK &amp; AAB) and iOS (IPA &amp; TestFlight) along with Firebase Cloud Functions lives in the <code className="font-mono-num text-blue-600 dark:text-sky-400">visara-mobile/</code> directory of this repository.
          </p>
          <div className="rounded-xl bg-slate-950 text-slate-100 p-4 text-xs font-mono-num space-y-2 overflow-x-auto">
            <p># 1. Install Expo &amp; EAS CLI globally</p>
            <p>npm install -g eas-cli</p>
            <p className="pt-2"># 2. Install mobile dependencies &amp; configure EAS</p>
            <p>cd visara-mobile &amp;&amp; npm install &amp;&amp; eas login &amp;&amp; eas build:configure</p>
            <p className="pt-2"># 3. Build Android APK (internal testing) &amp; AAB (Play Store)</p>
            <p>eas build --platform android --profile preview</p>
            <p>eas build --platform android --profile production</p>
            <p className="pt-2"># 4. Build iOS IPA &amp; Submit to TestFlight</p>
            <p>eas build --platform ios --profile production</p>
            <p>eas submit --platform ios --latest</p>
            <p className="pt-2"># 5. Deploy Persistent Firebase Cloud Functions (runs when phone is off)</p>
            <p>cd visara-mobile/functions &amp;&amp; npm install &amp;&amp; firebase deploy --only functions</p>
          </div>
        </section>
      )}
    </div>
  );
};
