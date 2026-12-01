import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Info, 
  ShieldAlert, 
  Landmark, 
  Users, 
  DollarSign, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown, 
  FileSpreadsheet, 
  ExternalLink, 
  Percent, 
  TrendingDown, 
  FileCheck, 
  Calendar, 
  Scale, 
  Copy, 
  Check, 
  BookOpen, 
  Code,
  Download,
  FileText,
  ArrowUpDown
} from 'lucide-react';
import { 
  EmployerComplianceProfile, 
  FlaggedEmployeeRecord, 
  RawPayeRecord 
} from '../types';
import { buildEmployerComplianceProfiles } from '../utils/employerCompliance';
import { getPayeRegimeInfo, isPostApril2026 } from '../utils/payeEngine';
import { exportSelectedEmployerAuditToCsv } from '../utils/exportUtils';

interface EmployerAtAGlanceProps {
  flaggedEmployees: FlaggedEmployeeRecord[];
  rawRecords: RawPayeRecord[];
  selectedEmployerName?: string;
  onSelectEmployerName?: (name: string) => void;
  onViewEmployeeDossier: (employee: FlaggedEmployeeRecord, initialMonth?: string, secondaryEmployerName?: string) => void;
  onUpdateRecord?: (updatedRecord: RawPayeRecord) => void;
  onBackToEmployeesView?: () => void;
}

