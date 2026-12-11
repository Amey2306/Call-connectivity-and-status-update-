import {
  CallLogEntry,
  ContactState,
  DispositionGroup,
  LeadRecord,
  MisDealRecord,
  NotContactedSubReason,
  PlatformMatrixSummary,
} from '../types/lead';

const INVALID_NUMBER_REASONS = new Set([
  'Invalid Number - Dialled',
  'Invalid Number - Incomplete Number',
  'Mobile Not Available',
]);

const QUALITY_INTENT_REASONS = new Set([
  'Not Enquired',
  'No Plans',
  'Invalid Enquiry',
  'Not Interested',
  'Channel Partner',
  'Void',
]);

const PRODUCT_COMMERCIAL_REASONS = new Set([
  'Budget',
  'Location',
  'Location - Other City',
  'Inventory not available',
  'Ready Possession',
  'Lost to competitor',
  'Time constraint',
  'Language Barrier',
  'Specification/Amenities',
  'Size of Apartments',
  'Design/Vastu/View/Floor',
  'Booking Cancelled',
]);

const PROGRESSED_STATUSES = new Set([
  'Site Visit Done',
  'Virtual Meeting Done',
  'Home Visit Request',
  'Appointment Proposed',
  'Assigned to Sales',
  'Initiate Offer',
  'Contacted',
]);

const FALLBACK_PROJECT_CITY: Record<string, string> = {
  'godrej ivara': 'Pune',
  'godrej elaris': 'Pune',
  'godrej aqua vista': 'Pune',
  'godrej evergreen square': 'Pune',
  'godrej emerald waters': 'Pune',
  'godrej park springs': 'Pune',
  'godrej skyline': 'Pune',
  'godrej urban retreat': 'Pune',
  'godrej river crest': 'Pune',
  'godrej river royale': 'Pune',
  'godrej serene': 'Pune',
  'godrej boulevard': 'Pune',
  'godrej hillside 3': 'Pune',
  'godrej eden estate phase 1': 'Pune',
  'forest grove at godrej park greens': 'Pune',
  'the aqua retreat at godrej park world': 'Pune',
  'the greenfront at godrej park world': 'Pune',
  'the gale at godrej park world': 'Pune',
  'rivershore estate': 'Nagpur',
  'godrej orchard estate, nagpur': 'Nagpur',
  'godrej forest estate': 'Nagpur',
  'godrej blue': 'Kolkata',
  'elevate at godrej se7en': 'Kolkata',
  'orchard at godrej se7en': 'Kolkata',
  'orchard ph2b at godrej se7en': 'Kolkata',
  'retreat at godrej prakriti': 'Kolkata',
  'godrej zen estate': 'Kolkata',
  'godrej zen estate 2': 'Kolkata',
  'greenvale estate': 'Raipur',
  'godrej heritage estate': 'Nagpur',
};

const MONTH_NAME_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

export function parseDMYToISO(raw: string): string {
  const clean = (raw || '').trim().split(' ')[0];
  if (!clean) return '';
  const parts = clean.split('/');
  if (parts.length !== 3) return '';
  const [dd, mm, yyyy] = parts.map((p) => parseInt(p, 10));
  if (!dd || !mm || !yyyy) return '';
  return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

export function parseMisDateToISO(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean || clean === '-') return '';
  // Format: "Oct 4, 2026"
  const m = clean.match(/^([A-Za-z]{3,})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTH_NAME_MAP[m[1].slice(0, 3).toLowerCase()];
    if (mon) {
      return `${m[3]}-${mon}-${String(parseInt(m[2], 10)).padStart(2, '0')}`;
    }
  }
  // Fallback DD/MM/YYYY
  return parseDMYToISO(clean);
}

