import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  ContactState,
  DeadlockDrilldownKey,
  FilterState,
  LeadRecord,
} from '../types/lead';
import { parseCallLogEntries } from '../utils/csvParser';
import { formatINRCompact, formatShortDate } from '../utils/analytics';

interface LeadExplorerViewProps {
  leads: LeadRecord[];
  filters: FilterState;
  availableDispositions: string[];
  availableStatuses: string[];
  onUpdateFilters: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
}

type SortKey =
  | 'dateOfEnquiry'
  | 'contactName'
  | 'project'
  | 'vendor'
  | 'dispositionLabel'
  | 'callAttempts'
  | 'ageDays';

const PAGE_SIZE = 30;

const DEADLOCK_OPTIONS: { value: DeadlockDrilldownKey; label: string }[] = [
  { value: 'all', label: 'All Deadlock States' },
  { value: 'unreachable_dialer_burn', label: '01. Unreachable & Dialer Burn' },
  { value: 'not_enquired_leakage', label: '02. Not Enquired & Junk Leakage' },
  { value: 'stale_open_queue', label: '03. Open-Attempted Queue' },
  { value: 'post_discussion_ghosting', label: '04. Post-Discussion & Mismatch' },
  { value: 'visit_to_booking_cliff', label: '05. Visit → Booking Cliff' },
];