export const EmployerAtAGlance: React.FC<EmployerAtAGlanceProps> = ({
  flaggedEmployees,
  rawRecords,
  selectedEmployerName: initialEmployerName,
  onSelectEmployerName,
  onViewEmployeeDossier,
  onBackToEmployeesView
}) => {
  // Build profiles for all employers
  const { profiles, secondaryRiskEmployers } = useMemo(() => {
    return buildEmployerComplianceProfiles(flaggedEmployees, rawRecords);
  }, [flaggedEmployees, rawRecords]);

  // Determine currently selected employer
  const [currentEmployerName, setCurrentEmployerName] = useState<string>(() => {
    if (initialEmployerName && profiles.some(p => p.taxpayerName.toLowerCase() === initialEmployerName.toLowerCase())) {
      return initialEmployerName;
    }
    // Default to the first secondary risk employer with highest shortfall, or first profile
    if (secondaryRiskEmployers.length > 0) {
      return secondaryRiskEmployers[0].taxpayerName;
    }
    return profiles[0]?.taxpayerName || '';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [tableSearchQuery, setTableSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'secondary' | 'primary'>('secondary');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('ALL');
  const [perspectiveMode, setPerspectiveMode] = useState<'monthly' | 'cumulative'>('monthly');
  const [showStatutoryGuide, setShowStatutoryGuide] = useState(false);
  const [copiedFormula, setCopiedFormula] = useState<string | null>(null);

  const preRegime = useMemo(() => getPayeRegimeInfo('2025-01'), []);
  const postRegime = useMemo(() => getPayeRegimeInfo('2026-08'), []);

  const handleCopyFormula = (formula: string, key: string) => {
    navigator.clipboard.writeText(formula);
    setCopiedFormula(key);
    setTimeout(() => setCopiedFormula(null), 2500);
  };

  const selectedProfile = useMemo(() => {
    return profiles.find(p => p.taxpayerName.toLowerCase() === currentEmployerName.toLowerCase()) || profiles[0];
  }, [profiles, currentEmployerName]);

  // Extract all distinct months where this employer has secondary staff active
  const employerAvailableMonths = useMemo(() => {
    if (!selectedProfile) return [];
    const set = new Set<string>();
    selectedProfile.secondaryStaff.forEach(s => {
      s.concurrentMonths.forEach(m => set.add(m));
    });
    return Array.from(set).sort();
  }, [selectedProfile]);

  // Secondary staff filtered by selected month if not ALL
  const filteredSecondaryStaff = useMemo(() => {
    if (!selectedProfile) return [];
    if (selectedMonthFilter === 'ALL') return selectedProfile.secondaryStaff;
    return selectedProfile.secondaryStaff.filter(s => s.concurrentMonths.includes(selectedMonthFilter));
  }, [selectedProfile, selectedMonthFilter]);

  // Per-row secondary monthly audit records (Months under secondary employment per row not concatenated)
  const secondaryAuditRows = useMemo(() => {
    if (!selectedProfile) return [];
    const rows: {
      id: string;
      employeeTin: string;
      employeeName: string;
      primaryEmployerName: string;
      primaryEmployerTin: string;
      secondaryEmployerName: string;
      secondaryEmployerTin: string;
      month: string;
      grossPay: number;
      payeRemitted: number;
      actualFlatRatePaye: number;
      shortfall: number;
      effectiveRate: number;
      withholdingFinding: string;
      taxRegime?: string;
      flaggedRecord: FlaggedEmployeeRecord;
    }[] = [];

    selectedProfile.secondaryStaff.forEach(s => {
      if (s.monthlyBreakdown && s.monthlyBreakdown.length > 0) {
        s.monthlyBreakdown.forEach(mb => {
          if (selectedMonthFilter !== 'ALL' && mb.yearMonth !== selectedMonthFilter) return;

          if (tableSearchQuery.trim()) {
            const q = tableSearchQuery.toLowerCase().trim();
            const matchTin = s.employeeTin.toLowerCase().includes(q);
            const matchName = s.employeeName.toLowerCase().includes(q);
            const matchPrimary = s.primaryEmployerName.toLowerCase().includes(q);
            const matchMonth = mb.yearMonth.toLowerCase().includes(q);
            if (!matchTin && !matchName && !matchPrimary && !matchMonth) return;
          }

          rows.push({
            id: `${s.employeeTin}-${mb.yearMonth}`,
            employeeTin: s.employeeTin,
            employeeName: s.employeeName,
            primaryEmployerName: s.primaryEmployerName,
            primaryEmployerTin: s.primaryEmployerTin,
            secondaryEmployerName: selectedProfile.taxpayerName,
            secondaryEmployerTin: selectedProfile.taxpayerTin,
            month: mb.yearMonth,
            grossPay: mb.grossPaid,
            payeRemitted: mb.actualPayeDeducted,
            actualFlatRatePaye: mb.expectedSecondaryPaye,
            shortfall: mb.shortfall,
            effectiveRate: mb.effectiveRate,
            withholdingFinding: s.withholdingFinding,
            taxRegime: s.taxRegime,
            flaggedRecord: s.flaggedRecord
          });
        });
      } else {
        s.concurrentMonths.forEach(m => {
          if (selectedMonthFilter !== 'ALL' && m !== selectedMonthFilter) return;

          if (tableSearchQuery.trim()) {
            const q = tableSearchQuery.toLowerCase().trim();
            const matchTin = s.employeeTin.toLowerCase().includes(q);
            const matchName = s.employeeName.toLowerCase().includes(q);
            const matchPrimary = s.primaryEmployerName.toLowerCase().includes(q);
            const matchMonth = m.toLowerCase().includes(q);
            if (!matchTin && !matchName && !matchPrimary && !matchMonth) return;
          }

          const div = Math.max(1, s.concurrentMonths.length);
          rows.push({
            id: `${s.employeeTin}-${m}`,
            employeeTin: s.employeeTin,
            employeeName: s.employeeName,
            primaryEmployerName: s.primaryEmployerName,
            primaryEmployerTin: s.primaryEmployerTin,
            secondaryEmployerName: selectedProfile.taxpayerName,
            secondaryEmployerTin: selectedProfile.taxpayerTin,
            month: m,
            grossPay: Math.round(s.totalGrossPaid / div),
            payeRemitted: Math.round(s.actualPayeDeducted / div),
            actualFlatRatePaye: Math.round(s.expectedSecondaryPaye / div),
            shortfall: Math.round(s.underpaymentShortfall / div),
            effectiveRate: s.effectiveRate,
            withholdingFinding: s.withholdingFinding,
            taxRegime: s.taxRegime,
            flaggedRecord: s.flaggedRecord
          });
        });
      }
    });

    return rows.sort((a, b) => {
      if (a.month !== b.month) return a.month.localeCompare(b.month);
      return a.employeeName.localeCompare(b.employeeName);
    });
  }, [selectedProfile, selectedMonthFilter, tableSearchQuery]);

  const tableTotals = useMemo(() => {
    return secondaryAuditRows.reduce(
      (acc, r) => ({
        grossPay: acc.grossPay + r.grossPay,
        payeRemitted: acc.payeRemitted + r.payeRemitted,
        actualFlatRatePaye: acc.actualFlatRatePaye + r.actualFlatRatePaye,
        shortfall: acc.shortfall + r.shortfall
      }),
      { grossPay: 0, payeRemitted: 0, actualFlatRatePaye: 0, shortfall: 0 }
    );
  }, [secondaryAuditRows]);

  const handleExportSelectedEmployerCsv = () => {
    if (selectedProfile) {
      exportSelectedEmployerAuditToCsv(selectedProfile, selectedMonthFilter);
    }
  };

  // Monthly metrics computation
  const totalMonthsCount = employerAvailableMonths.length || 1;
  const monthlyMetrics = useMemo(() => {
    if (!selectedProfile) {
      return { gross: 0, actual: 0, expected: 0, shortfall: 0, rate: 0 };
    }
    if (selectedMonthFilter !== 'ALL') {
      let gross = 0;
      let actual = 0;
      let expected = 0;
      let shortfall = 0;
      filteredSecondaryStaff.forEach(s => {
        const monthData = s.monthlyBreakdown?.find(m => m.yearMonth === selectedMonthFilter);
        if (monthData) {
          gross += monthData.grossPaid;
          actual += monthData.actualPayeDeducted;
          expected += monthData.expectedSecondaryPaye;
          shortfall += monthData.shortfall;
        }
      });
      return {
        gross,
        actual,
        expected,
        shortfall,
        rate: gross > 0 ? actual / gross : 0
      };
    } else {
      const div = Math.max(1, totalMonthsCount);
      return {
        gross: Math.round(selectedProfile.totalSecondaryGross / div),
        actual: Math.round(selectedProfile.totalSecondaryPayeRemitted / div),
        expected: Math.round(selectedProfile.totalExpectedSecondaryPaye / div),
        shortfall: Math.round(selectedProfile.totalUnderpaymentShortfall / div),
        rate: selectedProfile.overallEffectiveRate
      };
    }
  }, [selectedProfile, selectedMonthFilter, filteredSecondaryStaff, totalMonthsCount]);

  const handleSelectEmployer = (name: string) => {
    setCurrentEmployerName(name);
    setSelectedMonthFilter('ALL');
    setTableSearchQuery('');
    if (onSelectEmployerName) {
      onSelectEmployerName(name);
    }
  };

  // Filtered list of employers for the search dropdown/combobox
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return profiles.filter(p => 
      p.taxpayerName.toLowerCase().includes(q) || 
      p.taxpayerTin.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [profiles, searchQuery]);

  // Index for cycling previous/next risk employers
  const currentRiskIndex = useMemo(() => {
    return secondaryRiskEmployers.findIndex(p => p.taxpayerName.toLowerCase() === selectedProfile?.taxpayerName?.toLowerCase());
  }, [secondaryRiskEmployers, selectedProfile]);

  const handlePrevRiskEmployer = () => {
    if (currentRiskIndex > 0) {
      handleSelectEmployer(secondaryRiskEmployers[currentRiskIndex - 1].taxpayerName);
    } else if (secondaryRiskEmployers.length > 0) {
      handleSelectEmployer(secondaryRiskEmployers[secondaryRiskEmployers.length - 1].taxpayerName);
    }
  };

  const handleNextRiskEmployer = () => {
    if (currentRiskIndex >= 0 && currentRiskIndex < secondaryRiskEmployers.length - 1) {
      handleSelectEmployer(secondaryRiskEmployers[currentRiskIndex + 1].taxpayerName);
    } else if (secondaryRiskEmployers.length > 0) {
      handleSelectEmployer(secondaryRiskEmployers[0].taxpayerName);
    }
  };

  if (!selectedProfile) {
    return (
      <div className="bg-white rounded-xl p-8 text-center border border-slate-200">
        <Building2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <p className="text-sm text-slate-600 font-medium">No employer profiles available for audit.</p>
      </div>
    );
  }

  const isNonCompliant = selectedProfile.remittanceStatus === 'DOES_NOT_REMIT' || selectedProfile.remittanceStatus === 'UNDER_REMITTING';
  const isCompliant = selectedProfile.remittanceStatus === 'COMPLIANT_REMITTANT';
  const isPrimaryOnly = selectedProfile.remittanceStatus === 'PRIMARY_ONLY';

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Employer Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                Employer Compliance At-a-Glance
              </span>
              <span className="text-xs text-slate-500">• Income Tax Act (Cap 338) • Section 126 PAYE Withholding Regulations</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              Secondary PAYE Remittance & Withholding Inspection
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect an employer individually to see if they withheld the statutory flat 30% secondary PAYE rate or under-remitted by applying primary progressive thresholds.
            </p>
          </div>
        </div>

        {/* Employer Picker Bar */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Search Input / Quick Dropdown */}
          <div className="lg:col-span-5 relative">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Select Employer to Inspect
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <select
                value={selectedProfile.taxpayerName}
                onChange={(e) => handleSelectEmployer(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm cursor-pointer"
              >
                <optgroup label="⚠️ Employers with Secondary PAYE Exposure">
                  {secondaryRiskEmployers.map(p => (
                    <option key={`opt-sec-${p.taxpayerName}`} value={p.taxpayerName}>
                      {p.taxpayerName} {p.totalUnderpaymentShortfall > 0 ? `(Shortfall: UGX ${(p.totalUnderpaymentShortfall / 1000000).toFixed(2)}M)` : ''}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="🏛️ Primary-Only / Other Employers">
                  {profiles.filter(p => p.secondaryEmployeesCount === 0).map(p => (
                    <option key={`opt-oth-${p.taxpayerName}`} value={p.taxpayerName}>
                      {p.taxpayerName} {p.isGovernment ? '(Govt)' : ''}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Search by TIN or Name filter */}
          <div className="lg:col-span-4 relative">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Quick Search by Name or TIN
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Type employer name or TIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Search Dropdown Results */}
            {searchResults.length > 0 && (
              <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-xl border border-slate-200 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {searchResults.map(res => (
                  <button
                    key={`res-${res.taxpayerName}`}
                    onClick={() => {
                      handleSelectEmployer(res.taxpayerName);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 flex items-center justify-between transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{res.taxpayerName}</span>
                      <span className="text-[10px] text-slate-500 ml-2">TIN: {res.taxpayerTin || 'N/A'}</span>
                    </div>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      res.secondaryEmployeesCount > 0 && res.totalUnderpaymentShortfall > 0
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {res.secondaryEmployeesCount > 0 ? `${res.secondaryEmployeesCount} Secondary Staff` : 'Primary Only'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Stepper buttons (Next / Prev Risk Employer) */}
          <div className="lg:col-span-3 flex items-center justify-end gap-2 pt-3 lg:pt-4">
            <span className="text-xs text-slate-500 hidden sm:inline">Cycle Employers:</span>
            <button
              onClick={handlePrevRiskEmployer}
              title="Inspect previous secondary employer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              onClick={handleNextRiskEmployer}
              title="Inspect next secondary employer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick select chips for high-exposure employers */}
        {secondaryRiskEmployers.length > 0 && (
          <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center flex-wrap gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick Select Secondary Employers:</span>
            {secondaryRiskEmployers.slice(0, 6).map(p => {
              const isCurrent = p.taxpayerName.toLowerCase() === selectedProfile.taxpayerName.toLowerCase();
              return (
                <button
                  key={`chip-${p.taxpayerName}`}
                  onClick={() => handleSelectEmployer(p.taxpayerName)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all font-medium flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <span>{p.taxpayerName}</span>
                  {p.totalUnderpaymentShortfall > 0 && (
                    <span className={`text-[10px] px-1 rounded font-bold ${
                      isCurrent ? 'bg-blue-800 text-white' : 'bg-rose-100 text-rose-700'
                    }`}>
                      UGX {(p.totalUnderpaymentShortfall / 1000).toFixed(0)}k
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* AT A GLANCE EMPLOYER COMPLIANCE DOSSIER CARD */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        
        {/* Header Ribbon with Employer Name & Big Remittance Verdict */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 border-b border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold bg-slate-800 text-amber-300 px-2 py-0.5 rounded border border-slate-700">
                  TIN: {selectedProfile.taxpayerTin || 'NOT AVAILABLE'}
                </span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded border ${
                  selectedProfile.isGovernment
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                }`}>
                  {selectedProfile.isGovernment ? 'Government Institution' : 'Private Commercial Entity'}
                </span>
                {selectedProfile.secondaryEmployeesCount > 0 && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    Secondary Employer Role Detected
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white mt-2 tracking-tight">
                {selectedProfile.taxpayerName}
              </h1>
              <p className="text-xs text-slate-400 mt-1 max-w-3xl">
                Taxpayer Profile • Audited under URA PAYE Compliance Rules • Cap 338 Section 126
              </p>
            </div>

            {/* Prominent Secondary PAYE Remittance Status Badge */}
            <div className="shrink-0">
              {isNonCompliant && (
                <div className="bg-rose-950/80 border-2 border-rose-500/80 rounded-xl p-3.5 text-rose-100 flex items-center gap-3 shadow-lg max-w-md">
                  <XCircle className="w-8 h-8 text-rose-400 shrink-0" />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                      Secondary Remittance Verdict
                    </div>
                    <div className="text-sm font-black text-white leading-tight mt-0.5">
                      DOES NOT REMIT AT HIGHEST MARGINAL RATE
                    </div>
                    <div className="text-[11px] text-rose-200 mt-1">
                      Remits under primary progressive brackets; failed to charge statutory flat 30% / 40% on secondary staff.
                    </div>
                  </div>
                </div>
              )}

              {isCompliant && (
                <div className="bg-emerald-950/80 border-2 border-emerald-500/80 rounded-xl p-3.5 text-emerald-100 flex items-center gap-3 shadow-lg max-w-md">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Secondary Remittance Verdict
                    </div>
                    <div className="text-sm font-black text-white leading-tight mt-0.5">
                      REMITS SECONDARY PAYE (HIGHEST MARGINAL RATE)
                    </div>
                    <div className="text-[11px] text-emerald-200 mt-1">
                      Statutory withholding obligations fully met at highest marginal rate on secondary payroll.
                    </div>
                  </div>
                </div>
              )}

              {isPrimaryOnly && (
                <div className="bg-blue-950/80 border-2 border-blue-500/80 rounded-xl p-3.5 text-blue-100 flex items-center gap-3 shadow-lg max-w-md">
                  <Info className="w-8 h-8 text-blue-400 shrink-0" />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                      Primary Relationship Status
                    </div>
                    <div className="text-sm font-black text-white leading-tight mt-0.5">
                      PRIMARY EMPLOYER ONLY
                    </div>
                    <div className="text-[11px] text-blue-200 mt-1">
                      Secondary withholding duty rests on other moonlighting employers.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Detailed Remittance Notice Box */}
        <div className={`px-5 py-3 text-xs border-b flex items-start gap-2.5 ${
          isNonCompliant 
            ? 'bg-rose-50 text-rose-900 border-rose-200' 
            : isCompliant 
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-blue-50 text-blue-900 border-blue-200'
        }`}>
          {isNonCompliant ? (
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
          ) : isCompliant ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <span className="font-bold">Remittance Assessment Summary: </span>
            <span>{selectedProfile.remittanceStatusDescription}</span>
          </div>
        </div>

        {/* Monthly Perspective & Audit Month Controls */}
        <div className="p-4 bg-slate-100/90 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Perspective Toggle */}
            <div className="flex items-center rounded-lg bg-white border border-slate-300 p-0.5 shadow-xs">
              <button
                onClick={() => setPerspectiveMode('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                  perspectiveMode === 'monthly'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Monthly Perspective (UGX/mo)</span>
              </button>
              <button
                onClick={() => setPerspectiveMode('cumulative')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                  perspectiveMode === 'cumulative'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Cumulative Period Total</span>
              </button>
            </div>

            {/* Month Filter Selector */}
            {employerAvailableMonths.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-500" />
                  <span>Audit Month:</span>
                </label>
                <select
                  value={selectedMonthFilter}
                  onChange={(e) => setSelectedMonthFilter(e.target.value)}
                  className="text-xs font-semibold bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-800 focus:ring-2 focus:ring-blue-500 shadow-xs cursor-pointer"
                >
                  <option value="ALL">All Active Months (Monthly Average across {employerAvailableMonths.length} mos)</option>
                  {employerAvailableMonths.map(m => (
                    <option key={`month-opt-${m}`} value={m}>
                      Month: {m} ({selectedProfile.secondaryStaff.filter(s => s.concurrentMonths.includes(m)).length} secondary staff)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>
              {selectedMonthFilter === 'ALL' 
                ? `Averaged across ${totalMonthsCount} concurrent payroll month${totalMonthsCount > 1 ? 's' : ''}`
                : `Viewing returns specifically filed for ${selectedMonthFilter}`
              }
            </span>
          </div>
        </div>

        {/* At-A-Glance 6 KPI Metric Cards for this specific employer */}
        <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 bg-slate-50/70 border-b border-slate-200">
          
          {/* Secondary Employees */}
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center justify-between">
              <span>{selectedMonthFilter === 'ALL' ? 'Secondary Staff' : `Staff (${selectedMonthFilter})`}</span>
              <Users className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="text-xl font-bold text-slate-900 mt-1">
              {selectedMonthFilter === 'ALL' ? selectedProfile.secondaryEmployeesCount : filteredSecondaryStaff.length}
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5">
              {selectedMonthFilter === 'ALL' ? 'Concurrent workers' : `Active in ${selectedMonthFilter}`}
            </p>
          </div>

          {/* Secondary Gross Payroll */}
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center justify-between">
              <span>{perspectiveMode === 'monthly' ? 'Monthly Secondary Gross' : 'Secondary Gross'}</span>
              <DollarSign className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="text-base font-bold text-slate-900 mt-1 truncate" title={
              perspectiveMode === 'monthly'
                ? `UGX ${monthlyMetrics.gross.toLocaleString()}`
                : `UGX ${selectedProfile.totalSecondaryGross.toLocaleString()}`
            }>
              {perspectiveMode === 'monthly'
                ? `UGX ${(monthlyMetrics.gross / 1000000).toFixed(2)}M`
                : `UGX ${(selectedProfile.totalSecondaryGross / 1000000).toFixed(2)}M`
              }
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">
              {perspectiveMode === 'monthly'
                ? selectedMonthFilter === 'ALL' ? `per mo (total ${(selectedProfile.totalSecondaryGross / 1000000).toFixed(1)}M)` : `gross for ${selectedMonthFilter}`
                : `across ${totalMonthsCount} mos`}
            </p>
          </div>

          {/* Actual PAYE Remitted */}
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center justify-between">
              <span>{perspectiveMode === 'monthly' ? 'Monthly Remitted' : 'Actual Remitted'}</span>
              <FileCheck className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-base font-bold text-blue-700 mt-1 truncate" title={
              perspectiveMode === 'monthly'
                ? `UGX ${monthlyMetrics.actual.toLocaleString()}`
                : `UGX ${selectedProfile.totalSecondaryPayeRemitted.toLocaleString()}`
            }>
              {perspectiveMode === 'monthly'
                ? `UGX ${(monthlyMetrics.actual / 1000000).toFixed(2)}M`
                : `UGX ${(selectedProfile.totalSecondaryPayeRemitted / 1000000).toFixed(2)}M`
              }
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">
              {perspectiveMode === 'monthly' ? 'per mo under progressive' : 'Deducted under primary rates'}
            </p>
          </div>

          {/* Statutory Expected Highest Marginal Rate PAYE */}
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center justify-between">
              <span>{perspectiveMode === 'monthly' ? 'Monthly Stat. Sec. PAYE' : 'Statutory Sec. PAYE'}</span>
              <Scale className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-base font-bold text-slate-800 mt-1 truncate" title={
              perspectiveMode === 'monthly'
                ? `UGX ${monthlyMetrics.expected.toLocaleString()}`
                : `UGX ${selectedProfile.totalExpectedSecondaryPaye.toLocaleString()}`
            }>
              {perspectiveMode === 'monthly'
                ? `UGX ${(monthlyMetrics.expected / 1000000).toFixed(2)}M`
                : `UGX ${(selectedProfile.totalExpectedSecondaryPaye / 1000000).toFixed(2)}M`
              }
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5">Highest rate (30% / 40%)</p>
          </div>

          {/* Effective Withholding Rate */}
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center justify-between">
              <span>Effective Rate</span>
              <Percent className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className={`text-base font-bold mt-1 ${
              monthlyMetrics.rate >= 0.28 
                ? 'text-emerald-700' 
                : selectedProfile.secondaryEmployeesCount > 0 
                  ? 'text-rose-700' 
                  : 'text-slate-700'
            }`}>
              {(monthlyMetrics.rate * 100).toFixed(1)}%
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5">vs Highest Marginal Rate</p>
          </div>

          {/* Employer Underpayment Shortfall (Exposure) */}
          <div className={`p-3.5 rounded-lg border shadow-sm ${
            monthlyMetrics.shortfall > 0
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}>
            <div className="text-[10px] font-bold uppercase tracking-wide flex items-center justify-between">
              <span className={monthlyMetrics.shortfall > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                {perspectiveMode === 'monthly' ? 'Monthly Shortfall' : 'Withholding Shortfall'}
              </span>
              <AlertTriangle className={`w-3.5 h-3.5 ${monthlyMetrics.shortfall > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
            </div>
            <div className={`text-base font-black mt-1 truncate ${monthlyMetrics.shortfall > 0 ? 'text-rose-900' : 'text-emerald-900'}`} title={
              perspectiveMode === 'monthly'
                ? `UGX ${monthlyMetrics.shortfall.toLocaleString()} / mo`
                : `UGX ${selectedProfile.totalUnderpaymentShortfall.toLocaleString()}`
            }>
              {perspectiveMode === 'monthly'
                ? `UGX ${(monthlyMetrics.shortfall / 1000000).toFixed(2)}M`
                : `UGX ${(selectedProfile.totalUnderpaymentShortfall / 1000000).toFixed(2)}M`
              }
            </div>
            <p className="text-[10px] opacity-80 mt-0.5 truncate">
              {perspectiveMode === 'monthly' 
                ? selectedMonthFilter === 'ALL' ? `per mo (total ${(selectedProfile.totalUnderpaymentShortfall / 1000000).toFixed(1)}M)` : `shortfall for ${selectedMonthFilter}`
                : 'Direct employer exposure'
              }
            </p>
          </div>

        </div>

        {/* Actionable Compliance Directives for Officer & Statutory Reference Guide */}
        <div className="p-5 sm:p-6 bg-white border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-500" />
              <span>Statutory Assessment Directive for Compliance Officer</span>
            </h3>
            <button
              onClick={() => setShowStatutoryGuide(!showStatutoryGuide)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showStatutoryGuide ? 'Hide' : 'View'} Statutory PAYE Brackets & Formulas</span>
            </button>
          </div>

          <div className="text-xs text-slate-700 bg-slate-50 rounded-lg p-3.5 border border-slate-200 space-y-2">
            <div>
              <span className="font-semibold text-slate-900">Legal Authority & Statutory Principle: </span>
              <span>
                Under Section 126(2) and Section 133 of the Uganda Income Tax Act (Cap 338), every employer making payments to a secondary employee is <strong>strictly required to charge the highest marginal rate</strong> (flat 30% up to UGX 10M, plus 10% on income exceeding UGX 10M). Secondary employers are legally prohibited from granting zero-rate thresholds (UGX 235,000 or UGX 335,000) or lower progressive bands. If an employer remits PAYE without considering secondary employment and applies primary progressive brackets, the secondary employer is personally liable to pay the resulting withholding shortfall.
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-900">Recommended Officer Action: </span>
              <span className="font-medium text-blue-900">{selectedProfile.recommendedAction}</span>
            </div>
          </div>

          {/* Interactive Statutory PAYE Brackets Reference Box */}
          {showStatutoryGuide && (
            <div className="mt-4 pt-4 border-t border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-indigo-600" />
                  <span>Uganda Statutory PAYE Tax Regimes & Excel Reference Formulas</span>
                </h4>
                <span className="text-[11px] text-slate-500">Source: Uganda Revenue Authority Income Tax Regulations</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Regime 1: Pre-01/07/2026 */}
                <div className="bg-slate-900 text-slate-100 rounded-lg p-3.5 border border-slate-700 text-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-400">1. Rates in effect until 30/06/2026</span>
                      <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono">Income Tax Act (Cap 338)</span>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-300 space-y-1">
                      <div>• 0 – UGX 235,000: <strong>Nil (0%)</strong></div>
                      <div>• 235,001 – 335,000: <strong>10%</strong> of excess over 235k</div>
                      <div>• 335,001 – 410,000: <strong>UGX 10,000 + 20%</strong></div>
                      <div>• 410,001 – 10,000,000: <strong>UGX 25,000 + 30%</strong></div>
                      <div>• Exceeding 10,000,000: <strong>+10% (40% marginal rate)</strong></div>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-slate-400 font-mono">Excel Progressive Formula:</span>
                      <button
                        onClick={() => handleCopyFormula(preRegime.excelFormula, 'pre')}
                        className="text-[10px] text-indigo-300 hover:text-white flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 transition-colors"
                      >
                        {copiedFormula === 'pre' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedFormula === 'pre' ? 'Copied' : 'Copy Formula'}</span>
                      </button>
                    </div>
                    <pre className="bg-black/50 p-2 rounded text-[10px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap select-all">
                      {preRegime.excelFormula}
                    </pre>
                  </div>
                </div>

                {/* Regime 2: Post-01/07/2026 */}
                <div className="bg-slate-900 text-slate-100 rounded-lg p-3.5 border border-slate-700 text-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-400">2. Rates taking effect starting 01/07/2026</span>
                      <span className="text-[10px] bg-sky-500/20 text-sky-300 px-1.5 py-0.5 rounded font-mono">Amended Law</span>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-300 space-y-1">
                      <div>• 0 – UGX 335,000: <strong>Nil (0%)</strong> (Increased threshold)</div>
                      <div>• 335,001 – 410,000: <strong>20%</strong> of excess over 335k</div>
                      <div>• 410,001 – 485,000: <strong>UGX 15,000 + 25%</strong></div>
                      <div>• 485,001 – 10,000,000: <strong>UGX 33,750 + 30%</strong></div>
                      <div>• Exceeding 10,000,000: <strong>+10% (40% marginal rate)</strong></div>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-slate-400 font-mono">Excel Progressive Formula:</span>
                      <button
                        onClick={() => handleCopyFormula(postRegime.excelFormula, 'post')}
                        className="text-[10px] text-indigo-300 hover:text-white flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 transition-colors"
                      >
                        {copiedFormula === 'post' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedFormula === 'post' ? 'Copied' : 'Copy Formula'}</span>
                      </button>
                    </div>
                    <pre className="bg-black/50 p-2 rounded text-[10px] font-mono text-sky-300 overflow-x-auto whitespace-pre-wrap select-all">
                      {postRegime.excelFormula}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Secondary Employment Statutory Flat Rate Rule Banner */}
              <div className="p-3.5 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 text-xs">
                <div className="font-bold flex items-center gap-1.5 text-amber-950">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>Mandatory Secondary Withholding: Statutory Flat Rate (30% pre-Apr 2026 • 40% effective 1st April 2026)</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed">
                  When an employer is determined to be a secondary employer, statutory regulations dictate that they <strong>cannot apply progressive brackets or the zero-rate threshold</strong>. Instead, they must withhold at the mandatory flat rate: <strong>Effective 1st April 2026</strong>, the statutory secondary flat rate is <strong>40%</strong> across all secondary remuneration. Prior to 1st April 2026, the flat rate is <strong>30%</strong> (and 40% on any amount exceeding UGX 10,000,000). The shortfall highlighted in this audit represents secondary employers who failed to withhold secondary PAYE or erroneously applied primary progressive tax brackets.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Tab Switcher: Secondary Staff vs Primary Staff */}
        <div className="px-5 sm:px-6 pt-4 pb-2 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('secondary')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 ${
                activeTab === 'secondary'
                  ? 'bg-rose-100 text-rose-900 border border-rose-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>Secondary Employees Under Audit ({selectedProfile.secondaryStaff.length} staff • {secondaryAuditRows.length} monthly records)</span>
              {selectedProfile.totalUnderpaymentShortfall > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              )}
            </button>

            {selectedProfile.primaryStaff.length > 0 && (
              <button
                onClick={() => setActiveTab('primary')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 ${
                  activeTab === 'primary'
                    ? 'bg-blue-100 text-blue-900 border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>Primary Employees with Second Jobs ({selectedProfile.primaryStaff.length})</span>
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500">
            {activeTab === 'secondary' ? (
              <span>Withholding shortfall assessed directly on {selectedProfile.taxpayerName}</span>
            ) : (
              <span>{selectedProfile.taxpayerName} is primary; withholding duty is on second employer</span>
            )}
          </div>
        </div>

        {/* Table Content */}
        <div className="p-5 sm:p-6">
          {activeTab === 'secondary' ? (
            <div className="space-y-4">
              {/* Table Filter & Action Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="flex-1 relative max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search by Employee TIN, Name, Primary Employer, or Month..."
                    value={tableSearchQuery}
                    onChange={(e) => setTableSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 font-medium text-[11px]">Audit Month:</span>
                    <select
                      value={selectedMonthFilter}
                      onChange={(e) => setSelectedMonthFilter(e.target.value)}
                      className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    >
                      <option value="ALL">All Concurrent Months ({employerAvailableMonths.length})</option>
                      {employerAvailableMonths.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  {/* Export Selected Employer CSV Button */}
                  <button
                    onClick={handleExportSelectedEmployerCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white shadow-xs transition-colors"
                    title={`Export all secondary audit records for ${selectedProfile.taxpayerName} to CSV`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Selected Employer CSV</span>
                  </button>
                </div>
              </div>

              {secondaryAuditRows.length === 0 ? (
                <div className="py-10 text-center bg-slate-50 rounded-lg border border-slate-200">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-700">
                    {selectedProfile.secondaryStaff.length === 0
                      ? `No secondary employment relationships recorded for ${selectedProfile.taxpayerName}.`
                      : `No records match the current filter (${selectedMonthFilter !== 'ALL' ? `Month: ${selectedMonthFilter}` : ''} ${tableSearchQuery ? `Search: "${tableSearchQuery}"` : ''})`}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {selectedProfile.secondaryStaff.length === 0
                      ? 'This employer did not act as a secondary employer during any concurrent payroll months in the dataset.'
                      : 'Try resetting the search box or selecting "All Concurrent Months".'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-2xs">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 whitespace-nowrap">Employee TIN</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Employee Name</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Primary Employer</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Secondary Employer</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Month Under Secondary Employment</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Gross Pay (Secondary Employer)</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">PAYE Remitted (Secondary Employer)</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Actual PAYE under Flat or Fixed Rate</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Shortfall (Variance)</th>
                        <th className="py-2.5 px-3 text-center whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {secondaryAuditRows.map(row => (
                        <tr key={row.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {row.employeeTin}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {row.employeeName}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800">{row.primaryEmployerName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">TIN: {row.primaryEmployerTin}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800">{row.secondaryEmployerName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">TIN: {row.secondaryEmployerTin}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
                              {row.month}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            {row.grossPay.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">UGX</span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="font-mono font-semibold text-blue-700">
                              {row.payeRemitted.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">UGX</span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              ({(row.effectiveRate * 100).toFixed(1)}%)
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="font-mono font-semibold text-slate-800">
                              {row.actualFlatRatePaye.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">UGX</span>
                            </div>
                            <div className={`text-[10px] font-medium ${isPostApril2026(row.month) ? 'text-indigo-700' : 'text-slate-500'}`}>
                              {isPostApril2026(row.month) ? 'Flat 40% (Post-1 Apr 2026)' : 'Flat 30% (Pre-1 Apr 2026)'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {row.shortfall > 0 ? (
                              <div className="font-bold text-rose-700">
                                +{row.shortfall.toLocaleString()} <span className="text-[10px] font-normal text-rose-400">UGX</span>
                              </div>
                            ) : (
                              <div className="text-emerald-700 font-semibold">
                                UGX 0 <span className="text-[10px] text-emerald-600 font-normal">(Compliant)</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => onViewEmployeeDossier(row.flaggedRecord, row.month, row.secondaryEmployerName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 rounded transition-all shadow-2xs border border-slate-200 hover:border-blue-600"
                              title="Open Officer Verification Dossier for Statutory Findings"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Dossier</span>
                              <ExternalLink className="w-3 h-3 opacity-60" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100/90 font-bold border-t-2 border-slate-300 text-xs">
                      <tr>
                        <td colSpan={5} className="py-3 px-3 text-slate-800 font-bold">
                          Totals ({secondaryAuditRows.length} Monthly Audit Records for {selectedProfile.taxpayerName})
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                          {tableTotals.grossPay.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">UGX</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-blue-700">
                          {tableTotals.payeRemitted.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">UGX</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                          {tableTotals.actualFlatRatePaye.toLocaleString()} <span className="text-[10px] font-normal text-slate-500">UGX</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-rose-700">
                          +{tableTotals.shortfall.toLocaleString()} <span className="text-[10px] font-normal text-rose-500">UGX</span>
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-2.5 px-3">Employee TIN & Name</th>
                      <th className="py-2.5 px-3">Secondary Moonlighting Employer(s)</th>
                      <th className="py-2.5 px-3">Concurrent Overlap Months</th>
                      <th className="py-2.5 px-3 text-right">Primary Gross Paid</th>
                      <th className="py-2.5 px-3 text-right">Primary PAYE Deducted</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedProfile.primaryStaff.map(p => (
                      <tr key={`prim-staff-${p.employeeTin}`} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{p.employeeName}</div>
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                            TIN: {p.employeeTin}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1">
                            {p.secondaryEmployerNames.map(sName => (
                              <span key={sName} className="text-xs font-semibold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                {sName}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1">
                            {p.concurrentMonths.map(m => (
                              <span key={m} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                                {m}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                          UGX {p.totalGrossPaid.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700">
                          UGX {p.totalPayeDeducted.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => onViewEmployeeDossier(p.flaggedRecord)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 rounded transition-colors"
                          >
                            <span>Dossier</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
