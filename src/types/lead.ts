export type ContactState = 'Contacted' | 'Not Contacted';

export type NotContactedSubReason =
  | 'Closed - Not Contactable'
  | 'Open - Unconnected Loop'
  | 'Invalid / Incomplete Number';

export type DispositionGroup =
  | 'Active Pipeline'
  | 'Quality & Intent Rejection'
  | 'Post-Discussion Drop-Off'
  | 'Product & Commercial Mismatch';

export type NavigationView =
  | 'overview'
  | 'contact'
  | 'dispositions'
  | 'platform'
  | 'deadlocks'
  | 'mis'
  | 'explorer';

export type PlatformDimension = 'vendor' | 'mediaSubType' | 'actualVendor';

export type DatePreset = 'all' | 'last7' | 'last14' | 'oct' | 'nov' | 'dec';

export type DeadlockDrilldownKey =
  | 'all'
  | 'unreachable_dialer_burn'
  | 'not_enquired_leakage'
  | 'stale_open_queue'
  | 'post_discussion_ghosting'
  | 'visit_to_booking_cliff';

export interface CallLogEntry {
  text: string;
  agent: string;
  timestamp: string;
  category:
    | 'Ringing / No Response'
    | 'Client Busy'
    | 'Hung Up'
    | 'SIM / Network Issue'
    | 'Voicemail'
    | 'Call Rejected'
    | 'Invalid Number'
    | 'Conversation / Note';
}

export interface MisDealRecord {
  offerNo: string;
  enqId: string;
  project: string;
  city: string;
  customerName: string;
  walkInSource: string;
  vertical: string;
  channelPartner: string;
  sourcingManager: string;
  closingManager: string;
  sourcingTL: string;
  closingTL: string;
  requestSource: string;
  enquiryType: string;
  offerDateISO: string; // YYYY-MM-DD
  offerDateRaw: string;
  superArea: number;
  carpetArea: number;
  unitTypeRaw: string;
  unitCategory: string;
  unitNo: string;
  schemeName: string;
  basicPrice: number;
  salesConsideration: number;
  agreementValue: number;
  bookingName: string;
  bookingStatus: 'Deal Approved' | 'Pending Approval';
  kycApprovedBy: string;
  hasKycApproval: boolean;
  bookingAmount: number;
  fivePercentAmount: number;
  balanceWrt5Pct: number;
  isNRI: boolean;
  internationalCountry: string;
  // Cross-file reconciliation flags populated after joining with Lead Report
  matchedInLeadReport: boolean;
  matchedLeadVendor: string;
  matchedLeadMediaSubType: string;
  matchedLeadStatus: string;
  unsyncedInLeadReport: boolean;
}

export interface LeadRecord {
  id: string;
  contactName: string;
  project: string;
  marketingProject: string;
  city: string;
  vendor: string;
  actualVendor: string;
  mediaType: string;
  mediaSubType: string;
  planMix: string;
  enquirySource: string;
  enquiryStatus: string;
  lostReason: string;
  bookingStatus: string;
  callBackType: string;
  assignedAgent: string;
  followUpDateTime: string;
  dateOfEnquiry: string; // YYYY-MM-DD
  dateOfEnquiryRaw: string; // DD/MM/YYYY
  lastModifiedDate: string; // YYYY-MM-DD
  budget: string;
  locationCheck: string;
  walkInSource: string;
  walkInFlag: boolean;
  siteVisitFlag: boolean;
  apProposedFlag: boolean;
  visitApFlag: boolean;
  bookingFlag: boolean;
  capiTopFunnel: boolean;
  rawComments: string;
  // Derived metrics computed in single pass
  contactState: ContactState;
  notContactedReason: NotContactedSubReason | null;
  dispositionLabel: string;
  dispositionGroup: DispositionGroup | null;
  isProgressed: boolean;
  callAttempts: number;
  ageDays: number;
  isStaleOpen: boolean;
  dialerCounts: {
    ringing: number;
    busy: number;
    hungUp: number;
    network: number;
    voicemail: number;
    rejected: number;
    invalid: number;
  };
  // Enriched from MIS Report join on ENQ Name === Enquiry ID
  misDeals: MisDealRecord[];
  misTotalConsideration: number;
  misApprovedFlag: boolean;
  misPendingFlag: boolean;
}

export interface FilterState {
  city: string;
  project: string;
  vendor: string;
  mediaSubType: string;
  datePreset: DatePreset;
  contactFilter: 'all' | ContactState;
  dispositionFilter: string;
  enquiryStatusFilter: string;
  deadlockKey: DeadlockDrilldownKey;
  searchQuery: string;
}

export interface PlatformMatrixRow {
  platform: string;
  totalLeads: number;
  sharePct: number;
  contacted: number;
  contactRate: number;
  capiCount: number;
  capiPct: number;
  apCount: number;
  apPct: number;
  visitApCount: number;
  adCount: number;
  apConvertedToAdCount: number;
  adPctOfAp: number | null;
  rawAdOverApPct: number | null;
  adPctOfLeads: number;
  siteVisits: number;
  virtualMeetings: number;
  bookings: number;
  statusCounts: Record<string, number>;
}

