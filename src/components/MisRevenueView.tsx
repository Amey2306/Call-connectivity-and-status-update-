import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { MisAnalytics, MisDealRecord } from '../types/lead';
import {
  computeMisAnalytics,
  formatINRCompact,
  formatShortDate,
} from '../utils/analytics';
import { exportMisToCSV } from '../utils/csvParser';

interface MisRevenueViewProps {
  misDeals: MisDealRecord[];
  misAnalytics: MisAnalytics;
  initialFocusFilter?: MisQuickFilter;
  onSelectProject: (project: string) => void;
  onInspectLeadId: (enqId: string) => void;
}

export type MisQuickFilter =
  | 'all'
  | 'pending'
  | 'missing_kyc'
  | 'matched'
  | 'unsynced'
  | 'nri';

interface SourceBreakdownNode {
  walkInSource: string;
  offers: number;
  approved: number;
  pending: number;
  missingKyc: number;
  salesConsideration: number;
  bookingAmount: number;
  avgTicket: number;
  matchedDigital: number;
  shareOfVerticalPct: number;
  requestSources: {
    requestSource: string;
    offers: number;
    approved: number;
    pending: number;
    missingKyc: number;
    salesConsideration: number;
    bookingAmount: number;
    matchedDigital: number;
    leadPlatforms: string[];
  }[];
}

const PAGE_SIZE = 20;