export function normalizeUnitCategory(raw: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s || s === '-') return 'Other';
  if (s.includes('shop') || s.includes('retail')) return 'Shop / Retail';
  if (
    s.includes('plot') ||
    s.includes('villa') ||
    /^\d{3,4}_to_/.test(s) ||
    s.includes('below _600') ||
    s.includes('2500+')
  ) {
    return 'Plots';
  }
  if (s.includes('4 bhk') || s.includes('4bhk') || s.includes('4 br')) return '4 BHK';
  if (s.includes('3 bhk') || s.includes('3bhk') || s.includes('3 br')) return '3 BHK';
  if (
    s.includes('2 bhk') ||
    s.includes('2bhk') ||
    s.includes('2 br') ||
    s.includes('2 rhk')
  ) {
    return '2 BHK';
  }
  if (s.includes('1 bhk') || s.includes('1bhk') || s.includes('studio')) {
    return '1 BHK / Studio';
  }
  return raw.trim();
}

export function extractCity(marketingProject: string, locationCol: string): string {
  const mpn = (marketingProject || '').trim();
  if (mpn.includes(',')) {
    const rawCity = mpn.split(',').pop()!.replace(/\.+$/, '').trim();
    if (rawCity) {
      return rawCity
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  const loc = (locationCol || '').trim();
  if (loc) {
    return loc.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return 'Other / Unspecified';
}

function classifyDialerMetrics(rawComments: string): {
  callAttempts: number;
  dialerCounts: LeadRecord['dialerCounts'];
} {
  const counts = {
    ringing: 0,
    busy: 0,
    hungUp: 0,
    network: 0,
    voicemail: 0,
    rejected: 0,
    invalid: 0,
  };
  if (!rawComments) {
    return { callAttempts: 0, dialerCounts: counts };
  }

  let attempts = 0;
  const lines = rawComments.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const hasTs = /202\d-\d\d-\d\d \d\d:\d\d:\d\dZ/.test(line);
    if (hasTs) attempts++;

    const lower = line.toLowerCase();
    if (
      lower.startsWith('ringing') ||
      lower.startsWith('ringig') ||
      lower.startsWith('no response') ||
      lower.startsWith('not responding') ||
      lower.startsWith('not picking')
    ) {
      counts.ringing++;
    } else if (lower.startsWith('client busy') || lower.startsWith('busy')) {
      counts.busy++;
    } else if (
      lower.startsWith('hung up') ||
      lower.startsWith('hang up') ||
      lower.startsWith('hangup') ||
      lower.startsWith('cx hung up') ||
      lower.startsWith('blankcall') ||
      lower.startsWith('blank call')
    ) {
      counts.hungUp++;
    } else if (
      lower.startsWith('sim network') ||
      lower.startsWith('out of service') ||
      lower.startsWith('number out of service') ||
      lower.startsWith('switched off') ||
      lower.startsWith('not reachable')
    ) {
      counts.network++;
    } else if (
      lower.startsWith('voice mail') ||
      lower.startsWith('voicemail') ||
      lower.startsWith('vm_')
    ) {
      counts.voicemail++;
    } else if (lower.startsWith('call rejected') || lower.startsWith('rejected')) {
      counts.rejected++;
    } else if (lower.startsWith('invalid number') || lower.startsWith('wrong number')) {
      counts.invalid++;
    }
  }

  return { callAttempts: attempts, dialerCounts: counts };
}

export function parseCallLogEntries(rawComments: string): CallLogEntry[] {
  if (!rawComments) return [];
  const lines = rawComments
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const match = line.match(/^(.*)_([^_]+)_(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}Z)$/);
    const text = match ? match[1].trim() : line;
    const agent = match ? match[2].trim() : 'System / Lead Note';
    const timestamp = match ? match[3].replace('Z', '').trim() : '';
    const lower = text.toLowerCase();

    let category: CallLogEntry['category'] = 'Conversation / Note';
    if (
      lower.startsWith('ringing') ||
      lower.startsWith('ringig') ||
      lower.startsWith('no response') ||
      lower.startsWith('not responding')
    ) {
      category = 'Ringing / No Response';
    } else if (lower.startsWith('client busy') || lower.startsWith('busy')) {
      category = 'Client Busy';
    } else if (
      lower.startsWith('hung up') ||
      lower.startsWith('hang up') ||
      lower.startsWith('hangup') ||
      lower.startsWith('cx hung up') ||
      lower.startsWith('blankcall')
    ) {
      category = 'Hung Up';
    } else if (
      lower.startsWith('sim network') ||
      lower.includes('out of service') ||
      lower.includes('switched off')
    ) {
      category = 'SIM / Network Issue';
    } else if (
      lower.startsWith('voice mail') ||
      lower.startsWith('voicemail') ||
      lower === 'vm'
    ) {
      category = 'Voicemail';
    } else if (lower.startsWith('call rejected') || lower.startsWith('rejected')) {
      category = 'Call Rejected';
    } else if (lower.startsWith('invalid number') || lower.startsWith('wrong number')) {
      category = 'Invalid Number';
    }

    return { text, agent, timestamp, category };
  });
}

