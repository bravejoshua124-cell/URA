import React from 'react';
import { 
  TrendingUp, 
  ShoppingBag, 
  DollarSign, 
  AlertTriangle, 
  Scale, 
  ShieldCheck, 
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownRight,
  Percent
} from 'lucide-react';
import { SalesPurchaseAnalysisSummary } from '../../types/salesPurchaseTypes';
import { formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';

interface SalesPurchaseSummaryCardsProps {
  summary: SalesPurchaseAnalysisSummary;
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
}

export const SalesPurchaseSummaryCards: React.FC<SalesPurchaseSummaryCardsProps> = ({
  summary,
  activeFilter,
  onSelectFilter
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
      
      {/* 1. Total Gross Sales */}
      <div 
        onClick={() => onSelectFilter('ALL')}
        className={`bg-white rounded-xl p-4 border transition-all cursor-pointer shadow-xs ${
          activeFilter === 'ALL'
            ? 'border-blue-600 ring-2 ring-blue-500/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Gross Turnover</span>
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 font-mono tracking-tight">
          {formatCompactUGX(summary.totalGrossSales)}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex flex-col gap-0.5">
          <span>Std (18%): <strong className="text-slate-800 font-mono">{formatCompactUGX(summary.totalStandardRatedSales)}</strong></span>
          <span>Zero/Exempt: <strong className="text-slate-800 font-mono">{formatCompactUGX(summary.totalZeroRatedSales + summary.totalExemptSales)}</strong></span>
        </div>
      </div>

      {/* 2. Total Gross Purchases */}
      <div 
        onClick={() => onSelectFilter('ALL')}
        className={`bg-white rounded-xl p-4 border transition-all cursor-pointer shadow-xs ${
          activeFilter === 'ALL'
            ? 'border-blue-600 ring-2 ring-blue-500/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Total Purchases</span>
          <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 font-mono tracking-tight">
          {formatCompactUGX(summary.totalGrossPurchases)}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex flex-col gap-0.5">
          <span>Std Inputs: <strong className="text-slate-800 font-mono">{formatCompactUGX(summary.totalStandardRatedPurchases)}</strong></span>
          <span>EFRIS Verified: <strong className="text-slate-800 font-mono">{formatCompactUGX(summary.totalPurchasesEfris)}</strong></span>
        </div>
      </div>

      {/* 3. Value Addition & Margin */}
      <div 
        onClick={() => onSelectFilter('NEGATIVE_MARGIN')}
        className={`bg-white rounded-xl p-4 border transition-all cursor-pointer shadow-xs ${
          activeFilter === 'NEGATIVE_MARGIN'
            ? 'border-amber-600 ring-2 ring-amber-500/20 bg-amber-50/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Value Addition</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Percent className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg font-bold text-slate-900 font-mono tracking-tight flex items-baseline gap-1.5">
          <span>{formatCompactUGX(summary.totalValueAddition)}</span>
          <span className="text-xs font-semibold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-sans">
            {summary.averageMarginPercentage.toFixed(1)}%
          </span>
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
          <span>Negative Months:</span>
          <span className={`font-bold font-mono px-1.5 py-0.2 rounded text-[10px] ${
            summary.negativeMarginMonthsCount > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
          }`}>
            {summary.negativeMarginMonthsCount} month{summary.negativeMarginMonthsCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* 4. Output VAT Charged */}
      <div 
        onClick={() => onSelectFilter('ALL')}
        className="bg-white rounded-xl p-4 border border-slate-200 hover:border-slate-300 transition-all cursor-pointer shadow-xs"
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Output VAT (18%)</span>
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg font-bold text-blue-700 font-mono tracking-tight">
          {formatCompactUGX(summary.totalOutputVat)}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex flex-col gap-0.5">
          <span>WHT VAT (6%): <strong className="text-slate-800 font-mono">{formatCompactUGX(summary.totalWhtVat)}</strong></span>
          <span>Effective Rate: <strong className="text-slate-800 font-mono">18.0%</strong></span>
        </div>
      </div>

      {/* 5. Allowable Input VAT */}
      <div 
        onClick={() => onSelectFilter('DISALLOWED')}
        className={`bg-white rounded-xl p-4 border transition-all cursor-pointer shadow-xs ${
          activeFilter === 'DISALLOWED'
            ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Allowable Inputs</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg font-bold text-emerald-700 font-mono tracking-tight">
          {formatCompactUGX(summary.totalAllowableInputVat)}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
          <span>Sec 28 Disallowed:</span>
          <span className={`font-bold font-mono px-1.5 py-0.2 rounded text-[10px] ${
            summary.totalDisallowedInputVat > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
          }`}>
            {formatCompactUGX(summary.totalDisallowedInputVat)}
          </span>
        </div>
      </div>

      {/* 6. Net Fiscal VAT Position */}
      <div 
        onClick={() => onSelectFilter('CREDIT_MONTHS')}
        className={`bg-white rounded-xl p-4 border transition-all cursor-pointer shadow-xs ${
          activeFilter === 'CREDIT_MONTHS'
            ? 'border-indigo-600 ring-2 ring-indigo-500/20 bg-indigo-50/20'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between text-slate-500 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider">Net VAT Position</span>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
            summary.netFiscalPosition >= 0 ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-700'
          }`}>
            <Scale className="w-4 h-4" />
          </div>
        </div>
        <div className={`text-lg font-bold font-mono tracking-tight ${
          summary.netFiscalPosition >= 0 ? 'text-indigo-800' : 'text-amber-700'
        }`}>
          {summary.netFiscalPosition >= 0 ? 'Payable: ' : 'Credit: '}
          {formatCompactUGX(Math.abs(summary.netFiscalPosition))}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
          <span>Continuous Credit:</span>
          <span className="font-bold text-slate-800 font-mono">
            {summary.continuousCreditMonthsCount} streak
          </span>
        </div>
      </div>

    </div>
  );
};
