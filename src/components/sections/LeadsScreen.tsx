import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Download,
  Plus,
  ExternalLink,
  Ban,
  AlertCircle,
} from 'lucide-react';
import type { LeadDoc, ServerIntegrationStatus } from '../../types/visara';
import {
  createLeadRecord,
  updateLeadRecord,
} from '../../services/firestoreService';

interface LeadsScreenProps {
  ownerId: string;
  workspaceId: string;
  leads: LeadDoc[];
  integrations: ServerIntegrationStatus | null;
  onLog: (action: string, targetType: string, targetId: string, details: string) => Promise<void>;
}

export const LeadsScreen: React.FC<LeadsScreenProps> = ({
  ownerId,
  workspaceId,
  leads,
  integrations,
  onLog,
}) => {
  const [category, setCategory] = useState('electronics businesses');
  const [location, setLocation] = useState('Lagos');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [discoveredResults, setDiscoveredResults] = useState<
    Array<{
      placeId: string;
      businessName: string;
      category: string;
      address: string;
      phone: string;
      website: string;
      rating: number | null;
      googleMapsUri: string;
    }>
  >([]);

  const [statusFilter, setStatusFilter] = useState<'all' | LeadDoc['status']>('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualCategory, setManualCategory] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualLocation, setManualLocation] = useState('');

  const handlePlacesSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/places/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textQuery: `${category.trim()} in ${location.trim()}`,
          maxResultCount: 15,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error || 'Places search unavailable.');
        setDiscoveredResults([]);
      } else {
        setDiscoveredResults(data.leads || []);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Failed to search Places API.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveDiscoveredLead = async (item: (typeof discoveredResults)[number]) => {
    const id = await createLeadRecord({
      ownerId,
      workspaceId,
      placeId: item.placeId,
      businessName: item.businessName,
      category: item.category,
      location,
      address: item.address,
      phone: item.phone,
      website: item.website,
      googleMapsUri: item.googleMapsUri,
      rating: item.rating ?? undefined,
      status: 'new',
      notes: 'Imported from Google Places API (New). Requires consent before outreach.',
      optedOut: false,
      source: 'google_places',
    });
    await onLog('LEAD_SAVED', 'lead', id, `Saved lead ${item.businessName} from Google Places.`);
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const id = await createLeadRecord({
      ownerId,
      workspaceId,
      businessName: manualName.trim(),
      category: manualCategory.trim(),
      location: manualLocation.trim(),
      phone: manualPhone.trim(),
      status: 'new',
      notes: '',
      optedOut: false,
      source: 'manual',
    });
    await onLog('LEAD_CREATED', 'lead', id, `Added manual lead ${manualName.trim()}.`);
    setManualName('');
    setManualCategory('');
    setManualPhone('');
    setManualLocation('');
    setShowManualForm(false);
  };

  const handleExportCsv = () => {
    const authorized = leads.filter((l) => !l.optedOut);
    const headers = ['Business Name', 'Category', 'Location', 'Phone', 'Website', 'Status', 'Source'];
    const rows = authorized.map((l) =>
      [l.businessName, l.category || '', l.location || '', l.phone || '', l.website || '', l.status, l.source]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visara-authorized-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredLeads = leads.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return (
        l.businessName.toLowerCase().includes(q) ||
        (l.category || '').toLowerCase().includes(q) ||
        (l.location || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
            Leads &amp; Google Places Discovery
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Compliant business discovery via official Google Places API (New) · No scraping or unsolicited auto-blasts
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowManualForm((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1730] text-sm font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Lead</span>
          </button>
          <button
            onClick={handleExportCsv}
            disabled={leads.length === 0}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1B3A] dark:bg-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Places Search Form */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
            Google Places Business Search
          </h2>
          <span
            className={`text-xs font-semibold ${
              integrations?.googlePlaces.connected
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {integrations?.googlePlaces.connected ? 'Places API Ready' : 'API Key Not Configured'}
          </span>
        </div>

        <form onSubmit={handlePlacesSearch} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Business category (e.g. electronics businesses)"
            className="sm:col-span-5 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City or location (e.g. Lagos)"
            className="sm:col-span-4 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={searching}
            className="sm:col-span-3 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? 'Searching...' : 'Search Places'}</span>
          </button>
        </form>

        {searchError && (
          <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{searchError}</span>
          </div>
        )}

        {discoveredResults.length > 0 && (
          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Permitted Google Places Results ({discoveredResults.length})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {discoveredResults.map((item) => (
                <div
                  key={item.placeId || item.businessName}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.businessName}
                      </h3>
                      {item.rating !== null && (
                        <span className="text-xs font-mono-num text-amber-600 dark:text-amber-400">
                          {item.rating.toFixed(1)} ★
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.category} · {item.address}
                    </p>
                    {item.phone && (
                      <p className="text-xs font-mono-num text-slate-600 dark:text-slate-300">
                        {item.phone}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {item.googleMapsUri ? (
                      <a
                        href={item.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 dark:text-sky-400 inline-flex items-center gap-1 hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>View on Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      onClick={() => handleSaveDiscoveredLead(item)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      Save Lead
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Manual Lead Form */}
      {showManualForm && (
        <form
          onSubmit={handleManualCreate}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="Business Name"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={manualCategory}
            onChange={(e) => setManualCategory(e.target.value)}
            placeholder="Category"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <input
            type="text"
            value={manualLocation}
            onChange={(e) => setManualLocation(e.target.value)}
            placeholder="Location"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              placeholder="Phone"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Saved Lead Pipeline */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#071124] rounded-xl">
            {(['all', 'new', 'qualified', 'contacted', 'converted', 'opted_out'] as const).map(
              (st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'All Leads' : st.replace('_', ' ')}
                </button>
              )
            )}
          </div>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter saved leads..."
            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] text-xs w-full sm:w-64"
          />
        </div>

        {filteredLeads.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No leads match the current filter. Search Google Places above or add a lead manually.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredLeads.map((lead) => (
              <div
                key={lead.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {lead.businessName}
                    </h3>
                    {lead.optedOut && (
                      <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        Opted Out
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[lead.category, lead.location, lead.phone, lead.source].filter(Boolean).join(' · ')}
                  </p>
                  {lead.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{lead.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={lead.status}
                    onChange={(e) =>
                      updateLeadRecord(lead.id, {
                        status: e.target.value as LeadDoc['status'],
                        optedOut: e.target.value === 'opted_out' ? true : lead.optedOut,
                      })
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="qualified">Qualified</option>
                    <option value="contacted">Contacted</option>
                    <option value="converted">Converted</option>
                    <option value="opted_out">Opted Out</option>
                  </select>
                  <button
                    onClick={() =>
                      updateLeadRecord(lead.id, {
                        optedOut: !lead.optedOut,
                        status: !lead.optedOut ? 'opted_out' : 'new',
                      })
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{lead.optedOut ? 'Restore' : 'Opt Out'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
