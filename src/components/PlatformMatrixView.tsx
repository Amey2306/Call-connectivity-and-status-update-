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
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import {
  LeadRecord,
  PlatformDimension,
  PlatformMatrixRow,
} from '../types/lead';
import { computePlatformMatrix } from '../utils/analytics';
import { exportPlatformMatrixToCSV } from '../utils/csvParser';

interface PlatformMatrixViewProps {
  leads: LeadRecord[];
  onDrillPlatformStatus: (opts: {
    dimension: PlatformDimension;
    platform: string;
    enquiryStatus?: string;
  }) => void;
}

type SortKey =
  | 'platform'
  | 'totalLeads'
  | 'contactRate'
  | 'capiCount'
  | 'capiPct'
  | 'apCount'
  | 'apPct'
  | 'visitApCount'
  | 'adCount'
  | 'apConvertedToAdCount'
  | 'adPctOfAp'
  | 'adPctOfLeads'
  | 'bookings';

const DIMENSION_OPTIONS: { id: PlatformDimension; label: string }[] = [
  { id: 'vendor', label: 'Vendor / Platform' },
  { id: 'mediaSubType', label: 'Media Sub Type' },
  { id: 'actualVendor', label: 'Agency (Actual Vendor)' },
];

const SHORT_STATUS_HEADER: Record<string, string> = {
  'Closed': 'Closed',
  'Open - Attempted': 'Open - Attempted',
  'Site Visit Done': 'Site Visit Done',
  'Virtual Meeting Done': 'Virtual Meeting',
  'Home Visit Request': 'Home Visit Req.',
  'Appointment Proposed': 'Appt. Proposed',
  'Unsubscribe': 'Unsubscribe',
  'Assigned to Sales': 'Assigned Sales',
  'Initiate Offer': 'Initiate Offer',
  'Contacted': 'Contacted',
  'Contact Attempted': 'Contact Att.',
};

function getStatusCellTint(status: string, sharePct: number): string {
  if (sharePct <= 0) return '';
  if (
    status === 'Site Visit Done' ||
    status === 'Virtual Meeting Done' ||
    status === 'Initiate Offer'
  ) {
    if (sharePct >= 15) return 'bg-emerald-50 text-emerald-900 font-semibold';
    if (sharePct >= 3) return 'bg-emerald-50/50 text-emerald-800';
    return 'text-emerald-700';
  }
  if (status === 'Appointment Proposed' || status === 'Home Visit Request') {
    if (sharePct >= 5) return 'bg-blue-50 text-blue-900 font-semibold';
    return 'text-blue-700';
  }
  if (status === 'Open - Attempted') {
    if (sharePct >= 30) return 'bg-amber-50 text-amber-900 font-semibold';
    if (sharePct >= 15) return 'bg-amber-50/50 text-amber-800';
    return 'text-slate-800';
  }
  if (status === 'Closed' && sharePct >= 80) {
    return 'bg-red-50/50 text-slate-900';
  }
  return 'text-slate-800';
}