export interface PlatformMatrixSummary {
  rows: PlatformMatrixRow[];
  statusColumns: string[];
  totals: {
    totalLeads: number;
    contacted: number;
    contactRate: number;
    capiCount: number;
    capiPct: number;
    apCount: number;
    apPct: number;
    visitApCount: number;
    adCount: number;
    apConvertedToAdCount: number;
    adPctOfAp: number | null;
    rawAdOverApPct: number | null;
    adPctOfLeads: number;
    siteVisits: number;
    virtualMeetings: number;
    bookings: number;
    statusCounts: Record<string, number>;
  };
}

export interface FunnelStage {
  key: string;
  label: string;
  count: number;
  pctOfTotal: number;
  stepConversionPct: number;
  dropOffCount: number;
  color: string;
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  total: number;
  contacted: number;
  notContacted: number;
  progressed: number;
  contactRate: number;
}

export interface DispositionItem {
  label: string;
  group: DispositionGroup;
  count: number;
  pctOfContacted: number;
  pctOfTotal: number;
}

export interface SegmentMetric {
  name: string;
  total: number;
  contacted: number;
  notContacted: number;
  contactRate: number;
  progressed: number;
  siteVisits: number;
  bookings: number;
  notEnquired: number;
  notEnquiredRate: number;
  staleOpen: number;
  avgAttempts: number;
}

export interface DeadlockDiagnostic {
  key: DeadlockDrilldownKey | 'mis_approval_sync_bottleneck';
  rank: number;
  title: string;
  stage: string;
  severity: 'Critical' | 'High' | 'Moderate';
  affectedCount: number;
  pctOfScope: number;
  scopeLabel: string;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  summary: string;
  recommendedAction: string;
  topCulprits: { label: string; count: number; rate: number; detail: string }[];
  isMisDeadlock?: boolean;
}

export interface MisSegmentSummary {
  name: string;
  offers: number;
  approved: number;
  pending: number;
  missingKyc: number;
  salesConsideration: number;
  bookingAmount: number;
  avgTicket: number;
  matchedDigital: number;
}

export interface MisMonthlyPoint {
  month: string;
  label: string;
  approved: number;
  pending: number;
  salesConsiderationCr: number;
}

export interface MisAnalytics {
  totalOffers: number;
  approvedCount: number;
  pendingCount: number;
  approvalRate: number;
  missingKycCount: number;
  approvedWithoutKycCount: number;
  totalSalesConsideration: number;
  approvedSalesConsideration: number;
  pendingSalesConsideration: number;
  totalBookingAmount: number;
  totalAgreementValue: number;
  avgTicketSize: number;
  nriCount: number;
  nriSalesConsideration: number;
  matchedInLeadReportCount: number;
  matchedApprovedCount: number;
  matchedSalesConsideration: number;
  unsyncedInLeadReportCount: number;
  nonLeadReportCount: number;
  byVertical: MisSegmentSummary[];
  byProject: MisSegmentSummary[];
  byUnitCategory: MisSegmentSummary[];
  byChannelPartner: MisSegmentSummary[];
  byClosingManager: MisSegmentSummary[];
  byWalkInSource: MisSegmentSummary[];
  byRequestSource: MisSegmentSummary[];
  monthlySeries: MisMonthlyPoint[];
  minDate: string;
  maxDate: string;
}

export interface DashboardAnalytics {
  totalLeads: number;
  contactedCount: number;
  notContactedCount: number;
  contactedRate: number;
  notContactedRate: number;
  notContactedBreakdown: { label: NotContactedSubReason; count: number; pct: number }[];
  progressedCount: number;
  progressedRateOfContacted: number;
  siteVisitCount: number;
  virtualMeetingCount: number;
  walkInCount: number;
  bookingCount: number;
  reconciledBookingCount: number;
  reconciledRevenue: number;
  openAttemptedCount: number;
  staleOpen7Count: number;
  staleOpen14Count: number;
  unassignedOpenCount: number;
  openWithoutFollowupCount: number;
  avgDialAttemptsAll: number;
  avgDialAttemptsNotContactable: number;
  totalLoggedDialEvents: number;
  dialerOutcomeBreakdown: { label: string; count: number; pct: number }[];
  attemptBucketDistribution: { bucket: string; contacted: number; notContacted: number }[];
  funnel: FunnelStage[];
  dailySeries: DailySeriesPoint[];
  dispositions: DispositionItem[];
  dispositionGroups: {
    group: DispositionGroup;
    count: number;
    pctOfContacted: number;
    color: string;
  }[];
  byVendor: SegmentMetric[];
  byProject: SegmentMetric[];
  byMediaSubType: SegmentMetric[];
  byCity: SegmentMetric[];
  byAgent: SegmentMetric[];
  byPlanMix: SegmentMetric[];
  deadlocks: DeadlockDiagnostic[];
  minDate: string;
  maxDate: string;
}
