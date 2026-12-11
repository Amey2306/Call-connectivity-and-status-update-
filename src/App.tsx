import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  ChevronDown,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Layers,
  Menu,
  PhoneCall,
  RotateCcw,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  ContactState,
  DatePreset,
  DeadlockDrilldownKey,
  FilterState,
  LeadRecord,
  MisDealRecord,
  NavigationView,
  PlatformDimension,
} from './types/lead';
import {
  detectCSVType,
  exportLeadsToCSV,
  exportMisToCSV,
  parseLeadsCSV,
  parseMisCSV,
  reconcileLeadsAndMis,
} from './utils/csvParser';
import {
  computeAnalytics,
  computeMisAnalytics,
  DEFAULT_FILTERS,
  filterLeads,
  filterMisDeals,
  formatShortDate,
} from './utils/analytics';
import { OverviewView } from './components/OverviewView';
import { ContactAnalysisView } from './components/ContactAnalysisView';
import { DispositionsView } from './components/DispositionsView';
import { DeadlocksView } from './components/DeadlocksView';
import { LeadExplorerView } from './components/LeadExplorerView';
import { MisQuickFilter, MisRevenueView } from './components/MisRevenueView';
import { PlatformMatrixView } from './components/PlatformMatrixView';

const DEFAULT_LEAD_CSV_URL =
  '/assets/aistudio/AS_Weekly_lead_report_pune-2026-11-12-13-03-53_13e6b05d.csv';
const DEFAULT_MIS_CSV_URL =
  '/assets/aistudio/MIS_Report__7___1__0d7e1015.csv';

const DEFAULT_LEAD_NAME = 'AS_Weekly_lead_report_pune-2026-11-12.csv';
const DEFAULT_MIS_NAME = 'MIS_Report__7___1_.csv';

interface NavItemConfig {
  id: NavigationView;
  label: string;
  subtitle: string;
  group: 'Lead Funnel' | 'Diagnostics & Revenue';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'overview',
    label: 'Executive Overview',
    subtitle: 'End-to-end lead volume, contact ratio, post-call outcomes, and MIS revenue reconciliation',
    group: 'Lead Funnel',
    icon: BarChart3,
  },
  {
    id: 'contact',
    label: 'Contact & Dialer',
    subtitle: 'Connected vs. unreached ratios, dial attempt burn curves, and source reachability',
    group: 'Lead Funnel',
    icon: PhoneCall,
  },
  {
    id: 'dispositions',
    label: 'Call Dispositions',
    subtitle: 'Post-connect call outcomes, intent leakage, and vendor qualification quality',
    group: 'Lead Funnel',
    icon: TrendingUp,
  },
  {
    id: 'platform',
    label: 'Platform Matrix',
    subtitle: 'Platform vs CAPI, AP, AD% conversion table and full Enquiry Status cross-tabulation',
    group: 'Lead Funnel',
    icon: Layers,
  },
  {
    id: 'deadlocks',
    label: 'Deadlock Diagnostics',
    subtitle: 'Ranked funnel bottlenecks, stagnant open queues, and post-offer approval delays',
    group: 'Diagnostics & Revenue',
    icon: AlertOctagon,
  },
  {
    id: 'mis',
    label: 'MIS Revenue & Deals',
    subtitle: 'Booking consideration, Region Direct source drill-down, KYC sign-offs, and CP attribution',
    group: 'Diagnostics & Revenue',
    icon: IndianRupee,
  },
  {
    id: 'explorer',
    label: 'Lead Explorer',
    subtitle: 'Row-level enquiry audit log with timestamped call transcripts and linked MIS offers',
    group: 'Diagnostics & Revenue',
    icon: Table2,
  },
];

interface StyledSelectProps {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  defaultLabel: string;
  options: string[];
  maxWidthClass?: string;
}

