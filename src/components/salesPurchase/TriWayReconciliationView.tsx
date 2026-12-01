import React, { useState, useMemo } from 'react';
import { MonthlySalesPurchaseRecord, TaxpayerProfile } from '../../types/salesPurchaseTypes';
import { TriWayPeriodRecord, TriWaySummary } from '../../types/triWayReconciliationTypes';
import { buildTriWaySchedule, generateTriWayAuditNotice, CustomReturnData } from '../../utils/triWayEngine';
import { computeMonthlyRecord, formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';
import { 
  Scale, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  FileText, 
  DollarSign, 
  Copy, 
  Check, 
  Printer, 
  Save, 
  RefreshCw,
  X,
  Edit3
} from 'lucide-react';

interface TriWayReconciliationViewProps {
  records: MonthlySalesPurchaseRecord[];
  taxpayerProfile: TaxpayerProfile;
  onUpdateRecords?: (updatedRecords: MonthlySalesPurchaseRecord[]) => void;
}

export const TriWayReconciliationView: React.FC<TriWayReconciliationViewProps> = ({
  records,
  taxpayerProfile,
  onUpdateRecords
}) => {
  // Baseline EFRIS & VAT numbers from current ledger records
  const defaultTotalEfrisSales = useMemo(() => records.reduce((s, r) => s + (r.salesEfris > 0 ? r.salesEfris : r.grossSales), 0), [records]);
  const defaultTotalEfrisPurchases = useMemo(() => records.reduce((s, r) => s + (r.purchasesEfris > 0 ? r.purchasesEfris : r.grossPurchases), 0), [records]);
  const defaultTotalVatSales = useMemo(() => records.reduce((s, r) => s + (r.salesReturn > 0 ? r.salesReturn : r.grossSales), 0), [records]);
  const defaultTotalVatPurchases = useMemo(() => records.reduce((s, r) => s + (r.purchasesReturn > 0 ? r.purchasesReturn : r.grossPurchases), 0), [records]);

  // 1. Income Tax Return (ITR) Inputs
  const [itrTurnoverInput, setItrTurnoverInput] = useState<number>(
    defaultTotalVatSales > 0 ? Math.round(defaultTotalVatSales * 1.08) : 2_500_000_000
  );
  const [itrCostOfSalesInput, setItrCostOfSalesInput] = useState<number>(
    defaultTotalVatPurchases > 0 ? Math.round(defaultTotalVatPurchases * 1.12) : 1_850_000_000
  );

  // 2. VAT Return (VAT 10) Inputs
  const [vatTurnoverInput, setVatTurnoverInput] = useState<number>(
    defaultTotalVatSales > 0 ? defaultTotalVatSales : (defaultTotalEfrisSales > 0 ? defaultTotalEfrisSales : 2_350_000_000)
  );
  const [vatPurchasesInput, setVatPurchasesInput] = useState<number>(
    defaultTotalVatPurchases > 0 ? defaultTotalVatPurchases : (defaultTotalEfrisPurchases > 0 ? defaultTotalEfrisPurchases : 1_650_000_000)
  );

  // 3. Month-by-Month Editable Declarations State
  const [monthlyVatOverrides, setMonthlyVatOverrides] = useState<Record<string, { vatSales: number; vatPurchases: number }>>(() => {
    const init: Record<string, { vatSales: number; vatPurchases: number }> = {};
    records.forEach(r => {
      init[r.yearMonth] = {
        vatSales: r.salesReturn > 0 ? r.salesReturn : r.grossSales,
        vatPurchases: r.purchasesReturn > 0 ? r.purchasesReturn : r.grossPurchases
      };
    });
    return init;
  });

  const [isTableEditMode, setIsTableEditMode] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  // Compute 3-Way Reconciliation
  const { periods, summary } = useMemo(() => {
    const customData: CustomReturnData = {
      annualItrTurnover: itrTurnoverInput,
      annualItrCostOfSales: itrCostOfSalesInput,
      annualVatSales: vatTurnoverInput,
      annualVatPurchases: vatPurchasesInput,
      vatMonthlyOverrides: Object.keys(monthlyVatOverrides).length > 0 ? monthlyVatOverrides : undefined
    };
    return buildTriWaySchedule(records, customData);
  }, [records, itrTurnoverInput, itrCostOfSalesInput, vatTurnoverInput, vatPurchasesInput, monthlyVatOverrides]);

  const noticeText = useMemo(() => {
    return generateTriWayAuditNotice(taxpayerProfile, summary);
  }, [taxpayerProfile, summary]);

  // Update monthly VAT Return numbers
  const handleUpdateMonthlyVat = (yearMonth: string, field: 'vatSales' | 'vatPurchases', value: number) => {
    setMonthlyVatOverrides(prev => {
      const current = prev[yearMonth] || { vatSales: 0, vatPurchases: 0 };
      const updated = { ...current, [field]: value };
      const next = { ...prev, [yearMonth]: updated };
      
      const itemsList = Object.values(next) as Array<{ vatSales: number; vatPurchases: number }>;
      const newTotal = itemsList.reduce((sum, item) => sum + (field === 'vatSales' ? item.vatSales : item.vatPurchases), 0);
      if (field === 'vatSales') {
        setVatTurnoverInput(newTotal);
      } else {
        setVatPurchasesInput(newTotal);
      }
      return next;
    });
  };

  // Populate VAT Inputs from EFRIS
  const handlePopulateVatFromEfris = () => {
    const newOverrides: Record<string, { vatSales: number; vatPurchases: number }> = {};
    let sumSales = 0;
    let sumPurchases = 0;

    records.forEach(r => {
      const s = r.salesEfris > 0 ? r.salesEfris : r.grossSales;
      const p = r.purchasesEfris > 0 ? r.purchasesEfris : r.grossPurchases;
      newOverrides[r.yearMonth] = { vatSales: s, vatPurchases: p };
      sumSales += s;
      sumPurchases += p;
    });

    setMonthlyVatOverrides(newOverrides);
    setVatTurnoverInput(sumSales);
    setVatPurchasesInput(sumPurchases);
  };

  // Save entered VAT return figures to the master schedule
  const handleSaveToMasterSchedule = () => {
    if (!onUpdateRecords) return;

    const updated = records.map(r => {
      const override = monthlyVatOverrides[r.yearMonth];
      if (override) {
        return computeMonthlyRecord({
          ...r,
          salesReturn: override.vatSales,
          grossSales: override.vatSales,
          standardRatedSales: override.vatSales,
          purchasesReturn: override.vatPurchases,
          grossPurchases: override.vatPurchases,
          standardRatedPurchases: override.vatPurchases
        });
      }
      return r;
    });

    onUpdateRecords(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleCopyNotice = () => {
    navigator.clipboard.writeText(noticeText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  return (
    <div className="space-y-4">

      {/* 3-PILLAR COMPARISON & DIRECT ENTRY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* PILLAR 1: EFRIS FISCAL INVOICES (READ-ONLY FROM UPLOADS) */}
        <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-blue-100 pb-2">
            <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              1. EFRIS Invoices (Uploaded)
            </span>
            <span className="text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded font-mono">Fiscal Logs</span>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-slate-500 block">Total Invoiced Sales:</span>
              <strong className="text-base font-bold text-blue-950 font-mono">
                {formatUGX(summary.totalEfrisSales)}
              </strong>
            </div>

            <div>
              <span className="text-slate-500 block">Total Invoiced Purchases:</span>
              <strong className="text-base font-bold text-blue-950 font-mono">
                {formatUGX(summary.totalEfrisPurchases)}
              </strong>
            </div>

            <div className="pt-1 text-[11px] text-slate-500 flex justify-between border-t border-slate-100">
              <span>Fiscal Gross Margin:</span>
              <strong className="font-mono text-slate-800">{formatUGX(summary.totalEfrisGrossProfit)}</strong>
            </div>
          </div>
        </div>

        {/* PILLAR 2: VAT RETURN (VAT 10) - DIRECTLY EDITABLE! */}
        <div className="bg-white rounded-xl border border-emerald-300 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
            <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              2. VAT Return (VAT 10)
            </span>
            <button
              onClick={handlePopulateVatFromEfris}
              className="text-[10px] text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded font-semibold cursor-pointer border border-emerald-200"
              title="Copy totals from EFRIS into VAT return"
            >
              Match EFRIS
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <label className="text-slate-600 block font-medium mb-1">
                Declared Sales (Box 50) (UGX):
              </label>
              <input
                type="number"
                value={vatTurnoverInput || ''}
                onChange={e => setVatTurnoverInput(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-emerald-300 rounded-lg font-mono font-bold text-xs text-emerald-950 bg-emerald-50/20 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-slate-600 block font-medium mb-1">
                Declared Purchases (Box 60/65) (UGX):
              </label>
              <input
                type="number"
                value={vatPurchasesInput || ''}
                onChange={e => setVatPurchasesInput(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-emerald-300 rounded-lg font-mono font-bold text-xs text-emerald-950 bg-emerald-50/20 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>

            <div className="pt-1 text-[11px] text-slate-500 flex justify-between border-t border-slate-100">
              <span>Return Gross Margin:</span>
              <strong className="font-mono text-emerald-900">{formatUGX(summary.totalVatGrossProfit)}</strong>
            </div>
          </div>
        </div>

        {/* PILLAR 3: INCOME TAX RETURN (ITR) - DIRECTLY EDITABLE! */}
        <div className="bg-white rounded-xl border border-purple-300 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-purple-100 pb-2">
            <span className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
              3. Income Tax Return (ITR)
            </span>
            <button
              onClick={() => {
                setItrTurnoverInput(vatTurnoverInput);
                setItrCostOfSalesInput(vatPurchasesInput);
              }}
              className="text-[10px] text-purple-800 bg-purple-50 hover:bg-purple-100 px-2 py-0.5 rounded font-semibold cursor-pointer border border-purple-200"
              title="Copy totals from VAT return into ITR"
            >
              Match VAT
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <label className="text-slate-600 block font-medium mb-1">
                Gross Turnover (Form DT-101) (UGX):
              </label>
              <input
                type="number"
                value={itrTurnoverInput || ''}
                onChange={e => setItrTurnoverInput(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-purple-300 rounded-lg font-mono font-bold text-xs text-purple-950 bg-purple-50/20 focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-slate-600 block font-medium mb-1">
                Cost of Sales (Direct Costs) (UGX):
              </label>
              <input
                type="number"
                value={itrCostOfSalesInput || ''}
                onChange={e => setItrCostOfSalesInput(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-purple-300 rounded-lg font-mono font-bold text-xs text-purple-950 bg-purple-50/20 focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
              />
            </div>

            <div className="pt-1 text-[11px] text-slate-500 flex justify-between border-t border-slate-100">
              <span>Audited Gross Profit:</span>
              <strong className="font-mono text-purple-950">{formatUGX(summary.totalItrGrossProfit)}</strong>
            </div>
          </div>
        </div>

      </div>

      {/* RECONCILIATION SUMMARY & TAX SHORTFALL STRIP */}
      <div className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs shadow-xs ${
        summary.totalEstimatedTaxExposure > 0
          ? 'bg-amber-50/80 border-amber-300 text-amber-950'
          : 'bg-emerald-50 border-emerald-300 text-emerald-950'
      }`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {summary.totalEstimatedTaxExposure > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <strong className="text-sm font-bold">
              {summary.totalEstimatedTaxExposure > 0 
                ? 'Reconciliation Discrepancies & Tax Exposure Detected' 
                : 'All Declarations Fully Concordant'}
            </strong>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
            <div>
              Sales Gap (EFRIS vs. VAT): <strong className="font-mono">{summary.netSalesVarianceEfrisVat >= 0 ? '+' : ''}{formatUGX(summary.netSalesVarianceEfrisVat)}</strong>
            </div>
            <span>•</span>
            <div>
              Non-EFRIS Purchases in VAT: <strong className="font-mono">{formatUGX(summary.netPurchasesVarianceEfrisVat)}</strong>
            </div>
            <span>•</span>
            <div>
              ITR vs. VAT Turnover Gap: <strong className="font-mono">{formatUGX(summary.netSalesVarianceVatItr)}</strong>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-[11px] text-slate-500 block">Total Assessed Tax Exposure</span>
            <strong className="text-base font-bold text-rose-700 font-mono">
              {formatUGX(summary.totalEstimatedTaxExposure)}
            </strong>
          </div>

          <button
            onClick={() => setShowNoticeModal(true)}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Generate Notice</span>
          </button>
        </div>
      </div>

      {/* MONTHLY RECONCILIATION TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        
        {/* Table Toolbar */}
        <div className="p-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <h4 className="font-bold text-slate-800">
              Month-by-Month Reconciliation Ledger
            </h4>
            <span className="text-slate-500 text-[11px]">
              {isTableEditMode 
                ? '✏️ Edit Mode: Directly type VAT Return Sales and Purchases into the table cells below.'
                : 'Compare what was invoiced on EFRIS against what was filed in monthly VAT returns.'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {savedToast && (
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                ✓ Synced to Schedule!
              </span>
            )}

            <button
              onClick={() => setIsTableEditMode(prev => !prev)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1 cursor-pointer ${
                isTableEditMode
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isTableEditMode ? 'Finish Editing' : 'Direct Edit Table'}</span>
            </button>

            {onUpdateRecords && (
              <button
                onClick={handleSaveToMasterSchedule}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                title="Save entered figures to the master audit schedule"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save to Schedule</span>
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Tax Period</th>
                <th className="py-2.5 px-3 text-right bg-blue-50/50">EFRIS Invoiced Sales</th>
                <th className="py-2.5 px-3 text-right bg-emerald-50/80 font-bold text-emerald-950">
                  VAT Return Sales (Box 50) {isTableEditMode && '✏️'}
                </th>
                <th className="py-2.5 px-2.5 text-right">Sales Variance</th>
                <th className="py-2.5 px-3 text-right bg-blue-50/30">EFRIS Purchases</th>
                <th className="py-2.5 px-3 text-right bg-emerald-50/50 font-bold text-emerald-950">
                  VAT Purchases (Box 60/65) {isTableEditMode && '✏️'}
                </th>
                <th className="py-2.5 px-2.5 text-right font-bold text-rose-700">Non-EFRIS Purchases</th>
                <th className="py-2.5 px-3 text-left">Finding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No monthly periods loaded. Upload Purchases and Sales files above.
                  </td>
                </tr>
              ) : (
                periods.map((p, idx) => {
                  const hasOmission = p.salesVarianceEfrisVat > 1_000_000;
                  const hasNonEfrisInput = p.purchasesVarianceEfrisVat > 1_000_000;
                  const cur = monthlyVatOverrides[p.yearMonth] || {
                    vatSales: p.vatGrossSales,
                    vatPurchases: p.vatGrossPurchases
                  };

                  return (
                    <tr key={idx} className={`hover:bg-slate-50/80 transition-colors ${
                      hasOmission || hasNonEfrisInput ? 'bg-amber-50/30' : ''
                    }`}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {p.periodName}
                      </td>

                      {/* EFRIS Sales */}
                      <td className="py-2.5 px-3 text-right font-mono text-blue-950 bg-blue-50/30">
                        {formatUGX(p.efrisGrossSales)}
                      </td>

                      {/* VAT Return Sales */}
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-emerald-950 bg-emerald-50/40">
                        {isTableEditMode ? (
                          <input
                            type="number"
                            value={cur.vatSales}
                            onChange={e => handleUpdateMonthlyVat(p.yearMonth, 'vatSales', Number(e.target.value))}
                            className="w-28 px-2 py-1 text-right border border-emerald-400 rounded bg-white font-mono text-xs font-bold text-emerald-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                          />
                        ) : (
                          formatUGX(p.vatGrossSales)
                        )}
                      </td>

                      {/* Sales Variance */}
                      <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                        hasOmission ? 'text-rose-700' : 'text-slate-500'
                      }`}>
                        {p.salesVarianceEfrisVat !== 0 ? `${p.salesVarianceEfrisVat >= 0 ? '+' : ''}${formatUGX(p.salesVarianceEfrisVat)}` : '0'}
                      </td>

                      {/* EFRIS Purchases */}
                      <td className="py-2.5 px-3 text-right font-mono text-blue-950 bg-blue-50/20">
                        {formatUGX(p.efrisGrossPurchases)}
                      </td>

                      {/* VAT Return Purchases */}
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-emerald-950 bg-emerald-50/30">
                        {isTableEditMode ? (
                          <input
                            type="number"
                            value={cur.vatPurchases}
                            onChange={e => handleUpdateMonthlyVat(p.yearMonth, 'vatPurchases', Number(e.target.value))}
                            className="w-28 px-2 py-1 text-right border border-emerald-400 rounded bg-white font-mono text-xs font-bold text-emerald-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                          />
                        ) : (
                          formatUGX(p.vatGrossPurchases)
                        )}
                      </td>

                      {/* Non-EFRIS Purchases Claimed */}
                      <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                        hasNonEfrisInput ? 'text-rose-700' : 'text-emerald-700'
                      }`}>
                        {p.purchasesVarianceEfrisVat > 0 ? formatUGX(p.purchasesVarianceEfrisVat) : '0'}
                      </td>

                      {/* Finding */}
                      <td className="py-2.5 px-3">
                        {hasOmission ? (
                          <span className="text-[11px] font-semibold text-rose-700">
                            EFRIS sales omitted from VAT return
                          </span>
                        ) : hasNonEfrisInput ? (
                          <span className="text-[11px] font-semibold text-amber-800">
                            Non-EFRIS input claimed
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Concordant
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* NOTICE MODAL */}
      {showNoticeModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full p-5 space-y-4 border border-slate-300">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-700" />
                  <span>Section 38 TPCA Formal Audit Notice & Query</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Citing Income Tax Act (Cap 338), VAT Act (Cap 349), and TPCA 2014.
                </p>
              </div>
              <button onClick={() => setShowNoticeModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="font-mono text-xs bg-slate-50 p-4 rounded-xl border border-slate-200 max-h-96 overflow-y-auto whitespace-pre leading-relaxed text-slate-800">
              {noticeText}
            </pre>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleCopyNotice}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedNotice ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedNotice ? 'Copied' : 'Copy Notice'}</span>
              </button>

              <button
                onClick={() => setShowNoticeModal(false)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
