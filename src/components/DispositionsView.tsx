import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import {
  ContactState,
  DashboardAnalytics,
  DispositionGroup,
} from '../types/lead';

interface DispositionsViewProps {
  analytics: DashboardAnalytics;
  onDrillToExplorer: (opts: {
    contactFilter?: 'all' | ContactState;
    dispositionFilter?: string;
  }) => void;
  onSelectVendor: (vendor: string) => void;
  onSelectProject: (project: string) => void;
}

const GROUP_COLOR: Record<DispositionGroup, string> = {
  'Active Pipeline': '#059669',
  'Quality & Intent Rejection': '#E11D48',
  'Post-Discussion Drop-Off': '#D97706',
  'Product & Commercial Mismatch': '#475569',
};

const GROUP_TEXT: Record<DispositionGroup, string> = {
  'Active Pipeline': 'text-emerald-700',
  'Quality & Intent Rejection': 'text-rose-700',
  'Post-Discussion Drop-Off': 'text-amber-700',
  'Product & Commercial Mismatch': 'text-slate-700',
};

const CHART_TOOLTIP_STYLE = {
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  backgroundColor: '#ffffff',
  boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.12)',
};

export const DispositionsView: React.FC<DispositionsViewProps> = ({
  analytics,
  onDrillToExplorer,
  onSelectVendor,
  onSelectProject,
}) => {
  const [selectedGroup, setSelectedGroup] = useState<'All' | DispositionGroup>('All');
  const [qualityDim, setQualityDim] = useState<'vendor' | 'project'>('vendor');

  const filteredDispositions =
    selectedGroup === 'All'
      ? analytics.dispositions
      : analytics.dispositions.filter((d) => d.group === selectedGroup);

  const chartData = filteredDispositions.slice(0, 14).map((d) => ({
    name: d.label.length > 26 ? `${d.label.slice(0, 24)}…` : d.label,
    fullLabel: d.label,
    count: d.count,
    pctOfContacted: d.pctOfContacted,
    group: d.group,
    color: GROUP_COLOR[d.group],
  }));

  const qualitySegments =
    qualityDim === 'vendor'
      ? analytics.byVendor.filter((v) => v.contacted > 0).slice(0, 12)
      : analytics.byProject.filter((p) => p.contacted > 0).slice(0, 12);

  return (
    <div className="space-y-6">
      {/* 4-Cluster Disposition Summary Strip */}
      <section
        aria-label="Post-call disposition groups"
        className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden"
      >
        {analytics.dispositionGroups.map((g, idx) => {
          const isActive = selectedGroup === g.group;
          const borderClasses =
            idx === 0
              ? 'border-b lg:border-b-0 sm:border-r'
              : idx === 1
              ? 'border-b lg:border-b-0 lg:border-r'
              : idx === 2
              ? 'border-b sm:border-b-0 sm:border-r'
              : '';
          return (
            <button
              key={g.group}
              type="button"
              onClick={() =>
                setSelectedGroup((prev) => (prev === g.group ? 'All' : g.group))
              }
              className={`p-5 text-left ${borderClasses} border-slate-200/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                isActive ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 truncate">
                  {g.group}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: GROUP_COLOR[g.group] }}
                />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
                  {g.count.toLocaleString()}
                </span>
                <span
                  className={`text-xs font-semibold font-mono tabular-nums ${GROUP_TEXT[g.group]}`}
                >
                  {g.pctOfContacted.toFixed(1)}%
                </span>
              </div>
              <p className="mt-2.5 text-xs text-slate-500">
                {isActive ? 'Filtered — click to show all' : 'of connected calls · click to filter'}
              </p>
            </button>
          );
        })}
      </section>

      {/* Main Chart + Full Disposition Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 surface-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Post-Call Disposition Volume
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedGroup === 'All'
                  ? `Top dispositions across ${analytics.contactedCount.toLocaleString()} connected calls`
                  : `Showing "${selectedGroup}" dispositions`}
              </p>
            </div>
            {selectedGroup !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedGroup('All')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Show all clusters
              </button>
            )}
          </div>

          <div className="h-[420px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 0, right: 24, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={168}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(val: unknown, _name: unknown, props: { payload?: { pctOfContacted?: number } }) => [
                    `${Number(val).toLocaleString()} leads (${(
                      props?.payload?.pctOfContacted ?? 0
                    ).toFixed(1)}% of connected)`,
                    'Disposition',
                  ]}
                />
                <Bar
                  dataKey="count"
                  barSize={18}
                  radius={[0, 4, 4, 0]}
                  onClick={(_entry, index) => {
                    const item = chartData[index];
                    if (item?.fullLabel) {
                      onDrillToExplorer({
                        contactFilter: 'Contacted',
                        dispositionFilter: item.fullLabel,
                      });
                    }
                  }}
                  className="cursor-pointer"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.fullLabel} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-6 surface-card overflow-hidden flex flex-col">
          <div className="p-6 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Complete Disposition Register
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any row to open the exact leads in the Lead Explorer
            </p>
          </div>

          <div className="overflow-y-auto max-h-[436px] border-t border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-xs">
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Disposition</th>
                  <th className="py-2.5 px-2">Category</th>
                  <th className="py-2.5 px-2 text-right">Leads</th>
                  <th className="py-2.5 px-2 text-right">% Connected</th>
                  <th className="py-2.5 pl-2 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDispositions.map((item) => (
                  <tr
                    key={item.label}
                    onClick={() =>
                      onDrillToExplorer({
                        contactFilter: 'Contacted',
                        dispositionFilter: item.label,
                      })
                    }
                    className="h-10 cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2 pl-6 pr-3 font-medium text-slate-900">
                      {item.label}
                    </td>
                    <td className={`py-2 px-2 ${GROUP_TEXT[item.group]} whitespace-nowrap`}>
                      {item.group}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-medium text-slate-900">
                      {item.count.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {item.pctOfContacted.toFixed(1)}%
                    </td>
                    <td className="py-2 pl-2 pr-6 text-right">
                      <span className="inline-flex items-center gap-0.5 text-blue-700 font-medium">
                        View <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Post-Call Conversion Quality by Vendor / Project */}
      <section className="surface-card overflow-hidden">
        <div className="p-6 pb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Post-Call Lead Quality &amp; Progression by{' '}
              {qualityDim === 'vendor' ? 'Vendor' : 'Project'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares connected leads advancing to Site Visits/Pipeline vs. immediate "Not Enquired / Invalid" leakage
            </p>
          </div>
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200/60">
            <button
              type="button"
              onClick={() => setQualityDim('vendor')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                qualityDim === 'vendor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              By Vendor
            </button>
            <button
              type="button"
              onClick={() => setQualityDim('project')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                qualityDim === 'project'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              By Project
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-3 pl-6 pr-4">
                  {qualityDim === 'vendor' ? 'Vendor' : 'Project'}
                </th>
                <th className="py-3 px-3 text-right">Connected Calls</th>
                <th className="py-3 px-3 text-right">Active Pipeline</th>
                <th className="py-3 px-3 text-right">Progression %</th>
                <th className="py-3 px-3 text-right">Not Enquired / Invalid</th>
                <th className="py-3 px-3 text-right">Junk Rate %</th>
                <th className="py-3 px-3 text-right">Site Visits</th>
                <th className="py-3 pl-3 pr-6 text-right">Bookings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {qualitySegments.map((row) => {
                const progRate =
                  row.contacted > 0 ? (row.progressed / row.contacted) * 100 : 0;
                return (
                  <tr
                    key={row.name}
                    onClick={() =>
                      qualityDim === 'vendor'
                        ? onSelectVendor(row.name)
                        : onSelectProject(row.name)
                    }
                    className="h-11 cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900 max-w-xs truncate">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {row.contacted.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.progressed.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {progRate.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                      {row.notEnquired.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                      <span
                        className={
                          row.notEnquiredRate >= 30
                            ? 'text-rose-700'
                            : row.notEnquiredRate >= 18
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }
                      >
                        {row.notEnquiredRate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {row.siteVisits.toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.bookings.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
