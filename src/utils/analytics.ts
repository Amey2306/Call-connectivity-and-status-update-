import {
  DashboardAnalytics,
  DeadlockDiagnostic,
  DeadlockDrilldownKey,
  DispositionGroup,
  DispositionItem,
  FilterState,
  LeadRecord,
  MisAnalytics,
  MisDealRecord,
  MisMonthlyPoint,
  MisSegmentSummary,
  NotContactedSubReason,
  PlatformDimension,
  PlatformMatrixRow,
  PlatformMatrixSummary,
  SegmentMetric,
} from '../types/lead';

export const DEFAULT_FILTERS: FilterState = {
  city: 'All',
  project: 'All',
  vendor: 'All',
  mediaSubType: 'All',
  datePreset: 'all',
  contactFilter: 'all',
  dispositionFilter: 'All',
  enquiryStatusFilter: 'All',
  deadlockKey: 'all',
  searchQuery: '',
};

export function formatINRCompact(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return '₹0';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function matchesDeadlock(lead: LeadRecord, key: DeadlockDrilldownKey): boolean {
  switch (key) {
    case 'all':
      return true;
    case 'unreachable_dialer_burn':
      return lead.contactState === 'Not Contacted';
    case 'not_enquired_leakage':
      return (
        lead.lostReason === 'Not Enquired' ||
        lead.lostReason === 'Invalid Enquiry' ||
        lead.lostReason === 'Channel Partner'
      );
    case 'stale_open_queue':
      return lead.enquiryStatus === 'Open - Attempted';
    case 'post_discussion_ghosting':
      return (
        lead.lostReason === 'NC Post Discussion' ||
        lead.lostReason === 'Budget' ||
        lead.lostReason === 'Location' ||
        lead.lostReason === 'Location - Other City'
      );
    case 'visit_to_booking_cliff':
      return (
        (lead.siteVisitFlag ||
          lead.enquiryStatus === 'Virtual Meeting Done' ||
          lead.enquiryStatus === 'Appointment Proposed' ||
          lead.enquiryStatus === 'Home Visit Request' ||
          lead.enquiryStatus === 'Assigned to Sales') &&
        !lead.bookingFlag
      );
  }
}

export function filterLeads(
  leads: LeadRecord[],
  filters: FilterState,
  referenceDateISO: string
): LeadRecord[] {
  const refMs = referenceDateISO
    ? new Date(`${referenceDateISO}T00:00:00Z`).getTime()
    : Date.now();
  const q = filters.searchQuery.trim().toLowerCase();

  return leads.filter((l) => {
    if (filters.city !== 'All' && l.city !== filters.city) return false;
    if (filters.project !== 'All' && l.project !== filters.project) return false;
    if (filters.vendor !== 'All' && l.vendor !== filters.vendor) return false;
    if (filters.mediaSubType !== 'All' && l.mediaSubType !== filters.mediaSubType) return false;

    if (filters.datePreset !== 'all' && l.dateOfEnquiry) {
      if (filters.datePreset === 'oct' && !l.dateOfEnquiry.startsWith('2026-10')) return false;
      if (filters.datePreset === 'nov' && !l.dateOfEnquiry.startsWith('2026-11')) return false;
      if (filters.datePreset === 'dec' && !l.dateOfEnquiry.startsWith('2026-12')) return false;
      if (filters.datePreset === 'last7' || filters.datePreset === 'last14') {
        const ms = new Date(`${l.dateOfEnquiry}T00:00:00Z`).getTime();
        const diffDays = (refMs - ms) / 86400000;
        const limit = filters.datePreset === 'last7' ? 7 : 14;
        if (diffDays > limit) return false;
      }
    }

    if (filters.contactFilter !== 'all' && l.contactState !== filters.contactFilter) return false;
    if (
      filters.dispositionFilter !== 'All' &&
      l.dispositionLabel !== filters.dispositionFilter
    ) {
      return false;
    }
    if (
      filters.enquiryStatusFilter !== 'All' &&
      l.enquiryStatus !== filters.enquiryStatusFilter
    ) {
      return false;
    }
    if (filters.deadlockKey !== 'all' && !matchesDeadlock(l, filters.deadlockKey)) return false;

    if (q) {
      const hay = `${l.id} ${l.contactName} ${l.project} ${l.vendor} ${l.actualVendor} ${l.assignedAgent} ${l.dispositionLabel} ${l.enquiryStatus} ${l.planMix}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function filterMisDeals(
  deals: MisDealRecord[],
  filters: FilterState
): MisDealRecord[] {
  let maxMisDate = '';
  for (const d of deals) {
    if (d.offerDateISO && d.offerDateISO > maxMisDate) maxMisDate = d.offerDateISO;
  }
  const refMs = maxMisDate ? new Date(`${maxMisDate}T00:00:00Z`).getTime() : Date.now();

  return deals.filter((d) => {
    if (filters.city !== 'All' && d.city !== filters.city) return false;
    if (filters.project !== 'All' && d.project !== filters.project) return false;
    if (filters.datePreset !== 'all' && d.offerDateISO) {
      if (filters.datePreset === 'oct' && !d.offerDateISO.startsWith('2026-10')) return false;
      if (filters.datePreset === 'nov' && !d.offerDateISO.startsWith('2026-11')) return false;
      if (filters.datePreset === 'dec' && !d.offerDateISO.startsWith('2026-12')) return false;
      if (filters.datePreset === 'last7' || filters.datePreset === 'last14') {
        const ms = new Date(`${d.offerDateISO}T00:00:00Z`).getTime();
        const diffDays = (refMs - ms) / 86400000;
        const limit = filters.datePreset === 'last7' ? 7 : 14;
        if (diffDays > limit) return false;
      }
    }
    return true;
  });
}

function buildMisSegments(
  deals: MisDealRecord[],
  keyFn: (d: MisDealRecord) => string
): MisSegmentSummary[] {
  const map = new Map<
    string,
    {
      offers: number;
      approved: number;
      pending: number;
      missingKyc: number;
      salesConsideration: number;
      bookingAmount: number;
      matchedDigital: number;
    }
  >();

  for (const d of deals) {
    const name = keyFn(d);
    if (!name) continue;
    let entry = map.get(name);
    if (!entry) {
      entry = {
        offers: 0,
        approved: 0,
        pending: 0,
        missingKyc: 0,
        salesConsideration: 0,
        bookingAmount: 0,
        matchedDigital: 0,
      };
      map.set(name, entry);
    }
    entry.offers++;
    if (d.bookingStatus === 'Deal Approved') entry.approved++;
    else entry.pending++;
    if (!d.hasKycApproval) entry.missingKyc++;
    entry.salesConsideration += d.salesConsideration;
    entry.bookingAmount += d.bookingAmount;
    if (d.matchedInLeadReport) entry.matchedDigital++;
  }

  return [...map.entries()]
    .map(([name, m]) => ({
      name,
      offers: m.offers,
      approved: m.approved,
      pending: m.pending,
      missingKyc: m.missingKyc,
      salesConsideration: m.salesConsideration,
      bookingAmount: m.bookingAmount,
      avgTicket: m.offers > 0 ? m.salesConsideration / m.offers : 0,
      matchedDigital: m.matchedDigital,
    }))
    .sort((a, b) => b.salesConsideration - a.salesConsideration);
}

export function computeMisAnalytics(deals: MisDealRecord[]): MisAnalytics {
  let approvedCount = 0;
  let pendingCount = 0;
  let missingKycCount = 0;
  let approvedWithoutKycCount = 0;
  let totalSalesConsideration = 0;
  let approvedSalesConsideration = 0;
  let pendingSalesConsideration = 0;
  let totalBookingAmount = 0;
  let totalAgreementValue = 0;
  let nriCount = 0;
  let nriSalesConsideration = 0;
  let matchedInLeadReportCount = 0;
  let matchedApprovedCount = 0;
  let matchedSalesConsideration = 0;
  let unsyncedInLeadReportCount = 0;
  let minDate = '';
  let maxDate = '';

  const monthMap = new Map<
    string,
    { approved: number; pending: number; salesConsideration: number }
  >();

  for (const d of deals) {
    if (d.offerDateISO) {
      if (!minDate || d.offerDateISO < minDate) minDate = d.offerDateISO;
      if (!maxDate || d.offerDateISO > maxDate) maxDate = d.offerDateISO;
      const ym = d.offerDateISO.slice(0, 7);
      let mm = monthMap.get(ym);
      if (!mm) {
        mm = { approved: 0, pending: 0, salesConsideration: 0 };
        monthMap.set(ym, mm);
      }
      if (d.bookingStatus === 'Deal Approved') mm.approved++;
      else mm.pending++;
      mm.salesConsideration += d.salesConsideration;
    }

    totalSalesConsideration += d.salesConsideration;
    totalBookingAmount += d.bookingAmount;
    totalAgreementValue += d.agreementValue;

    if (d.bookingStatus === 'Deal Approved') {
      approvedCount++;
      approvedSalesConsideration += d.salesConsideration;
      if (!d.hasKycApproval) approvedWithoutKycCount++;
    } else {
      pendingCount++;
      pendingSalesConsideration += d.salesConsideration;
    }

    if (!d.hasKycApproval) missingKycCount++;

    if (d.isNRI) {
      nriCount++;
      nriSalesConsideration += d.salesConsideration;
    }

    if (d.matchedInLeadReport) {
      matchedInLeadReportCount++;
      matchedSalesConsideration += d.salesConsideration;
      if (d.bookingStatus === 'Deal Approved') matchedApprovedCount++;
      if (d.unsyncedInLeadReport) unsyncedInLeadReportCount++;
    }
  }

  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlySeries: MisMonthlyPoint[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, m]) => {
      const [yyyy, mm] = ym.split('-');
      return {
        month: ym,
        label: `${monthLabels[parseInt(mm, 10) - 1] || mm} ${yyyy}`,
        approved: m.approved,
        pending: m.pending,
        salesConsiderationCr: Number((m.salesConsideration / 1e7).toFixed(2)),
      };
    });

  return {
    totalOffers: deals.length,
    approvedCount,
    pendingCount,
    approvalRate: deals.length > 0 ? (approvedCount / deals.length) * 100 : 0,
    missingKycCount,
    approvedWithoutKycCount,
    totalSalesConsideration,
    approvedSalesConsideration,
    pendingSalesConsideration,
    totalBookingAmount,
    totalAgreementValue,
    avgTicketSize: deals.length > 0 ? totalSalesConsideration / deals.length : 0,
    nriCount,
    nriSalesConsideration,
    matchedInLeadReportCount,
    matchedApprovedCount,
    matchedSalesConsideration,
    unsyncedInLeadReportCount,
    nonLeadReportCount: Math.max(0, deals.length - matchedInLeadReportCount),
    byVertical: buildMisSegments(deals, (d) => d.vertical),
    byProject: buildMisSegments(deals, (d) => d.project),
    byUnitCategory: buildMisSegments(deals, (d) => d.unitCategory),
    byChannelPartner: buildMisSegments(deals, (d) => d.channelPartner),
    byClosingManager: buildMisSegments(deals, (d) => d.closingManager),
    byWalkInSource: buildMisSegments(deals, (d) => d.walkInSource),
    byRequestSource: buildMisSegments(deals, (d) => d.requestSource),
    monthlySeries,
    minDate,
    maxDate,
  };
}

function buildSegmentMetrics(
  leads: LeadRecord[],
  keyFn: (l: LeadRecord) => string
): SegmentMetric[] {
  const map = new Map<
    string,
    {
      total: number;
      contacted: number;
      notContacted: number;
      progressed: number;
      siteVisits: number;
      bookings: number;
      notEnquired: number;
      staleOpen: number;
      attemptsSum: number;
    }
  >();

  for (const l of leads) {
    const name = keyFn(l) || 'Unspecified';
    let entry = map.get(name);
    if (!entry) {
      entry = {
        total: 0,
        contacted: 0,
        notContacted: 0,
        progressed: 0,
        siteVisits: 0,
        bookings: 0,
        notEnquired: 0,
        staleOpen: 0,
        attemptsSum: 0,
      };
      map.set(name, entry);
    }
    entry.total++;
    if (l.contactState === 'Contacted') entry.contacted++;
    else entry.notContacted++;
    if (l.isProgressed) entry.progressed++;
    if (l.siteVisitFlag) entry.siteVisits++;
    if (l.bookingFlag) entry.bookings++;
    if (l.lostReason === 'Not Enquired' || l.lostReason === 'Invalid Enquiry') {
      entry.notEnquired++;
    }
    if (l.isStaleOpen) entry.staleOpen++;
    entry.attemptsSum += l.callAttempts;
  }

  return [...map.entries()]
    .map(([name, m]) => ({
      name,
      total: m.total,
      contacted: m.contacted,
      notContacted: m.notContacted,
      contactRate: m.total > 0 ? (m.contacted / m.total) * 100 : 0,
      progressed: m.progressed,
      siteVisits: m.siteVisits,
      bookings: m.bookings,
      notEnquired: m.notEnquired,
      notEnquiredRate: m.contacted > 0 ? (m.notEnquired / m.contacted) * 100 : 0,
      staleOpen: m.staleOpen,
      avgAttempts: m.total > 0 ? m.attemptsSum / m.total : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeAnalytics(
  leads: LeadRecord[],
  misAnalytics?: MisAnalytics
): DashboardAnalytics {
  const totalLeads = leads.length;
  let contactedCount = 0;
  let notContactedCount = 0;
  let progressedCount = 0;
  let siteVisitCount = 0;
  let virtualMeetingCount = 0;
  let walkInCount = 0;
  let bookingCount = 0;
  let reconciledBookingCount = 0;
  let reconciledRevenue = 0;
  let openAttemptedCount = 0;
  let staleOpen7Count = 0;
  let staleOpen14Count = 0;
  let unassignedOpenCount = 0;
  let openWithoutFollowupCount = 0;
  let attemptsSumAll = 0;
  let attemptsSumNC = 0;
  let ncClosedCount = 0;

  const ncReasonMap = new Map<NotContactedSubReason, number>([
    ['Closed - Not Contactable', 0],
    ['Open - Unconnected Loop', 0],
    ['Invalid / Incomplete Number', 0],
  ]);

  const dialerTotals = {
    'Ringing / No Response': 0,
    'Client Busy': 0,
    'Hung Up / Blank Call': 0,
    'Voicemail': 0,
    'SIM / Network Issue': 0,
    'Call Rejected': 0,
    'Invalid Number': 0,
  };

  const attemptBuckets = [
    { label: '0 attempts', min: 0, max: 0, contacted: 0, notContacted: 0 },
    { label: '1–5', min: 1, max: 5, contacted: 0, notContacted: 0 },
    { label: '6–10', min: 6, max: 10, contacted: 0, notContacted: 0 },
    { label: '11–20', min: 11, max: 20, contacted: 0, notContacted: 0 },
    { label: '21–30', min: 21, max: 30, contacted: 0, notContacted: 0 },
    { label: '31+', min: 31, max: 99999, contacted: 0, notContacted: 0 },
  ];

  const dailyMap = new Map<
    string,
    { total: number; contacted: number; notContacted: number; progressed: number }
  >();

  const dispMap = new Map<string, { group: DispositionGroup; count: number }>();
  const groupTotals = new Map<DispositionGroup, number>([
    ['Active Pipeline', 0],
    ['Quality & Intent Rejection', 0],
    ['Post-Discussion Drop-Off', 0],
    ['Product & Commercial Mismatch', 0],
  ]);

  let minDate = '';
  let maxDate = '';

  for (const l of leads) {
    attemptsSumAll += l.callAttempts;

    if (l.dateOfEnquiry) {
      if (!minDate || l.dateOfEnquiry < minDate) minDate = l.dateOfEnquiry;
      if (!maxDate || l.dateOfEnquiry > maxDate) maxDate = l.dateOfEnquiry;
      let d = dailyMap.get(l.dateOfEnquiry);
      if (!d) {
        d = { total: 0, contacted: 0, notContacted: 0, progressed: 0 };
        dailyMap.set(l.dateOfEnquiry, d);
      }
      d.total++;
      if (l.contactState === 'Contacted') d.contacted++;
      else d.notContacted++;
      if (l.isProgressed) d.progressed++;
    }

    if (l.contactState === 'Contacted') {
      contactedCount++;
      if (l.dispositionGroup) {
        groupTotals.set(
          l.dispositionGroup,
          (groupTotals.get(l.dispositionGroup) || 0) + 1
        );
        const existing = dispMap.get(l.dispositionLabel);
        if (existing) existing.count++;
        else dispMap.set(l.dispositionLabel, { group: l.dispositionGroup, count: 1 });
      }
    } else {
      notContactedCount++;
      if (l.notContactedReason) {
        ncReasonMap.set(
          l.notContactedReason,
          (ncReasonMap.get(l.notContactedReason) || 0) + 1
        );
      }
    }

    if (l.lostReason === 'Not Contactable') {
      ncClosedCount++;
      attemptsSumNC += l.callAttempts;
    }

    if (l.isProgressed) progressedCount++;
    if (l.siteVisitFlag) siteVisitCount++;
    if (l.enquiryStatus === 'Virtual Meeting Done') virtualMeetingCount++;
    if (l.walkInFlag) walkInCount++;
    if (l.bookingStatus.toLowerCase() === 'booking done') bookingCount++;
    if (l.bookingFlag) reconciledBookingCount++;
    if (l.misTotalConsideration > 0) reconciledRevenue += l.misTotalConsideration;

    if (l.enquiryStatus === 'Open - Attempted') {
      openAttemptedCount++;
      if (l.ageDays >= 7) staleOpen7Count++;
      if (l.ageDays >= 14) staleOpen14Count++;
      if (!l.assignedAgent) unassignedOpenCount++;
      if (!l.followUpDateTime) openWithoutFollowupCount++;
    }

    dialerTotals['Ringing / No Response'] += l.dialerCounts.ringing;
    dialerTotals['Client Busy'] += l.dialerCounts.busy;
    dialerTotals['Hung Up / Blank Call'] += l.dialerCounts.hungUp;
    dialerTotals['Voicemail'] += l.dialerCounts.voicemail;
    dialerTotals['SIM / Network Issue'] += l.dialerCounts.network;
    dialerTotals['Call Rejected'] += l.dialerCounts.rejected;
    dialerTotals['Invalid Number'] += l.dialerCounts.invalid;

    for (const b of attemptBuckets) {
      if (l.callAttempts >= b.min && l.callAttempts <= b.max) {
        if (l.contactState === 'Contacted') b.contacted++;
        else b.notContacted++;
        break;
      }
    }
  }

  const totalLoggedDialEvents = Object.values(dialerTotals).reduce((a, b) => a + b, 0);
  const dialerOutcomeBreakdown = Object.entries(dialerTotals)
    .map(([label, count]) => ({
      label,
      count,
      pct: totalLoggedDialEvents > 0 ? (count / totalLoggedDialEvents) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const notContactedBreakdown = [...ncReasonMap.entries()].map(([label, count]) => ({
    label,
    count,
    pct: notContactedCount > 0 ? (count / notContactedCount) * 100 : 0,
  }));

  const dispositions: DispositionItem[] = [...dispMap.entries()]
    .map(([label, { group, count }]) => ({
      label,
      group,
      count,
      pctOfContacted: contactedCount > 0 ? (count / contactedCount) * 100 : 0,
      pctOfTotal: totalLeads > 0 ? (count / totalLeads) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const groupColors: Record<DispositionGroup, string> = {
    'Active Pipeline': '#16A34A',
    'Quality & Intent Rejection': '#DC2626',
    'Post-Discussion Drop-Off': '#D97706',
    'Product & Commercial Mismatch': '#475569',
  };

  const dispositionGroups = (
    [
      'Active Pipeline',
      'Quality & Intent Rejection',
      'Product & Commercial Mismatch',
      'Post-Discussion Drop-Off',
    ] as DispositionGroup[]
  ).map((group) => {
    const count = groupTotals.get(group) || 0;
    return {
      group,
      count,
      pctOfContacted: contactedCount > 0 ? (count / contactedCount) * 100 : 0,
      color: groupColors[group],
    };
  });

  const visitsAndMeetings = leads.filter(
    (l) => l.siteVisitFlag || l.enquiryStatus === 'Virtual Meeting Done'
  ).length;

  const rawFunnel = [
    { key: 'received', label: 'Leads Received', count: totalLeads, color: '#0F172A' },
    { key: 'contacted', label: 'Call Connected', count: contactedCount, color: '#1D4ED8' },
    {
      key: 'progressed',
      label: 'Qualified / Active Pipeline',
      count: progressedCount,
      color: '#0284C7',
    },
    {
      key: 'visited',
      label: 'Site Visit / Virtual Meeting',
      count: visitsAndMeetings,
      color: '#0D9488',
    },
    {
      key: 'booked',
      label:
        reconciledBookingCount > bookingCount
          ? 'Bookings Done (MIS Reconciled)'
          : 'Booking Done',
      count: reconciledBookingCount,
      color: '#16A34A',
    },
  ];

  const funnel = rawFunnel.map((stage, idx) => {
    const prev = idx === 0 ? stage.count : rawFunnel[idx - 1].count;
    return {
      ...stage,
      pctOfTotal: totalLeads > 0 ? (stage.count / totalLeads) * 100 : 0,
      stepConversionPct: prev > 0 ? (stage.count / prev) * 100 : 0,
      dropOffCount: idx === 0 ? 0 : Math.max(0, prev - stage.count),
    };
  });

  const dailySeries = [...dailyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, d]) => {
      const [, mm, dd] = date.split('-');
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const label = `${parseInt(dd, 10)} ${months[parseInt(mm, 10) - 1] || mm}`;
      return {
        date,
        label,
        total: d.total,
        contacted: d.contacted,
        notContacted: d.notContacted,
        progressed: d.progressed,
        contactRate: d.total > 0 ? (d.contacted / d.total) * 100 : 0,
      };
    });

  const byVendor = buildSegmentMetrics(leads, (l) => l.vendor);
  const byProject = buildSegmentMetrics(leads, (l) => l.project);
  const byMediaSubType = buildSegmentMetrics(leads, (l) => l.mediaSubType);
  const byCity = buildSegmentMetrics(leads, (l) => l.city);
  const byAgent = buildSegmentMetrics(
    leads.filter((l) => l.assignedAgent !== ''),
    (l) => l.assignedAgent
  );
  const byPlanMix = buildSegmentMetrics(leads, (l) => l.planMix);

  const notEnquiredLeads = leads.filter(
    (l) =>
      l.lostReason === 'Not Enquired' ||
      l.lostReason === 'Invalid Enquiry' ||
      l.lostReason === 'Channel Partner'
  );
  const postDiscussionMismatchLeads = leads.filter(
    (l) =>
      l.lostReason === 'NC Post Discussion' ||
      l.lostReason === 'Budget' ||
      l.lostReason === 'Location' ||
      l.lostReason === 'Location - Other City'
  );
  const stuckBottomFunnelLeads = leads.filter(
    (l) =>
      (l.siteVisitFlag ||
        l.enquiryStatus === 'Virtual Meeting Done' ||
        l.enquiryStatus === 'Appointment Proposed' ||
        l.enquiryStatus === 'Home Visit Request' ||
        l.enquiryStatus === 'Assigned to Sales') &&
      !l.bookingFlag
  );

  const avgAttemptsNC = ncClosedCount > 0 ? attemptsSumNC / ncClosedCount : 0;

  const worstUnreachableVendors = byVendor
    .filter((v) => v.total >= 20)
    .sort((a, b) => b.notContacted / b.total - a.notContacted / a.total)
    .slice(0, 4)
    .map((v) => ({
      label: v.name,
      count: v.notContacted,
      rate: 100 - v.contactRate,
      detail: `${v.notContacted.toLocaleString()} of ${v.total.toLocaleString()} unreachable`,
    }));

  const worstNotEnquiredVendors = byVendor
    .filter((v) => v.contacted >= 20)
    .sort((a, b) => b.notEnquiredRate - a.notEnquiredRate)
    .slice(0, 4)
    .map((v) => ({
      label: v.name,
      count: v.notEnquired,
      rate: v.notEnquiredRate,
      detail: `${v.notEnquired.toLocaleString()} of ${v.contacted.toLocaleString()} connected`,
    }));

  const worstStaleProjects = byProject
    .filter((p) => p.staleOpen > 0)
    .sort((a, b) => b.staleOpen - a.staleOpen)
    .slice(0, 4)
    .map((p) => ({
      label: p.name,
      count: p.staleOpen,
      rate: p.total > 0 ? (p.staleOpen / p.total) * 100 : 0,
      detail: `${p.staleOpen.toLocaleString()} open ≥7d`,
    }));

  const mismatchBreakdownCounts = [
    {
      label: 'NC Post Discussion',
      count: leads.filter((l) => l.lostReason === 'NC Post Discussion').length,
    },
    {
      label: 'Location & Other City',
      count: leads.filter(
        (l) => l.lostReason === 'Location' || l.lostReason === 'Location - Other City'
      ).length,
    },
    {
      label: 'Budget Mismatch',
      count: leads.filter((l) => l.lostReason === 'Budget').length,
    },
    {
      label: 'Inventory / Ready Possession',
      count: leads.filter(
        (l) =>
          l.lostReason === 'Inventory not available' ||
          l.lostReason === 'Ready Possession'
      ).length,
    },
  ]
    .sort((a, b) => b.count - a.count)
    .map((item) => ({
      label: item.label,
      count: item.count,
      rate: contactedCount > 0 ? (item.count / contactedCount) * 100 : 0,
      detail: `${item.count.toLocaleString()} connected leads lost`,
    }));

  const worstVisitProjects = byProject
    .filter((p) => p.siteVisits >= 5)
    .sort((a, b) => b.siteVisits - b.bookings - (a.siteVisits - a.bookings))
    .slice(0, 4)
    .map((p) => ({
      label: p.name,
      count: p.siteVisits - p.bookings,
      rate: p.siteVisits > 0 ? (p.bookings / p.siteVisits) * 100 : 0,
      detail: `${p.siteVisits} visits · ${p.bookings} booked`,
    }));

  const deadlocks: DeadlockDiagnostic[] = [
    {
      key: 'unreachable_dialer_burn',
      rank: 1,
      title: 'Top-of-Funnel Unreachability & Dialer Burn',
      stage: 'Stage 1 → 2 (Lead Intake to First Connect)',
      severity:
        totalLeads > 0 && notContactedCount / totalLeads >= 0.3
          ? 'Critical'
          : 'High',
      affectedCount: notContactedCount,
      pctOfScope: totalLeads > 0 ? (notContactedCount / totalLeads) * 100 : 0,
      scopeLabel: 'of total leads received',
      primaryMetricLabel: 'Avg. dials before closing Not Contactable',
      primaryMetricValue: `${avgAttemptsNC.toFixed(1)} dials`,
      summary: `${notContactedCount.toLocaleString()} leads never connected (${
        ncReasonMap.get('Closed - Not Contactable')?.toLocaleString() || 0
      } closed Not Contactable, ${
        ncReasonMap.get('Open - Unconnected Loop')?.toLocaleString() || 0
      } stuck in Open-Attempted, ${
        ncReasonMap.get('Invalid / Incomplete Number')?.toLocaleString() || 0
      } invalid numbers). Agents average ${avgAttemptsNC.toFixed(
        1
      )} dial attempts before closing unreachable leads.`,
      recommendedAction:
        'Cap automated retry cadence at 8–10 attempts, trigger WhatsApp opt-in after attempt 3, and enforce OTP phone verification on high-bounce vendor forms.',
      topCulprits: worstUnreachableVendors,
    },
    {
      key: 'not_enquired_leakage',
      rank: 2,
      title: '"Not Enquired" & Junk Lead Leakage After Connect',
      stage: 'Stage 2 (Post-Connect Qualification)',
      severity:
        contactedCount > 0 && notEnquiredLeads.length / contactedCount >= 0.2
          ? 'Critical'
          : 'High',
      affectedCount: notEnquiredLeads.length,
      pctOfScope:
        contactedCount > 0 ? (notEnquiredLeads.length / contactedCount) * 100 : 0,
      scopeLabel: 'of connected calls',
      primaryMetricLabel: 'Denied enquiring ("Not Enquired")',
      primaryMetricValue: `${leads
        .filter((l) => l.lostReason === 'Not Enquired')
        .length.toLocaleString()} leads`,
      summary: `${notEnquiredLeads.length.toLocaleString()} connected leads were immediately disqualified as Not Enquired, Invalid Enquiry, or Channel Partner — representing direct media spend wastage and telecaller capacity drain.`,
      recommendedAction:
        'Audit instant-form auto-fill campaigns on top offending vendors; add one intent-confirmation question (preferred BHK & visit timeframe) before lead submission.',
      topCulprits: worstNotEnquiredVendors,
    },
    {
      key: 'stale_open_queue',
      rank: 3,
      title: 'Stagnant & Unassigned Open-Attempted Queue',
      stage: 'Stage 1–2 (Active Follow-Up Queue)',
      severity:
        openAttemptedCount > 0 && unassignedOpenCount / openAttemptedCount >= 0.5
          ? 'Critical'
          : 'High',
      affectedCount: openAttemptedCount,
      pctOfScope: totalLeads > 0 ? (openAttemptedCount / totalLeads) * 100 : 0,
      scopeLabel: 'of total leads still Open-Attempted',
      primaryMetricLabel: 'Unassigned / No follow-up scheduled',
      primaryMetricValue: `${unassignedOpenCount.toLocaleString()} unassigned`,
      summary: `${openAttemptedCount.toLocaleString()} leads remain in Open-Attempted, with ${staleOpen7Count.toLocaleString()} aging ≥7 days (${staleOpen14Count.toLocaleString()} ≥14 days). ${unassignedOpenCount.toLocaleString()} have no Assigned Sales Agent and ${openWithoutFollowupCount.toLocaleString()} lack a Follow-up Date.`,
      recommendedAction:
        'Enforce mandatory sales-agent round-robin assignment and follow-up timestamp SLA within 24 hours; auto-close leads with >10 failed dials and no engagement.',
      topCulprits: worstStaleProjects,
    },
    {
      key: 'post_discussion_ghosting',
      rank: 4,
      title: 'Post-Discussion Drop-Off & Commercial Mismatch',
      stage: 'Stage 2 → 3 (Discovery to Site Visit)',
      severity: 'High',
      affectedCount: postDiscussionMismatchLeads.length,
      pctOfScope:
        contactedCount > 0
          ? (postDiscussionMismatchLeads.length / contactedCount) * 100
          : 0,
      scopeLabel: 'of connected calls',
      primaryMetricLabel: 'Went dark after first call (NC Post Discussion)',
      primaryMetricValue: `${leads
        .filter((l) => l.lostReason === 'NC Post Discussion')
        .length.toLocaleString()} leads`,
      summary: `After a live conversation, ${leads
        .filter((l) => l.lostReason === 'NC Post Discussion')
        .length.toLocaleString()} prospects went silent (NC Post Discussion) while ${leads
        .filter(
          (l) =>
            l.lostReason === 'Budget' ||
            l.lostReason === 'Location' ||
            l.lostReason === 'Location - Other City'
        )
        .length.toLocaleString()} dropped due to Budget or Location mismatch.`,
      recommendedAction:
        'Display starting price band and exact micro-market location clearly on ad creatives; trigger instant brochure + virtual tour follow-up within 15 minutes of first connected call.',
      topCulprits: mismatchBreakdownCounts,
    },
    {
      key: 'visit_to_booking_cliff',
      rank: 5,
      title: 'Mid-to-Bottom Funnel Conversion Cliff (Visit → Booking)',
      stage: 'Stage 3 → 4 (Site Visit / Proposal to Booking)',
      severity:
        siteVisitCount > 0 && reconciledBookingCount / siteVisitCount < 0.08
          ? 'Critical'
          : 'Moderate',
      affectedCount: stuckBottomFunnelLeads.length,
      pctOfScope:
        progressedCount > 0
          ? (stuckBottomFunnelLeads.length / progressedCount) * 100
          : 0,
      scopeLabel: 'of progressed pipeline unconverted',
      primaryMetricLabel: 'Reconciled Site Visit → Booking conversion',
      primaryMetricValue: `${
        siteVisitCount > 0
          ? ((reconciledBookingCount / siteVisitCount) * 100).toFixed(1)
          : '0.0'
      }% (${reconciledBookingCount}/${siteVisitCount})`,
      summary: `Out of ${siteVisitCount.toLocaleString()} Site Visits Done and ${virtualMeetingCount.toLocaleString()} Virtual Meetings in the inbound lead funnel, ${reconciledBookingCount.toLocaleString()} bookings have closed after MIS reconciliation (${bookingCount} in the raw lead report + ${Math.max(
        0,
        reconciledBookingCount - bookingCount
      )} additional closures caught in MIS).`,
      recommendedAction:
        'Run weekly senior deal-desk reviews on all Site Visit Done leads aged >7 days without an Offer No., and compare direct digital closing scripts against high-converting CP desks.',
      topCulprits: worstVisitProjects,
    },
  ];

  // Add Deadlock #6 when MIS Report is loaded
  if (misAnalytics && misAnalytics.totalOffers > 0) {
    const misBottleneckProjects = misAnalytics.byProject
      .filter((p) => p.pending > 0 || p.missingKyc > 0)
      .sort((a, b) => b.pending + b.missingKyc - (a.pending + a.missingKyc))
      .slice(0, 4)
      .map((p) => ({
        label: p.name,
        count: p.pending,
        rate: p.offers > 0 ? ((p.pending + p.missingKyc) / p.offers) * 100 : 0,
        detail: `${p.pending} pending approval · ${p.missingKyc} missing KYC`,
      }));

    deadlocks.push({
      key: 'mis_approval_sync_bottleneck',
      rank: 6,
      title: 'MIS Post-Offer Deal Approval, KYC & CRM Sync Bottleneck',
      stage: 'Stage 4 → 5 (Offer Generated to Deal Approved & Revenue Recognition)',
      severity: misAnalytics.pendingCount >= 10 ? 'Critical' : 'High',
      affectedCount: misAnalytics.pendingCount + misAnalytics.approvedWithoutKycCount,
      pctOfScope:
        misAnalytics.totalOffers > 0
          ? ((misAnalytics.pendingCount + misAnalytics.approvedWithoutKycCount) /
              misAnalytics.totalOffers) *
            100
          : 0,
      scopeLabel: 'of MIS offers blocked or lacking KYC',
      primaryMetricLabel: 'Revenue stuck awaiting Deal Approval',
      primaryMetricValue: `${formatINRCompact(
        misAnalytics.pendingSalesConsideration
      )} (${misAnalytics.pendingCount} offers)`,
      summary: `In the MIS Report (${misAnalytics.totalOffers.toLocaleString()} offers worth ${formatINRCompact(
        misAnalytics.totalSalesConsideration
      )}), ${misAnalytics.pendingCount} offers (${formatINRCompact(
        misAnalytics.pendingSalesConsideration
      )}) are still awaiting Deal Approval and ${
        misAnalytics.missingKycCount
      } lack KYC sign-off. Additionally, ${
        misAnalytics.unsyncedInLeadReportCount
      } Deal-Approved MIS bookings matched to the Weekly Lead Report were still blank in the Lead Report's Booking Status column.`,
      recommendedAction:
        'Expedite KYC verification and Deal Approval sign-offs on pending Dec/Nov offers to unlock blocked revenue, and automate bi-directional Booking Status sync between MIS and the Lead CRM.',
      topCulprits: misBottleneckProjects,
      isMisDeadlock: true,
    });
  }

  return {
    totalLeads,
    contactedCount,
    notContactedCount,
    contactedRate: totalLeads > 0 ? (contactedCount / totalLeads) * 100 : 0,
    notContactedRate: totalLeads > 0 ? (notContactedCount / totalLeads) * 100 : 0,
    notContactedBreakdown,
    progressedCount,
    progressedRateOfContacted:
      contactedCount > 0 ? (progressedCount / contactedCount) * 100 : 0,
    siteVisitCount,
    virtualMeetingCount,
    walkInCount,
    bookingCount,
    reconciledBookingCount,
    reconciledRevenue,
    openAttemptedCount,
    staleOpen7Count,
    staleOpen14Count,
    unassignedOpenCount,
    openWithoutFollowupCount,
    avgDialAttemptsAll: totalLeads > 0 ? attemptsSumAll / totalLeads : 0,
    avgDialAttemptsNotContactable: avgAttemptsNC,
    totalLoggedDialEvents,
    dialerOutcomeBreakdown,
    attemptBucketDistribution: attemptBuckets.map((b) => ({
      bucket: b.label,
      contacted: b.contacted,
      notContacted: b.notContacted,
    })),
    funnel,
    dailySeries,
    dispositions,
    dispositionGroups,
    byVendor,
    byProject,
    byMediaSubType,
    byCity,
    byAgent,
    byPlanMix,
    deadlocks,
    minDate,
    maxDate,
  };
}

export function computePlatformMatrix(
  leads: LeadRecord[],
  dimension: PlatformDimension
): PlatformMatrixSummary {
  const keyFn = (l: LeadRecord): string => {
    if (dimension === 'mediaSubType') return l.mediaSubType || 'Unspecified';
    if (dimension === 'actualVendor') return l.actualVendor || 'Direct / Unattributed';
    return l.vendor || 'Unspecified';
  };

  const globalStatusCounts: Record<string, number> = {};
  const map = new Map<
    string,
    {
      totalLeads: number;
      contacted: number;
      capiCount: number;
      apCount: number;
      visitApCount: number;
      adCount: number;
      apConvertedToAdCount: number;
      siteVisits: number;
      virtualMeetings: number;
      bookings: number;
      statusCounts: Record<string, number>;
    }
  >();

  let totalLeads = 0;
  let contacted = 0;
  let capiCount = 0;
  let apCount = 0;
  let visitApCount = 0;
  let adCount = 0;
  let apConvertedToAdCount = 0;
  let siteVisits = 0;
  let virtualMeetings = 0;
  let bookings = 0;

  for (const l of leads) {
    totalLeads++;
    const platform = keyFn(l);
    let entry = map.get(platform);
    if (!entry) {
      entry = {
        totalLeads: 0,
        contacted: 0,
        capiCount: 0,
        apCount: 0,
        visitApCount: 0,
        adCount: 0,
        apConvertedToAdCount: 0,
        siteVisits: 0,
        virtualMeetings: 0,
        bookings: 0,
        statusCounts: {},
      };
      map.set(platform, entry);
    }

    entry.totalLeads++;
    if (l.contactState === 'Contacted') {
      entry.contacted++;
      contacted++;
    }
    if (l.capiTopFunnel) {
      entry.capiCount++;
      capiCount++;
    }
    if (l.apProposedFlag) {
      entry.apCount++;
      apCount++;
    }
    if (l.visitApFlag) {
      entry.visitApCount++;
      visitApCount++;
    }
    if (l.walkInFlag) {
      entry.adCount++;
      adCount++;
    }
    if (l.apProposedFlag && l.walkInFlag) {
      entry.apConvertedToAdCount++;
      apConvertedToAdCount++;
    }
    if (l.siteVisitFlag) {
      entry.siteVisits++;
      siteVisits++;
    }
    if (l.enquiryStatus === 'Virtual Meeting Done') {
      entry.virtualMeetings++;
      virtualMeetings++;
    }
    if (l.bookingFlag) {
      entry.bookings++;
      bookings++;
    }

    const st = l.enquiryStatus || 'Unknown';
    entry.statusCounts[st] = (entry.statusCounts[st] || 0) + 1;
    globalStatusCounts[st] = (globalStatusCounts[st] || 0) + 1;
  }

  const statusColumns = Object.entries(globalStatusCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([status]) => status);

  const rows: PlatformMatrixRow[] = [...map.entries()]
    .map(([platform, m]) => ({
      platform,
      totalLeads: m.totalLeads,
      sharePct: totalLeads > 0 ? (m.totalLeads / totalLeads) * 100 : 0,
      contacted: m.contacted,
      contactRate: m.totalLeads > 0 ? (m.contacted / m.totalLeads) * 100 : 0,
      capiCount: m.capiCount,
      capiPct: m.totalLeads > 0 ? (m.capiCount / m.totalLeads) * 100 : 0,
      apCount: m.apCount,
      apPct: m.totalLeads > 0 ? (m.apCount / m.totalLeads) * 100 : 0,
      visitApCount: m.visitApCount,
      adCount: m.adCount,
      apConvertedToAdCount: m.apConvertedToAdCount,
      adPctOfAp: m.apCount > 0 ? (m.apConvertedToAdCount / m.apCount) * 100 : null,
      rawAdOverApPct: m.apCount > 0 ? (m.adCount / m.apCount) * 100 : null,
      adPctOfLeads: m.totalLeads > 0 ? (m.adCount / m.totalLeads) * 100 : 0,
      siteVisits: m.siteVisits,
      virtualMeetings: m.virtualMeetings,
      bookings: m.bookings,
      statusCounts: m.statusCounts,
    }))
    .sort((a, b) => b.totalLeads - a.totalLeads);

  return {
    rows,
    statusColumns,
    totals: {
      totalLeads,
      contacted,
      contactRate: totalLeads > 0 ? (contacted / totalLeads) * 100 : 0,
      capiCount,
      capiPct: totalLeads > 0 ? (capiCount / totalLeads) * 100 : 0,
      apCount,
      apPct: totalLeads > 0 ? (apCount / totalLeads) * 100 : 0,
      visitApCount,
      adCount,
      apConvertedToAdCount,
      adPctOfAp: apCount > 0 ? (apConvertedToAdCount / apCount) * 100 : null,
      rawAdOverApPct: apCount > 0 ? (adCount / apCount) * 100 : null,
      adPctOfLeads: totalLeads > 0 ? (adCount / totalLeads) * 100 : 0,
      siteVisits,
      virtualMeetings,
      bookings,
      statusCounts: globalStatusCounts,
    },
  };
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const [yyyy, mm, dd] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${parseInt(dd, 10)} ${months[parseInt(mm, 10) - 1] || mm} ${yyyy}`;
}