export const MisRevenueView: React.FC<MisRevenueViewProps> = ({
  misDeals,
  misAnalytics,
  initialFocusFilter = 'all',
  onSelectProject,
  onInspectLeadId,
}) => {
  const [selectedVertical, setSelectedVertical] = useState<string>('All');
  const [selectedWalkInSource, setSelectedWalkInSource] = useState<string>('All');
  const [selectedRequestSource, setSelectedRequestSource] = useState<string>('All');
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({
    Digital: true,
  });
  const [quickFilter, setQuickFilter] = useState<MisQuickFilter>(initialFocusFilter);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  React.useEffect(() => {
    setQuickFilter(initialFocusFilter);
    setPage(1);
  }, [initialFocusFilter]);

  // Reset source filters if vertical changes to one that doesn't contain them
  const handleSelectVertical = (vertical: string) => {
    setSelectedVertical(vertical);
    setSelectedWalkInSource('All');
    setSelectedRequestSource('All');
    setPage(1);
  };

  const handleSelectRegionDirectSource = (
    walkInSource: string,
    requestSource: string = 'All'
  ) => {
    if (
      selectedVertical === 'Region Direct' &&
      selectedWalkInSource === walkInSource &&
      selectedRequestSource === requestSource
    ) {
      // Toggle back to all Region Direct when clicking active selection
      setSelectedWalkInSource('All');
      setSelectedRequestSource('All');
    } else {
      setSelectedVertical('Region Direct');
      setSelectedWalkInSource(walkInSource);
      setSelectedRequestSource(requestSource);
    }
    setPage(1);
  };

  const resetVerticalScope = () => {
    setSelectedVertical('All');
    setSelectedWalkInSource('All');
    setSelectedRequestSource('All');
    setPage(1);
  };

  // All Region Direct deals (independent of sub-source selection so the drill-down table always shows all sibling sources)
  const regionDirectDeals = useMemo(
    () => misDeals.filter((d) => d.vertical === 'Region Direct'),
    [misDeals]
  );

  // Deals scoped by Vertical + Walk-in Source + Request Source (drives the top KPI strip + all charts + register)
  const scopedDeals = useMemo(() => {
    return misDeals.filter((d) => {
      if (selectedVertical !== 'All' && d.vertical !== selectedVertical) return false;
      if (
        selectedWalkInSource !== 'All' &&
        d.walkInSource !== selectedWalkInSource
      ) {
        return false;
      }
      if (
        selectedRequestSource !== 'All' &&
        d.requestSource !== selectedRequestSource
      ) {
        return false;
      }
      return true;
    });
  }, [misDeals, selectedVertical, selectedWalkInSource, selectedRequestSource]);

  const scopedAnalytics = useMemo(
    () => computeMisAnalytics(scopedDeals),
    [scopedDeals]
  );

  // Available walk-in sources & request sources for the active vertical filter bar
  const verticalWalkInSources = useMemo(() => {
    if (selectedVertical === 'All') return [];
    const verticalDeals = misDeals.filter((d) => d.vertical === selectedVertical);
    return computeMisAnalytics(verticalDeals).byWalkInSource;
  }, [misDeals, selectedVertical]);

  const activeSourceRequestOptions = useMemo(() => {
    if (selectedVertical === 'All') return [];
    const subset = misDeals.filter(
      (d) =>
        d.vertical === selectedVertical &&
        (selectedWalkInSource === 'All' || d.walkInSource === selectedWalkInSource)
    );
    return computeMisAnalytics(subset).byRequestSource;
  }, [misDeals, selectedVertical, selectedWalkInSource]);

  // Hierarchical Region Direct Source -> Request Source breakdown
  const regionDirectTree: SourceBreakdownNode[] = useMemo(() => {
    const totalRdCons = regionDirectDeals.reduce(
      (sum, d) => sum + d.salesConsideration,
      0
    );

    const walkMap = new Map<string, MisDealRecord[]>();
    for (const d of regionDirectDeals) {
      const key = d.walkInSource || 'Unspecified';
      const arr = walkMap.get(key) || [];
      arr.push(d);
      walkMap.set(key, arr);
    }

    return [...walkMap.entries()]
      .map(([walkInSource, deals]) => {
        const offers = deals.length;
        const approved = deals.filter((d) => d.bookingStatus === 'Deal Approved').length;
        const pending = offers - approved;
        const missingKyc = deals.filter((d) => !d.hasKycApproval).length;
        const salesConsideration = deals.reduce((s, d) => s + d.salesConsideration, 0);
        const bookingAmount = deals.reduce((s, d) => s + d.bookingAmount, 0);
        const matchedDigital = deals.filter((d) => d.matchedInLeadReport).length;

        const reqMap = new Map<string, MisDealRecord[]>();
        for (const d of deals) {
          const rk = d.requestSource || 'Unspecified';
          const arr = reqMap.get(rk) || [];
          arr.push(d);
          reqMap.set(rk, arr);
        }

        const requestSources = [...reqMap.entries()]
          .map(([requestSource, rDeals]) => {
            const platformCounts = new Map<string, number>();
            for (const rd of rDeals) {
              if (rd.matchedInLeadReport) {
                const label = rd.matchedLeadMediaSubType
                  ? `${rd.matchedLeadVendor} (${rd.matchedLeadMediaSubType})`
                  : rd.matchedLeadVendor;
                if (label) {
                  platformCounts.set(label, (platformCounts.get(label) || 0) + 1);
                }
              }
            }
            const leadPlatforms = [...platformCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([lbl, cnt]) => `${lbl} ×${cnt}`);

            const rOffers = rDeals.length;
            const rApproved = rDeals.filter(
              (d) => d.bookingStatus === 'Deal Approved'
            ).length;
            return {
              requestSource,
              offers: rOffers,
              approved: rApproved,
              pending: rOffers - rApproved,
              missingKyc: rDeals.filter((d) => !d.hasKycApproval).length,
              salesConsideration: rDeals.reduce((s, d) => s + d.salesConsideration, 0),
              bookingAmount: rDeals.reduce((s, d) => s + d.bookingAmount, 0),
              matchedDigital: rDeals.filter((d) => d.matchedInLeadReport).length,
              leadPlatforms,
            };
          })
          .sort((a, b) => b.salesConsideration - a.salesConsideration);

        return {
          walkInSource,
          offers,
          approved,
          pending,
          missingKyc,
          salesConsideration,
          bookingAmount,
          avgTicket: offers > 0 ? salesConsideration / offers : 0,
          matchedDigital,
          shareOfVerticalPct:
            totalRdCons > 0 ? (salesConsideration / totalRdCons) * 100 : 0,
          requestSources,
        };
      })
      .sort((a, b) => b.salesConsideration - a.salesConsideration);
  }, [regionDirectDeals]);

  const regionDirectTotals = useMemo(
    () => computeMisAnalytics(regionDirectDeals),
    [regionDirectDeals]
  );

  // Register deals = scopedDeals + quickFilter + search
  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedDeals.filter((d) => {
      if (quickFilter === 'pending' && d.bookingStatus !== 'Pending Approval') return false;
      if (quickFilter === 'missing_kyc' && d.hasKycApproval) return false;
      if (quickFilter === 'matched' && !d.matchedInLeadReport) return false;
      if (quickFilter === 'unsynced' && !d.unsyncedInLeadReport) return false;
      if (quickFilter === 'nri' && !d.isNRI) return false;
      if (q) {
        const hay = `${d.offerNo} ${d.enqId} ${d.customerName} ${d.project} ${d.channelPartner} ${d.closingManager} ${d.unitCategory} ${d.vertical} ${d.walkInSource} ${d.requestSource}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedDeals, quickFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredDeals.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageDeals = filteredDeals.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleExportMis = () => {
    if (filteredDeals.length === 0) return;
    const csv = exportMisToCSV(filteredDeals);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const scopeSlug =
      selectedVertical === 'All'
        ? 'all'
        : `${selectedVertical}-${selectedWalkInSource}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');
    a.download = `mis-deals-${scopeSlug}-${filteredDeals.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const maxUnitRev =
    scopedAnalytics.byUnitCategory.length > 0
      ? scopedAnalytics.byUnitCategory[0].salesConsideration
      : 1;

  const isVerticalFiltered =
    selectedVertical !== 'All' ||
    selectedWalkInSource !== 'All' ||
    selectedRequestSource !== 'All';

  const activeScopeBreadcrumb = [
    selectedVertical === 'All' ? 'All Verticals' : selectedVertical,
    selectedWalkInSource !== 'All' ? selectedWalkInSource : null,
    selectedRequestSource !== 'All' ? `Request: ${selectedRequestSource}` : null,
  ]
    .filter(Boolean)
    .join(' › ');

  return (
    <div className="space-y-6">
      {/* Vertical & Region Direct Source Drill-Down Controls (directly governs KPI strip & charts) */}
      <section
        aria-label="Vertical and Region Direct source drill-down"
        className="surface-card px-5 py-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Vertical Scope:
            </span>
            <div
              role="group"
              aria-label="Filter MIS metrics by vertical"
              className="flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
            >
              <button
                type="button"
                onClick={() => handleSelectVertical('All')}
                className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                  selectedVertical === 'All'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Verticals ({misAnalytics.totalOffers})
              </button>
              {misAnalytics.byVertical.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => handleSelectVertical(v.name)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                    selectedVertical === v.name
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {v.name} ({v.offers})
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500 font-mono tabular-nums">
              Scope: <strong className="text-slate-900 font-sans font-medium">{activeScopeBreadcrumb}</strong>
            </span>
            {isVerticalFiltered && (
              <button
                type="button"
                onClick={resetVerticalScope}
                className="text-blue-700 hover:text-blue-800 font-medium inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset scope
              </button>
            )}
          </div>
        </div>

        {/* Source-Level Drill-Down Bar when a Vertical is selected (especially Region Direct) */}
        {selectedVertical !== 'All' && verticalWalkInSources.length > 0 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {selectedVertical} Source:
              </span>
              <div
                role="group"
                aria-label="Filter by walk-in source"
                className="flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWalkInSource('All');
                    setSelectedRequestSource('All');
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                    selectedWalkInSource === 'All'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Sources ({verticalWalkInSources.reduce((s, x) => s + x.offers, 0)})
                </button>
                {verticalWalkInSources.map((src) => (
                  <button
                    key={src.name}
                    type="button"
                    onClick={() => {
                      setSelectedWalkInSource(src.name);
                      setSelectedRequestSource('All');
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                      selectedWalkInSource === src.name
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {src.name} ({src.offers})
                  </button>
                ))}
              </div>
            </div>

            {activeSourceRequestOptions.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  Request Channel:
                </span>
                <div
                  role="group"
                  aria-label="Filter by request source"
                  className="flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRequestSource('All');
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                      selectedRequestSource === 'All'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All
                  </button>
                  {activeSourceRequestOptions.map((req) => (
                    <button
                      key={req.name}
                      type="button"
                      onClick={() => {
                        setSelectedRequestSource(req.name);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                        selectedRequestSource === req.name
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {req.name} ({req.offers})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Executive MIS Financial & Approval KPI Strip (reflects active Vertical / Region Direct Source drill-down) */}
      <section
        aria-label="MIS bookings and revenue summary"
        className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 overflow-hidden"
      >
        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Total Sales Consideration
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatINRCompact(scopedAnalytics.totalSalesConsideration)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {scopedAnalytics.totalOffers.toLocaleString()} offers · Avg{' '}
            {formatINRCompact(scopedAnalytics.avgTicketSize)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuickFilter('pending');
            setPage(1);
          }}
          className="p-5 text-left border-b lg:border-b-0 lg:border-r border-slate-200/90 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">
            Deal Approved / Pending
          </p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-emerald-700 font-mono tabular-nums tracking-tight">
              {scopedAnalytics.approvedCount.toLocaleString()}
            </span>
            <span className="text-xs text-rose-700 font-mono tabular-nums font-medium">
              / {scopedAnalytics.pendingCount} pending
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatINRCompact(scopedAnalytics.pendingSalesConsideration)} awaiting approval
          </p>
        </button>

        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Booking Amount Collected
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-blue-700 font-mono tabular-nums tracking-tight">
            {formatINRCompact(scopedAnalytics.totalBookingAmount)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            Agreement value {formatINRCompact(scopedAnalytics.totalAgreementValue)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuickFilter('missing_kyc');
            setPage(1);
          }}
          className="p-5 text-left border-b lg:border-b-0 lg:border-r border-slate-200/90 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">
            Missing KYC Approval
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-amber-700 font-mono tabular-nums tracking-tight">
            {scopedAnalytics.missingKycCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {scopedAnalytics.approvedWithoutKycCount} approved without KYC sign-off
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setQuickFilter('matched');
            setPage(1);
          }}
          className="p-5 text-left sm:col-span-2 lg:col-span-1 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">
            Lead Report Attribution
          </p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
              {scopedAnalytics.matchedInLeadReportCount}
            </span>
            <span className="text-xs text-amber-700 font-mono tabular-nums font-medium">
              ({scopedAnalytics.unsyncedInLeadReportCount} un-synced)
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatINRCompact(scopedAnalytics.matchedSalesConsideration)} matched via ENQ ID
          </p>
        </button>
      </section>

      {/* Dedicated Region Direct Source-Level Drill-Down Matrix */}
      {regionDirectDeals.length > 0 && (
        <section
          aria-label="Region Direct source-level drill-down"
          className="surface-card overflow-hidden"
        >
          <div className="p-6 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Region Direct Vertical · Source-Level Drill-Down
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Walk-in Source &amp; Request Channel breakdown across all{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {regionDirectTotals.totalOffers}
                </span>{' '}
                Region Direct offers ({formatINRCompact(regionDirectTotals.totalSalesConsideration)}). Click any source or sub-channel row to filter the KPI strip &amp; register above.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              <span>
                Approved:{' '}
                <strong className="text-emerald-700">
                  {regionDirectTotals.approvedCount}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Pending:{' '}
                <strong className="text-red-700">
                  {regionDirectTotals.pendingCount}
                </strong>
              </span>
              <span className="text-slate-300">·</span>
              <span>
                Lead Matched:{' '}
                <strong className="text-blue-700">
                  {regionDirectTotals.matchedInLeadReportCount}
                </strong>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-6 pr-3 min-w-[240px]">
                    Region Direct Source / Request Channel
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Offers</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Approved</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Pending</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Missing KYC</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Booking Amt</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Sales Consideration</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Share</th>
                  <th className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                    Lead Matched / Platform
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {regionDirectTree.map((node) => {
                  const hasChildren = node.requestSources.length > 1;
                  const isExpanded = Boolean(expandedSources[node.walkInSource]);
                  const isSourceActive =
                    selectedVertical === 'Region Direct' &&
                    selectedWalkInSource === node.walkInSource &&
                    selectedRequestSource === 'All';

                  return (
                    <React.Fragment key={node.walkInSource}>
                      <tr
                        className={`transition-colors ${
                          isSourceActive
                            ? 'bg-blue-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pl-6 pr-3 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            {hasChildren ? (
                              <button
                                type="button"
                                aria-label={
                                  isExpanded
                                    ? `Collapse ${node.walkInSource} channels`
                                    : `Expand ${node.walkInSource} channels`
                                }
                                onClick={() =>
                                  setExpandedSources((prev) => ({
                                    ...prev,
                                    [node.walkInSource]: !prev[node.walkInSource],
                                  }))
                                }
                                className="p-0.5 text-slate-400 hover:text-slate-700"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="w-4 inline-block" />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectRegionDirectSource(node.walkInSource, 'All')
                              }
                              className={`text-left hover:text-blue-700 transition-colors ${
                                isSourceActive ? 'text-blue-700 font-semibold' : ''
                              }`}
                            >
                              {node.walkInSource}
                            </button>
                            {hasChildren && (
                              <span className="text-[11px] text-slate-400 font-normal">
                                ({node.requestSources.length} channels)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                          {node.offers}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                          {node.approved}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span className={node.pending > 0 ? 'text-red-700 font-medium' : 'text-slate-400'}>
                            {node.pending > 0 ? node.pending : '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span className={node.missingKyc > 0 ? 'text-amber-700 font-medium' : 'text-slate-400'}>
                            {node.missingKyc > 0 ? node.missingKyc : '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700">
                          {formatINRCompact(node.bookingAmount)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatINRCompact(node.salesConsideration)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                          {node.shareOfVerticalPct.toFixed(1)}%
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-slate-700">
                          {node.matchedDigital > 0 ? (
                            <span className="text-blue-700 font-medium">
                              {node.matchedDigital} matched
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Nested Request Source sub-rows */}
                      {hasChildren &&
                        isExpanded &&
                        node.requestSources.map((sub) => {
                          const isSubActive =
                            selectedVertical === 'Region Direct' &&
                            selectedWalkInSource === node.walkInSource &&
                            selectedRequestSource === sub.requestSource;
                          const subShare =
                            regionDirectTotals.totalSalesConsideration > 0
                              ? (sub.salesConsideration /
                                  regionDirectTotals.totalSalesConsideration) *
                                100
                              : 0;

                          return (
                            <tr
                              key={`${node.walkInSource}-${sub.requestSource}`}
                              onClick={() =>
                                handleSelectRegionDirectSource(
                                  node.walkInSource,
                                  sub.requestSource
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSubActive
                                  ? 'bg-blue-50/80'
                                  : 'bg-slate-50/40 hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 pl-14 pr-3 text-slate-700">
                                <span className="text-slate-400 mr-1.5">↳</span>
                                <span
                                  className={
                                    isSubActive
                                      ? 'font-semibold text-blue-700'
                                      : 'font-medium text-slate-700'
                                  }
                                >
                                  Request: {sub.requestSource}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {sub.offers}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                                {sub.approved}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                <span className={sub.pending > 0 ? 'text-red-700' : 'text-slate-400'}>
                                  {sub.pending > 0 ? sub.pending : '—'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                <span className={sub.missingKyc > 0 ? 'text-amber-700' : 'text-slate-400'}>
                                  {sub.missingKyc > 0 ? sub.missingKyc : '—'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {formatINRCompact(sub.bookingAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                                {formatINRCompact(sub.salesConsideration)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">
                                {subShare.toFixed(1)}%
                              </td>
                              <td
                                className="py-2.5 pl-3 pr-6 text-right text-[11px] text-slate-600 max-w-[220px] truncate"
                                title={sub.leadPlatforms.join(', ')}
                              >
                                {sub.leadPlatforms.length > 0
                                  ? sub.leadPlatforms.join(', ')
                                  : sub.matchedDigital > 0
                                  ? `${sub.matchedDigital} matched`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <td className="py-3 pl-6 pr-3">
                    <button
                      type="button"
                      onClick={() => handleSelectVertical('Region Direct')}
                      className="hover:text-blue-700 transition-colors"
                    >
                      Region Direct Total ({regionDirectTree.length} sources)
                    </button>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {regionDirectTotals.totalOffers}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {regionDirectTotals.approvedCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-red-700">
                    {regionDirectTotals.pendingCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                    {regionDirectTotals.missingKycCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700">
                    {formatINRCompact(regionDirectTotals.totalBookingAmount)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatINRCompact(regionDirectTotals.totalSalesConsideration)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    100.0%
                  </td>
                  <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-blue-700">
                    {regionDirectTotals.matchedInLeadReportCount} matched
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Row 2: Vertical Attribution & Reconciliation + Monthly Velocity & Unit Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 surface-card p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Channel Vertical Revenue Split &amp; Lead Reconciliation
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Click any vertical row to scope the entire MIS dashboard (Region Direct includes source-level drill-down)
            </p>

            {/* Proportional Vertical Bar */}
            <div className="mt-5 h-4 w-full bg-slate-100 rounded-sm overflow-hidden flex">
              {misAnalytics.byVertical.map((v, idx) => {
                const pct =
                  misAnalytics.totalSalesConsideration > 0
                    ? (v.salesConsideration / misAnalytics.totalSalesConsideration) * 100
                    : 0;
                const colors = ['bg-slate-900', 'bg-blue-700', 'bg-emerald-600', 'bg-slate-400'];
                return (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => handleSelectVertical(v.name)}
                    title={`${v.name}: ${formatINRCompact(v.salesConsideration)} (${pct.toFixed(1)}%)`}
                    className={`h-full ${colors[idx % colors.length]} hover:opacity-90 transition-opacity`}
                    style={{ width: `${pct}%` }}
                  />
                );
              })}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-2 pr-3">Vertical</th>
                    <th className="py-2 px-2 text-right">Offers</th>
                    <th className="py-2 px-2 text-right">Pending</th>
                    <th className="py-2 px-2 text-right">Revenue</th>
                    <th className="py-2 pl-2 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {misAnalytics.byVertical.map((v, idx) => {
                    const share =
                      misAnalytics.totalSalesConsideration > 0
                        ? (v.salesConsideration / misAnalytics.totalSalesConsideration) * 100
                        : 0;
                    const dotColors = ['bg-slate-900', 'bg-blue-700', 'bg-emerald-600', 'bg-slate-400'];
                    const active = selectedVertical === v.name;
                    return (
                      <tr
                        key={v.name}
                        onClick={() =>
                          handleSelectVertical(active ? 'All' : v.name)
                        }
                        className={`h-10 cursor-pointer transition-colors ${
                          active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2 pr-3 font-medium text-slate-900">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-xs shrink-0 ${
                                dotColors[idx % dotColors.length]
                              }`}
                            />
                            <span className={active ? 'text-blue-700 font-semibold' : ''}>
                              {v.name}
                            </span>
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
                          {v.offers.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-red-700">
                          {v.pending > 0 ? v.pending : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatINRCompact(v.salesConsideration)}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums text-slate-600">
                          {share.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cross-File Reconciliation Summary */}
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Weekly Lead Report ↔ MIS Join Summary
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {formatShortDate(scopedAnalytics.minDate)} – {formatShortDate(scopedAnalytics.maxDate)}
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Within <strong className="text-slate-900">{activeScopeBreadcrumb}</strong>,{' '}
              <strong className="font-mono text-slate-900">
                {scopedAnalytics.matchedInLeadReportCount}
              </strong>{' '}
              MIS offers ({formatINRCompact(scopedAnalytics.matchedSalesConsideration)}) match an{' '}
              <span className="font-mono">Enquiry ID</span> in the Weekly Lead Report, including{' '}
              <strong className="font-mono text-amber-700">
                {scopedAnalytics.unsyncedInLeadReportCount} Deal-Approved closures
              </strong>{' '}
              whose Booking Status was still blank in the Lead Report. The remaining{' '}
              <strong className="font-mono text-slate-900">
                {scopedAnalytics.nonLeadReportCount}
              </strong>{' '}
              deals originated outside the Oct 1 – Nov 12 digital lead export window.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums text-slate-500">
              <span>NRI Buyers: {scopedAnalytics.nriCount} ({formatINRCompact(scopedAnalytics.nriSalesConsideration)})</span>
              <span>·</span>
              <span>Approval Rate: {scopedAnalytics.approvalRate.toFixed(1)}%</span>
            </div>
          </div>
        </section>

        {/* Monthly Deal Velocity + Unit Category Mix */}
        <section className="lg:col-span-6 surface-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Monthly Deal Closures &amp; Pending Approvals
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Offer creation velocity for {activeScopeBreadcrumb}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" /> Approved
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" /> Pending
                </span>
              </div>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={scopedAnalytics.monthlySeries}
                  margin={{ top: 4, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name: unknown) => [
                      `${Number(val).toLocaleString()} offers`,
                      name === 'approved' ? 'Deal Approved' : 'Pending Approval',
                    ]}
                  />
                  <Bar dataKey="approved" stackId="m" fill="#059669" maxBarSize={44} />
                  <Bar
                    dataKey="pending"
                    stackId="m"
                    fill="#E11D48"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-900 mb-3">
              Revenue by Unit Configuration
            </p>
            <div className="space-y-2.5">
              {scopedAnalytics.byUnitCategory.slice(0, 6).map((u) => (
                <div key={u.name} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800">{u.name}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatINRCompact(u.salesConsideration)}{' '}
                      <span className="text-slate-400">({u.offers} units)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{
                        width: `${Math.max((u.salesConsideration / maxUnitRev) * 100, 2)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Project Revenue & Approval Leaderboard */}
      <section className="surface-card p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Project Revenue, Approval Backlog &amp; Lead Attribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ranked by Total Sales Consideration for {activeScopeBreadcrumb} (click any project row to filter)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 pl-3 pr-4">Project</th>
                <th className="py-3 px-3 text-right">Total Offers</th>
                <th className="py-3 px-3 text-right">Approved</th>
                <th className="py-3 px-3 text-right">Pending Approval</th>
                <th className="py-3 px-3 text-right">Missing KYC</th>
                <th className="py-3 px-3 text-right">Sales Consideration</th>
                <th className="py-3 px-3 text-right">Avg Ticket</th>
                <th className="py-3 pl-3 pr-3 text-right">Matched Lead Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {scopedAnalytics.byProject.slice(0, 15).map((p) => (
                <tr
                  key={p.name}
                  onClick={() => onSelectProject(p.name)}
                  className="h-11 cursor-pointer hover:bg-blue-50/40 transition-colors"
                >
                  <td className="py-2.5 pl-3 pr-4 font-medium text-slate-900 max-w-xs truncate">
                    {p.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                    {p.offers}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                    {p.approved}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    <span className={p.pending > 0 ? 'text-rose-600 font-medium' : 'text-slate-400'}>
                      {p.pending}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    <span className={p.missingKyc > 0 ? 'text-amber-600 font-medium' : 'text-slate-400'}>
                      {p.missingKyc}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatINRCompact(p.salesConsideration)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatINRCompact(p.avgTicket)}
                  </td>
                  <td className="py-2.5 pl-3 pr-3 text-right font-mono tabular-nums text-blue-600 font-medium">
                    {p.matchedDigital > 0 ? p.matchedDigital : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Channel Partners (or Walk-in Sources when Region Direct) & Top Closing Managers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 surface-card p-6">
          <h2 className="text-base font-semibold text-slate-900">
            {selectedVertical === 'Region Direct'
              ? 'Region Direct Request Channels by Revenue'
              : 'Top Channel Partners by Revenue'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            {selectedVertical === 'Region Direct'
              ? 'Inbound request channels for Region Direct bookings'
              : 'Highest-contributing CP firms across Region CP bookings'}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-2.5 pr-3">
                    {selectedVertical === 'Region Direct' ? 'Request Source' : 'Channel Partner'}
                  </th>
                  <th className="py-2.5 px-2 text-right">Deals</th>
                  <th className="py-2.5 px-2 text-right">Pending</th>
                  <th className="py-2.5 pl-2 pr-2.5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {(selectedVertical === 'Region Direct'
                  ? scopedAnalytics.byRequestSource
                  : scopedAnalytics.byChannelPartner
                )
                  .slice(0, 10)
                  .map((item) => (
                    <tr key={item.name} className="h-10 hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 pl-2.5 pr-3 font-medium text-slate-900 max-w-[230px] truncate" title={item.name}>
                        {item.name}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
                        {item.offers}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 font-medium">
                        {item.pending > 0 ? item.pending : <span className="text-slate-300 font-normal">—</span>}
                      </td>
                      <td className="py-2 pl-2 pr-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatINRCompact(item.salesConsideration)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-6 surface-card p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Top Closing Managers by Revenue
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Leading closing managers ranked by total sales consideration for {activeScopeBreadcrumb}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-2.5 pr-3">Closing Manager</th>
                  <th className="py-2.5 px-2 text-right">Deals</th>
                  <th className="py-2.5 px-2 text-right">Pending</th>
                  <th className="py-2.5 pl-2 pr-2.5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {scopedAnalytics.byClosingManager.slice(0, 10).map((cm) => (
                  <tr key={cm.name} className="h-10 hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 pl-2.5 pr-3 font-medium text-slate-900 truncate">
                      {cm.name}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
                      {cm.offers}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 font-medium">
                      {cm.pending > 0 ? cm.pending : <span className="text-slate-300 font-normal">—</span>}
                    </td>
                    <td className="py-2 pl-2 pr-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatINRCompact(cm.salesConsideration)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* MIS Deals & Approval Register */}
      <section className="surface-card overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                MIS Offers &amp; Bookings Register
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing {activeScopeBreadcrumb} · inspect pending approvals, missing KYC sign-offs, and source attribution
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportMis}
              disabled={filteredDeals.length === 0}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Export MIS CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Offer No., ENQ ID, customer, project, source, CP, or closing manager..."
                className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear MIS search"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: `All (${scopedDeals.length})` },
                  { id: 'pending', label: `Pending Approval (${scopedAnalytics.pendingCount})` },
                  { id: 'missing_kyc', label: `Missing KYC (${scopedAnalytics.missingKycCount})` },
                  { id: 'matched', label: `Lead Matched (${scopedAnalytics.matchedInLeadReportCount})` },
                  { id: 'unsynced', label: `CRM Un-Synced (${scopedAnalytics.unsyncedInLeadReportCount})` },
                  { id: 'nri', label: `NRI (${scopedAnalytics.nriCount})` },
                ] as { id: MisQuickFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setQuickFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    quickFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                <th className="py-3 pl-4 pr-3 whitespace-nowrap">Offer Date</th>
                <th className="py-3 px-3 whitespace-nowrap">ENQ Name</th>
                <th className="py-3 px-3 whitespace-nowrap">Customer</th>
                <th className="py-3 px-3 whitespace-nowrap">Project</th>
                <th className="py-3 px-3 whitespace-nowrap">Vertical / Source</th>
                <th className="py-3 px-3 whitespace-nowrap">Unit</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Sales Value</th>
                <th className="py-3 px-3 whitespace-nowrap">Approval</th>
                <th className="py-3 pl-3 pr-4 whitespace-nowrap">KYC / Lead Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pageDeals.map((d) => (
                <tr key={d.offerNo} className="h-11 hover:bg-blue-50/35 transition-colors">
                  <td className="py-2.5 pl-4 pr-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {d.offerDateRaw || '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                    {d.matchedInLeadReport ? (
                      <button
                        type="button"
                        onClick={() => onInspectLeadId(d.enqId)}
                        className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                        title="Open this lead in Lead Explorer"
                      >
                        {d.enqId}
                      </button>
                    ) : (
                      <span className="text-slate-700">{d.enqId || '—'}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900 max-w-[160px] truncate">
                    {d.customerName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 max-w-[175px] truncate">
                    {d.project}
                  </td>
                  <td
                    className="py-2.5 px-3 text-slate-600 max-w-[210px] truncate"
                    title={`${d.vertical} · ${d.walkInSource} (${d.requestSource})${d.channelPartner ? ` · ${d.channelPartner}` : ''}`}
                  >
                    <span className="text-slate-900 font-medium">{d.walkInSource}</span>
                    <span className="text-slate-400"> · {d.requestSource}</span>
                    {d.channelPartner ? ` · ${d.channelPartner}` : ''}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                    {d.unitCategory}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {formatINRCompact(d.salesConsideration)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                    <span
                      className={
                        d.bookingStatus === 'Deal Approved'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }
                    >
                      {d.bookingStatus}
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 pr-4 whitespace-nowrap text-slate-600">
                    <span className={d.hasKycApproval ? 'text-slate-700' : 'text-amber-600 font-medium'}>
                      {d.hasKycApproval ? 'KYC Done' : 'KYC Pending'}
                    </span>
                    {d.unsyncedInLeadReport && (
                      <span className="text-rose-600"> · CRM Un-Synced</span>
                    )}
                    {d.matchedInLeadReport && !d.unsyncedInLeadReport && (
                      <span className="text-blue-600"> · Lead Matched</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Showing {filteredDeals.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredDeals.length)} of{' '}
            {filteredDeals.length.toLocaleString()} MIS offers
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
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
              className="px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
