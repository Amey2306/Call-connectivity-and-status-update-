import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { DashboardAnalytics, DeadlockDrilldownKey } from '../types/lead';

interface DeadlocksViewProps {
  analytics: DashboardAnalytics;
  onInspectDeadlock: (key: DeadlockDrilldownKey) => void;
  onInspectMisDeadlock: () => void;
  onSelectAgent: (agent: string) => void;
}

export const DeadlocksView: React.FC<DeadlocksViewProps> = ({
  analytics,
  onInspectDeadlock,
  onInspectMisDeadlock,
  onSelectAgent,
}) => {
  return (
    <div className="space-y-6">
      {/* Executive Queue Health Strip */}
      <section className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <div className="p-5 border-b lg:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Open-Attempted Queue
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-amber-700 font-mono tabular-nums tracking-tight">
            {analytics.openAttemptedCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.staleOpen7Count.toLocaleString()} aging ≥7d ·{' '}
            {analytics.staleOpen14Count.toLocaleString()} aging ≥14d
          </p>
        </div>

        <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Unassigned Open Leads
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-rose-700 font-mono tabular-nums tracking-tight">
            {analytics.unassignedOpenCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.openAttemptedCount > 0
              ? (
                  (analytics.unassignedOpenCount / analytics.openAttemptedCount) *
                  100
                ).toFixed(1)
              : '0.0'}
            % of Open-Attempted have no owner
          </p>
        </div>

        <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200/90">
          <p className="text-xs font-medium text-slate-500">
            Open Without Follow-Up Date
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {analytics.openWithoutFollowupCount.toLocaleString()}
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.openAttemptedCount > 0
              ? (
                  (analytics.openWithoutFollowupCount /
                    analytics.openAttemptedCount) *
                  100
                ).toFixed(1)
              : '0.0'}
            % missing next scheduled touch
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Visit → Booking Conversion
          </p>
          <p className="mt-3 text-[26px] leading-none font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {analytics.siteVisitCount > 0
              ? ((analytics.reconciledBookingCount / analytics.siteVisitCount) * 100).toFixed(1)
              : '0.0'}
            %
          </p>
          <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.reconciledBookingCount} reconciled bookings from {analytics.siteVisitCount} site visits
          </p>
        </div>
      </section>

      {/* Ranked Deadlock Diagnostics */}
      <div className="space-y-4">
        {analytics.deadlocks.map((dl) => (
          <article
            key={dl.key}
            className="surface-card p-6"
          >
            {/* Header Row */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {dl.severity === 'Critical' ? (
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                  ) : dl.severity === 'High' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span
                    className={`font-semibold ${
                      dl.severity === 'Critical'
                        ? 'text-red-700'
                        : dl.severity === 'High'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {dl.severity} Bottleneck
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500">{dl.stage}</span>
                </div>

                <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                  0{dl.rank}. {dl.title}
                </h2>
              </div>

              <div className="flex items-center gap-6 shrink-0">
                <div className="text-right">
                  <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                    {dl.affectedCount.toLocaleString()}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    {dl.pctOfScope.toFixed(1)}% {dl.scopeLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    dl.isMisDeadlock
                      ? onInspectMisDeadlock()
                      : onInspectDeadlock(dl.key as DeadlockDrilldownKey)
                  }
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {dl.isMisDeadlock ? 'Inspect MIS offers' : 'Inspect leads'}{' '}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Body Split: Diagnosis & Recommended Action + Top Culprits */}
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {dl.primaryMetricLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {dl.primaryMetricValue}
                  </p>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{dl.summary}</p>

                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-900">
                    Recommended Operational Fix
                  </p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {dl.recommendedAction}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 lg:border-l lg:border-slate-100 lg:pl-6">
                <p className="text-xs font-semibold text-slate-700 mb-3">
                  Primary Contributors in Current Filter
                </p>
                {dl.topCulprits.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No single segment meets threshold in the current filtered slice.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {dl.topCulprits.map((c) => (
                      <div
                        key={c.label}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{c.label}</p>
                          <p className="text-slate-500 truncate">{c.detail}</p>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                          {c.rate.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Assigned Sales Agent Queue & Conversion Table */}
      <section className="surface-card overflow-hidden">
        <div className="p-6 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Assigned Sales Agent Workload &amp; Backlog
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Top agents by assigned lead volume showing stale Open-Attempted queues and visit conversion (click an agent to inspect their leads)
          </p>
        </div>

        {analytics.byAgent.length === 0 ? (
          <p className="text-xs text-slate-500 px-6 pb-6">
            No assigned sales agents present in the current filter slice.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 pl-6 pr-4">Assigned Sales Agent</th>
                  <th className="py-3 px-3 text-right">Assigned</th>
                  <th className="py-3 px-3 text-right">Contacted</th>
                  <th className="py-3 px-3 text-right">Contact Rate</th>
                  <th className="py-3 px-3 text-right">Stale Open ≥7d</th>
                  <th className="py-3 px-3 text-right">Site Visits</th>
                  <th className="py-3 pl-3 pr-6 text-right">Bookings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {analytics.byAgent.slice(0, 12).map((agent) => (
                  <tr
                    key={agent.name}
                    onClick={() => onSelectAgent(agent.name)}
                    className="h-10 cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 pl-6 pr-4 font-medium text-slate-900">
                      {agent.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {agent.total.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 font-medium">
                      {agent.contacted.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {agent.contactRate.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                      <span
                        className={
                          agent.staleOpen > 20
                            ? 'text-rose-700'
                            : agent.staleOpen > 0
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }
                      >
                        {agent.staleOpen.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {agent.siteVisits.toLocaleString()}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {agent.bookings.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
