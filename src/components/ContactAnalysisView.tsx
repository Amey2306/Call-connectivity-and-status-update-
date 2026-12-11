import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ContactState, DashboardAnalytics, SegmentMetric } from '../types/lead';

interface ContactAnalysisViewProps {
  analytics: DashboardAnalytics;
  onSelectVendor: (vendor: string) => void;
  onSelectProject: (project: string) => void;
  onDrillToExplorer: (opts: {
    contactFilter?: 'all' | ContactState;
    dispositionFilter?: string;
  }) => void;
}

type SegmentTab = 'vendor' | 'media' | 'project' | 'city';

const CHART_TOOLTIP_STYLE = {
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  backgroundColor: '#ffffff',
  boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.12)',
};

export const ContactAnalysisView: React.FC<ContactAnalysisViewProps> = ({
  analytics,
  onSelectVendor,
  onSelectProject,
  onDrillToExplorer,
}) => {
  const [segmentTab, setSegmentTab] = useState<SegmentTab>('vendor');

  const segmentData: SegmentMetric[] =
    segmentTab === 'vendor'
      ? analytics.byVendor
      : segmentTab === 'media'
      ? analytics.byMediaSubType
      : segmentTab === 'project'
      ? analytics.byProject
      : analytics.byCity;

  const topChartRows = segmentData.slice(0, 10).map((row) => ({
    name: row.name.length > 24 ? `${row.name.slice(0, 22)}…` : row.name,
    fullName: row.name,
    Contacted: row.contacted,
    'Not Contacted': row.notContacted,
    contactRate: row.contactRate,
  }));

  const maxDialerOutcome =
    analytics.dialerOutcomeBreakdown.length > 0
      ? analytics.dialerOutcomeBreakdown[0].count
      : 1;

  return (
    <div className="space-y-6">
      {/* Top Contact & Dialer KPI Bar */}
      <section className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">Contacted Leads</p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-blue-700 font-mono tabular-nums tracking-tight">
            {analytics.contactedCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.contactedRate.toFixed(1)}% of {analytics.totalLeads.toLocaleString()} received
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">Not Contacted Leads</p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-rose-600 font-mono tabular-nums tracking-tight">
            {analytics.notContactedCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.notContactedRate.toFixed(1)}% unreachable / unconnected
          </p>
        </div>

        <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Avg. Dials Before Closing NC
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-amber-700 font-mono tabular-nums tracking-tight">
            {analytics.avgDialAttemptsNotContactable.toFixed(1)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            vs. {analytics.avgDialAttemptsAll.toFixed(1)} avg dials across all leads
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Failed Dialer Events Logged
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {analytics.totalLoggedDialEvents.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            Extracted from timestamped call logs
          </p>
        </div>
      </section>

      {/* Proportional Ratio Bar */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Contacted vs. Not Contacted Ratio Composition
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exact split between connected leads and each unreached bucket (click any segment to inspect)
            </p>
          </div>
          <div className="text-sm font-mono tabular-nums font-semibold text-slate-900">
            <span className="text-blue-700">{analytics.contactedRate.toFixed(1)}% Connected</span>
            <span className="text-slate-300 mx-2">/</span>
            <span className="text-rose-600">{analytics.notContactedRate.toFixed(1)}% Unreached</span>
          </div>
        </div>

        <div className="h-5 w-full bg-slate-100 rounded-md overflow-hidden flex gap-0.5">
          <button
            type="button"
            onClick={() => onDrillToExplorer({ contactFilter: 'Contacted' })}
            title="Inspect Contacted leads"
            className="h-full bg-blue-600 hover:bg-blue-700 transition-colors"
            style={{ width: `${analytics.contactedRate}%` }}
          />
          {analytics.notContactedBreakdown.map((sub, i) => {
            const shareOfTotal =
              analytics.totalLeads > 0 ? (sub.count / analytics.totalLeads) * 100 : 0;
            const colors = ['bg-rose-600', 'bg-amber-500', 'bg-slate-500'];
            return (
              <button
                key={sub.label}
                type="button"
                onClick={() =>
                  onDrillToExplorer({
                    contactFilter: 'Not Contacted',
                    dispositionFilter: sub.label,
                  })
                }
                title={`${sub.label}: ${sub.count.toLocaleString()} leads`}
                className={`h-full ${colors[i % colors.length]} hover:opacity-90 transition-opacity`}
                style={{ width: `${shareOfTotal}%` }}
              />
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="w-2.5 h-2.5 mt-0.5 rounded-xs bg-blue-600 shrink-0" />
            <div>
              <p className="font-medium text-slate-800">Contacted / Engaged</p>
              <p className="font-mono tabular-nums text-slate-500">
                {analytics.contactedCount.toLocaleString()} ({analytics.contactedRate.toFixed(1)}%)
              </p>
            </div>
          </div>
          {analytics.notContactedBreakdown.map((sub, i) => {
            const colors = ['bg-rose-600', 'bg-amber-500', 'bg-slate-500'];
            const pctTotal =
              analytics.totalLeads > 0 ? (sub.count / analytics.totalLeads) * 100 : 0;
            return (
              <div key={sub.label} className="flex items-start gap-2.5">
                <span className={`w-2.5 h-2.5 mt-0.5 rounded-xs ${colors[i % colors.length]} shrink-0`} />
                <div>
                  <p className="font-medium text-slate-800">{sub.label}</p>
                  <p className="font-mono tabular-nums text-slate-500">
                    {sub.count.toLocaleString()} ({pctTotal.toFixed(1)}% of total)
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact Rate by Segment (Chart + Table) */}
      <section className="surface-card overflow-hidden">
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Contacted vs. Not Contacted by Source &amp; Project
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare reachability across acquisition channels and projects (click a row to filter dashboard)
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Breakdown dimension"
              className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200/60"
            >
              {(
                [
                  { id: 'vendor', label: 'Vendor' },
                  { id: 'media', label: 'Media Sub Type' },
                  { id: 'project', label: 'Project' },
                  { id: 'city', label: 'City' },
                ] as { id: SegmentTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={segmentTab === tab.id}
                  onClick={() => setSegmentTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    segmentTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topChartRows}
                layout="vertical"
                margin={{ top: 0, right: 24, left: 12, bottom: 0 }}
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
                  width={155}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(val: unknown, name: unknown) => [
                    Number(val).toLocaleString(),
                    String(name),
                  ]}
                />
                <Bar dataKey="Contacted" stackId="a" fill="#2563EB" barSize={18} />
                <Bar
                  dataKey="Not Contacted"
                  stackId="a"
                  fill="#E11D48"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-3 pl-6 pr-4">
                  {segmentTab === 'vendor'
                    ? 'Vendor'
                    : segmentTab === 'media'
                    ? 'Media Sub Type'
                    : segmentTab === 'project'
                    ? 'Project'
                    : 'City'}
                </th>
                <th className="py-3 px-3 text-right">Received</th>
                <th className="py-3 px-3 text-right">Contacted</th>
                <th className="py-3 px-3 text-right">Not Contacted</th>
                <th className="py-3 px-3 text-right">Contact Rate</th>
                <th className="py-3 px-3 text-right">Avg. Dials</th>
                <th className="py-3 pl-3 pr-6 text-right">Progressed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {segmentData.slice(0, 15).map((row) => {
                const clickable = segmentTab === 'vendor' || segmentTab === 'project';
                return (
                  <tr
                    key={row.name}
                    onClick={() => {
                      if (segmentTab === 'vendor') onSelectVendor(row.name);
                      if (segmentTab === 'project') onSelectProject(row.name);
                    }}
                    className={`h-11 ${
                      clickable ? 'cursor-pointer hover:bg-slate-50/80' : ''
                    } transition-colors`}
                  >
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900 max-w-xs truncate">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {row.total.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 font-medium">
                      {row.contacted.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                      {row.notContacted.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                          <div
                            className={`h-full rounded-full ${
                              row.contactRate >= 70
                                ? 'bg-emerald-600'
                                : row.contactRate >= 55
                                ? 'bg-blue-600'
                                : 'bg-rose-600'
                            }`}
                            style={{ width: `${Math.min(row.contactRate, 100)}%` }}
                          />
                        </div>
                        <span
                          className={
                            row.contactRate >= 70
                              ? 'text-emerald-700'
                              : row.contactRate >= 55
                              ? 'text-slate-900'
                              : 'text-rose-700'
                          }
                        >
                          {row.contactRate.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.avgAttempts.toFixed(1)}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.progressed.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dialer Friction & Attempt Burn Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 surface-card p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Call Attempt Failure Reasons
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Breakdown of {analytics.totalLoggedDialEvents.toLocaleString()} non-connect dialer logs in Old Comments
          </p>

          <div className="space-y-3.5">
            {analytics.dialerOutcomeBreakdown.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {item.count.toLocaleString()}{' '}
                    <span className="text-slate-400">({item.pct.toFixed(1)}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-700 rounded-full"
                    style={{ width: `${Math.max((item.count / maxDialerOutcome) * 100, 1.5)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 surface-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dial Attempts Distribution: Contacted vs. Not Contacted
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Shows where calling effort peaks vs. diminishing returns beyond 10+ attempts
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" /> Contacted
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Not Contacted
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.attemptBucketDistribution}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="bucket"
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
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(val: unknown, name: unknown) => [
                    Number(val).toLocaleString(),
                    name === 'contacted' ? 'Contacted' : 'Not Contacted',
                  ]}
                />
                <Bar dataKey="contacted" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="notContacted" fill="#E11D48" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
