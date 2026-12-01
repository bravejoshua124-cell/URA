import React, { useState, useMemo } from 'react';
import { 
  ItemPriceComparison, 
  IndustryBenchmarkItem, 
  PricingStatus 
} from '../../types/itemPriceTypes';
import { formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';
import { 
  AlertTriangle, 
  Search, 
  FileSpreadsheet, 
  Database, 
  CheckCircle2, 
  RefreshCw,
  ExternalLink,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface ItemPriceIntelligenceViewProps {
  comparisons: ItemPriceComparison[];
  benchmarkDb: IndustryBenchmarkItem[];
  taxpayerName: string;
  taxpayerTin: string;
  onRefreshBenchmarks?: () => void;
  onLoadSampleLineItems?: () => void;
}

export const ItemPriceIntelligenceView: React.FC<ItemPriceIntelligenceViewProps> = ({
  comparisons,
  benchmarkDb,
  taxpayerName,
  taxpayerTin,
  onRefreshBenchmarks,
  onLoadSampleLineItems
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BELOW_COST' | 'ABOVE_COST'>('ALL');
  const [inspectItem, setInspectItem] = useState<ItemPriceComparison | null>(null);
  const [showDbModal, setShowDbModal] = useState(false);

  // Summary Metrics
  const summary = useMemo(() => {
    let totalItems = comparisons.length;
    let belowCostCount = 0;
    let totalUnderpricingLoss = 0;
    let aboveCostCount = 0;
    let totalMarkupSum = 0;
    let dualCount = 0;

    comparisons.forEach(c => {
      if (c.isSellingBelowCost) {
        belowCostCount++;
        totalUnderpricingLoss += c.potentialUnderpricingLoss;
      } else if (c.purchaseCount > 0 && c.salesCount > 0) {
        aboveCostCount++;
        totalMarkupSum += c.markupPercentage;
        dualCount++;
      }
    });

    const avgDualMarkup = dualCount > 0 ? (totalMarkupSum / dualCount) : 0;

    return {
      totalItems,
      belowCostCount,
      totalUnderpricingLoss,
      aboveCostCount,
      avgDualMarkup
    };
  }, [comparisons]);

  // Filtered Items
  const filteredComparisons = useMemo(() => {
    return comparisons.filter(c => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.itemName.toLowerCase().includes(q);
        const matchCat = c.goodsCategory.toLowerCase().includes(q);
        if (!matchName && !matchCat) return false;
      }

      if (statusFilter === 'BELOW_COST') return c.isSellingBelowCost;
      if (statusFilter === 'ABOVE_COST') return !c.isSellingBelowCost && c.purchaseCount > 0 && c.salesCount > 0;

      return true;
    });
  }, [comparisons, searchQuery, statusFilter]);

  // Export to Excel - Detailed per item per month
  const handleExportPriceAnalysisToExcel = () => {
    interface MonthlyExcelRow {
      'Tax Period (YYYY-MM)': string;
      'Month Name': string;
      'Item Description': string;
      'Goods Category': string;
      'Match Type': string;
      'Similarity (%)': number;
      'Seller Description (Purchase Invoice)': string;
      'Taxpayer Description (Sales Invoice)': string;
      'Purchase Unit Price (Cost UGX)': number;
      'Purchased Quantity': number;
      'Total Purchase Cost (UGX)': number;
      'Selling Unit Price (UGX)': number;
      'Sold Quantity': number;
      'Total Sales Revenue (UGX)': number;
      'Price Difference / Spread (UGX)': number;
      'Gross Margin (%)': number;
      'Markup (%)': number;
      'Margin Verdict': string;
      'Underpricing Shortfall / Loss (UGX)': number;
      'Primary Suppliers': string;
      'Primary Buyers': string;
    }

    const detailedMonthlyRows: MonthlyExcelRow[] = [];

    comparisons.forEach(item => {
      const monthKeys = Object.keys(item.monthlyBreakdown || {}).sort();

      if (monthKeys.length > 0) {
        monthKeys.forEach(ym => {
          const m = item.monthlyBreakdown[ym];
          detailedMonthlyRows.push({
            'Tax Period (YYYY-MM)': m.yearMonth,
            'Month Name': m.monthName,
            'Item Description': item.itemName,
            'Goods Category': item.goodsCategory,
            'Match Type': item.matchType || 'EXACT',
            'Similarity (%)': item.similarityScore ?? 100,
            'Seller Description (Purchase Invoice)': item.sellerDescription || item.itemName,
            'Taxpayer Description (Sales Invoice)': item.taxpayerDescription || item.itemName,
            'Purchase Unit Price (Cost UGX)': m.avgPurchaseUnitPrice,
            'Purchased Quantity': m.purchaseQty,
            'Total Purchase Cost (UGX)': m.purchaseAmount,
            'Selling Unit Price (UGX)': m.avgSalesUnitPrice,
            'Sold Quantity': m.salesQty,
            'Total Sales Revenue (UGX)': m.salesAmount,
            'Price Difference / Spread (UGX)': m.priceDifferential,
            'Gross Margin (%)': Number(m.marginPercentage.toFixed(2)),
            'Markup (%)': Number(m.markupPercentage.toFixed(2)),
            'Margin Verdict': m.isSellingBelowCost ? '🚨 SELLING BELOW COST' : '✅ POSITIVE MARGIN',
            'Underpricing Shortfall / Loss (UGX)': m.potentialUnderpricingLoss,
            'Primary Suppliers': item.primarySuppliers?.join(', ') || '',
            'Primary Buyers': item.primaryBuyers?.join(', ') || ''
          });
        });
      } else {
        detailedMonthlyRows.push({
          'Tax Period (YYYY-MM)': 'Overall',
          'Month Name': 'All Periods',
          'Item Description': item.itemName,
          'Goods Category': item.goodsCategory,
          'Match Type': item.matchType || 'EXACT',
          'Similarity (%)': item.similarityScore ?? 100,
          'Seller Description (Purchase Invoice)': item.sellerDescription || item.itemName,
          'Taxpayer Description (Sales Invoice)': item.taxpayerDescription || item.itemName,
          'Purchase Unit Price (Cost UGX)': item.avgPurchaseUnitPrice,
          'Purchased Quantity': item.totalPurchaseQty,
          'Total Purchase Cost (UGX)': item.totalPurchaseAmount,
          'Selling Unit Price (UGX)': item.avgSalesUnitPrice,
          'Sold Quantity': item.totalSalesQty,
          'Total Sales Revenue (UGX)': item.totalSalesAmount,
          'Price Difference / Spread (UGX)': item.priceDifferential,
          'Gross Margin (%)': Number(item.marginPercentage.toFixed(2)),
          'Markup (%)': Number(item.markupPercentage.toFixed(2)),
          'Margin Verdict': item.isSellingBelowCost ? '🚨 SELLING BELOW COST' : '✅ POSITIVE MARGIN',
          'Underpricing Shortfall / Loss (UGX)': item.potentialUnderpricingLoss,
          'Primary Suppliers': item.primarySuppliers?.join(', ') || '',
          'Primary Buyers': item.primaryBuyers?.join(', ') || ''
        });
      }
    });

    detailedMonthlyRows.sort((a, b) => {
      const itemCmp = a['Item Description'].localeCompare(b['Item Description']);
      if (itemCmp !== 0) return itemCmp;
      return a['Tax Period (YYYY-MM)'].localeCompare(b['Tax Period (YYYY-MM)']);
    });

    const annualSummaryRows = comparisons.map(item => ({
      'Item Description': item.itemName,
      'Goods Category': item.goodsCategory,
      'Match Type': item.matchType || 'EXACT',
      'Similarity (%)': item.similarityScore ?? 100,
      'Seller Description (Purchase Invoice)': item.sellerDescription || item.itemName,
      'Taxpayer Description (Sales Invoice)': item.taxpayerDescription || item.itemName,
      'Avg Purchase Unit Price (Cost UGX)': item.avgPurchaseUnitPrice,
      'Total Quantity Purchased': item.totalPurchaseQty,
      'Total Purchase Amount (UGX)': item.totalPurchaseAmount,
      'Avg Selling Unit Price (UGX)': item.avgSalesUnitPrice,
      'Total Quantity Sold': item.totalSalesQty,
      'Total Sales Revenue (UGX)': item.totalSalesAmount,
      'Annual Price Spread (UGX)': item.priceDifferential,
      'Annual Gross Margin (%)': Number(item.marginPercentage.toFixed(2)),
      'Annual Markup (%)': Number(item.markupPercentage.toFixed(2)),
      'Margin Verdict': item.isSellingBelowCost ? '🚨 SELLING BELOW COST' : '✅ POSITIVE MARGIN',
      'Total Underpricing Shortfall (UGX)': item.potentialUnderpricingLoss,
      'Months with Activity': Object.keys(item.monthlyBreakdown || {}).length
    }));

    const workbook = XLSX.utils.book_new();

    const monthlyWorksheet = XLSX.utils.json_to_sheet(detailedMonthlyRows);
    monthlyWorksheet['!cols'] = [
      { wch: 22 }, // Tax Period
      { wch: 18 }, // Month Name
      { wch: 34 }, // Item Description
      { wch: 26 }, // Goods Category
      { wch: 14 }, // Match Type
      { wch: 16 }, // Similarity (%)
      { wch: 42 }, // Seller Description
      { wch: 42 }, // Taxpayer Description
      { wch: 26 }, // Purchase Unit Price
      { wch: 18 }, // Purchased Quantity
      { wch: 24 }, // Total Purchase Cost
      { wch: 22 }, // Selling Unit Price
      { wch: 16 }, // Sold Quantity
      { wch: 24 }, // Total Sales Revenue
      { wch: 26 }, // Price Difference
      { wch: 18 }, // Gross Margin (%)
      { wch: 16 }, // Markup (%)
      { wch: 26 }, // Margin Verdict
      { wch: 30 }, // Underpricing Shortfall
      { wch: 32 }, // Primary Suppliers
      { wch: 32 }  // Primary Buyers
    ];
    XLSX.utils.book_append_sheet(workbook, monthlyWorksheet, 'Monthly Detail Per Item');

    const annualWorksheet = XLSX.utils.json_to_sheet(annualSummaryRows);
    annualWorksheet['!cols'] = [
      { wch: 34 },
      { wch: 26 },
      { wch: 14 },
      { wch: 16 },
      { wch: 42 },
      { wch: 42 },
      { wch: 26 },
      { wch: 22 },
      { wch: 24 },
      { wch: 22 },
      { wch: 20 },
      { wch: 24 },
      { wch: 24 },
      { wch: 20 },
      { wch: 18 },
      { wch: 26 },
      { wch: 30 },
      { wch: 20 }
    ];
    XLSX.utils.book_append_sheet(workbook, annualWorksheet, 'Annual Item Summary');

    XLSX.writeFile(workbook, `Monthly_Item_Price_Analysis_${taxpayerTin || 'Taxpayer'}.xlsx`);
  };

  return (
    <div className="space-y-4">
      
      {/* Clean, Focused Header Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Key Metrics */}
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-slate-500 block">Items Analyzed</span>
            <strong className="text-lg font-bold text-slate-900 font-mono">{summary.totalItems}</strong>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>

          <div>
            <span className="text-slate-500 block">Selling Below Purchase Cost</span>
            <div className="flex items-center gap-1.5">
              <strong className={`text-lg font-bold font-mono ${
                summary.belowCostCount > 0 ? 'text-rose-600' : 'text-slate-800'
              }`}>
                {summary.belowCostCount} items
              </strong>
              {summary.belowCostCount > 0 && (
                <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                  Shortfall: {formatCompactUGX(summary.totalUnderpricingLoss)}
                </span>
              )}
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>

          <div>
            <span className="text-slate-500 block">Average Commercial Markup</span>
            <strong className="text-lg font-bold text-emerald-700 font-mono">
              {summary.avgDualMarkup > 0 ? `+${summary.avgDualMarkup.toFixed(1)}%` : '0%'}
            </strong>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          {comparisons.length === 0 && onLoadSampleLineItems && (
            <button
              onClick={onLoadSampleLineItems}
              className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Load Sample Invoices</span>
            </button>
          )}

          <button
            onClick={() => setShowDbModal(true)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-purple-600" />
            <span>Industry Averages ({benchmarkDb.length})</span>
          </button>

          <button
            onClick={handleExportPriceAnalysisToExcel}
            disabled={comparisons.length === 0}
            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>

      </div>

      {/* Below Cost Warning Notice if any */}
      {summary.belowCostCount > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-950">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold text-rose-900">Tax Audit Alert (Section 50 Income Tax Act & Section 19 VAT Act): </strong>
            <span>
              {summary.belowCostCount} item(s) are being sold at prices below the purchase cost. This indicates potential unrecorded cash revenue or turnover suppression. Total estimated underpricing gap: <strong>{formatUGX(summary.totalUnderpricingLoss)}</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search item name or category..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          />
        </div>

        {/* Clean Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              statusFilter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Items ({comparisons.length})
          </button>
          <button
            onClick={() => setStatusFilter('BELOW_COST')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              statusFilter === 'BELOW_COST' ? 'bg-rose-600 text-white shadow-2xs' : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Selling Below Cost ({summary.belowCostCount})</span>
          </button>
          <button
            onClick={() => setStatusFilter('ABOVE_COST')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              statusFilter === 'ABOVE_COST' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            Selling Above Cost ({summary.aboveCostCount})
          </button>
        </div>
      </div>

      {/* Clean Table View */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Item Description</th>
                <th className="py-2.5 px-3 text-right">Purchase Price (Cost)</th>
                <th className="py-2.5 px-3 text-right">Selling Price</th>
                <th className="py-2.5 px-3 text-right">Difference (Spread)</th>
                <th className="py-2.5 px-2.5 text-right">Markup %</th>
                <th className="py-2.5 px-3 text-center">Pricing Status</th>
                <th className="py-2.5 px-3 text-right">Industrial Average</th>
                <th className="py-2.5 px-2.5 text-center">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredComparisons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    {comparisons.length === 0 ? (
                      <div className="space-y-2">
                        <p className="font-semibold text-slate-700">No Item Invoices Loaded</p>
                        <p className="text-xs text-slate-500">
                          Upload EFRIS Purchases and Sales files above, or click "Load Sample Invoices" to test.
                        </p>
                      </div>
                    ) : (
                      'No items match the selected filter.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredComparisons.map((c, idx) => {
                  const isBelow = c.isSellingBelowCost;
                  return (
                    <tr 
                      key={idx}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isBelow ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      {/* Item Name */}
                      <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          {isBelow && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                          <span className="truncate" title={c.itemName}>{c.itemName}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">{c.goodsCategory}</span>
                      </td>

                      {/* Purchase Price */}
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800">
                        {c.avgPurchaseUnitPrice > 0 ? formatUGX(c.avgPurchaseUnitPrice) : '—'}
                      </td>

                      {/* Selling Price */}
                      <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                        isBelow ? 'text-rose-700' : 'text-slate-900'
                      }`}>
                        {c.avgSalesUnitPrice > 0 ? formatUGX(c.avgSalesUnitPrice) : '—'}
                      </td>

                      {/* Difference */}
                      <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                        isBelow 
                          ? 'text-rose-700' 
                          : c.priceDifferential > 0 
                            ? 'text-emerald-700' 
                            : 'text-slate-500'
                      }`}>
                        {c.purchaseCount > 0 && c.salesCount > 0 ? (
                          `${c.priceDifferential >= 0 ? '+' : ''}${formatUGX(c.priceDifferential)}`
                        ) : '—'}
                      </td>

                      {/* Markup % */}
                      <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                        isBelow 
                          ? 'text-rose-700' 
                          : c.markupPercentage > 0 
                            ? 'text-emerald-700' 
                            : 'text-slate-500'
                      }`}>
                        {c.purchaseCount > 0 && c.salesCount > 0 ? (
                          `${c.markupPercentage >= 0 ? '+' : ''}${c.markupPercentage.toFixed(1)}%`
                        ) : '—'}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3 text-center">
                        {isBelow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                            Below Cost (-{Math.abs(c.marginPercentage).toFixed(1)}%)
                          </span>
                        ) : c.purchaseCount > 0 && c.salesCount > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                            +{c.markupPercentage.toFixed(1)}% Markup
                          </span>
                        ) : c.purchaseCount > 0 ? (
                          <span className="text-[10px] text-slate-500">In Stock (Purchased)</span>
                        ) : (
                          <span className="text-[10px] text-slate-500">Sold Only</span>
                        )}
                      </td>

                      {/* Industrial Average */}
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {c.industrialAvgUnitPrice > 0 ? formatUGX(c.industrialAvgUnitPrice) : '—'}
                      </td>

                      {/* Action */}
                      <td className="py-2.5 px-2.5 text-center">
                        <button
                          onClick={() => setInspectItem(c)}
                          className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                          title="View item breakdown"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL MODAL */}
      {inspectItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-5 space-y-4 border border-slate-300">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold">{inspectItem.goodsCategory}</span>
                <h3 className="text-base font-bold text-slate-900">{inspectItem.itemName}</h3>
              </div>
              <button onClick={() => setInspectItem(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-3 rounded-lg text-xs ${
              inspectItem.isSellingBelowCost ? 'bg-rose-50 text-rose-950 border border-rose-200' : 'bg-emerald-50 text-emerald-950 border border-emerald-200'
            }`}>
              <div className="font-bold">
                {inspectItem.isSellingBelowCost ? '🚨 Selling Below Purchase Cost' : '✅ Positive Commercial Margin'}
              </div>
              <p className="mt-1">
                {inspectItem.isSellingBelowCost 
                  ? `Bought at ${formatUGX(inspectItem.avgPurchaseUnitPrice)} / unit, sold at ${formatUGX(inspectItem.avgSalesUnitPrice)} / unit. Shortfall of ${formatUGX(Math.abs(inspectItem.priceDifferential))} per unit.`
                  : `Bought at ${formatUGX(inspectItem.avgPurchaseUnitPrice)} / unit, sold at ${formatUGX(inspectItem.avgSalesUnitPrice)} / unit (Markup: +${inspectItem.markupPercentage.toFixed(1)}%).`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 font-bold block">Purchases</span>
                <div>Avg Cost: <strong className="font-mono">{formatUGX(inspectItem.avgPurchaseUnitPrice)}</strong></div>
                <div>Quantity: <strong className="font-mono">{inspectItem.totalPurchaseQty.toLocaleString()}</strong></div>
                <div>Total Invoiced: <strong className="font-mono">{formatUGX(inspectItem.totalPurchaseAmount)}</strong></div>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <span className="text-slate-500 font-bold block">Sales</span>
                <div>Avg Price: <strong className="font-mono">{formatUGX(inspectItem.avgSalesUnitPrice)}</strong></div>
                <div>Quantity: <strong className="font-mono">{inspectItem.totalSalesQty.toLocaleString()}</strong></div>
                <div>Total Invoiced: <strong className="font-mono">{formatUGX(inspectItem.totalSalesAmount)}</strong></div>
              </div>
            </div>

            <div className="bg-purple-50 p-3 rounded-lg border border-purple-200 text-xs flex justify-between">
              <span className="text-purple-900 font-medium">Empirical Industrial Average Price:</span>
              <strong className="font-mono text-purple-950">{formatUGX(inspectItem.industrialAvgUnitPrice)}</strong>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setInspectItem(null)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUMULATIVE BENCHMARK DATABASE MODAL */}
      {showDbModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full p-5 space-y-4 border border-slate-300">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Database className="w-4 h-4 text-purple-700" />
                  <span>Cumulative Uganda Industry Price Benchmark Database</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Maintained across uploaded EFRIS files to compute average market prices for Ugandan goods.
                </p>
              </div>
              <button onClick={() => setShowDbModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Item Description</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-right">Industrial Average</th>
                    <th className="py-2 px-2.5 text-right">Typical Markup</th>
                    <th className="py-2 px-2.5 text-right">Samples</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {benchmarkDb.map((b, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-semibold text-slate-900">{b.itemName}</td>
                      <td className="py-2 px-3 text-slate-500">{b.goodsCategory}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-purple-950">{formatUGX(b.benchmarkAvgUnitPrice)}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-emerald-700">+{b.benchmarkAvgMarkup}%</td>
                      <td className="py-2 px-2.5 text-right font-mono text-slate-500">{b.sampleTransactionCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setShowDbModal(false)}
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