export const LeadExplorerView: React.FC<LeadExplorerViewProps> = ({
  leads,
  filters,
  availableDispositions,
  availableStatuses,
  onUpdateFilters,
  onResetFilters,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('dateOfEnquiry');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);

  const sortedLeads = useMemo(() => {
    const copy = [...leads];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av || '').localeCompare(String(bv || ''));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [leads, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedLeads.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageLeads = sortedLeads.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'callAttempts' || key === 'ageDays' || key === 'dateOfEnquiry' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-slate-900" />
    ) : (
      <ArrowDown className="w-3 h-3 text-slate-900" />
    );
  };

  const selectedCallLogs = useMemo(() => {
    if (!selectedLead) return [];
    return parseCallLogEntries(selectedLead.rawComments);
  }, [selectedLead]);

  return (
    <div className="space-y-4">
      {/* Explorer Local Controls */}
      <section className="surface-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => {
                onUpdateFilters({ searchQuery: e.target.value });
                setPage(1);
              }}
              placeholder="Search Enquiry ID, contact name, project, agent, or disposition..."
              className="w-full h-9 pl-9 pr-8 text-xs bg-slate-50/80 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 transition-all"
            />
            {filters.searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  onUpdateFilters({ searchQuery: '' });
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Contact state filter"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg h-9"
          >
            {(
              [
                { val: 'all', label: 'All' },
                { val: 'Contacted', label: 'Contacted' },
                { val: 'Not Contacted', label: 'Not Contacted' },
              ] as { val: 'all' | ContactState; label: string }[]
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => {
                  onUpdateFilters({ contactFilter: opt.val });
                  setPage(1);
                }}
                className={`px-3 h-7 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                  filters.contactFilter === opt.val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative inline-flex items-center max-w-[190px]">
            <select
              aria-label="Filter by enquiry status"
              value={filters.enquiryStatusFilter}
              onChange={(e) => {
                onUpdateFilters({ enquiryStatusFilter: e.target.value });
                setPage(1);
              }}
              className={`appearance-none h-9 pl-3 pr-8 text-xs font-medium rounded-lg border transition-colors cursor-pointer w-full truncate focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 ${
                filters.enquiryStatusFilter !== 'All'
                  ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <option value="All">All Enquiry Statuses</option>
              {availableStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="relative inline-flex items-center max-w-[200px]">
            <select
              aria-label="Filter by call disposition"
              value={filters.dispositionFilter}
              onChange={(e) => {
                onUpdateFilters({ dispositionFilter: e.target.value });
                setPage(1);
              }}
              className={`appearance-none h-9 pl-3 pr-8 text-xs font-medium rounded-lg border transition-colors cursor-pointer w-full truncate focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 ${
                filters.dispositionFilter !== 'All'
                  ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <option value="All">All Dispositions</option>
              {availableDispositions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="relative inline-flex items-center max-w-[230px]">
            <select
              aria-label="Filter by deadlock diagnostic"
              value={filters.deadlockKey}
              onChange={(e) => {
                onUpdateFilters({
                  deadlockKey: e.target.value as DeadlockDrilldownKey,
                });
                setPage(1);
              }}
              className={`appearance-none h-9 pl-3 pr-8 text-xs font-medium rounded-lg border transition-colors cursor-pointer w-full truncate focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 ${
                filters.deadlockKey !== 'all'
                  ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              {DEADLOCK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </section>

      {/* High-Density Data Grid */}
      <section className="surface-card overflow-hidden">
        {sortedLeads.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">
              No leads match the current filters
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search terms or clear active dimension filters to view matching enquiries.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 pl-4 pr-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('dateOfEnquiry')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Date {renderSortIcon('dateOfEnquiry')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Enquiry ID</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('contactName')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Contact {renderSortIcon('contactName')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('project')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Project {renderSortIcon('project')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('vendor')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Vendor {renderSortIcon('vendor')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Contact State</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('dispositionLabel')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Call Disposition {renderSortIcon('dispositionLabel')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Sales Agent</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('callAttempts')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                      >
                        Dials {renderSortIcon('callAttempts')}
                      </button>
                    </th>
                    <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('ageDays')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                      >
                        Age {renderSortIcon('ageDays')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pageLeads.map((lead) => (
                    <tr
                      key={`${lead.id}-${lead.dateOfEnquiry}`}
                      onClick={() => setSelectedLead(lead)}
                      className="h-11 cursor-pointer hover:bg-blue-50/40 transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {lead.dateOfEnquiryRaw || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {lead.id}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 max-w-[160px] truncate">
                        {lead.contactName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 max-w-[180px] truncate">
                        {lead.project}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {lead.vendor}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                        <span
                          className={
                            lead.contactState === 'Contacted'
                              ? 'text-blue-600'
                              : 'text-rose-600'
                          }
                        >
                          {lead.contactState}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-900 max-w-[190px] truncate">
                        {lead.dispositionLabel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[130px] truncate">
                        {lead.assignedAgent || 'Unassigned'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {lead.callAttempts}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {lead.ageDays}d
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Showing {((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}–
                {Math.min(safePage * PAGE_SIZE, sortedLeads.length).toLocaleString()} of{' '}
                {sortedLeads.length.toLocaleString()} leads · Click any row to inspect call logs
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="font-mono tabular-nums px-2">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Slide-Over Lead Detail & Call Log Drawer */}
      {selectedLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Lead details for ${selectedLead.contactName}`}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
          onClick={() => setSelectedLead(null)}
        >
          <div
            className="w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/60 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-mono tabular-nums text-slate-500">
                  {selectedLead.id} · {formatShortDate(selectedLead.dateOfEnquiry)} ·{' '}
                  {selectedLead.city}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900 truncate">
                  {selectedLead.contactName}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close lead details"
                onClick={() => setSelectedLead(null)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Summary Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs pb-5 border-b border-slate-100">
                <div>
                  <p className="text-slate-500">Contact State</p>
                  <p
                    className={`mt-1 font-semibold ${
                      selectedLead.contactState === 'Contacted'
                        ? 'text-blue-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {selectedLead.contactState}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Call Disposition</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedLead.dispositionLabel}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Enquiry Status</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.enquiryStatus}
                    {selectedLead.bookingFlag ? ' · Booking Done' : ''}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Lost Reason</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.lostReason || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Project</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.project}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Vendor / Media Sub Type</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.vendor} · {selectedLead.mediaSubType}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Assigned Sales Agent</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.assignedAgent || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Follow-Up Scheduled</p>
                  <p className="mt-1 font-mono tabular-nums text-slate-900">
                    {selectedLead.followUpDateTime || 'Not scheduled'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Budget / Location Check</p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedLead.budget || 'Not captured'} ·{' '}
                    {selectedLead.locationCheck || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Logged Dial Attempts &amp; Age</p>
                  <p className="mt-1 font-mono tabular-nums text-slate-900">
                    {selectedLead.callAttempts} attempts · {selectedLead.ageDays} days old
                  </p>
                </div>
              </div>

              {/* Matched MIS Offer / Booking Details */}
              {selectedLead.misDeals.length > 0 && (
                <div className="pb-5 border-b border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Linked MIS Booking &amp; Revenue ({selectedLead.misDeals.length}{' '}
                      {selectedLead.misDeals.length === 1 ? 'offer' : 'offers'})
                    </h3>
                    <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
                      {formatINRCompact(selectedLead.misTotalConsideration)}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {selectedLead.misDeals.map((deal) => (
                      <div key={deal.offerNo} className="py-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-slate-900">
                            {deal.offerNo} · {deal.unitCategory}
                            {deal.unitNo ? ` (Unit ${deal.unitNo})` : ''}
                          </span>
                          <span
                            className={`font-semibold ${
                              deal.bookingStatus === 'Deal Approved'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            {deal.bookingStatus}
                          </span>
                        </div>
                        <p className="text-slate-600 font-mono tabular-nums">
                          Sales Value: {formatINRCompact(deal.salesConsideration)} · Booking Amt:{' '}
                          {formatINRCompact(deal.bookingAmount)} · Offer Date: {deal.offerDateRaw}
                        </p>
                        <p className="text-slate-500">
                          {deal.vertical}
                          {deal.channelPartner ? ` · CP: ${deal.channelPartner}` : ''} · Closing:{' '}
                          {deal.closingManager || 'Unassigned'} · KYC:{' '}
                          {deal.hasKycApproval ? deal.kycApprovedBy : 'Pending'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Parsed Call Log Timeline */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Call Log &amp; Disposition History ({selectedCallLogs.length} entries)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 mb-4">
                  Chronological dialer attempts and agent remarks parsed from Old Comments
                </p>

                {selectedCallLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No call logs or comments recorded for this enquiry.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {selectedCallLogs.map((entry, idx) => (
                      <div key={idx} className="py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span
                            className={`font-medium ${
                              entry.category === 'Conversation / Note'
                                ? 'text-blue-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {entry.category} · {entry.agent}
                          </span>
                          {entry.timestamp && (
                            <span className="font-mono tabular-nums">
                              {entry.timestamp}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-slate-800 leading-relaxed break-words">
                          {entry.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
