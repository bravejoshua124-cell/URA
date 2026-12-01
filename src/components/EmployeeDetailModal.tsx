import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Building, 
  Landmark, 
  AlertTriangle, 
  CheckCircle2, 
  Copy, 
  Check, 
  Printer, 
  FileText, 
  HelpCircle,
  Calendar,
  DollarSign,
  Briefcase,
  Layers,
  ArrowRight,
  Edit3,
  Save,
  RotateCcw,
  Scale,
  ShieldAlert
} from 'lucide-react';
import { FlaggedEmployeeRecord, ConcurrentMonthDetail, RawPayeRecord } from '../types';
import { 
  formatMonthName, 
  isPostApril2026, 
  computeStatutorySecondaryPaye, 
  getSecondaryFlatRateInfo 
} from '../utils/payeEngine';

interface EmployeeDetailModalProps {
  record: FlaggedEmployeeRecord | null;
  initialMonth?: string;
  initialSecondaryEmployer?: string;
  rawRecords?: RawPayeRecord[];
  onUpdateRecord?: (updatedRecord: RawPayeRecord) => void;
  onClose: () => void;
  onInspectEmployer?: (employerName: string) => void;
}

export const EmployeeDetailModal: React.FC<EmployeeDetailModalProps> = ({ 
  record, 
  initialMonth,
  initialSecondaryEmployer,
  rawRecords,
  onUpdateRecord,
  onClose, 
  onInspectEmployer 
}) => {
  const [copiedNarrative, setCopiedNarrative] = useState(false);
  const [activeTab, setActiveTab] = useState<'dossier' | 'monthly' | 'notice'>('dossier');
  const [perspectiveMode, setPerspectiveMode] = useState<'monthly' | 'cumulative'>('monthly');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>(initialMonth || 'ALL');
  
  // Interactive editing state for simulation of employee information changes
  const [isEditingRecord, setIsEditingRecord] = useState(false);
  const [editTaxpayer, setEditTaxpayer] = useState<string>('');
  const [editGrossIncome, setEditGrossIncome] = useState<number>(0);
  const [editTaxDeducted, setEditTaxDeducted] = useState<number>(0);
  const [editSaveSuccess, setEditSaveSuccess] = useState(false);

  useEffect(() => {
    if (initialMonth) {
      setSelectedMonthFilter(initialMonth);
    } else {
      setSelectedMonthFilter('ALL');
    }
  }, [initialMonth, record?.employeeTin]);

  // Target secondary employer name if inspecting from a specific employer perspective or default
  const activeSecondaryEmployer = initialSecondaryEmployer || record?.secondaryEmployer || '';

  // Selected single month detail (if an individual month is selected)
  const selectedMonthData = (record && selectedMonthFilter !== 'ALL')
    ? record.concurrentMonthDetails.find(cmd => cmd.yearMonth === selectedMonthFilter) || null
    : null;

  const concurrentMonthsCount = Math.max(1, record?.concurrentMonths.length || 1);
  const avgMonthlyTotalIncome = (record?.totalEmploymentIncomeDuringConcurrentMonths || 0) / concurrentMonthsCount;
  const avgMonthlyPayeDeducted = (record?.totalPayeDuringConcurrentMonths || 0) / concurrentMonthsCount;
  const avgMonthlyPayeDue = (record && record.concurrentMonthDetails.length > 0)
    ? record.concurrentMonthDetails.reduce((s, c) => s + c.estimatedUgandaPayeDue, 0) / concurrentMonthsCount
    : 0;
  const avgMonthlyShortfall = (record?.totalPotentialPayeUnderpayment || 0) / concurrentMonthsCount;

  // Aggregate secondary employment totals across all concurrent months
  const totalSecGrossAllMonths = useMemo(() => {
    if (!record) return 0;
    return record.concurrentMonthDetails.reduce((sum, cmd) => {
      const vals = Object.values(cmd.secondaryIncomes) as number[];
      return sum + vals.reduce((a, b) => a + (Number(b) || 0), 0);
    }, 0);
  }, [record]);

  const totalSecPayeAllMonths = useMemo(() => {
    if (!record) return 0;
    return record.concurrentMonthDetails.reduce((sum, cmd) => {
      const vals = Object.values(cmd.secondaryPayes) as number[];
      return sum + vals.reduce((a, b) => a + (Number(b) || 0), 0);
    }, 0);
  }, [record]);

  const totalStatutorySecPayeAllMonths = useMemo(() => {
    if (!record) return 0;
    return record.concurrentMonthDetails.reduce((sum, cmd) => sum + cmd.statutorySecondaryPayeDue, 0);
  }, [record]);

  const totalSecShortfallAllMonths = Math.max(0, totalStatutorySecPayeAllMonths - totalSecPayeAllMonths);

  // Month-specific secondary values
  const monthSecGross = useMemo(() => {
    if (!selectedMonthData) return 0;
    const vals = Object.values(selectedMonthData.secondaryIncomes) as number[];
    return vals.reduce((a, b) => a + (Number(b) || 0), 0);
  }, [selectedMonthData]);

  const monthSecPaye = useMemo(() => {
    if (!selectedMonthData) return 0;
    const vals = Object.values(selectedMonthData.secondaryPayes) as number[];
    return vals.reduce((a, b) => a + (Number(b) || 0), 0);
  }, [selectedMonthData]);

  const monthStatutorySecPaye = selectedMonthData ? selectedMonthData.statutorySecondaryPayeDue : 0;
  const monthSecShortfall = selectedMonthData ? selectedMonthData.secondaryWithholdingShortfall : 0;

  // Active secondary figures displayed in Statutory Audit Findings based on month filter & perspective
  const activeSecGross = selectedMonthData
    ? monthSecGross
    : (perspectiveMode === 'monthly' ? Math.round(totalSecGrossAllMonths / concurrentMonthsCount) : totalSecGrossAllMonths);

  const activeSecPaye = selectedMonthData
    ? monthSecPaye
    : (perspectiveMode === 'monthly' ? Math.round(totalSecPayeAllMonths / concurrentMonthsCount) : totalSecPayeAllMonths);

  const activeStatutorySecPaye = selectedMonthData
    ? monthStatutorySecPaye
    : (perspectiveMode === 'monthly' ? Math.round(totalStatutorySecPayeAllMonths / concurrentMonthsCount) : totalStatutorySecPayeAllMonths);

  const activeSecShortfall = selectedMonthData
    ? monthSecShortfall
    : (perspectiveMode === 'monthly' ? Math.round(totalSecShortfallAllMonths / concurrentMonthsCount) : totalSecShortfallAllMonths);

  const activeEffRate = activeSecGross > 0 ? (activeSecPaye / activeSecGross) : 0;

  // Flat rate information for the active context
  const activeMonthStr = selectedMonthFilter !== 'ALL' ? selectedMonthFilter : (record?.concurrentMonths[0] || '2026-01');
  const activeFlatRateInfo = getSecondaryFlatRateInfo(activeMonthStr);

  // Dynamic Statutory Audit Finding verdict & legal text that updates whenever month or employee information changes
  const dynamicAuditFinding = useMemo(() => {
    if (!record) {
      return {
        verdictStatus: 'SHORTFALL' as const,
        verdictTitle: '',
        findingNarrative: '',
        rateRuleDesc: '',
        periodDesc: ''
      };
    }

    const isSingleMonth = selectedMonthFilter !== 'ALL';
    const periodDesc = isSingleMonth
      ? `in ${formatMonthName(selectedMonthFilter)} (${selectedMonthFilter})`
      : `across all ${record.concurrentMonths.length} concurrent months (${record.concurrentMonths.join(', ')})`;

    const rateRuleDesc = isSingleMonth
      ? (isPostApril2026(selectedMonthFilter)
          ? 'Mandatory 40% Secondary Flat Rate (Amended Rate Effective 1st April 2026)'
          : 'Mandatory 30% Secondary Flat Rate (Income Tax Act Cap 338 S.126 in effect until 31/03/2026; 40% on portion >10M)')
      : 'Statutory Flat Rates: 30% up to 31/03/2026 (Cap 338), and 40% flat rate effective 1st April 2026';

    let verdictStatus: 'DEFAULT' | 'SHORTFALL' | 'COMPLIANT' = 'SHORTFALL';
    let verdictTitle = '';
    let findingNarrative = '';

    if (activeSecPaye === 0) {
      verdictStatus = 'DEFAULT';
      verdictTitle = 'CRITICAL WITHHOLDING DEFAULT (ZERO WITHHOLDING)';
      findingNarrative = `The secondary employer (${activeSecondaryEmployer}) paid UGX ${activeSecGross.toLocaleString()} in gross remuneration to ${record.employeeName} (TIN: ${record.employeeTin}) ${periodDesc}, but failed to deduct or remit any secondary PAYE (UGX 0 remitted, effective rate 0.0%). Under Section 126 of the Income Tax Act (Cap 338), secondary employers are legally barred from granting primary thresholds or zero-brackets. Statutory secondary PAYE due under the mandatory flat rate (${activeFlatRateInfo.ratePercent}) is UGX ${activeStatutorySecPaye.toLocaleString()}, establishing an unwithheld tax liability of UGX ${activeSecShortfall.toLocaleString()} recoverable directly from the employer under Section 133.`;
    } else if (activeSecShortfall > 1000) {
      verdictStatus = 'SHORTFALL';
      verdictTitle = 'WITHHOLDING SHORTFALL (PRIMARY PROGRESSIVE BRACKETS IMPROPERLY APPLIED)';
      findingNarrative = `The secondary employer (${activeSecondaryEmployer}) remitted only UGX ${activeSecPaye.toLocaleString()} (effective rate ${(activeEffRate * 100).toFixed(1)}%) on gross earnings of UGX ${activeSecGross.toLocaleString()} ${periodDesc}. The employer erroneously applied primary progressive tax brackets and zero-rate thresholds rather than withholding at the mandatory statutory flat rate (${rateRuleDesc}). Statutory secondary PAYE due is UGX ${activeStatutorySecPaye.toLocaleString()}, causing an underwithholding shortfall of UGX ${activeSecShortfall.toLocaleString()} due from the secondary employer under Section 126 and Section 133.`;
    } else {
      verdictStatus = 'COMPLIANT';
      verdictTitle = 'STATUTORILY COMPLIANT SECONDARY WITHHOLDING';
      findingNarrative = `The secondary employer (${activeSecondaryEmployer}) correctly withheld and remitted statutory PAYE of UGX ${activeSecPaye.toLocaleString()} (effective rate ${(activeEffRate * 100).toFixed(1)}%) on gross remuneration of UGX ${activeSecGross.toLocaleString()} ${periodDesc} at the mandatory flat rate (${rateRuleDesc}), resulting in zero withholding shortfall.`;
    }

    return {
      verdictStatus,
      verdictTitle,
      findingNarrative,
      rateRuleDesc,
      periodDesc
    };
  }, [
    record,
    selectedMonthFilter,
    activeSecondaryEmployer,
    activeSecGross,
    activeSecPaye,
    activeStatutorySecPaye,
    activeSecShortfall,
    activeEffRate,
    activeFlatRateInfo
  ]);

  // Early return safely placed AFTER all hooks have executed unconditionally
  if (!record) return null;

  const handleCopyNarrative = () => {
    navigator.clipboard.writeText(record.narrativeExplanation);
    setCopiedNarrative(true);
    setTimeout(() => setCopiedNarrative(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Top Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold">
              TIN
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
                  {record.employeeTin}
                </span>
                <span className="text-xs text-slate-400">• Officer Verification Dossier</span>
              </div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2 mt-0.5">
                {record.employeeName}
                {record.riskRating === 'HIGH RISK' && (
                  <span className="text-xs bg-rose-600 text-white font-semibold px-2 py-0.5 rounded">
                    HIGH RISK
                  </span>
                )}
                {record.riskRating === 'MEDIUM RISK' && (
                  <span className="text-xs bg-amber-600 text-white font-semibold px-2 py-0.5 rounded">
                    MEDIUM RISK
                  </span>
                )}
                {record.riskRating === 'LOW RISK' && (
                  <span className="text-xs bg-blue-600 text-white font-semibold px-2 py-0.5 rounded">
                    LOW RISK
                  </span>
                )}
                {record.riskRating === 'NO INDICATOR' && (
                  <span className="text-xs bg-slate-700 text-slate-200 font-semibold px-2 py-0.5 rounded">
                    NO INDICATOR
                  </span>
                )}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Print Dossier"
            >
              <Printer className="w-5 h-5" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 border-b border-slate-200 px-6 flex items-center space-x-4 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('dossier')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'dossier'
                ? 'border-blue-700 text-blue-700 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Audit Summary & Employers</span>
          </button>

          <button
            onClick={() => setActiveTab('monthly')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'monthly'
                ? 'border-blue-700 text-blue-700 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Monthly Evidence Matrix ({record.allEmployers.reduce((acc, e) => acc + e.monthlyRecords.size, 0)} records)</span>
          </button>

          <button
            onClick={() => setActiveTab('notice')}
            className={`py-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'notice'
                ? 'border-blue-700 text-blue-700 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>URA Notice of Inquiry Draft</span>
          </button>
        </div>

        {/* Monthly Perspective & Audit Month Filter Toolbar */}
        <div className="bg-slate-900 text-slate-100 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
              Audit Perspective:
            </span>
            <div className="inline-flex rounded-md bg-slate-800 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setPerspectiveMode('monthly')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  perspectiveMode === 'monthly'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly Perspective (Per Month)
              </button>
              <button
                type="button"
                onClick={() => setPerspectiveMode('cumulative')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  perspectiveMode === 'cumulative'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Cumulative Period Totals
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-300">
              Audit Month:
            </span>
            <select
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              aria-label="Filter by Audit Month"
              className="bg-slate-800 border border-slate-700 text-slate-100 text-xs rounded px-2.5 py-1 font-mono focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="ALL">All Active Months ({record.concurrentMonths.length} concurrent)</option>
              {record.concurrentMonths.map(m => (
                <option key={m} value={m}>
                  {formatMonthName(m)} ({m})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50">

          {/* TAB 1: DOSSIER & SUMMARY */}
          {activeTab === 'dossier' && (
            <>
              {/* Statutory Audit Findings & Withholding Compliance Verdict */}
              <div className={`rounded-xl border p-5 shadow-sm transition-all ${
                dynamicAuditFinding.verdictStatus === 'DEFAULT'
                  ? 'bg-rose-50/50 border-rose-300'
                  : dynamicAuditFinding.verdictStatus === 'SHORTFALL'
                    ? 'bg-amber-50/50 border-amber-300'
                    : 'bg-emerald-50/50 border-emerald-300'
              }`}>
                {/* Header with Dynamic Verdict Badge */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-black tracking-wider px-2.5 py-1 rounded text-white uppercase shadow-2xs ${
                      dynamicAuditFinding.verdictStatus === 'DEFAULT'
                        ? 'bg-rose-600'
                        : dynamicAuditFinding.verdictStatus === 'SHORTFALL'
                          ? 'bg-amber-600'
                          : 'bg-emerald-600'
                    }`}>
                      {dynamicAuditFinding.verdictTitle}
                    </span>
                    <span className="text-xs font-bold text-slate-800">
                      Income Tax Act (Cap 338) • Section 126 Statutory Audit Finding
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-500 bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                      Audit Ref: URA/S.126/{record.employeeTin}
                    </span>
                    {onUpdateRecord && (
                      <button
                        onClick={() => {
                          const curMonth = selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths[0];
                          setEditTaxpayer(activeSecondaryEmployer);
                          setEditGrossIncome(activeSecGross);
                          setEditTaxDeducted(activeSecPaye);
                          setIsEditingRecord(!isEditingRecord);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 rounded border border-blue-200 transition-colors shadow-2xs"
                        title="Simulate or modify employee payroll figures to observe recalculation of statutory findings"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditingRecord ? 'Close Editor' : 'Adjust / Simulate Employee Info'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Simulation / Edit Drawer if opened */}
                {isEditingRecord && (
                  <div className="my-4 p-4 bg-white rounded-lg border-2 border-blue-300 shadow-md animate-in fade-in space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                        <Edit3 className="w-4 h-4 text-blue-600" />
                        <span>Simulate Changes in Employee Information (Month: {selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths[0]})</span>
                      </div>
                      <span className="text-[11px] text-slate-500">Live Engine Recalculation</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Employer Under Audit
                        </label>
                        <input
                          type="text"
                          value={editTaxpayer}
                          onChange={(e) => setEditTaxpayer(e.target.value)}
                          className="w-full text-xs font-medium px-2.5 py-1.5 border border-slate-300 rounded bg-slate-50 focus:bg-white focus:outline-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Gross Total Income (UGX)
                        </label>
                        <input
                          type="number"
                          value={editGrossIncome || ''}
                          onChange={(e) => setEditGrossIncome(Number(e.target.value))}
                          className="w-full text-xs font-mono font-semibold px-2.5 py-1.5 border border-slate-300 rounded focus:outline-blue-500"
                          placeholder="e.g. 1400000"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          PAYE Deducted / Remitted (UGX)
                        </label>
                        <input
                          type="number"
                          value={editTaxDeducted || ''}
                          onChange={(e) => setEditTaxDeducted(Number(e.target.value))}
                          className="w-full text-xs font-mono font-semibold px-2.5 py-1.5 border border-slate-300 rounded focus:outline-blue-500"
                          placeholder="e.g. 222000 or 0"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="text-[11px] text-slate-600">
                        Applicable Secondary Rate for {selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths[0]}: <strong>{isPostApril2026(selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths[0]) ? '40% Flat Rate (Post-1 Apr 2026)' : '30% Flat Rate (Pre-1 Apr 2026)'}</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        {editSaveSuccess && (
                          <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Recalculated!</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (!onUpdateRecord) return;
                            const targetMonth = selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths[0];
                            const existing = rawRecords?.find(r => 
                              r.employeeTin === record.employeeTin && 
                              (r.yearMonth === targetMonth || r.date?.startsWith(targetMonth)) &&
                              r.taxpayerName.toLowerCase() === editTaxpayer.toLowerCase()
                            );
                            if (existing) {
                              onUpdateRecord({
                                ...existing,
                                grossTotalIncome: editGrossIncome,
                                totalTaxDeducted: editTaxDeducted
                              });
                            } else {
                              onUpdateRecord({
                                taxpayerName: editTaxpayer,
                                employeeTin: record.employeeTin,
                                employeeName: record.employeeName,
                                grossTotalIncome: editGrossIncome,
                                totalTaxDeducted: editTaxDeducted,
                                yearMonth: targetMonth,
                                date: `${targetMonth}-28`
                              });
                            }
                            setEditSaveSuccess(true);
                            setTimeout(() => setEditSaveSuccess(false), 3000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-xs transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save & Recompute Findings</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Identity & Scope Row */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 my-3">
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Employee Inspected
                    </span>
                    <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                      {record.employeeName}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                      TIN: {record.employeeTin}
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Primary Employer
                    </span>
                    <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                      {record.primaryEmployer}
                    </p>
                    <p className="text-[10px] text-emerald-700 font-medium mt-0.5">
                      Progressive Brackets Applied
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Secondary Employer Under Audit
                    </span>
                    <p className="font-bold text-rose-800 text-xs mt-0.5 truncate">
                      {activeSecondaryEmployer}
                    </p>
                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                      Mandatory Flat Rate Required
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Audited Period
                    </span>
                    <p className="font-bold text-blue-900 text-xs mt-0.5">
                      {selectedMonthFilter !== 'ALL' ? formatMonthName(selectedMonthFilter) : `${record.concurrentMonths.length} Overlapping Months`}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                      {selectedMonthFilter !== 'ALL' ? selectedMonthFilter : record.concurrentMonths.join(', ')}
                    </p>
                  </div>
                </div>

                {/* Key Metrics: Gross, Remitted, Actual Flat Rate PAYE, Shortfall */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-3">
                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      Gross Pay (Secondary)
                    </span>
                    <p className="font-mono font-bold text-slate-900 text-sm mt-1">
                      UGX {Math.round(activeSecGross).toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Remuneration received
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      PAYE Remitted (Secondary)
                    </span>
                    <p className={`font-mono font-bold text-sm mt-1 ${activeSecPaye === 0 ? 'text-rose-600' : 'text-blue-700'}`}>
                      UGX {Math.round(activeSecPaye).toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      Eff. Rate: {(activeEffRate * 100).toFixed(1)}%
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                        Actual Flat Rate PAYE
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {activeFlatRateInfo.label}
                      </span>
                    </div>
                    <p className="font-mono font-bold text-slate-900 text-sm mt-1">
                      UGX {Math.round(activeStatutorySecPaye).toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Statutory tax obligation
                    </p>
                  </div>

                  <div className={`p-3 rounded-lg border ${
                    activeSecShortfall > 0 
                      ? 'bg-rose-50 border-rose-300 text-rose-950' 
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}>
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${
                      activeSecShortfall > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}>
                      Shortfall (Variance)
                    </span>
                    <p className={`font-mono font-black text-sm mt-1 ${
                      activeSecShortfall > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}>
                      {activeSecShortfall > 0 
                        ? `+UGX ${Math.round(activeSecShortfall).toLocaleString()}` 
                        : 'UGX 0 (Compliant)'}
                    </p>
                    <p className="text-[10px] opacity-80 mt-0.5">
                      {activeSecShortfall > 0 ? 'Withholding liability due' : 'Fully compliant'}
                    </p>
                  </div>
                </div>

                {/* Audit Finding Narrative & Legal Assessment */}
                <div className="space-y-2 text-xs text-slate-700 bg-white p-4 rounded-lg border border-slate-200 mt-3">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <AlertTriangle className={`w-4 h-4 ${activeSecShortfall > 0 ? 'text-rose-600' : 'text-emerald-600'}`} />
                    <span>Statutory Audit Verdict & Non-Compliance Finding:</span>
                  </div>
                  <p className="text-slate-800 leading-relaxed font-medium">
                    {dynamicAuditFinding.findingNarrative}
                  </p>
                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                    <p>
                      <strong>Statutory Tax Rate Authority:</strong> Effective <strong>1st April 2026</strong>, the statutory secondary flat rate changed from <strong>30% to 40%</strong>. For periods prior to 1st April 2026, the 30% flat rate applies (plus 10% on monthly income exceeding UGX 10,000,000).
                    </p>
                    <p>
                      <strong>Section 126 & Section 133 Enforcement:</strong> Under Section 126(2) of the Income Tax Act (Cap 338), secondary employers cannot deduct progressive primary brackets or grant the UGX 235,000/335,000 zero-rate threshold. Failure to withhold creates a personal tax debt on the secondary employer recoverable under Section 133 with statutory penal interest.
                    </p>
                  </div>
                </div>
              </div>

              {/* Official Narrative Explanation (Section 16 requirement) */}
              <div className="bg-white rounded-lg border border-slate-200 p-4.5 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Section 16: Plain-English Audit Narrative
                    </span>
                    <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                      Officer Standard Explanatory Requirement
                    </span>
                  </div>
                  <button
                    onClick={handleCopyNarrative}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 bg-blue-50 px-2 py-1 rounded transition-colors"
                  >
                    {copiedNarrative ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied to Clipboard</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Narrative</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded border border-slate-200">
                  {record.narrativeExplanation}
                </p>
              </div>

              {/* Determination Basis & Recommended Action Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Determination Basis */}
                <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-xs">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Primary Employer Determination Basis
                  </span>
                  <p className="text-sm font-semibold text-slate-900 mb-2">
                    {record.primaryEmployerDeterminationBasis}
                  </p>
                  <div className="text-xs text-slate-600 space-y-1 bg-amber-50/60 p-2.5 rounded border border-amber-200">
                    <p className="font-semibold text-amber-900">Hierarchy Level Applied:</p>
                    {record.primaryEmployerType === 'Government' ? (
                      <p className="text-amber-800">
                        Rule 1: Statutory Government Primacy. Government entities are treated as primary employer for secondary-employment risk assessment.
                      </p>
                    ) : record.primaryEmployerAvgMonthlyIncome >= (record.secondaryEmployerAvgMonthlyIncome || 0) ? (
                      <p className="text-amber-800">
                        Rule 2: Highest Monthly Employment Remuneration. Determined by monthly salary paid (UGX {Math.round(record.primaryEmployerAvgMonthlyIncome).toLocaleString()}/month) rather than annual aggregated total.
                      </p>
                    ) : (
                      <p className="text-amber-800">
                        Rule 3 & 4: Earliest Sustained Relationship & Continuity.
                      </p>
                    )}
                  </div>
                </div>

                {/* Recommended Officer Action */}
                <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-xs">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Recommended Officer Action
                  </span>
                  <p className="text-sm font-semibold text-slate-900 mb-2">
                    {record.recommendedOfficerAction}
                  </p>
                  <div className="text-xs text-slate-600 bg-blue-50/60 p-2.5 rounded border border-blue-200">
                    <p className="font-semibold text-blue-900">Audit Checkpoint:</p>
                    <p className="text-blue-800">
                      Verify secondary employer tax withholding under Section 126(2) of the Income Tax Act (Cap 338). Dual claims of the tax-free threshold must be clawed back.
                    </p>
                  </div>
                </div>
              </div>

              {/* Side-by-Side Employer Comparison */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Employer Comparison Breakdown ({record.allEmployers.length} Reported Employers)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {perspectiveMode === 'monthly'
                      ? selectedMonthFilter === 'ALL'
                        ? `Monthly Average View (${record.concurrentMonths.length} Active Months)`
                        : `Audit Month: ${selectedMonthFilter}`
                      : 'Cumulative Aggregate View'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Primary Employer Card */}
                  <div className="bg-white rounded-lg border-2 border-blue-500 p-4 shadow-xs relative">
                    <div className="absolute -top-2.5 right-3 px-2 py-0.5 bg-blue-700 text-white text-[10px] font-bold rounded tracking-wider uppercase">
                      PRIMARY EMPLOYER
                    </div>

                    <div className="flex items-center gap-2 mb-2 mt-1">
                      {record.primaryEmployerType === 'Government' ? (
                        <Landmark className="w-5 h-5 text-amber-600" />
                      ) : (
                        <Building className="w-5 h-5 text-blue-600" />
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm leading-tight">
                          {record.primaryEmployer}
                        </h4>
                        <span className="text-[11px] font-medium text-slate-500">
                          TIN: {record.primaryEmployerTin || 'N/A'} • {record.primaryEmployerType}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Employment Period:</span>
                        <span className="font-semibold text-slate-800">
                          {formatMonthName(record.firstPrimaryEmploymentMonth)} – {formatMonthName(record.lastPrimaryEmploymentMonth)}
                        </span>
                      </div>

                      {perspectiveMode === 'monthly' ? (
                        <>
                          <div className="flex justify-between items-baseline">
                            <span className="text-slate-500">
                              {selectedMonthFilter !== 'ALL' ? `Monthly Gross (${selectedMonthFilter}):` : 'Monthly Gross (Per Mo):'}
                            </span>
                            <div className="text-right">
                              <span className="font-bold text-slate-900 font-mono text-sm">
                                UGX {(selectedMonthData ? selectedMonthData.primaryIncome : Math.round(record.primaryEmployerAvgMonthlyIncome)).toLocaleString()}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                Total: UGX {Math.round(record.primaryEmployerTotalIncome).toLocaleString()}
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-between items-baseline">
                            <span className="text-slate-500">
                              {selectedMonthFilter !== 'ALL' ? `Monthly PAYE (${selectedMonthFilter}):` : 'Monthly PAYE Deducted:'}
                            </span>
                            <div className="text-right">
                              <span className="font-semibold text-blue-700 font-mono">
                                UGX {(selectedMonthData ? selectedMonthData.primaryPaye : Math.round(record.primaryEmployerPaye / Math.max(1, record.primaryEmployerActiveMonthsCount))).toLocaleString()}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                Total: UGX {Math.round(record.primaryEmployerPaye).toLocaleString()}
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-between pt-1 border-t border-slate-100 text-[11px]">
                            <span className="text-emerald-700 font-medium">Statutory Tax Treatment:</span>
                            <span className="font-bold text-emerald-800">
                              Primary Progressive Brackets Applied
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Total Employment Income:</span>
                            <span className="font-bold text-slate-900 font-mono">
                              UGX {Math.round(record.primaryEmployerTotalIncome).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Average Monthly Income:</span>
                            <span className="font-medium text-slate-800 font-mono">
                              UGX {Math.round(record.primaryEmployerAvgMonthlyIncome).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Total PAYE Deducted:</span>
                            <span className="font-medium text-slate-800 font-mono">
                              UGX {Math.round(record.primaryEmployerPaye).toLocaleString()}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                    {onInspectEmployer && (
                      <button
                        onClick={() => {
                          onClose();
                          onInspectEmployer(record.primaryEmployer);
                        }}
                        className="w-full mt-3 py-1.5 px-2 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 text-xs font-semibold rounded border border-slate-200 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Building className="w-3.5 h-3.5" />
                        <span>Inspect Primary Employer</span>
                      </button>
                    )}
                  </div>

                  {/* Secondary Employer Cards (Retained separately per Section 9) */}
                  {record.secondaryEmployers.map((sec, idx) => {
                    const secSingleGross = selectedMonthData ? (selectedMonthData.secondaryIncomes[sec.taxpayerName] || 0) : null;
                    const secSinglePaye = selectedMonthData ? (selectedMonthData.secondaryPayes[sec.taxpayerName] || 0) : null;

                    const secDisplayGross = secSingleGross !== null
                      ? secSingleGross
                      : perspectiveMode === 'monthly'
                        ? Math.round(sec.secondaryEmployerAvgMonthlyIncome)
                        : Math.round(sec.secondaryEmployerTotalIncome);

                    const secDisplayPaye = secSinglePaye !== null
                      ? secSinglePaye
                      : perspectiveMode === 'monthly'
                        ? Math.round(sec.secondaryEmployerPaye / Math.max(1, sec.concurrentMonthsCount))
                        : Math.round(sec.secondaryEmployerPaye);

                    // Statutory secondary withholding under Income Tax Act (Cap 338) Section 126
                    const targetMonthForSec = selectedMonthFilter !== 'ALL' ? selectedMonthFilter : (sec.concurrentMonths[0] || '2026-01');
                    const statSecMonthlyRate = computeStatutorySecondaryPaye(secDisplayGross, targetMonthForSec);
                    const secShortfall = Math.max(0, Math.round(statSecMonthlyRate - secDisplayPaye));
                    const secRateInfo = getSecondaryFlatRateInfo(targetMonthForSec);

                    return (
                      <div key={sec.taxpayerName} className="bg-white rounded-lg border border-slate-200 p-4 shadow-xs relative flex flex-col justify-between">
                        <div>
                          <div className="absolute -top-2.5 right-3 px-2 py-0.5 bg-amber-600 text-white text-[10px] font-bold rounded tracking-wider uppercase">
                            SECONDARY EMPLOYER #{idx + 1}
                          </div>

                          <div className="flex items-center gap-2 mb-2 mt-1">
                            {sec.employerType === 'Government' ? (
                              <Landmark className="w-5 h-5 text-amber-600" />
                            ) : (
                              <Building className="w-5 h-5 text-slate-600" />
                            )}
                            <div>
                              <h4 className="font-bold text-slate-900 text-sm leading-tight">
                                {sec.taxpayerName}
                              </h4>
                              <span className="text-[11px] font-medium text-slate-500">
                                TIN: {sec.taxpayerTin || 'N/A'} • {sec.employerType}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Employment Period:</span>
                              <span className="font-semibold text-slate-800">
                                {formatMonthName(sec.firstSecondaryEmploymentMonth)} – {formatMonthName(sec.lastSecondaryEmploymentMonth)}
                              </span>
                            </div>

                            {perspectiveMode === 'monthly' ? (
                              <>
                                <div className="flex justify-between items-baseline">
                                  <span className="text-slate-500">
                                    {selectedMonthFilter !== 'ALL' ? `Monthly Gross (${selectedMonthFilter}):` : 'Monthly Gross (Per Mo):'}
                                  </span>
                                  <div className="text-right">
                                    <span className="font-bold text-slate-900 font-mono text-sm">
                                      UGX {secDisplayGross.toLocaleString()}
                                    </span>
                                    <div className="text-[10px] text-slate-400">
                                      Total: UGX {Math.round(sec.secondaryEmployerTotalIncome).toLocaleString()}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex justify-between items-baseline">
                                  <span className="text-slate-500">
                                    {selectedMonthFilter !== 'ALL' ? `Actual PAYE (${selectedMonthFilter}):` : 'Actual Remitted (Per Mo):'}
                                  </span>
                                  <div className="text-right">
                                    <span className="font-semibold text-blue-700 font-mono">
                                      UGX {secDisplayPaye.toLocaleString()}
                                    </span>
                                    <div className="text-[10px] text-slate-400">
                                      Total: UGX {Math.round(sec.secondaryEmployerPaye).toLocaleString()}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex justify-between items-baseline pt-1 border-t border-slate-100">
                                  <span className="text-slate-700 font-medium" title="Mandatory Secondary Flat Rate">
                                    Statutory Sec. PAYE ({secRateInfo.ratePercent}):
                                  </span>
                                  <span className="font-semibold text-slate-900 font-mono">
                                    UGX {Math.round(statSecMonthlyRate).toLocaleString()} / mo
                                  </span>
                                </div>

                                <div className="flex justify-between items-baseline">
                                  <span className="text-rose-700 font-bold">Monthly Shortfall:</span>
                                  <span className="font-black text-rose-700 font-mono">
                                    {secShortfall > 0 ? `+UGX ${secShortfall.toLocaleString()} / mo` : 'UGX 0 (Compliant)'}
                                  </span>
                                </div>

                                <div className="flex justify-between pt-1 border-t border-slate-100 text-[10px] text-slate-500">
                                  <span>Concurrent Overlap:</span>
                                  <span className="font-bold text-rose-600 font-mono">
                                    {sec.concurrentMonthsCount} months
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Total Gross Income:</span>
                                  <span className="font-bold text-slate-900 font-mono">
                                    UGX {Math.round(sec.secondaryEmployerTotalIncome).toLocaleString()}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Avg Monthly Income:</span>
                                  <span className="font-medium text-slate-800 font-mono">
                                    UGX {Math.round(sec.secondaryEmployerAvgMonthlyIncome).toLocaleString()}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Total PAYE Deducted:</span>
                                  <span className="font-medium text-slate-800 font-mono">
                                    UGX {Math.round(sec.secondaryEmployerPaye).toLocaleString()}
                                  </span>
                                </div>
                                <div className="flex justify-between pt-1 border-t border-slate-100">
                                  <span className="text-rose-600 font-medium">Concurrent Overlap Months:</span>
                                  <span className="font-bold text-rose-700 font-mono">
                                    {sec.concurrentMonthsCount} mos
                                  </span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {onInspectEmployer && (
                          <button
                            onClick={() => {
                              onClose();
                              onInspectEmployer(sec.taxpayerName);
                            }}
                            className="w-full mt-3 py-1.5 px-2 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-800 text-xs font-bold rounded border border-rose-200 transition-colors flex items-center justify-center gap-1.5"
                          >
                            <Building className="w-3.5 h-3.5" />
                            <span>Inspect Secondary Withholding</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Data Quality Issues on this employee (if any) */}
              {record.dataQualityIssues.length > 0 && (
                <div className="bg-amber-50 rounded-lg border border-amber-300 p-4">
                  <div className="flex items-center gap-2 mb-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                      Data Quality Exceptions Flagged on this Employee TIN
                    </h4>
                  </div>
                  <ul className="list-disc list-inside text-xs text-amber-800 space-y-1">
                    {record.dataQualityIssues.map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* TAB 2: MONTHLY EVIDENCE MATRIX */}
          {activeTab === 'monthly' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Monthly Concurrent Employment & PAYE Recalculation Evidence
                  </h3>
                  <p className="text-xs text-slate-500">
                    Comparing individual employer returns vs combined monthly progressive tax liability
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 block">Avg Monthly Exposure:</span>
                    <span className="text-sm font-bold font-mono text-rose-700">
                      UGX {Math.round(avgMonthlyShortfall).toLocaleString()} / mo
                    </span>
                  </div>
                  {record.totalPotentialPayeUnderpayment > 0 && (
                    <div className="text-right border-l pl-3 border-slate-200">
                      <span className="text-[11px] text-slate-500 block">Total Period Exposure:</span>
                      <span className="text-sm font-bold font-mono text-rose-700">
                        UGX {record.totalPotentialPayeUnderpayment.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Monthly Perspective KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Avg Monthly Primary
                  </span>
                  <div className="text-sm font-bold font-mono text-blue-900 mt-0.5">
                    UGX {Math.round(record.primaryEmployerAvgMonthlyIncome).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-500">per active month</span>
                </div>

                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Avg Monthly Secondary
                  </span>
                  <div className="text-sm font-bold font-mono text-amber-900 mt-0.5">
                    UGX {Math.round(record.concurrentMonthDetails.reduce((s, c) => s + (c.totalIncome - c.primaryIncome), 0) / concurrentMonthsCount).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-500">across sec. employers</span>
                </div>

                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Combined Monthly Gross
                  </span>
                  <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                    UGX {Math.round(avgMonthlyTotalIncome).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-500">concurrency average</span>
                </div>

                <div className="bg-rose-50/70 p-3 rounded-lg border border-rose-200 shadow-2xs">
                  <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block">
                    Monthly Shortfall
                  </span>
                  <div className="text-sm font-bold font-mono text-rose-700 mt-0.5">
                    UGX {Math.round(avgMonthlyShortfall).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-rose-600">per overlap month</span>
                </div>
              </div>

              {record.concurrentMonthDetails.length === 0 ? (
                <div className="p-8 text-center bg-white rounded-lg border border-slate-200 text-slate-500 text-xs">
                  No concurrent employment months identified. Employment periods are sequential or non-overlapping.
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Payroll Month</th>
                        <th className="py-2.5 px-3">Primary Income (UGX)</th>
                        <th className="py-2.5 px-3">Secondary Income(s) (UGX)</th>
                        <th className="py-2.5 px-3">Combined Gross (UGX)</th>
                        <th className="py-2.5 px-3 text-right">PAYE Deducted</th>
                        <th className="py-2.5 px-3 text-right">Uganda Progressive PAYE Due</th>
                        <th className="py-2.5 px-3 text-right">Monthly Shortfall</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {record.concurrentMonthDetails
                        .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                        .map((cmd) => {
                          const isSelected = selectedMonthFilter === cmd.yearMonth;
                          return (
                            <tr
                              key={cmd.yearMonth}
                              className={`transition-colors ${
                                isSelected
                                  ? 'bg-blue-50/80 font-medium'
                                  : 'hover:bg-amber-50/30'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                <div className="flex items-center gap-1.5">
                                  <span>{formatMonthName(cmd.yearMonth)}</span>
                                  {isSelected && (
                                    <span className="text-[9px] bg-blue-600 text-white px-1.5 py-0.2 rounded font-bold">
                                      FILTERED
                                    </span>
                                  )}
                                </div>
                                {cmd.taxRegimeLabel && (
                                  <span className="inline-block text-[9px] font-semibold px-1 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200 mt-0.5">
                                    {cmd.taxRegimeLabel}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                {cmd.primaryIncome.toLocaleString()}
                                <span className="block text-[10px] text-slate-400">
                                  PAYE: {cmd.primaryPaye.toLocaleString()}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                {Object.entries(cmd.secondaryIncomes).map(([name, inc]) => {
                                  const secPaye = cmd.secondaryPayes[name] || 0;
                                  return (
                                    <div key={name} className="mb-1">
                                      <span>{inc.toLocaleString()}</span> <span className="text-[10px] text-slate-500">({name})</span>
                                      <span className="block text-[10px] text-slate-400">
                                        Deducted: {secPaye.toLocaleString()}
                                      </span>
                                    </div>
                                  );
                                })}
                              </td>
                              <td className="py-2.5 px-3 font-bold font-mono text-slate-900">
                                {cmd.totalIncome.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                                {cmd.totalPayeDeducted.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-semibold text-blue-900">
                                {cmd.estimatedUgandaPayeDue.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                                {cmd.potentialPayeUnderpayment > 0 ? (
                                  `+${cmd.potentialPayeUnderpayment.toLocaleString()}`
                                ) : (
                                  <span className="text-slate-400">0</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold border-t border-slate-200 text-slate-900">
                      <tr>
                        <td className="py-2.5 px-3">
                          {selectedMonthFilter === 'ALL' ? 'Total Overlap Period:' : `Selected Month (${selectedMonthFilter}):`}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + c.primaryIncome, 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + (c.totalIncome - c.primaryIncome), 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + c.totalIncome, 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + c.totalPayeDeducted, 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-blue-900">
                          {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + c.estimatedUgandaPayeDue, 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                          UGX {record.concurrentMonthDetails
                            .filter(cmd => selectedMonthFilter === 'ALL' || cmd.yearMonth === selectedMonthFilter)
                            .reduce((s, c) => s + c.potentialPayeUnderpayment, 0).toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: URA NOTICE OF INQUIRY DRAFT */}
          {activeTab === 'notice' && (
            <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs space-y-4 max-w-3xl mx-auto font-serif">
              <div className="text-center border-b pb-4">
                <h3 className="font-bold text-base text-slate-900 tracking-wider">UGANDA REVENUE AUTHORITY</h3>
                <p className="text-xs text-slate-600">DOMESTIC TAXES DEPARTMENT • COMPLIANCE DIVISION</p>
                <p className="text-xs font-semibold text-slate-800 mt-2">
                  NOTICE OF INQUIRY: REVIEW OF EMPLOYMENT REMUNERATION & PAYE WITHHOLDING
                </p>
                <p className="text-[11px] text-slate-500">Ref: URA/DTD/PAYE/AUDIT/{record.employeeTin}/2026</p>
              </div>

              <div className="text-xs space-y-2 text-slate-800">
                <p><strong>To:</strong> The Managing Director / Human Resources Officer</p>
                <p><strong>Primary Employer:</strong> {record.primaryEmployer} (TIN: {record.primaryEmployerTin || 'N/A'})</p>
                <p><strong>Secondary Employer(s):</strong> {record.secondaryEmployers.map(s => `${s.taxpayerName} (TIN: ${s.taxpayerTin || 'N/A'})`).join('; ')}</p>
                <p><strong>Employee Name:</strong> {record.employeeName}</p>
                <p><strong>Employee TIN:</strong> {record.employeeTin}</p>
              </div>

              <div className="text-xs text-slate-700 space-y-3 leading-relaxed border-t pt-3">
                <p>
                  1. Under the provisions of Section 126 of the Income Tax Act (Cap 338) and the PAYE Regulations, the Authority has reviewed statutory payroll returns for the period under audit.
                </p>
                <p>
                  2. Records indicate that Employee TIN <strong>{record.employeeTin}</strong> received employment income simultaneously from multiple registered taxpayers across the following concurrent months: <strong>{record.concurrentMonths.map(formatMonthName).join(', ') || 'N/A'}</strong>.
                </p>
                <p>
                  3. In accordance with URA employment income hierarchy rules, <strong>{record.primaryEmployer}</strong> has been classified as the primary employer on the basis of: <em>{record.primaryEmployerDeterminationBasis}</em>.
                </p>
                <p>
                  4. On a monthly basis, the employee received concurrent employment remuneration averaging <strong>UGX {Math.round(avgMonthlyTotalIncome).toLocaleString()} per month</strong> (period aggregate of UGX {record.totalEmploymentIncomeDuringConcurrentMonths.toLocaleString()} across {concurrentMonthsCount} concurrent months). This gives rise to an estimated monthly withholding shortfall averaging <strong>UGX {Math.round(avgMonthlyShortfall).toLocaleString()} per month</strong> under Section 126 of the Income Tax Act (Cap 338) (cumulative exposure: UGX {record.totalPotentialPayeUnderpayment.toLocaleString()}) due to potential dual claim of progressive tax-free thresholds.
                </p>
                <p>
                  5. <strong>Action Required:</strong> Within fourteen (14) days from the date of receipt, you are requested to furnish certified copies of employment contracts, monthly payroll registers, and bank disbursement confirmations to the undersigned Compliance Officer.
                </p>
              </div>

              <div className="pt-6 flex justify-between text-xs text-slate-600 border-t">
                <div>
                  <p className="font-semibold text-slate-800">Assigned Compliance Officer</p>
                  <p>Large & Medium Taxpayers Office</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-800">Date of Generation</p>
                  <p>{new Date().toLocaleDateString('en-GB')}</p>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            URA Risk Identification Tool • Not an automatic assessment • Officer verification required
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded bg-slate-800 hover:bg-slate-700 text-white transition-colors"
          >
            Close Dossier
          </button>
        </div>

      </div>
    </div>
  );
};