export const PlatformMatrixView: React.FC<PlatformMatrixViewProps> = ({
  leads,
  onDrillPlatformStatus,
}) => {
  const [dimension, setDimension] = useState<PlatformDimension>('vendor');
  const [excludeOrganicWalkin, setExcludeOrganicWalkin] = useState(false);
  const [statusDisplayMode, setStatusDisplayMode] = useState<'count' | 'pct'>('count');
  const [sortKey, setSortKey] = useState<SortKey>('totalLeads');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const organicWalkinCount = useMemo(
    () => leads.filter((l) => l.mediaSubType.toLowerCase() === 'walkin').length,
    [leads]
  );

  const scopedLeads = useMemo(() => {
    if (!excludeOrganicWalkin) return leads;
    return leads.filter((l) => l.mediaSubType.toLowerCase() !== 'walkin');
  }, [leads, excludeOrganicWalkin]);

  const matrix = useMemo(
    () => computePlatformMatrix(scopedLeads, dimension),
    [scopedLeads, dimension]
  );

  const sortedRows = useMemo(() => {
    const copy = [...matrix.rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'platform') {
        cmp = a.platform.localeCompare(b.platform);
      } else {
        const av = a[sortKey] ?? -1;
        const bv = b[sortKey] ?? -1;
        cmp = Number(av) - Number(bv);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [matrix.rows, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'platform' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-slate-900" />
    ) : (
      <ArrowDown className="w-3 h-3 text-slate-900" />
    );
  };

  const chartData = useMemo(() => {
    return matrix.rows
      .filter((r) => r.totalLeads >= 15)
      .slice(0, 8)
      .map((r) => ({
        name: r.platform.length > 16 ? `${r.platform.slice(0, 15)}…` : r.platform,
        fullName: r.platform,
        leads: r.totalLeads,
        capiPct: Number(r.capiPct.toFixed(1)),
        apPct: Number(r.apPct.toFixed(1)),
        adPctOfAp: r.adPctOfAp !== null ? Number(r.adPctOfAp.toFixed(1)) : 0,
      }));
  }, [matrix.rows]);

  const dimensionLabel =
    DIMENSION_OPTIONS.find((d) => d.id === dimension)?.label || 'Platform';

  const handleDownloadSheet = (sheet: 'capi_ap_ad' | 'status') => {
    const csv = exportPlatformMatrixToCSV(matrix, dimensionLabel, sheet);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      sheet === 'capi_ap_ad'
        ? `platform-vs-capi-ap-ad-${dimension}.csv`
        : `platform-vs-status-${dimension}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const t = matrix.totals;

  return (
    <div className="space-y-6">
      {/* Top 5-Metric Executive Funnel Strip */}
      <section
        aria-label="Platform CAPI, AP, and AD summary metrics"
        className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 overflow-hidden"
      >
        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">Scoped Leads</p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {t.totalLeads.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {matrix.rows.length} {dimension === 'vendor' ? 'platforms' : dimension === 'mediaSubType' ? 'media types' : 'agencies'} · {t.contactRate.toFixed(1)}% contacted
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">CAPI Top Funnel</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-blue-700 font-mono tabular-nums tracking-tight">
              {t.capiCount.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-blue-700 font-mono tabular-nums">
              ({t.capiPct.toFixed(1)}%)
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            CAPI qualified share of leads
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">AP (Appt. Proposed)</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
              {t.apCount.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-slate-600 font-mono tabular-nums">
              ({t.apPct.toFixed(1)}%)
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {t.visitApCount.toLocaleString()} Visit AP · {t.apCount > 0 ? ((t.visitApCount / t.apCount) * 100).toFixed(1) : '0.0'}% of AP
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">AD (Walk-in / Visits Done)</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-emerald-700 font-mono tabular-nums tracking-tight">
              {t.adCount.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
              ({t.adPctOfLeads.toFixed(1)}% leads)
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {t.siteVisits.toLocaleString()} site visits · {t.virtualMeetings.toLocaleString()} virtual
          </p>
        </div>

        <div className="p-5 sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">AD % (AP → AD)</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-amber-700 font-mono tabular-nums tracking-tight">
              {t.adPctOfAp !== null ? `${t.adPctOfAp.toFixed(1)}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              ({t.apConvertedToAdCount}/{t.apCount})
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            Matched AP→Visit · {t.bookings.toLocaleString()} booked
          </p>
        </div>
      </section>

      {/* Dimension Switcher & Sheet Export Bar */}
      <section className="surface-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Group rows by:</span>
            <div
              role="group"
              aria-label="Platform grouping dimension"
              className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
            >
              {DIMENSION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDimension(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap shrink-0 ${
                    dimension === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {organicWalkinCount > 0 && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excludeOrganicWalkin}
                onChange={(e) => setExcludeOrganicWalkin(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>
                Digital only (exclude{' '}
                <span className="font-mono tabular-nums">
                  {organicWalkinCount.toLocaleString()}
                </span>{' '}
                organic walk-ins)
              </span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDownloadSheet('capi_ap_ad')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Export CAPI / AP / AD%
          </button>
          <button
            type="button"
            onClick={() => handleDownloadSheet('status')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Export Platform vs Status
          </button>
        </div>
      </section>

      {/* Sheet 1: Platform vs CAPI, AP, AD% */}
      <section className="surface-card overflow-hidden">
        <div className="p-6 border-b border-slate-200/80">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sheet 1 · Platform vs CAPI, AP, AD%
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Top-funnel qualification (CAPI), Appointment Proposed (AP), and Appointment Done (AD / Walk-in) conversion rates by {dimensionLabel.toLowerCase()}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" /> CAPI %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-500" /> AP %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" /> AD % (AP → AD)
              </span>
            </div>
          </div>

          {/* Visual Rate Comparison Chart for Top Platforms */}
          {chartData.length > 0 && (
            <div className="mt-5 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 6, right: 12, left: -12, bottom: 0 }}
                  barGap={3}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.12)',
                    }}
                    formatter={(val: unknown, name: unknown) => {
                      const n = String(name);
                      const label =
                        n === 'capiPct'
                          ? 'CAPI % of Leads'
                          : n === 'apPct'
                          ? 'AP % of Leads'
                          : 'AD % (AP → AD)';
                      return [`${Number(val).toFixed(1)}%`, label];
                    }}
                  />
                  <Bar dataKey="capiPct" fill="#2563EB" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="apPct" fill="#64748B" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="adPctOfAp" fill="#059669" radius={[3, 3, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Full Sortable Platform vs CAPI, AP, AD% Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[165px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('platform')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    {dimensionLabel} {renderSortIcon('platform')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalLeads')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Leads {renderSortIcon('totalLeads')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('contactRate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Contact % {renderSortIcon('contactRate')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('capiCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    CAPI {renderSortIcon('capiCount')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('capiPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    CAPI % {renderSortIcon('capiPct')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('apCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AP {renderSortIcon('apCount')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('apPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AP % {renderSortIcon('apPct')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('visitApCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Visit AP {renderSortIcon('visitApCount')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('adCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AD (Visits) {renderSortIcon('adCount')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('apConvertedToAdCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AP→AD {renderSortIcon('apConvertedToAdCount')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('adPctOfAp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AD % (AP→AD) {renderSortIcon('adPctOfAp')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('adPctOfLeads')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    AD % Leads {renderSortIcon('adPctOfLeads')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('bookings')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Booked {renderSortIcon('bookings')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRows.map((row: PlatformMatrixRow) => {
                const adColor =
                  row.adPctOfAp === null
                    ? 'text-slate-400'
                    : row.adPctOfAp >= 45
                    ? 'text-emerald-700 font-semibold'
                    : row.adPctOfAp >= 25
                    ? 'text-amber-700 font-semibold'
                    : 'text-red-700 font-semibold';

                return (
                  <tr
                    key={row.platform}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 px-4 sticky left-0 bg-white group-hover:bg-slate-50 font-medium text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onDrillPlatformStatus({
                            dimension,
                            platform: row.platform,
                          })
                        }
                        className="text-left hover:text-blue-700 transition-colors"
                      >
                        {row.platform}
                      </button>
                      <span className="ml-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                        ({row.sharePct.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {row.totalLeads.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.contactRate.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 font-medium">
                      {row.capiCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.capiPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {row.apCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.apPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.visitApCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.adCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.apConvertedToAdCount.toLocaleString()}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${adColor}`}>
                      {row.adPctOfAp !== null ? `${row.adPctOfAp.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.adPctOfLeads.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {row.bookings > 0 ? row.bookings.toLocaleString() : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <td className="py-3 px-4 sticky left-0 bg-slate-50">
                  Grand Total ({matrix.rows.length})
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.totalLeads.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.contactRate.toFixed(1)}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700">
                  {t.capiCount.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.capiPct.toFixed(1)}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.apCount.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.apPct.toFixed(1)}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.visitApCount.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                  {t.adCount.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.apConvertedToAdCount.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                  {t.adPctOfAp !== null ? `${t.adPctOfAp.toFixed(1)}%` : '—'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {t.adPctOfLeads.toFixed(1)}%
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {t.bookings.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="px-6 py-3 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="font-medium text-slate-700">Definitions:</strong> CAPI = CAPI Top Funnel (1) · AP = Appointment Proposed Counter (1) · AD = Walk-in / Visit Completed Counter (1) · AD % (AP→AD) = Leads with both AP &amp; AD divided by AP.
          </span>
          <span>Click any platform name to inspect its leads in Explorer.</span>
        </div>
      </section>

      {/* Sheet 2: Platform vs Status Pivot Matrix */}
      <section className="surface-card overflow-hidden">
        <div className="p-6 border-b border-slate-200/80 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sheet 2 · Platform vs Enquiry Status
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Full cross-tabulation of {dimensionLabel.toLowerCase()} against all {matrix.statusColumns.length} CRM Enquiry Statuses (click any cell to inspect those exact leads)
            </p>
          </div>

          <div
            role="group"
            aria-label="Status matrix display format"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              onClick={() => setStatusDisplayMode('count')}
              className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                statusDisplayMode === 'count'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Count (#)
            </button>
            <button
              type="button"
              onClick={() => setStatusDisplayMode('pct')}
              className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors whitespace-nowrap ${
                statusDisplayMode === 'pct'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Row Share (%)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[165px] border-r border-slate-200">
                  {dimensionLabel}
                </th>
                {matrix.statusColumns.map((status) => (
                  <th
                    key={status}
                    title={status}
                    className="py-3 px-3 text-right whitespace-nowrap min-w-[92px]"
                  >
                    {SHORT_STATUS_HEADER[status] || status}
                  </th>
                ))}
                <th className="py-3 px-4 text-right whitespace-nowrap border-l border-slate-200 text-slate-900 font-semibold">
                  Grand Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.rows.map((row) => (
                <tr key={row.platform} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-4 sticky left-0 bg-white border-r border-slate-100 font-medium text-slate-900 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onDrillPlatformStatus({
                          dimension,
                          platform: row.platform,
                        })
                      }
                      className="text-left hover:text-blue-700 transition-colors"
                    >
                      {row.platform}
                    </button>
                  </td>
                  {matrix.statusColumns.map((status) => {
                    const cnt = row.statusCounts[status] || 0;
                    const rowPct = row.totalLeads > 0 ? (cnt / row.totalLeads) * 100 : 0;
                    const tintClass = getStatusCellTint(status, rowPct);

                    return (
                      <td
                        key={status}
                        className={`py-2 px-3 text-right font-mono tabular-nums ${
                          cnt > 0 ? tintClass : 'text-slate-300'
                        }`}
                      >
                        {cnt > 0 ? (
                          <button
                            type="button"
                            title={`${row.platform} · ${status}: ${cnt.toLocaleString()} leads (${rowPct.toFixed(1)}%)`}
                            onClick={() =>
                              onDrillPlatformStatus({
                                dimension,
                                platform: row.platform,
                                enquiryStatus: status,
                              })
                            }
                            className="w-full text-right hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-600 rounded-xs"
                          >
                            {statusDisplayMode === 'count'
                              ? cnt.toLocaleString()
                              : `${rowPct.toFixed(1)}%`}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 border-l border-slate-100 bg-slate-50/40">
                    {statusDisplayMode === 'count'
                      ? row.totalLeads.toLocaleString()
                      : '100.0%'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <td className="py-3 px-4 sticky left-0 bg-slate-50 border-r border-slate-200">
                  Grand Total
                </td>
                {matrix.statusColumns.map((status) => {
                  const cnt = t.statusCounts[status] || 0;
                  const pct = t.totalLeads > 0 ? (cnt / t.totalLeads) * 100 : 0;
                  return (
                    <td
                      key={status}
                      className="py-3 px-3 text-right font-mono tabular-nums"
                    >
                      {statusDisplayMode === 'count' ? (
                        <div>
                          <div>{cnt.toLocaleString()}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {pct.toFixed(1)}%
                          </div>
                        </div>
                      ) : (
                        `${pct.toFixed(1)}%`
                      )}
                    </td>
                  );
                })}
                <td className="py-3 px-4 text-right font-mono tabular-nums border-l border-slate-200">
                  {statusDisplayMode === 'count' ? (
                    <div>
                      <div>{t.totalLeads.toLocaleString()}</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        100.0%
                      </div>
                    </div>
                  ) : (
                    '100.0%'
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};
