import React, { useState } from 'react';
import { MonthlySalesPurchaseRecord } from '../../types/salesPurchaseTypes';
import { formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';
import { TrendingUp, BarChart3, Percent, DollarSign } from 'lucide-react';

interface SalesPurchaseTrendChartProps {
  records: MonthlySalesPurchaseRecord[];
  onSelectMonth?: (record: MonthlySalesPurchaseRecord) => void;
}

export const SalesPurchaseTrendChart: React.FC<SalesPurchaseTrendChartProps> = ({
  records,
  onSelectMonth
}) => {
  const [chartMode, setChartMode] = useState<'salesVsPurchases' | 'vatPosition' | 'margins'>('salesVsPurchases');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!records || records.length === 0) return null;

  // Compute maximum values for scaling
  const maxSales = Math.max(...records.map(r => Math.max(r.grossSales, r.grossPurchases)), 1);
  const maxVat = Math.max(...records.map(r => Math.max(r.outputVat, r.allowableInputVat, Math.abs(r.netVatPosition))), 1);
  const maxMargin = Math.max(...records.map(r => Math.abs(r.marginPercentage)), 40);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      {/* Chart Header & Mode Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
              Audit Visualizer
            </span>
            <span className="text-xs text-slate-500 font-medium">12-Month Analytical Trajectory</span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <span>Monthly Performance & Tax Exposure Trends</span>
          </h3>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg text-xs font-semibold self-start sm:self-auto">
          <button
            onClick={() => setChartMode('salesVsPurchases')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
              chartMode === 'salesVsPurchases'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Sales vs. Purchases</span>
          </button>
          <button
            onClick={() => setChartMode('vatPosition')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
              chartMode === 'vatPosition'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Net VAT Position</span>
          </button>
          <button
            onClick={() => setChartMode('margins')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
              chartMode === 'margins'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            <span>Margin %</span>
          </button>
        </div>
      </div>

      {/* Chart Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
        {chartMode === 'salesVsPurchases' && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-600"></span>
              <span>Gross Sales (Turnover)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-400"></span>
              <span>Gross Purchases</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-500"></span>
              <span>Positive Margin</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-red-500"></span>
              <span>Negative Margin Alert (Purchases &gt; Sales)</span>
            </div>
          </>
        )}

        {chartMode === 'vatPosition' && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-600"></span>
              <span>Output VAT (18%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-600"></span>
              <span>Allowable Input VAT</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-amber-500"></span>
              <span>VAT Credit Carried Forward</span>
            </div>
          </>
        )}

        {chartMode === 'margins' && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-500"></span>
              <span>Healthy Margin (&gt; 15%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-amber-500"></span>
              <span>Compressed Margin (0% – 15%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-red-500"></span>
              <span>Negative Margin (&lt; 0%)</span>
            </div>
          </>
        )}
      </div>

      {/* Main Chart Body */}
      <div className="relative pt-4 pb-2">
        <div className="h-64 flex items-end gap-2 sm:gap-4 border-b border-slate-200 px-2">
          {records.map((r, idx) => {
            const isHovered = hoveredIdx === idx;
            const shortMonth = r.month.split(' ')[0].substring(0, 3);

            return (
              <div
                key={r.id || idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectMonth && onSelectMonth(r)}
                className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer relative"
              >
                {/* Tooltip on Hover */}
                {isHovered && (
                  <div className="absolute -top-20 z-20 bg-slate-900 text-white text-[11px] p-2.5 rounded-lg shadow-xl border border-slate-700 pointer-events-none whitespace-nowrap space-y-0.5">
                    <div className="font-bold text-amber-300 border-b border-slate-800 pb-1 mb-1">
                      {r.month}
                    </div>
                    {chartMode === 'salesVsPurchases' && (
                      <>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Sales:</span>
                          <span className="font-mono">{formatUGX(r.grossSales)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Purchases:</span>
                          <span className="font-mono">{formatUGX(r.grossPurchases)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Margin:</span>
                          <span className={`font-mono font-bold ${r.valueAddition < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                            {r.marginPercentage.toFixed(1)}% ({formatCompactUGX(r.valueAddition)})
                          </span>
                        </div>
                      </>
                    )}
                    {chartMode === 'vatPosition' && (
                      <>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Output VAT:</span>
                          <span className="font-mono">{formatUGX(r.outputVat)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Allowable Input:</span>
                          <span className="font-mono">{formatUGX(r.allowableInputVat)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Net Position:</span>
                          <span className={`font-mono font-bold ${r.netVatPosition < 0 ? 'text-amber-400' : 'text-blue-400'}`}>
                            {r.netVatPosition < 0 ? 'Credit ' : 'Payable '}{formatCompactUGX(Math.abs(r.netVatPosition))}
                          </span>
                        </div>
                      </>
                    )}
                    {chartMode === 'margins' && (
                      <>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Gross Margin:</span>
                          <span className="font-mono font-bold">{r.marginPercentage.toFixed(2)}%</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-400">Value Added:</span>
                          <span className="font-mono">{formatCompactUGX(r.valueAddition)}</span>
                        </div>
                      </>
                    )}
                    <div className="text-[10px] text-slate-400 pt-1 text-center italic">
                      Click to inspect month dossier
                    </div>
                  </div>
                )}

                {/* Bars Container */}
                <div className="w-full flex items-end justify-center gap-1 h-52">
                  {chartMode === 'salesVsPurchases' && (
                    <>
                      {/* Sales Bar */}
                      <div
                        style={{ height: `${Math.max(6, (r.grossSales / maxSales) * 100)}%` }}
                        className={`w-1/2 rounded-t-sm transition-all ${
                          isHovered ? 'bg-blue-500 shadow-md' : 'bg-blue-600'
                        }`}
                      />
                      {/* Purchases Bar */}
                      <div
                        style={{ height: `${Math.max(6, (r.grossPurchases / maxSales) * 100)}%` }}
                        className={`w-1/2 rounded-t-sm transition-all ${
                          r.valueAddition < 0
                            ? isHovered ? 'bg-red-500 shadow-md' : 'bg-red-600'
                            : isHovered ? 'bg-slate-500' : 'bg-slate-400'
                        }`}
                      />
                    </>
                  )}

                  {chartMode === 'vatPosition' && (
                    <>
                      {/* Output VAT */}
                      <div
                        style={{ height: `${Math.max(6, (r.outputVat / maxVat) * 100)}%` }}
                        className={`w-1/3 rounded-t-sm transition-all ${
                          isHovered ? 'bg-blue-500' : 'bg-blue-600'
                        }`}
                      />
                      {/* Input VAT */}
                      <div
                        style={{ height: `${Math.max(6, (r.allowableInputVat / maxVat) * 100)}%` }}
                        className={`w-1/3 rounded-t-sm transition-all ${
                          isHovered ? 'bg-emerald-500' : 'bg-emerald-600'
                        }`}
                      />
                      {/* Net VAT */}
                      <div
                        style={{ height: `${Math.max(6, (Math.abs(r.netVatPosition) / maxVat) * 100)}%` }}
                        className={`w-1/3 rounded-t-sm transition-all ${
                          r.netVatPosition < 0
                            ? 'bg-amber-500'
                            : 'bg-indigo-700'
                        }`}
                      />
                    </>
                  )}

                  {chartMode === 'margins' && (
                    <div
                      style={{
                        height: `${Math.min(100, Math.max(8, (Math.abs(r.marginPercentage) / maxMargin) * 100))}%`
                      }}
                      className={`w-3/4 rounded-t-sm transition-all ${
                        r.marginPercentage < 0
                          ? 'bg-red-500'
                          : r.marginPercentage < 15
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                    />
                  )}
                </div>

                {/* Month Label */}
                <div className={`text-[10px] mt-2 font-medium transition-colors ${
                  isHovered ? 'text-blue-700 font-bold' : 'text-slate-500'
                }`}>
                  {shortMonth}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