function parseRFC4180CSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text.charCodeAt(i);
    if (inQuotes) {
      if (ch === 34) {
        if (i + 1 < len && text.charCodeAt(i + 1) === 34) {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += text[i];
      }
    } else {
      if (ch === 34) {
        inQuotes = true;
      } else if (ch === 44) {
        row.push(field);
        field = '';
      } else if (ch === 13 || ch === 10) {
        if (ch === 13 && i + 1 < len && text.charCodeAt(i + 1) === 10) {
          i++;
        }
        row.push(field);
        if (row.length > 1 || row[0] !== '') {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += text[i];
      }
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function detectCSVType(csvText: string): 'mis' | 'leads' {
  const firstLine = (csvText.split(/\r?\n/)[0] || '').toLowerCase();
  if (
    firstLine.includes('sales consideration') ||
    firstLine.includes('offer no.') ||
    firstLine.includes('kyc approved by')
  ) {
    return 'mis';
  }
  return 'leads';
}

export function parseLeadsCSV(csvText: string): {
  leads: LeadRecord[];
  referenceDateISO: string;
} {
  const rows = parseRFC4180CSV(csvText);
  if (rows.length < 2) {
    return { leads: [], referenceDateISO: '' };
  }

  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const col = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headers.indexOf(c.toLowerCase());
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxCapi = col(['capi top funnel']);
  const idxId = col(['enquiry id', 'lead id', 'id']);
  const idxActualVendor = col(['actual vendor name']);
  const idxPlanMix = col(['plan-mix', 'plan mix']);
  const idxCallBackType = col(['call back type', 'callback type']);
  const idxVisitAp = col(['visit ap count']);
  const idxApProposed = col(['ap proposed counter']);
  const idxWalkInCounter = col(['walk-in counter']);
  const idxVendor = col(['vendor name: vendor name', 'vendor name', 'vendor']);
  const idxProject = col(['project: project name', 'project name', 'project']);
  const idxMediaSubType = col(['media sub type', 'media subtype']);
  const idxStatus = col(['enquiry status', 'status', 'lead status']);
  const idxDate = col(['date of enquiry', 'enquiry date', 'created date']);
  const idxBooking = col(['booking status']);
  const idxMarketingProject = col(['marketing project name']);
  const idxContactName = col(['contact name', 'customer name', 'lead name']);
  const idxLostReason = col(['lost reason', 'disposition', 'call disposition']);
  const idxAgent = col(['assigned sales agent', 'sales agent', 'owner']);
  const idxFollowUp = col(['follow up date & time', 'follow up date']);
  const idxSource = col(['enquiry source', 'source']);
  const idxLastMod = col(['last modified date']);
  const idxWalkInSource = col(['walk - in source', 'walk-in source']);
  const idxComments = col(['old comments', 'comments', 'remarks']);
  const idxMediaType = col(['media type']);
  const idxLocation = col(['location']);
  const idxBudget = col(['budget']);
  const idxSiteVisitDone = col(['site visit done']);
  const idxLocationCheck = col(['location check']);

  let maxDateISO = '';
  const rawDates: string[] = new Array(rows.length - 1);
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const enqIso = idxDate >= 0 ? parseDMYToISO(r[idxDate] || '') : '';
    rawDates[i - 1] = enqIso;
    if (enqIso && enqIso > maxDateISO) maxDateISO = enqIso;
  }
  const refDateMs = maxDateISO ? new Date(`${maxDateISO}T00:00:00Z`).getTime() : Date.now();

  const leads: LeadRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (idx: number) => (idx >= 0 && r[idx] !== undefined ? r[idx].trim() : '');

    const id = get(idxId) || `ROW-${i}`;
    const enquiryStatus = get(idxStatus) || 'Unknown';
    const lostReason = get(idxLostReason);
    const callBackType = get(idxCallBackType);
    const bookingStatus = get(idxBooking);
    const rawComments = get(idxComments);
    const dateOfEnquiryRaw = get(idxDate);
    const dateOfEnquiry = rawDates[i - 1];
    const lastModifiedDate = parseDMYToISO(get(idxLastMod));
    const project = get(idxProject) || 'Unspecified Project';
    const marketingProject = get(idxMarketingProject) || project;
    const city = extractCity(marketingProject, get(idxLocation));
    const vendor = get(idxVendor) || 'Unspecified';
    const actualVendor = get(idxActualVendor) || 'Direct / Unattributed';
    const mediaSubType = get(idxMediaSubType) || 'Unspecified';
    const mediaType = get(idxMediaType) || 'Unspecified';
    const planMix = get(idxPlanMix) || 'Unclassified';

    const bookingFlag = bookingStatus.toLowerCase() === 'booking done';
    const walkInFlag = get(idxWalkInCounter) === '1';
    const siteVisitFlag =
      get(idxSiteVisitDone) === '1' || enquiryStatus === 'Site Visit Done';
    const apProposedFlag =
      get(idxApProposed) === '1' || enquiryStatus === 'Appointment Proposed';
    const visitApFlag = get(idxVisitAp) === '1';

    let contactState: ContactState = 'Contacted';
    let notContactedReason: NotContactedSubReason | null = null;

    if (lostReason === 'Not Contactable') {
      contactState = 'Not Contacted';
      notContactedReason = 'Closed - Not Contactable';
    } else if (INVALID_NUMBER_REASONS.has(lostReason)) {
      contactState = 'Not Contacted';
      notContactedReason = 'Invalid / Incomplete Number';
    } else if (enquiryStatus === 'Contact Attempted') {
      contactState = 'Not Contacted';
      notContactedReason = 'Open - Unconnected Loop';
    } else if (enquiryStatus === 'Open - Attempted' && !callBackType) {
      contactState = 'Not Contacted';
      notContactedReason = 'Open - Unconnected Loop';
    }

    let dispositionLabel = '';
    let dispositionGroup: DispositionGroup | null = null;
    let isProgressed = false;

    if (contactState === 'Contacted') {
      if (bookingFlag) {
        dispositionLabel = 'Booking Done';
        dispositionGroup = 'Active Pipeline';
        isProgressed = true;
      } else if (enquiryStatus === 'Open - Attempted' && callBackType) {
        dispositionLabel = callBackType;
        dispositionGroup = 'Active Pipeline';
        isProgressed = true;
      } else if (PROGRESSED_STATUSES.has(enquiryStatus)) {
        dispositionLabel = enquiryStatus;
        dispositionGroup = 'Active Pipeline';
        isProgressed = true;
      } else if (enquiryStatus === 'Unsubscribe') {
        dispositionLabel = 'Unsubscribe / Opt-Out';
        dispositionGroup = 'Quality & Intent Rejection';
      } else if (lostReason === 'NC Post Discussion') {
        dispositionLabel = 'NC Post Discussion';
        dispositionGroup = 'Post-Discussion Drop-Off';
      } else if (QUALITY_INTENT_REASONS.has(lostReason)) {
        dispositionLabel = lostReason;
        dispositionGroup = 'Quality & Intent Rejection';
      } else if (PRODUCT_COMMERCIAL_REASONS.has(lostReason)) {
        dispositionLabel = lostReason;
        dispositionGroup = 'Product & Commercial Mismatch';
      } else {
        dispositionLabel = lostReason || enquiryStatus;
        dispositionGroup = 'Product & Commercial Mismatch';
      }
    } else {
      dispositionLabel = notContactedReason || 'Not Contacted';
    }

    const { callAttempts, dialerCounts } = classifyDialerMetrics(rawComments);

    const enqMs = dateOfEnquiry ? new Date(`${dateOfEnquiry}T00:00:00Z`).getTime() : refDateMs;
    const ageDays = Math.max(0, Math.round((refDateMs - enqMs) / 86400000));
    const isStaleOpen = enquiryStatus === 'Open - Attempted' && ageDays >= 7;

    leads.push({
      id,
      contactName: get(idxContactName) || 'Unnamed Lead',
      project,
      marketingProject,
      city,
      vendor,
      actualVendor,
      mediaType,
      mediaSubType,
      planMix,
      enquirySource: get(idxSource) || 'Unspecified',
      enquiryStatus,
      lostReason,
      bookingStatus,
      callBackType,
      assignedAgent: get(idxAgent),
      followUpDateTime: get(idxFollowUp),
      dateOfEnquiry,
      dateOfEnquiryRaw,
      lastModifiedDate,
      budget: get(idxBudget).replace(/\?/g, '–'),
      locationCheck: get(idxLocationCheck),
      walkInSource: get(idxWalkInSource),
      walkInFlag,
      siteVisitFlag,
      apProposedFlag,
      visitApFlag,
      bookingFlag,
      capiTopFunnel: get(idxCapi) === '1',
      rawComments,
      contactState,
      notContactedReason,
      dispositionLabel,
      dispositionGroup,
      isProgressed,
      callAttempts,
      ageDays,
      isStaleOpen,
      dialerCounts,
      misDeals: [],
      misTotalConsideration: 0,
      misApprovedFlag: false,
      misPendingFlag: false,
    });
  }

  return { leads, referenceDateISO: maxDateISO };
}

export function parseMisCSV(
  csvText: string,
  projectCityLookup?: Map<string, string>
): MisDealRecord[] {
  const rows = parseRFC4180CSV(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const col = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headers.indexOf(c.toLowerCase());
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxProject = col(['project', 'project name']);
  const idxEnq = col(['enq name', 'enquiry id', 'enq id']);
  const idxCustomer = col(['customer name']);
  const idxWalkInSrc = col(['walk-in source']);
  const idxSourcingMgr = col(['sourcing manager name']);
  const idxVertical = col(['vertical']);
  const idxCp = col(['cp']);
  const idxClosingMgr = col(['closing manager']);
  const idxReqSource = col(['request source']);
  const idxEnqType = col(['enquiry type']);
  const idxOfferNo = col(['offer no.']);
  const idxOfferDate = col(['offer creation date']);
  const idxSuperArea = col(['super area']);
  const idxCarpetArea = col(['carpet area']);
  const idxUnitType = col(['unit type']);
  const idxScheme = col(['scheme name']);
  const idxBasicPrice = col(['total basic price']);
  const idxSalesCons = col(['sales consideration']);
  const idxBookingName = col(['booking name']);
  const idxBookingStatus = col(['booking status']);
  const idxKycBy = col(['kyc approved by']);
  const idxBookingAmt = col(['booking amount']);
  const idxUnitNo = col(['unit no']);
  const idxFivePct = col(['5% amount']);
  const idxBal5Pct = col(['balance amt. w.r.t 5%']);
  const idxSourcingTL = col(['sourcing tl']);
  const idxClosingTL = col(['closing tl']);
  const idxAgrVal = col(['total agreement value']);
  const idxNri = col(['are you an nri']);
  const idxIntlCountry = col(['country as per international proof']);

  const toNum = (s: string) => {
    const n = parseFloat((s || '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const cleanDash = (s: string) => (s === '-' ? '' : s);

  const deals: MisDealRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const get = (idx: number) => (idx >= 0 && r[idx] !== undefined ? r[idx].trim() : '');

    const project = get(idxProject);
    if (!project) continue;

    const projectKey = project.toLowerCase();
    const city =
      projectCityLookup?.get(projectKey) ||
      FALLBACK_PROJECT_CITY[projectKey] ||
      (project.includes(',')
        ? project.split(',').pop()!.trim()
        : 'Pune');

    const bookingStatusRaw = get(idxBookingStatus);
    const bookingStatus: MisDealRecord['bookingStatus'] =
      bookingStatusRaw.toLowerCase() === 'deal approved'
        ? 'Deal Approved'
        : 'Pending Approval';

    const kycApprovedBy = cleanDash(get(idxKycBy));
    const unitTypeRaw = get(idxUnitType);
    const offerDateRaw = get(idxOfferDate);
    const offerDateISO = parseMisDateToISO(offerDateRaw);
    const nriVal = get(idxNri).toLowerCase();

    deals.push({
      offerNo: get(idxOfferNo) || `OFFER-${i}`,
      enqId: get(idxEnq),
      project,
      city,
      customerName: get(idxCustomer) || 'Unnamed Customer',
      walkInSource: cleanDash(get(idxWalkInSrc)) || 'Unspecified',
      vertical: cleanDash(get(idxVertical)) || 'Unspecified',
      channelPartner: cleanDash(get(idxCp)),
      sourcingManager: cleanDash(get(idxSourcingMgr)),
      closingManager:
        cleanDash(get(idxClosingMgr)) === 'No Closing Manager'
          ? ''
          : cleanDash(get(idxClosingMgr)),
      sourcingTL: cleanDash(get(idxSourcingTL)),
      closingTL: cleanDash(get(idxClosingTL)),
      requestSource: cleanDash(get(idxReqSource)) || 'Unspecified',
      enquiryType: cleanDash(get(idxEnqType)) || 'Unspecified',
      offerDateISO,
      offerDateRaw,
      superArea: toNum(get(idxSuperArea)),
      carpetArea: toNum(get(idxCarpetArea)),
      unitTypeRaw,
      unitCategory: normalizeUnitCategory(unitTypeRaw),
      unitNo: cleanDash(get(idxUnitNo)),
      schemeName: cleanDash(get(idxScheme)),
      basicPrice: toNum(get(idxBasicPrice)),
      salesConsideration: toNum(get(idxSalesCons)),
      agreementValue: toNum(get(idxAgrVal)),
      bookingName: cleanDash(get(idxBookingName)),
      bookingStatus,
      kycApprovedBy,
      hasKycApproval: kycApprovedBy !== '',
      bookingAmount: toNum(get(idxBookingAmt)),
      fivePercentAmount: toNum(get(idxFivePct)),
      balanceWrt5Pct: toNum(get(idxBal5Pct)),
      isNRI: nriVal === 'yes',
      internationalCountry: cleanDash(get(idxIntlCountry)) || 'India',
      matchedInLeadReport: false,
      matchedLeadVendor: '',
      matchedLeadMediaSubType: '',
      matchedLeadStatus: '',
      unsyncedInLeadReport: false,
    });
  }

  return deals;
}

export function reconcileLeadsAndMis(
  rawLeads: LeadRecord[],
  rawMisDeals: MisDealRecord[]
): { leads: LeadRecord[]; misDeals: MisDealRecord[] } {
  const leadById = new Map<string, LeadRecord>();
  const projectCityMap = new Map<string, string>();

  for (const l of rawLeads) {
    leadById.set(l.id.trim().toLowerCase(), l);
    if (l.project && l.city && l.city !== 'Other / Unspecified') {
      projectCityMap.set(l.project.toLowerCase(), l.city);
    }
  }

  const misByEnq = new Map<string, MisDealRecord[]>();
  const enrichedMis: MisDealRecord[] = rawMisDeals.map((d) => {
    const key = d.enqId.trim().toLowerCase();
    const matchedLead = key ? leadById.get(key) : undefined;
    const resolvedCity =
      matchedLead?.city ||
      projectCityMap.get(d.project.toLowerCase()) ||
      d.city;

    const deal: MisDealRecord = {
      ...d,
      city: resolvedCity,
      matchedInLeadReport: Boolean(matchedLead),
      matchedLeadVendor: matchedLead ? matchedLead.vendor : '',
      matchedLeadMediaSubType: matchedLead ? matchedLead.mediaSubType : '',
      matchedLeadStatus: matchedLead ? matchedLead.enquiryStatus : '',
      unsyncedInLeadReport: Boolean(
        matchedLead && !matchedLead.bookingFlag && d.bookingStatus === 'Deal Approved'
      ),
    };

    if (key) {
      const arr = misByEnq.get(key) || [];
      arr.push(deal);
      misByEnq.set(key, arr);
    }
    return deal;
  });

  const enrichedLeads: LeadRecord[] = rawLeads.map((l) => {
    const matchedDeals = misByEnq.get(l.id.trim().toLowerCase()) || [];
    if (matchedDeals.length === 0) return l;

    const totalCons = matchedDeals.reduce((s, d) => s + d.salesConsideration, 0);
    const hasApproved = matchedDeals.some((d) => d.bookingStatus === 'Deal Approved');
    const hasPending = matchedDeals.some((d) => d.bookingStatus === 'Pending Approval');
    const bookingFlag = l.bookingFlag || hasApproved;

    return {
      ...l,
      bookingFlag,
      contactState: 'Contacted',
      notContactedReason: null,
      isProgressed: true,
      dispositionLabel: bookingFlag ? 'Booking Done' : l.dispositionLabel,
      dispositionGroup: 'Active Pipeline',
      misDeals: matchedDeals,
      misTotalConsideration: totalCons,
      misApprovedFlag: hasApproved,
      misPendingFlag: hasPending,
    };
  });

  return { leads: enrichedLeads, misDeals: enrichedMis };
}

export function exportLeadsToCSV(leads: LeadRecord[]): string {
  const headers = [
    'Enquiry ID',
    'Date of Enquiry',
    'Contact Name',
    'City',
    'Project',
    'Vendor',
    'Media Sub Type',
    'Plan-Mix',
    'Contact State',
    'Enquiry Status',
    'Call Disposition',
    'Disposition Group',
    'Lost Reason',
    'Booking Status',
    'MIS Offer Count',
    'MIS Sales Consideration (INR)',
    'Assigned Sales Agent',
    'Follow up Date & Time',
    'Logged Call Attempts',
    'Lead Age (Days)',
    'Budget',
  ];

  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escape).join(',')];
  for (const l of leads) {
    lines.push(
      [
        l.id,
        l.dateOfEnquiryRaw,
        l.contactName,
        l.city,
        l.project,
        l.vendor,
        l.mediaSubType,
        l.planMix,
        l.contactState,
        l.enquiryStatus,
        l.dispositionLabel,
        l.dispositionGroup || 'Not Contacted',
        l.lostReason,
        l.bookingFlag ? 'Booking Done (Reconciled)' : l.bookingStatus,
        l.misDeals.length,
        l.misTotalConsideration,
        l.assignedAgent,
        l.followUpDateTime,
        l.callAttempts,
        l.ageDays,
        l.budget,
      ]
        .map(escape)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function exportMisToCSV(deals: MisDealRecord[]): string {
  const headers = [
    'Offer No.',
    'Offer Date',
    'ENQ Name',
    'Project',
    'City',
    'Customer Name',
    'Vertical',
    'Channel Partner',
    'Request Source',
    'Unit Type',
    'Unit No',
    'Sales Consideration (INR)',
    'Booking Amount (INR)',
    'Booking Status',
    'KYC Approved By',
    'Closing Manager',
    'NRI',
    'Matched In Lead Report',
    'Lead Report Vendor',
  ];

  const escape = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escape).join(',')];
  for (const d of deals) {
    lines.push(
      [
        d.offerNo,
        d.offerDateRaw,
        d.enqId,
        d.project,
        d.city,
        d.customerName,
        d.vertical,
        d.channelPartner || '-',
        d.requestSource,
        d.unitCategory,
        d.unitNo,
        d.salesConsideration,
        d.bookingAmount,
        d.bookingStatus,
        d.kycApprovedBy || 'Pending',
        d.closingManager || 'Unassigned',
        d.isNRI ? 'Yes' : 'No',
        d.matchedInLeadReport ? 'Yes' : 'No',
        d.matchedLeadVendor || '-',
      ]
        .map(escape)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function exportPlatformMatrixToCSV(
  matrix: PlatformMatrixSummary,
  dimensionLabel: string,
  sheet: 'capi_ap_ad' | 'status'
): string {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  if (sheet === 'capi_ap_ad') {
    const headers = [
      dimensionLabel,
      'Total Leads',
      'Lead Share %',
      'Contacted %',
      'CAPI',
      'CAPI %',
      'AP (Appointment Proposed)',
      'AP %',
      'Visit AP',
      'AD (Walk-in / Visits Done)',
      'AP to AD (Matched)',
      'AD % (AP to AD)',
      'AD % of Leads',
      'Site Visits Done',
      'Virtual Meetings',
      'Bookings (Reconciled)',
    ];
    const lines = [headers.map(escape).join(',')];
    for (const r of matrix.rows) {
      lines.push(
        [
          r.platform,
          r.totalLeads,
          r.sharePct.toFixed(1),
          r.contactRate.toFixed(1),
          r.capiCount,
          r.capiPct.toFixed(1),
          r.apCount,
          r.apPct.toFixed(1),
          r.visitApCount,
          r.adCount,
          r.apConvertedToAdCount,
          r.adPctOfAp !== null ? r.adPctOfAp.toFixed(1) : '-',
          r.adPctOfLeads.toFixed(1),
          r.siteVisits,
          r.virtualMeetings,
          r.bookings,
        ]
          .map(escape)
          .join(',')
      );
    }
    const t = matrix.totals;
    lines.push(
      [
        'Grand Total',
        t.totalLeads,
        '100.0',
        t.contactRate.toFixed(1),
        t.capiCount,
        t.capiPct.toFixed(1),
        t.apCount,
        t.apPct.toFixed(1),
        t.visitApCount,
        t.adCount,
        t.apConvertedToAdCount,
        t.adPctOfAp !== null ? t.adPctOfAp.toFixed(1) : '-',
        t.adPctOfLeads.toFixed(1),
        t.siteVisits,
        t.virtualMeetings,
        t.bookings,
      ]
        .map(escape)
        .join(',')
    );
    return lines.join('\n');
  }

  const headers = [dimensionLabel, ...matrix.statusColumns, 'Grand Total'];
  const lines = [headers.map(escape).join(',')];
  for (const r of matrix.rows) {
    lines.push(
      [
        r.platform,
        ...matrix.statusColumns.map((st) => r.statusCounts[st] || 0),
        r.totalLeads,
      ]
        .map(escape)
        .join(',')
    );
  }
  lines.push(
    [
      'Grand Total',
      ...matrix.statusColumns.map((st) => matrix.totals.statusCounts[st] || 0),
      matrix.totals.totalLeads,
    ]
      .map(escape)
      .join(',')
  );
  return lines.join('\n');
}
