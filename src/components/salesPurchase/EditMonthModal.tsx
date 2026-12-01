import React, { useState, useEffect } from 'react';
import { X, Check, Calculator, Info } from 'lucide-react';
import { MonthlySalesPurchaseRecord } from '../../types/salesPurchaseTypes';
import { computeMonthlyRecord, formatUGX } from '../../utils/salesPurchaseEngine';

interface EditMonthModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordToEdit: MonthlySalesPurchaseRecord | null;
  onSave: (record: MonthlySalesPurchaseRecord) => void;
}

export const EditMonthModal: React.FC<EditMonthModalProps> = ({
  isOpen,
  onClose,
  recordToEdit,
  onSave
}) => {
  const [month, setMonth] = useState('');
  const [yearMonth, setYearMonth] = useState('');
  
  // Sales
  const [standardRatedSales, setStandardRatedSales] = useState(0);
  const [zeroRatedSales, setZeroRatedSales] = useState(0);
  const [exemptSales, setExemptSales] = useState(0);
  const [salesEfris, setSalesEfris] = useState(0);

  // Purchases
  const [standardRatedPurchases, setStandardRatedPurchases] = useState(0);
  const [zeroRatedPurchases, setZeroRatedPurchases] = useState(0);
  const [exemptPurchases, setExemptPurchases] = useState(0);
  const [purchasesEfris, setPurchasesEfris] = useState(0);
  const [disallowedInputVat, setDisallowedInputVat] = useState(0);
  const [withholdingVatDeducted, setWithholdingVatDeducted] = useState(0);
  const [auditRemarks, setAuditRemarks] = useState('');

  useEffect(() => {
    if (recordToEdit) {
      setMonth(recordToEdit.month);
      setYearMonth(recordToEdit.yearMonth);
      setStandardRatedSales(recordToEdit.standardRatedSales);
      setZeroRatedSales(recordToEdit.zeroRatedSales);
      setExemptSales(recordToEdit.exemptSales);
      setSalesEfris(recordToEdit.salesEfris);
      setStandardRatedPurchases(recordToEdit.standardRatedPurchases);
      setZeroRatedPurchases(recordToEdit.zeroRatedPurchases);
      setExemptPurchases(recordToEdit.exemptPurchases);
      setPurchasesEfris(recordToEdit.purchasesEfris);
      setDisallowedInputVat(recordToEdit.disallowedInputVat);
      setWithholdingVatDeducted(recordToEdit.withholdingVatDeducted);
      setAuditRemarks(recordToEdit.auditRemarks || '');
    } else {
      setMonth('July 2024');
      setYearMonth('2024-07');
      setStandardRatedSales(800_000_000);
      setZeroRatedSales(0);
      setExemptSales(50_000_000);
      setSalesEfris(850_000_000);
      setStandardRatedPurchases(650_000_000);
      setZeroRatedPurchases(0);
      setExemptPurchases(40_000_000);
      setPurchasesEfris(690_000_000);
      setDisallowedInputVat(3_000_000);
      setWithholdingVatDeducted(10_000_000);
      setAuditRemarks('');
    }
  }, [recordToEdit, isOpen]);

  if (!isOpen) return null;

  // Live calculation preview
  const livePreview = computeMonthlyRecord({
    id: recordToEdit?.id,
    month,
    yearMonth,
    standardRatedSales,
    zeroRatedSales,
    exemptSales,
    salesEfris,
    salesReturn: standardRatedSales + zeroRatedSales + exemptSales,
    standardRatedPurchases,
    zeroRatedPurchases,
    exemptPurchases,
    purchasesEfris,
    purchasesReturn: standardRatedPurchases + zeroRatedPurchases + exemptPurchases,
    disallowedInputVat,
    withholdingVatDeducted,
    auditRemarks
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(livePreview);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center font-bold text-blue-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                {recordToEdit ? `Edit Tax Period: ${recordToEdit.month}` : 'Add New Monthly Schedule Record'}
              </h3>
              <p className="text-xs text-slate-400">
                Uganda Revenue Authority • Domestic Taxes Sales & Purchases Schedule
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Period Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Month / Period Display Name
              </label>
              <input
                type="text"
                required
                value={month}
                onChange={e => setMonth(e.target.value)}
                placeholder="e.g. July 2024"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Standard Year-Month (YYYY-MM)
              </label>
              <input
                type="text"
                required
                value={yearMonth}
                onChange={e => setYearMonth(e.target.value)}
                placeholder="e.g. 2024-07"
                pattern="^\d{4}-\d{2}$"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
              />
            </div>
          </div>

          {/* Sales Fields */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider border-b border-blue-200 pb-1 flex items-center justify-between">
              <span>1. Sales & Output VAT (UGX)</span>
              <span className="text-[11px] font-normal text-slate-500">Output VAT = 18% of Standard Rated</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Standard Rated Sales (18% VAT)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={standardRatedSales}
                  onChange={e => setStandardRatedSales(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Zero-Rated Sales (Exports / Schedule 3)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={zeroRatedSales}
                  onChange={e => setZeroRatedSales(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Exempt Sales (Schedule 2)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={exemptSales}
                  onChange={e => setExemptSales(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sales Logged on EFRIS (Fiscal Invoices)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={salesEfris}
                  onChange={e => setSalesEfris(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Purchases Fields */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider border-b border-emerald-200 pb-1 flex items-center justify-between">
              <span>2. Purchases & Input VAT (UGX)</span>
              <span className="text-[11px] font-normal text-slate-500">Allowable Input = Incurred - Disallowed</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Standard Taxable Purchases (18% VAT)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={standardRatedPurchases}
                  onChange={e => setStandardRatedPurchases(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Exempt & Zero-Rated Purchases
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={exemptPurchases}
                  onChange={e => setExemptPurchases(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Purchases Logged on EFRIS
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={purchasesEfris}
                  onChange={e => setPurchasesEfris(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Disallowed Input VAT (Section 28 exclusions)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={disallowedInputVat}
                  onChange={e => setDisallowedInputVat(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono text-red-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Withholding VAT 6% Deducted (WHT)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={withholdingVatDeducted}
                  onChange={e => setWithholdingVatDeducted(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Audit Remarks / Officer Notes
                </label>
                <input
                  type="text"
                  value={auditRemarks}
                  onChange={e => setAuditRemarks(e.target.value)}
                  placeholder="e.g. Invoices verified; normal margin"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Live Calculated Result Box */}
          <div className="bg-slate-900 text-white rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Info className="w-4 h-4" />
                <span>Instant Statutory Calculation Preview</span>
              </span>
              <span className={`text-[11px] px-2 py-0.5 rounded font-bold ${
                livePreview.riskLevel === 'CRITICAL' ? 'bg-red-500/20 text-red-300' :
                livePreview.riskLevel === 'HIGH' ? 'bg-amber-500/20 text-amber-300' :
                'bg-emerald-500/20 text-emerald-300'
              }`}>
                {livePreview.riskLevel} RISK
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700">
                <div className="text-slate-400 text-[10px] font-sans">Gross Sales:</div>
                <div className="font-bold text-white text-sm">{formatUGX(livePreview.grossSales)}</div>
                <div className="text-blue-400 text-[10px]">Output VAT: {formatUGX(livePreview.outputVat)}</div>
              </div>

              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700">
                <div className="text-slate-400 text-[10px] font-sans">Gross Purchases:</div>
                <div className="font-bold text-white text-sm">{formatUGX(livePreview.grossPurchases)}</div>
                <div className="text-emerald-400 text-[10px]">Allowable Input: {formatUGX(livePreview.allowableInputVat)}</div>
              </div>

              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700">
                <div className="text-slate-400 text-[10px] font-sans">Value Addition (Margin):</div>
                <div className={`font-bold text-sm ${livePreview.valueAddition < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {formatUGX(livePreview.valueAddition)}
                </div>
                <div className="text-slate-300 text-[10px]">Margin: {livePreview.marginPercentage.toFixed(1)}%</div>
              </div>

              <div className="bg-slate-800/80 p-2.5 rounded-lg border border-slate-700">
                <div className="text-slate-400 text-[10px] font-sans">Net VAT Position:</div>
                <div className={`font-bold text-sm ${livePreview.netVatPosition < 0 ? 'text-amber-400' : 'text-blue-400'}`}>
                  {livePreview.netVatPosition < 0 ? 'Credit ' : 'Payable '}{formatUGX(Math.abs(livePreview.netVatPosition))}
                </div>
                <div className="text-slate-400 text-[10px]">EFRIS Var: {formatUGX(livePreview.salesVariance)}</div>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-600 rounded-lg shadow-sm transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Save & Update Schedule</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