const ToolbarSelect: React.FC<StyledSelectProps> = ({
  ariaLabel,
  value,
  onChange,
  defaultLabel,
  options,
  maxWidthClass = 'max-w-[190px]',
}) => {
  const isActive = value !== 'All';
  return (
    <div className={`relative inline-flex items-center ${maxWidthClass}`}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none h-8 pl-3 pr-8 text-xs font-medium rounded-lg border transition-colors cursor-pointer truncate w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 focus-visible:border-blue-600 ${
          isActive
            ? 'bg-blue-50/70 border-blue-200 text-blue-900'
            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/60'
        }`}
      >
        <option value="All">{defaultLabel}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`w-3.5 h-3.5 pointer-events-none absolute right-2.5 ${
          isActive ? 'text-blue-700' : 'text-slate-400'
        }`}
      />
    </div>
  );
};

export default function App() {
  const [rawLeads, setRawLeads] = useState<LeadRecord[]>([]);
  const [rawMisDeals, setRawMisDeals] = useState<MisDealRecord[]>([]);
  const [referenceDateISO, setReferenceDateISO] = useState('');
  const [leadDatasetName, setLeadDatasetName] = useState(DEFAULT_LEAD_NAME);
  const [misDatasetName, setMisDatasetName] = useState(DEFAULT_MIS_NAME);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<NavigationView>('overview');
  const [misFocusFilter, setMisFocusFilter] = useState<MisQuickFilter>('all');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDefaultDatasets = async () => {
    setLoading(true);
    setError(null);
    try {
      const [leadRes, misRes] = await Promise.all([
        fetch(DEFAULT_LEAD_CSV_URL),
        fetch(DEFAULT_MIS_CSV_URL),
      ]);
      if (!leadRes.ok) {
        throw new Error(`Could not load weekly lead report (${leadRes.status})`);
      }
      const leadCsvText = await leadRes.text();
      const parsedLeads = parseLeadsCSV(leadCsvText);
      if (parsedLeads.leads.length === 0) {
        throw new Error('The lead report file contains no parseable records.');
      }

      let parsedMis: MisDealRecord[] = [];
      if (misRes.ok) {
        const misCsvText = await misRes.text();
        parsedMis = parseMisCSV(misCsvText);
      }

      setRawLeads(parsedLeads.leads);
      setRawMisDeals(parsedMis);
      setReferenceDateISO(parsedLeads.referenceDateISO);
      setLeadDatasetName(DEFAULT_LEAD_NAME);
      setMisDatasetName(DEFAULT_MIS_NAME);
      setFilters(DEFAULT_FILTERS);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load the weekly lead & MIS reports.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDefaultDatasets();
  }, []);

  const { leads, misDeals } = useMemo(
    () => reconcileLeadsAndMis(rawLeads, rawMisDeals),
    [rawLeads, rawMisDeals]
  );

  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const kind = detectCSVType(text);
        if (kind === 'mis') {
          const parsedMis = parseMisCSV(text);
          if (parsedMis.length === 0) {
            setError(
              'Uploaded MIS CSV had no valid offer rows. Ensure columns like Project, ENQ Name, and Sales Consideration exist.'
            );
          } else {
            setRawMisDeals(parsedMis);
            setMisDatasetName(file.name);
            setActiveView('mis');
          }
        } else {
          const parsed = parseLeadsCSV(text);
          if (parsed.leads.length === 0) {
            setError(
              'Uploaded Lead CSV had no valid lead rows. Ensure columns like Enquiry ID, Enquiry Status, and Lost reason exist.'
            );
          } else {
            setRawLeads(parsed.leads);
            setReferenceDateISO(parsed.referenceDateISO);
            setLeadDatasetName(file.name);
            setFilters(DEFAULT_FILTERS);
          }
        }
      } catch {
        setError('Could not parse uploaded CSV file.');
      } finally {
        setLoading(false);
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected CSV file.');
      setLoading(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filterOptions = useMemo(() => {
    const cities = new Map<string, number>();
    const projects = new Map<string, number>();
    const vendors = new Map<string, number>();
    const media = new Map<string, number>();
    const dispositions = new Map<string, number>();
    const enquiryStatuses = new Map<string, number>();

    for (const l of leads) {
      cities.set(l.city, (cities.get(l.city) || 0) + 1);
      projects.set(l.project, (projects.get(l.project) || 0) + 1);
      vendors.set(l.vendor, (vendors.get(l.vendor) || 0) + 1);
      media.set(l.mediaSubType, (media.get(l.mediaSubType) || 0) + 1);
      dispositions.set(
        l.dispositionLabel,
        (dispositions.get(l.dispositionLabel) || 0) + 1
      );
      enquiryStatuses.set(
        l.enquiryStatus,
        (enquiryStatuses.get(l.enquiryStatus) || 0) + 1
      );
    }

    for (const d of misDeals) {
      if (!cities.has(d.city)) cities.set(d.city, 1);
      if (!projects.has(d.project)) projects.set(d.project, 1);
    }

    const sortByCount = (m: Map<string, number>) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);

    return {
      cities: sortByCount(cities),
      projects: sortByCount(projects),
      vendors: sortByCount(vendors),
      mediaSubTypes: sortByCount(media),
      dispositions: sortByCount(dispositions),
      enquiryStatuses: sortByCount(enquiryStatuses),
    };
  }, [leads, misDeals]);

  const filteredLeads = useMemo(
    () => filterLeads(leads, filters, referenceDateISO),
    [leads, filters, referenceDateISO]
  );

  const filteredMisDeals = useMemo(
    () => filterMisDeals(misDeals, filters),
    [misDeals, filters]
  );

  const misAnalytics = useMemo(
    () => computeMisAnalytics(filteredMisDeals),
    [filteredMisDeals]
  );

  const analytics = useMemo(
    () => computeAnalytics(filteredLeads, misAnalytics),
    [filteredLeads, misAnalytics]
  );

  const hasActiveFilters =
    filters.city !== 'All' ||
    filters.project !== 'All' ||
    filters.vendor !== 'All' ||
    filters.mediaSubType !== 'All' ||
    filters.datePreset !== 'all' ||
    filters.contactFilter !== 'all' ||
    filters.dispositionFilter !== 'All' ||
    filters.enquiryStatusFilter !== 'All' ||
    filters.deadlockKey !== 'all' ||
    filters.searchQuery.trim() !== '';

  const updateFilters = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const handleDrillToExplorer = (opts: {
    contactFilter?: 'all' | ContactState;
    dispositionFilter?: string;
    enquiryStatusFilter?: string;
    deadlockKey?: DeadlockDrilldownKey;
  }) => {
    setFilters((prev) => ({
      ...prev,
      contactFilter: opts.contactFilter ?? 'all',
      dispositionFilter: opts.dispositionFilter ?? 'All',
      enquiryStatusFilter: opts.enquiryStatusFilter ?? 'All',
      deadlockKey: opts.deadlockKey ?? 'all',
      searchQuery: '',
    }));
    setActiveView('explorer');
  };

  const handleDrillPlatformStatus = (opts: {
    dimension: PlatformDimension;
    platform: string;
    enquiryStatus?: string;
  }) => {
    setFilters((prev) => ({
      ...prev,
      vendor: opts.dimension === 'vendor' ? opts.platform : 'All',
      mediaSubType: opts.dimension === 'mediaSubType' ? opts.platform : 'All',
      searchQuery: opts.dimension === 'actualVendor' ? opts.platform : '',
      contactFilter: 'all',
      dispositionFilter: 'All',
      enquiryStatusFilter: opts.enquiryStatus ?? 'All',
      deadlockKey: 'all',
    }));
    setActiveView('explorer');
  };

  const handleNavigateMis = (focus: MisQuickFilter = 'all') => {
    setMisFocusFilter(focus);
    setActiveView('mis');
  };

  const handleExportCSV = () => {
    if (activeView === 'mis') {
      if (filteredMisDeals.length === 0) return;
      const csv = exportMisToCSV(filteredMisDeals);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mis-revenue-filtered-${filteredMisDeals.length}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return;
    }

    if (filteredLeads.length === 0) return;
    const csv = exportLeadsToCSV(filteredLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lead-analysis-filtered-${filteredLeads.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const currentNav =
    NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  const navGroups: ('Lead Funnel' | 'Diagnostics & Revenue')[] = [
    'Lead Funnel',
    'Diagnostics & Revenue',
  ];

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900 flex">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCSVUpload}
        className="hidden"
      />

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Deep Obsidian Executive Sidebar (256px fixed on desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[256px] bg-[#0f172a] text-slate-200 border-r border-slate-800/80 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-display text-xs font-bold inline-flex items-center justify-center shrink-0 tracking-tight">
              PL
            </span>
            <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap truncate">
              Pune Lead Analytics
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav
          aria-label="Primary dashboard views"
          className="flex-1 px-3 py-5 space-y-6 overflow-y-auto"
        >
          {navGroups.map((group) => (
            <div key={group} className="space-y-1">
              <p className="px-3 pb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
                {group}
              </p>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const badgeCount =
                  item.id === 'deadlocks'
                    ? analytics.deadlocks.length
                    : item.id === 'mis'
                    ? filteredMisDeals.length
                    : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white/[0.12] text-white'
                        : 'text-slate-300/90 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-blue-400' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount !== null && !loading && (
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          active ? 'text-blue-200' : 'text-slate-400'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Active Datasets Panel (Leads + MIS) */}
        <div className="p-4 border-t border-white/[0.08] bg-slate-950/35 space-y-3">
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p
                  className="font-medium text-slate-200 truncate text-[12px]"
                  title={leadDatasetName}
                >
                  {leadDatasetName}
                </p>
                <p className="text-slate-400 font-mono tabular-nums text-[11px]">
                  {leads.length.toLocaleString()} leads
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2.5 border-t border-white/[0.06]">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p
                  className="font-medium text-slate-200 truncate text-[12px]"
                  title={misDatasetName}
                >
                  {misDatasetName}
                </p>
                <p className="text-slate-400 font-mono tabular-nums text-[11px]">
                  {misDeals.length.toLocaleString()} MIS offers
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full px-3 py-2 text-xs font-medium text-slate-200 bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Load Lead or MIS CSV
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Header */}
        <header className="h-14 bg-white border-b border-slate-200/90 px-4 sm:px-7 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline">
                {currentNav.group}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={
                loading ||
                (activeView === 'mis'
                  ? filteredMisDeals.length === 0
                  : filteredLeads.length === 0)
              }
              className="h-8 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-3.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(37,99,235,0.2)]"
            >
              <Upload className="w-3.5 h-3.5" /> Upload CSV
            </button>
          </div>
        </header>

        {/* Refined Global Filter Bar */}
        <div className="bg-white/95 border-b border-slate-200/80 px-4 sm:px-7 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden xl:inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
              </span>

              <ToolbarSelect
                ariaLabel="Filter by city"
                value={filters.city}
                onChange={(city) => updateFilters({ city })}
                defaultLabel="All Cities"
                options={filterOptions.cities}
                maxWidthClass="max-w-[145px]"
              />

              <ToolbarSelect
                ariaLabel="Filter by project"
                value={filters.project}
                onChange={(project) => updateFilters({ project })}
                defaultLabel="All Projects"
                options={filterOptions.projects}
                maxWidthClass="max-w-[205px]"
              />

              {activeView !== 'mis' && (
                <>
                  <ToolbarSelect
                    ariaLabel="Filter by vendor"
                    value={filters.vendor}
                    onChange={(vendor) => updateFilters({ vendor })}
                    defaultLabel="All Vendors"
                    options={filterOptions.vendors}
                    maxWidthClass="max-w-[155px]"
                  />

                  <ToolbarSelect
                    ariaLabel="Filter by media sub type"
                    value={filters.mediaSubType}
                    onChange={(mediaSubType) => updateFilters({ mediaSubType })}
                    defaultLabel="All Media Sub Types"
                    options={filterOptions.mediaSubTypes}
                    maxWidthClass="max-w-[175px]"
                  />
                </>
              )}

              <div
                role="group"
                aria-label="Date range filter"
                className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200/60"
              >
                {(
                  [
                    { id: 'all', label: 'All Dates' },
                    { id: 'last7', label: '7d' },
                    { id: 'last14', label: '14d' },
                    { id: 'oct', label: 'Oct' },
                    { id: 'nov', label: 'Nov' },
                    { id: 'dec', label: 'Dec' },
                  ] as { id: DatePreset; label: string }[]
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateFilters({ datePreset: preset.id })}
                    className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filters.datePreset === preset.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-8 px-2.5 text-xs font-medium text-blue-700 hover:text-blue-800 hover:bg-blue-50/70 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              )}
            </div>

            <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {activeView === 'mis' ? (
                <>
                  <span className="text-slate-800 font-medium">
                    {filteredMisDeals.length.toLocaleString()}
                  </span>{' '}
                  of {misDeals.length.toLocaleString()} MIS offers
                  {misAnalytics.minDate && (
                    <>
                      {' '}
                      · {formatShortDate(misAnalytics.minDate)} –{' '}
                      {formatShortDate(misAnalytics.maxDate)}
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="text-slate-800 font-medium">
                    {filteredLeads.length.toLocaleString()}
                  </span>{' '}
                  leads ·{' '}
                  <span className="text-slate-800 font-medium">
                    {filteredMisDeals.length.toLocaleString()}
                  </span>{' '}
                  MIS offers
                </>
              )}
            </div>
          </div>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-7 py-6 max-w-[1440px] w-full mx-auto">
          {/* Composed Page Title & Scope Header */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {currentNav.label}
              </h1>
              <p className="mt-1 text-xs sm:text-[13px] text-slate-500">
                {currentNav.subtitle}
              </p>
            </div>
            {!loading && !error && (
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {activeView === 'mis'
                  ? misAnalytics.minDate
                    ? `Reporting window: ${formatShortDate(misAnalytics.minDate)} – ${formatShortDate(misAnalytics.maxDate)}`
                    : ''
                  : analytics.minDate
                  ? `Lead window: ${formatShortDate(analytics.minDate)} – ${formatShortDate(analytics.maxDate)}`
                  : ''}
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading reports">
              <div className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 overflow-hidden">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-5 space-y-3 border-b lg:border-b-0 sm:odd:border-r lg:border-r lg:last:border-r-0 border-slate-200 animate-pulse"
                  >
                    <div className="h-3 w-24 bg-slate-200 rounded" />
                    <div className="h-7 w-24 bg-slate-200 rounded" />
                    <div className="h-3 w-32 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 surface-card p-6 h-80 animate-pulse">
                  <div className="h-4 w-48 bg-slate-200 rounded mb-4" />
                  <div className="h-56 bg-slate-100 rounded" />
                </div>
                <div className="lg:col-span-7 surface-card p-6 h-80 animate-pulse">
                  <div className="h-4 w-56 bg-slate-200 rounded mb-4" />
                  <div className="h-56 bg-slate-100 rounded" />
                </div>
              </div>
            </div>
          ) : error ? (
            <div className="surface-card p-10 text-center max-w-lg mx-auto my-12">
              <h2 className="text-base font-semibold text-slate-900">
                Unable to load report
              </h2>
              <p className="mt-2 text-xs text-slate-600">{error}</p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={loadDefaultDatasets}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Reload default reports
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Upload CSV file
                </button>
              </div>
            </div>
          ) : activeView === 'mis' ? (
            filteredMisDeals.length === 0 ? (
              <div className="surface-card p-12 text-center my-8">
                <h2 className="text-base font-semibold text-slate-900">
                  No MIS offers match the selected filters
                </h2>
                <p className="mt-1.5 text-xs text-slate-500">
                  Clear active city, project, or date range filters to view MIS booking revenue.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              <div key="mis" className="view-enter">
                <MisRevenueView
                  misDeals={filteredMisDeals}
                  misAnalytics={misAnalytics}
                  initialFocusFilter={misFocusFilter}
                  onSelectProject={(project) => updateFilters({ project })}
                  onInspectLeadId={(enqId) => {
                    setFilters({ ...DEFAULT_FILTERS, searchQuery: enqId });
                    setActiveView('explorer');
                  }}
                />
              </div>
            )
          ) : filteredLeads.length === 0 && activeView !== 'explorer' ? (
            <div className="surface-card p-12 text-center my-8">
              <h2 className="text-base font-semibold text-slate-900">
                No leads match the selected filters
              </h2>
              <p className="mt-1.5 text-xs text-slate-500">
                Note: the Weekly Lead Report covers Oct 1 – Nov 12, 2026 (December deals appear in MIS Revenue &amp; Deals).
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Reset all filters
                </button>
                {filteredMisDeals.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleNavigateMis('all')}
                    className="px-4 py-2 text-xs font-medium text-blue-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    View {filteredMisDeals.length} MIS deals
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div key={activeView} className="view-enter">
              {activeView === 'overview' && (
                <OverviewView
                  analytics={analytics}
                  misAnalytics={misAnalytics}
                  onNavigate={setActiveView}
                  onNavigateMis={handleNavigateMis}
                  onDrillToExplorer={handleDrillToExplorer}
                />
              )}
              {activeView === 'contact' && (
                <ContactAnalysisView
                  analytics={analytics}
                  onSelectVendor={(vendor) => updateFilters({ vendor })}
                  onSelectProject={(project) => updateFilters({ project })}
                  onDrillToExplorer={handleDrillToExplorer}
                />
              )}
              {activeView === 'dispositions' && (
                <DispositionsView
                  analytics={analytics}
                  onDrillToExplorer={handleDrillToExplorer}
                  onSelectVendor={(vendor) => updateFilters({ vendor })}
                  onSelectProject={(project) => updateFilters({ project })}
                />
              )}
              {activeView === 'platform' && (
                <PlatformMatrixView
                  leads={filteredLeads}
                  onDrillPlatformStatus={handleDrillPlatformStatus}
                />
              )}
              {activeView === 'deadlocks' && (
                <DeadlocksView
                  analytics={analytics}
                  onInspectDeadlock={(deadlockKey) =>
                    handleDrillToExplorer({ deadlockKey })
                  }
                  onInspectMisDeadlock={() => handleNavigateMis('pending')}
                  onSelectAgent={(agent) => {
                    updateFilters({ searchQuery: agent });
                    setActiveView('explorer');
                  }}
                />
              )}
              {activeView === 'explorer' && (
                <LeadExplorerView
                  leads={filteredLeads}
                  filters={filters}
                  availableDispositions={filterOptions.dispositions}
                  availableStatuses={filterOptions.enquiryStatuses}
                  onUpdateFilters={updateFilters}
                  onResetFilters={resetFilters}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
