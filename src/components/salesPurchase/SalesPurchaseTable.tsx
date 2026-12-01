import React, { useState } from 'react';
import { 
  MonthlySalesPurchaseRecord, 
  SalesPurchaseAnalysisSummary 
} from '../../types/salesPurchaseTypes';
import { formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';
import { 
  Search, 
  Filter, 
  Plus, 
  FileText, 
  Edit3, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

interface SalesPurchaseTableProps {
  records: MonthlySalesPurchaseRecord[];
  summary: SalesPurchaseAnalysisSummary;
  selectedFilter: string;
  onFilterChange: (filter: string) => void;
  onInspectMonth: (record: MonthlySalesPurchaseRecord) => void;
  onEditMonth: (record: MonthlySalesPurchaseRecord) => void;
  onAddMonth: () => void;
  onDeleteMonth: (recordId: string) => void;
}

export const SalesPurchaseTable: React.FC<SalesPurchaseTableProps> = ({
  records,
  summary,
  selectedFilter,
  onFilterChange,
  onInspectMonth,
  onEditMonth,
  onAddMonth,
  onDeleteMonth
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtering
  const filteredRecords = records.filter(r => {
    // 1. Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match = 
        r.month.toLowerCase().includes(q) ||
        r.yearMonth.toLowerCase().includes(q) ||
        (r.auditRemarks && r.auditRemarks.toLowerCase().includes(q)) ||
        r.auditFlags.some(f => f.toLowerCase().includes(q));
      if (!match) return false;
    }

    // 2. Risk filter
    if (selectedFilter === 'NEGATIVE_MARGIN') return r.valueAddition < 0;
    if (selectedFilter === 'EFRIS_MISMATCH') return Math.abs(r.salesVariance) > 5_000_000 || Math.abs(r.purchasesVariance) > 5_000_000;
    if (selectedFilter === 'CREDIT_MONTHS') return r.netVatPosition < 0;
    if (selectedFilter === 'PAYABLE_MONTHS') return r.netVatPosition > 0;
    if (selectedFilter === 'DISALLOWED') return r.disallowedInputVat > 0;
    if (selectedFilter === 'FLAGGED') return r.auditFlags.length > 0;

    return true;
  });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col space-y-4">
      
      {/* Table Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search period, flags or officer remarks..."
              className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-64 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:border-transparent"
            />
          </div>

          {/* Quick Filter Badges */}
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <button
              onClick={() => onFilterChange('ALL')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                selectedFilter === 'ALL'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Periods ({records.length})
            </button>
            <button
              onClick={() => onFilterChange('NEGATIVE_MARGIN')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
                selectedFilter === 'NEGATIVE_MARGIN'
                  ? 'bg-red-700 text-white shadow-xs'
                  : 'bg-white text-red-700 border border-red-200 hover:bg-red-50'
              }`}
            >
              <span>Negative Margin</span>
              {summary.negativeMarginMonthsCount > 0 && (
                <span className="px-1.5 py-0.2 bg-red-100 text-red-800 rounded-full text-[10px] font-bold">
                  {summary.negativeMarginMonthsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onFilterChange('EFRIS_MISMATCH')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
                selectedFilter === 'EFRIS_MISMATCH'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
              }`}
            >
              <span>EFRIS Discrepancies</span>
              {summary.efrisDiscrepancyMonthsCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded-full text-[10px] font-bold">
                  {summary.efrisDiscrepancyMonthsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => onFilterChange('CREDIT_MONTHS')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                selectedFilter === 'CREDIT_MONTHS'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50'
              }`}
            >
              Credit Months
            </button>
          </div>
        </div>

        {/* Add Record Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={onAddMonth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-600 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Tax Period</span>
          </button>
        </div>
      </div>

      {/* Main Analysis Schedule Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse border-b border-slate-200">
          {/* Header Row 1: High-Level Groupings */}
          <thead>
            <tr className="bg-slate-900 text-white text-[11px] uppercase tracking-wider font-semibold border-b border-slate-800">
              <th colSpan={2} className="py-2.5 px-3 text-left border-r border-slate-800">
                Tax Period
              </th>
              <th colSpan={4} className="py-2.5 px-3 text-center border-r border-slate-800 bg-blue-950/70">
                Sales Analysis (Gross & EFRIS)
              </th>
              <th colSpan={4} className="py-2.5 px-3 text-center border-r border-slate-800 bg-slate-950/80">
                Purchases & Input VAT (Sec 28)
              </th>
              <th colSpan={2} className="py-2.5 px-3 text-center border-r border-slate-800 bg-emerald-950/70">
                Value Addition
              </th>
              <th colSpan={3} className="py-2.5 px-3 text-center border-r border-slate-800 bg-indigo-950/70">
                VAT Position (18%)
              </th>
              <th colSpan={2} className="py-2.5 px-3 text-center bg-slate-900">
                Audit & Actions
              </th>
            </tr>

            {/* Header Row 2: Specific Columns */}
            <tr className="bg-slate-100 text-slate-700 text-[10px] font-bold uppercase tracking-wider border-b border-slate-300">
              <th className="py-2 px-3">Period</th>
              <th className="py-2 px-2 text-center border-r border-slate-300">Status</th>
              
              {/* Sales Columns */}
              <th className="py-2 px-3 text-right">EFRIS Sales (UGX)</th>
              <th className="py-2 px-3 text-right">Gross Sales (UGX)</th>
              <th className="py-2 px-2.5 text-right">Sales Var.</th>
              <th className="py-2 px-3 text-right border-r border-slate-300 bg-blue-50/50 text-blue-900">Output VAT (18%)</th>

              {/* Purchases Columns */}
              <th className="py-2 px-3 text-right">Gross Purchases</th>
              <th className="py-2 px-2.5 text-right">EFRIS Purchases</th>
              <th className="py-2 px-2.5 text-right text-red-600">Disallowed</th>
              <th className="py-2 px-3 text-right border-r border-slate-300 bg-emerald-50/50 text-emerald-900">Allowable Input</th>

              {/* Value Addition */}
              <th className="py-2 px-3 text-right">Value Added</th>
              <th className="py-2 px-2.5 text-right border-r border-slate-300">Margin %</th>

              {/* VAT Settlement */}
              <th className="py-2 px-3 text-right">Net VAT (Pay/Cr)</th>
              <th className="py-2 px-2.5 text-right">WHT (6%)</th>
              <th className="py-2 px-3 text-right border-r border-slate-300 font-bold">Net Balance</th>

              {/* Actions */}
              <th className="py-2 px-3 text-left">Audit Classification</th>
              <th className="py-2 px-2.5 text-center">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-200 bg-white">
            {records.length === 0 ? (
              <tr>
                <td colSpan={17} className="py-14 text-center">
                  <div className="max-w-md mx-auto space-y-3">
                    <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        Sales & Purchases Ledger is Clean and Ready for Testing
                      </h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Default demo figures have been cleared. Upload your Purchases and Sales CSV or Excel files using the upload buttons above, or add a period manually.
                      </p>
                    </div>
                    <div className="pt-1">
                      <button
                        onClick={onAddMonth}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-colors shadow-2xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-600" />
                        <span>Add Period Manually</span>
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={17} className="py-12 text-center text-slate-500 text-xs">
                  No tax periods match the selected filter criteria.
                </td>
              </tr>
            ) : (
              filteredRecords.map((r, idx) => {
                const isNegative = r.valueAddition < 0;
                const isCredit = r.netVatPosition < 0;
                const hasMismatch = Math.abs(r.salesVariance) > 5_000_000;

                return (
                  <tr 
                    key={r.id || idx}
                    className={`hover:bg-blue-50/40 transition-colors ${
                      isNegative ? 'bg-red-50/30' : ''
                    }`}
                  >
                    {/* Month Name */}
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold">{r.month}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{r.yearMonth}</div>
                    </td>

                    {/* Verified Status */}
                    <td className="py-2.5 px-2 text-center border-r border-slate-200">
                      {r.verifiedByOfficer ? (
                        <span title="Verified by Audit Officer" className="inline-flex text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" />
                        </span>
                      ) : (
                        <span title="Pending Document Verification" className="inline-flex text-slate-300">
                          <HelpCircle className="w-4 h-4" />
                        </span>
                      )}
                    </td>

                    {/* Sales EFRIS */}
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {formatUGX(r.salesEfris)}
                    </td>

                    {/* Gross Sales */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatUGX(r.grossSales)}
                    </td>

                    {/* Sales Variance */}
                    <td className={`py-2.5 px-2.5 text-right font-mono text-[11px] ${
                      r.salesVariance > 0 ? 'text-red-600 font-bold' :
                      r.salesVariance < 0 ? 'text-amber-600 font-bold' :
                      'text-slate-400'
                    }`}>
                      {r.salesVariance === 0 ? '-' : formatUGX(r.salesVariance)}
                    </td>

                    {/* Output VAT */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-700 bg-blue-50/30 border-r border-slate-200">
                      {formatUGX(r.outputVat)}
                    </td>

                    {/* Gross Purchases */}
                    <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                      {formatUGX(r.grossPurchases)}
                    </td>

                    {/* EFRIS Purchases */}
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-600 text-[11px]">
                      {formatUGX(r.purchasesEfris)}
                    </td>

                    {/* Disallowed Input VAT */}
                    <td className={`py-2.5 px-2.5 text-right font-mono text-[11px] ${
                      r.disallowedInputVat > 0 ? 'text-red-600 font-bold' : 'text-slate-400'
                    }`}>
                      {r.disallowedInputVat > 0 ? `-${formatUGX(r.disallowedInputVat)}` : '-'}
                    </td>

                    {/* Allowable Input VAT */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30 border-r border-slate-200">
                      {formatUGX(r.allowableInputVat)}
                    </td>

                    {/* Value Addition */}
                    <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                      isNegative ? 'text-red-600' : 'text-slate-900'
                    }`}>
                      {formatUGX(r.valueAddition)}
                    </td>

                    {/* Margin % */}
                    <td className="py-2.5 px-2.5 text-right border-r border-slate-200">
                      <span className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold ${
                        isNegative ? 'bg-red-100 text-red-700' :
                        r.marginPercentage < 10 ? 'bg-amber-100 text-amber-800' :
                        'bg-emerald-50 text-emerald-800'
                      }`}>
                        {r.marginPercentage.toFixed(1)}%
                      </span>
                    </td>

                    {/* Net VAT Position */}
                    <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                      isCredit ? 'text-amber-700' : 'text-blue-800'
                    }`}>
                      {isCredit ? `(Cr ${formatCompactUGX(Math.abs(r.netVatPosition))})` : formatCompactUGX(r.netVatPosition)}
                    </td>

                    {/* WHT VAT */}
                    <td className="py-2.5 px-2.5 text-right font-mono text-[11px] text-slate-600">
                      {r.withholdingVatDeducted > 0 ? formatCompactUGX(r.withholdingVatDeducted) : '-'}
                    </td>

                    {/* Net Balance */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">
                      {formatUGX(r.vatPaidOrRefundable)}
                    </td>

                    {/* Audit Classification Flags */}
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold w-fit ${
                          r.riskLevel === 'CRITICAL' ? 'bg-red-100 text-red-800 border border-red-200' :
                          r.riskLevel === 'HIGH' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          r.riskLevel === 'MEDIUM' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                          'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}>
                          {r.riskLevel === 'CRITICAL' || r.riskLevel === 'HIGH' ? (
                            <AlertTriangle className="w-3 h-3 text-red-600" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          )}
                          <span>{r.riskLevel}</span>
                        </span>
                        {r.auditFlags.length > 0 && (
                          <span className="text-[10px] text-slate-500 truncate max-w-[180px]" title={r.auditFlags.join(', ')}>
                            {r.auditFlags[0]}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onInspectMonth(r)}
                          title="Inspect Month Dossier & EFRIS Reconciliation"
                          className="p-1 rounded-md text-blue-700 hover:bg-blue-100 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onEditMonth(r)}
                          title="Edit Figures"
                          className="p-1 rounded-md text-slate-600 hover:bg-slate-200 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteMonth(r.id)}
                          title="Delete Month"
                          className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Totals Footer Row */}
          <tfoot>
            <tr className="bg-slate-900 text-white font-mono font-bold text-xs border-t-2 border-slate-700">
              <td className="py-3 px-3 uppercase font-sans tracking-wider" colSpan={2}>
                ANNUAL SCHEDULE TOTALS
              </td>

              {/* Sales Totals */}
              <td className="py-3 px-3 text-right">{formatUGX(summary.totalSalesEfris)}</td>
              <td className="py-3 px-3 text-right text-blue-300">{formatUGX(summary.totalGrossSales)}</td>
              <td className="py-3 px-2.5 text-right">{formatUGX(summary.totalSalesVariance)}</td>
              <td className="py-3 px-3 text-right text-blue-400 bg-blue-900/60 border-r border-slate-800">
                {formatUGX(summary.totalOutputVat)}
              </td>

              {/* Purchases Totals */}
              <td className="py-3 px-3 text-right">{formatUGX(summary.totalGrossPurchases)}</td>
              <td className="py-3 px-2.5 text-right text-slate-300">{formatUGX(summary.totalPurchasesEfris)}</td>
              <td className="py-3 px-2.5 text-right text-red-400">-{formatUGX(summary.totalDisallowedInputVat)}</td>
              <td className="py-3 px-3 text-right text-emerald-400 bg-emerald-900/60 border-r border-slate-800">
                {formatUGX(summary.totalAllowableInputVat)}
              </td>

              {/* Value Addition Totals */}
              <td className="py-3 px-3 text-right">{formatUGX(summary.totalValueAddition)}</td>
              <td className="py-3 px-2.5 text-right border-r border-slate-800 font-sans text-amber-300">
                {summary.averageMarginPercentage.toFixed(1)}%
              </td>

              {/* VAT Settlement Totals */}
              <td className="py-3 px-3 text-right text-indigo-300">
                {summary.netFiscalPosition < 0 ? `(Cr ${formatCompactUGX(Math.abs(summary.netFiscalPosition))})` : formatCompactUGX(summary.netFiscalPosition)}
              </td>
              <td className="py-3 px-2.5 text-right text-slate-300">{formatCompactUGX(summary.totalWhtVat)}</td>
              <td className="py-3 px-3 text-right border-r border-slate-800 text-white font-bold">
                {formatUGX(summary.netFiscalPosition - summary.totalWhtVat)}
              </td>

              <td colSpan={2} className="py-3 px-3 text-left font-sans text-[11px] text-slate-400">
                {summary.flaggedMonthsCount} of {summary.monthsCount} periods flagged
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

    </div>
  );
};
