import React from 'react';
import {
  Area,
  Bar,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  PhoneMissed,
  ShieldAlert,
} from 'lucide-react';
import {
  ContactState,
  DashboardAnalytics,
  DeadlockDrilldownKey,
  MisAnalytics,
  NavigationView,
} from '../types/lead';
import { formatINRCompact, formatShortDate } from '../utils/analytics';
import { MisQuickFilter } from './MisRevenueView';

interface OverviewViewProps {
  analytics: DashboardAnalytics;
  misAnalytics: MisAnalytics;
  onNavigate: (view: NavigationView) => void;
  onNavigateMis: (filter?: MisQuickFilter) => void;
  onDrillToExplorer: (opts: {
    contactFilter?: 'all' | ContactState;
    dispositionFilter?: string;
    deadlockKey?: DeadlockDrilldownKey;
  }) => void;
}

const CHART_TOOLTIP_STYLE = {
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  backgroundColor: '#ffffff',
  boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.12)',
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  analytics,
  misAnalytics,
  onNavigate,
  onNavigateMis,
  onDrillToExplorer,
}) => {
  const topClosedDisposition = analytics.dispositions.find(
    (d) => d.group !== 'Active Pipeline'
  );
  const dailyAvg =
    analytics.dailySeries.length > 0
      ? Math.round(analytics.totalLeads / analytics.dailySeries.length)
      : 0;

  const contactPieData = [
    { name: 'Contacted', value: analytics.contactedCount, color: '#2563EB' },
    { name: 'Not Contacted', value: analytics.notContactedCount, color: '#E11D48' },
  ];

  const visitToBookingRate =
    analytics.siteVisitCount > 0
      ? ((analytics.reconciledBookingCount / analytics.siteVisitCount) * 100).toFixed(1)
      : '0.0';

  const topDispositions = analytics.dispositions.slice(0, 8);
  const maxDispCount = topDispositions.length > 0 ? topDispositions[0].count : 1;

  const groupBarColor = (group: string) => {
    switch (group) {
      case 'Active Pipeline':
        return 'bg-emerald-600';
      case 'Quality & Intent Rejection':
        return 'bg-rose-600';
      case 'Post-Discussion Drop-Off':
        return 'bg-amber-500';
      default:
        return 'bg-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip — Single elevated container with crisp hairline dividers */}
      <section
        aria-label="Key lead performance metrics"
        className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 overflow-hidden"
      >
        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">Total Leads Received</p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {analytics.totalLeads.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {dailyAvg.toLocaleString()}/day avg intake
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDrillToExplorer({ contactFilter: 'Contacted' })}
          className="group p-5 text-left border-b lg:border-b-0 lg:border-r border-slate-200/90 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Contacted Ratio</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-blue-700 font-mono tabular-nums tracking-tight">
              {analytics.contactedRate.toFixed(1)}%
            </span>
            <span className="text-xs text-rose-600 font-mono tabular-nums font-medium">
              {analytics.notContactedRate.toFixed(1)}% NC
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.contactedCount.toLocaleString()} connected ·{' '}
            {analytics.notContactedCount.toLocaleString()} unreached
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispositions')}
          className="group p-5 text-left border-b lg:border-b-0 sm:border-r border-slate-200/90 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Active &amp; Progressed</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-emerald-700 font-mono tabular-nums tracking-tight">
              {analytics.progressedCount.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {analytics.progressedRateOfContacted.toFixed(1)}% conn.
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.siteVisitCount.toLocaleString()} visits ·{' '}
            {analytics.virtualMeetingCount.toLocaleString()} virtual
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            topClosedDisposition &&
            onDrillToExplorer({ dispositionFilter: topClosedDisposition.label })
          }
          className="group p-5 text-left border-b lg:border-b-0 lg:border-r border-slate-200/90 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Top Post-Call Drop-Off</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <p className="mt-3 text-lg leading-tight font-semibold text-rose-700 truncate">
            {topClosedDisposition ? topClosedDisposition.label : 'None'}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {topClosedDisposition
              ? `${topClosedDisposition.count.toLocaleString()} leads · ${topClosedDisposition.pctOfContacted.toFixed(
                  1
                )}% of connected`
              : '—'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateMis('matched')}
          className="group p-5 text-left sm:col-span-2 lg:col-span-1 hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Reconciled Bookings</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
              {analytics.reconciledBookingCount.toLocaleString()}
            </span>
            <span className="text-xs text-amber-700 font-mono tabular-nums font-medium">
              {visitToBookingRate}% visits
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.bookingCount} raw · {formatINRCompact(analytics.reconciledRevenue)} MIS
          </p>
        </button>
      </section>

      {/* MIS Report Revenue & Attribution Band */}
      {misAnalytics.totalOffers > 0 && (
        <section
          aria-label="MIS Bookings and Revenue Overview"
          className="surface-card overflow-hidden"
        >
          <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                MIS Bookings &amp; Revenue Reconciliation
                <span className="ml-2 font-mono font-normal text-xs text-slate-500">
                  {formatShortDate(misAnalytics.minDate)} – {formatShortDate(misAnalytics.maxDate)}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Offer &amp; booking consideration joined against the Weekly Lead Report via Enquiry ID
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateMis('all')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Open MIS Revenue &amp; Deals <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-100">
              <p className="text-slate-500 font-medium">Total MIS Sales Value</p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
                {formatINRCompact(misAnalytics.totalSalesConsideration)}
              </p>
              <p className="mt-1 text-slate-500 font-mono tabular-nums">
                {misAnalytics.totalOffers} offers · {formatINRCompact(misAnalytics.totalBookingAmount)} collected
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigateMis('pending')}
              className="p-5 text-left group border-b lg:border-b-0 lg:border-r border-slate-100 hover:bg-slate-50/70 transition-colors"
            >
              <p className="text-slate-500 font-medium group-hover:text-blue-700 transition-colors">
                Approved vs. Pending Approval
              </p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-emerald-700">
                {misAnalytics.approvedCount}{' '}
                <span className="text-sm text-rose-700">
                  / {misAnalytics.pendingCount} pending
                </span>
              </p>
              <p className="mt-1 text-slate-500 font-mono tabular-nums">
                {formatINRCompact(misAnalytics.pendingSalesConsideration)} blocked · {misAnalytics.missingKycCount} KYC pending
              </p>
            </button>

            <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-100">
              <p className="text-slate-500 font-medium">Top Revenue Vertical</p>
              <p className="mt-2 text-xl font-semibold text-slate-900 truncate">
                {misAnalytics.byVertical[0]?.name || '—'}
              </p>
              <p className="mt-1 text-slate-500 font-mono tabular-nums">
                {misAnalytics.byVertical[0]
                  ? `${misAnalytics.byVertical[0].offers} deals (${(
                      (misAnalytics.byVertical[0].offers / misAnalytics.totalOffers) *
                      100
                    ).toFixed(1)}%) · ${formatINRCompact(
                      misAnalytics.byVertical[0].salesConsideration
                    )}`
                  : '—'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigateMis('unsynced')}
              className="p-5 text-left group hover:bg-slate-50/70 transition-colors"
            >
              <p className="text-slate-500 font-medium group-hover:text-blue-700 transition-colors">
                Lead Report ↔ MIS Attribution
              </p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-blue-700">
                {misAnalytics.matchedInLeadReportCount} matched{' '}
                <span className="text-xs text-amber-700">
                  ({misAnalytics.unsyncedInLeadReportCount} un-synced)
                </span>
              </p>
              <p className="mt-1 text-slate-500 font-mono tabular-nums">
                {misAnalytics.nonLeadReportCount} CP / Walk-in deals outside lead file
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Row 2: Contacted vs Not Contacted Ratio + Funnel Waterfall */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Contacted vs Not Contacted Breakdown */}
        <section className="lg:col-span-5 surface-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Contacted vs. Not Contacted Ratio
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Share of enquiries that reached a live call or engagement
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Dialer health <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-44 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={contactPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={2.5}
                      stroke="none"
                    >
                      {contactPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [
                        `${Number(val).toLocaleString()} leads`,
                        '',
                      ]}
                      contentStyle={CHART_TOOLTIP_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {analytics.contactedRate.toFixed(1)}%
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    Connected
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Contacted</span>
                  </div>
                  <p className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {analytics.contactedCount.toLocaleString()}{' '}
                    <span className="text-sm font-medium text-blue-700">
                      ({analytics.contactedRate.toFixed(1)}%)
                    </span>
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <PhoneMissed className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Not Contacted</span>
                  </div>
                  <p className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {analytics.notContactedCount.toLocaleString()}{' '}
                    <span className="text-sm font-medium text-rose-600">
                      ({analytics.notContactedRate.toFixed(1)}%)
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Unreached Breakdown ({analytics.notContactedCount.toLocaleString()} leads)
            </p>
            <div className="space-y-1">
              {analytics.notContactedBreakdown.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() =>
                    onDrillToExplorer({
                      contactFilter: 'Not Contacted',
                      dispositionFilter: item.label,
                    })
                  }
                  className="w-full flex items-center justify-between text-xs py-1.5 px-2.5 -mx-2.5 rounded-md hover:bg-slate-50 transition-colors"
                >
                  <span className="text-slate-700 truncate">{item.label}</span>
                  <span className="font-mono tabular-nums text-slate-900 shrink-0">
                    {item.count.toLocaleString()}{' '}
                    <span className="text-slate-400">({item.pct.toFixed(1)}%)</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Funnel Conversion Waterfall */}
        <section className="lg:col-span-7 surface-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  End-to-End Lead Funnel &amp; Drop-Off Stages
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Stage-by-stage volume retention from inbound enquiry to confirmed booking
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('platform')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Platform CAPI / AP / AD% <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-slate-200">|</span>
                <button
                  type="button"
                  onClick={() => onNavigate('deadlocks')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  See deadlocks <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {analytics.funnel.map((stage, idx) => {
                const widthPct = Math.max(stage.pctOfTotal, stage.count > 0 ? 1.5 : 0);
                return (
                  <div key={stage.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-4 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-slate-400 tabular-nums w-5 text-[11px]">
                          0{idx + 1}
                        </span>
                        <span className="font-medium text-slate-800 truncate">
                          {stage.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        <span className="font-semibold text-slate-900">
                          {stage.count.toLocaleString()}
                        </span>
                        <span className="text-slate-500 w-12 text-right">
                          {stage.pctOfTotal.toFixed(1)}%
                        </span>
                        {idx > 0 ? (
                          <span className="text-rose-600 w-24 text-right">
                            -{stage.dropOffCount.toLocaleString()} lost
                          </span>
                        ) : (
                          <span className="text-slate-400 w-24 text-right">Baseline</span>
                        )}
                      </div>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: stage.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Biggest drop-off:{' '}
              <strong className="font-semibold text-slate-900">
                Call Connected → Qualified Pipeline
              </strong>{' '}
              (
              {(analytics.contactedCount - analytics.progressedCount).toLocaleString()}{' '}
              closed post-call)
            </span>
            <span className="font-mono tabular-nums text-slate-700 font-medium">
              Lead → Booking:{' '}
              {analytics.totalLeads > 0
                ? ((analytics.reconciledBookingCount / analytics.totalLeads) * 100).toFixed(2)
                : '0.00'}
              %
            </span>
          </div>
        </section>
      </div>

      {/* Row 3: Daily Lead Volume & Contact Rate Trend */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Daily Lead Intake &amp; Contact Rate Velocity
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Daily contacted vs. not contacted volume with percentage connected overlay
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" /> Contacted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-400" /> Not Contacted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-slate-900" /> Contact Rate %
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={analytics.dailySeries}
              margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                minTickGap={24}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value: unknown, name: unknown) => {
                  const n = String(name);
                  if (n === 'contactRate') return [`${Number(value).toFixed(1)}%`, 'Contact Rate'];
                  return [
                    Number(value).toLocaleString(),
                    n === 'contacted' ? 'Contacted' : 'Not Contacted',
                  ];
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="contacted"
                stackId="a"
                fill="#2563EB"
                radius={[0, 0, 0, 0]}
                maxBarSize={20}
              />
              <Bar
                yAxisId="left"
                dataKey="notContacted"
                stackId="a"
                fill="#FB7185"
                radius={[3, 3, 0, 0]}
                maxBarSize={20}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="contactRate"
                fill="transparent"
                stroke="none"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="contactRate"
                stroke="#0F172A"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#0F172A', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Row 4: Top Call Dispositions + Priority Deadlock Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Call Dispositions Snapshot */}
        <section className="lg:col-span-6 surface-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Post-Call Disposition Breakdown
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Top outcomes across {analytics.contactedCount.toLocaleString()} connected calls (click to inspect leads)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dispositions')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Full matrix <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {topDispositions.map((item) => {
                const pctBar = (item.count / maxDispCount) * 100;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() =>
                      onDrillToExplorer({
                        contactFilter: 'Contacted',
                        dispositionFilter: item.label,
                      })
                    }
                    className="w-full text-left group block py-1"
                  >
                    <div className="flex items-baseline justify-between gap-3 text-xs mb-1.5">
                      <span className="font-medium text-slate-800 group-hover:text-blue-700 transition-colors truncate">
                        {item.label}
                        <span className="text-slate-400 font-normal"> · {item.group}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                        {item.count.toLocaleString()}{' '}
                        <span className="text-slate-400">
                          ({item.pctOfContacted.toFixed(1)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${groupBarColor(item.group)}`}
                        style={{ width: `${Math.max(pctBar, 2)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {analytics.dispositionGroups.map((g) => (
              <div key={g.group}>
                <p className="text-[11px] text-slate-500 truncate">{g.group}</p>
                <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-900">
                  {g.pctOfContacted.toFixed(1)}%
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Priority Deadlocks Executive Summary */}
        <section className="lg:col-span-6 surface-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Primary Pipeline Deadlocks
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Highest-impact bottlenecks restricting lead-to-booking velocity
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('deadlocks')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                All {analytics.deadlocks.length} deadlocks <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {analytics.deadlocks.slice(0, 4).map((dl) => (
                <div key={dl.key} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        {dl.severity === 'Critical' ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                        <span
                          className={`font-semibold ${
                            dl.severity === 'Critical' ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {dl.severity}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 truncate">{dl.stage}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        {dl.rank}. {dl.title}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {dl.affectedCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {dl.pctOfScope.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-600 truncate">
                      {dl.primaryMetricLabel}:{' '}
                      <strong className="font-mono text-slate-900">
                        {dl.primaryMetricValue}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        dl.isMisDeadlock
                          ? onNavigateMis('pending')
                          : onDrillToExplorer({
                              deadlockKey: dl.key as DeadlockDrilldownKey,
                            })
                      }
                      className="text-blue-700 hover:text-blue-800 font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-0.5"
                    >
                      {dl.isMisDeadlock ? 'Inspect MIS' : 'Inspect leads'}
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
