import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Calendar, 
  Upload, 
  RefreshCw, 
  FileSpreadsheet, 
  AlertTriangle, 
  Trash2, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  TrendingUp, 
  TrendingDown, 
  Package, 
  ExternalLink,
  X,
  Layers,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Sliders,
  Link,
  Unlink
} from 'lucide-react';
import { MonthlySalesPurchaseRecord, TaxpayerProfile } from '../../types/salesPurchaseTypes';
import { 
  EfrisRawLineItem, 
  ItemPriceComparison, 
  IndustryBenchmarkItem,
  MonthlyItemPrice
} from '../../types/itemPriceTypes';
import { 
  buildItemPriceComparisons, 
  loadIndustryBenchmarkDatabase, 
  ingestItemsIntoBenchmarkDatabase, 
  generateSampleEfrisLineItems 
} from '../../utils/itemPriceDatabase';
import { formatUGX, formatCompactUGX } from '../../utils/salesPurchaseEngine';
import { standardizeUnits } from '../../utils/fuzzyItemMatcher';
import { UploadSalesPurchaseModal } from './UploadSalesPurchaseModal';
import { FuzzyMatchModal } from './FuzzyMatchModal';
import { QuickMatchItemModal } from './QuickMatchItemModal';
import * as XLSX from 'xlsx';

const DEFAULT_TAXPAYER_PROFILE: TaxpayerProfile = {
  taxpayerName: 'Victoria Agro-Industrial Ltd',
  taxpayerTin: '1000998877',
  vatRegNumber: '1000998877-V',
  financialYear: '2023/2024',
  taxStation: 'Large Taxpayers Office (LTO)',
  sector: 'General Wholesale & Manufacturing',
  currency: 'UGX'
};

export const SalesPurchasePage: React.FC = () => {
  const [taxpayerProfile, setTaxpayerProfile] = useState<TaxpayerProfile>(DEFAULT_TAXPAYER_PROFILE);
  const [records, setRecords] = useState<MonthlySalesPurchaseRecord[]>([]);

  // Raw EFRIS line items from uploads (pre-populated with sample items for instant audit preview)
  const [efrisLineItems, setEfrisLineItems] = useState<EfrisRawLineItem[]>(() => generateSampleEfrisLineItems());
  const [benchmarkDb, setBenchmarkDb] = useState<IndustryBenchmarkItem[]>(() => loadIndustryBenchmarkDatabase());

  // Period / Month Selector
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL'); // 'ALL' or '2023-07', '2023-08', etc.
  const [viewMode, setViewMode] = useState<'itemSummary' | 'monthlyGrid' | 'fuzzyComparison'>('itemSummary');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BELOW_COST' | 'ABOVE_COST' | 'FUZZY_MATCHED' | 'PURCHASE_ONLY' | 'UNMATCHED'>('ALL');

  // Quick Match Modal for Unmatched Items
  const [quickMatchTargetItem, setQuickMatchTargetItem] = useState<ItemPriceComparison | null>(null);
  const [isQuickMatchOpen, setIsQuickMatchOpen] = useState(false);
  const [lastMatchedNotice, setLastMatchedNotice] = useState<{ purchase: string; sales: string } | null>(null);

  const handleOpenQuickMatch = (item: ItemPriceComparison) => {
    setQuickMatchTargetItem(item);
    setIsQuickMatchOpen(true);
  };

  // Intelligent Fuzzy Description Matching Settings & Auditor Overrides
  const [fuzzyThreshold, setFuzzyThreshold] = useState<number>(75);
  const [manualPairs, setManualPairs] = useState<Record<string, string>>(() => {
    try {
      const stored = localStorage.getItem('efris_manual_fuzzy_pairs');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });
  const [unlinkedPairs, setUnlinkedPairs] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem('efris_unlinked_pairs');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  // Modals & Detail State
  const [inspectItem, setInspectItem] = useState<ItemPriceComparison | null>(null);
  const [expandedItemNames, setExpandedItemNames] = useState<Set<string>>(new Set());
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isFuzzyModalOpen, setIsFuzzyModalOpen] = useState(false);
  const [uploadInitialMode, setUploadInitialMode] = useState<'purchases' | 'sales' | 'dual' | 'summary'>('purchases');

  // Handlers for Auditor Manual Fuzzy Pair Overrides
  const handleManualPair = (purchaseName: string, salesName: string) => {
    const cleanPurchase = purchaseName.trim();
    const cleanSales = salesName.trim();
    const stdPurchase = standardizeUnits(cleanPurchase.toLowerCase());
    const stdSales = standardizeUnits(cleanSales.toLowerCase());

    setManualPairs(prev => {
      const next = { ...prev };
      // Remove any prior pair that mapped either this purchase or this sale in any direction or format
      Object.keys(next).forEach(k => {
        const v = next[k];
        const kStd = standardizeUnits(k.toLowerCase());
        const vStd = standardizeUnits(v.toLowerCase());
        if (
          k.toLowerCase() === cleanPurchase.toLowerCase() ||
          k.toLowerCase() === cleanSales.toLowerCase() ||
          v.toLowerCase() === cleanSales.toLowerCase() ||
          v.toLowerCase() === cleanPurchase.toLowerCase() ||
          kStd === stdPurchase ||
          kStd === stdSales ||
          vStd === stdSales ||
          vStd === stdPurchase
        ) {
          delete next[k];
        }
      });
      next[cleanPurchase] = cleanSales;
      try { localStorage.setItem('efris_manual_fuzzy_pairs', JSON.stringify(next)); } catch {}
      return next;
    });

    setUnlinkedPairs(prev => {
      const next = new Set(prev);
      // Remove any unlinked record involving either purchase or sale
      Array.from(next).forEach((pair: string) => {
        const [p, s] = pair.split('||');
        const pStd = p ? standardizeUnits(p.toLowerCase()) : '';
        const sStd = s ? standardizeUnits(s.toLowerCase()) : '';
        if (
          p === cleanPurchase || p === cleanSales || pStd === stdPurchase || pStd === stdSales ||
          s === cleanSales || s === cleanPurchase || sStd === stdSales || sStd === stdPurchase
        ) {
          next.delete(pair);
        }
      });
      try { localStorage.setItem('efris_unlinked_pairs', JSON.stringify(Array.from(next))); } catch {}
      return next;
    });

    setLastMatchedNotice({ purchase: cleanPurchase, sales: cleanSales });

    // If viewing unmatched filter, switch to 'ALL' so the user immediately sees the linked item with its cost & profit margin!
    if (statusFilter === 'UNMATCHED') {
      setStatusFilter('ALL');
    }
  };

  const handleUnlinkPair = (purchaseName: string, salesName: string) => {
    const cleanPurchase = (purchaseName || '').trim();
    const cleanSales = (salesName || '').trim();
    const stdPurchase = cleanPurchase ? standardizeUnits(cleanPurchase.toLowerCase()) : '';
    const stdSales = cleanSales ? standardizeUnits(cleanSales.toLowerCase()) : '';

    const pairId = `${cleanPurchase}||${cleanSales}`;
    setUnlinkedPairs(prev => {
      const next = new Set(prev);
      next.add(pairId);
      if (cleanPurchase && cleanSales) {
        next.add(`${cleanSales}||${cleanPurchase}`);
        next.add(`${stdPurchase}||${stdSales}`);
        next.add(`${stdSales}||${stdPurchase}`);
      }
      try { localStorage.setItem('efris_unlinked_pairs', JSON.stringify(Array.from(next))); } catch {}
      return next;
    });

    setManualPairs(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        const v = next[k];
        const kStd = standardizeUnits(k.toLowerCase());
        const vStd = standardizeUnits(v.toLowerCase());
        if (
          (cleanPurchase && (k.toLowerCase() === cleanPurchase.toLowerCase() || kStd === stdPurchase)) ||
          (cleanSales && (v.toLowerCase() === cleanSales.toLowerCase() || vStd === stdSales)) ||
          (cleanPurchase && (v.toLowerCase() === cleanPurchase.toLowerCase() || vStd === stdPurchase)) ||
          (cleanSales && (k.toLowerCase() === cleanSales.toLowerCase() || kStd === stdSales))
        ) {
          delete next[k];
        }
      });
      try { localStorage.setItem('efris_manual_fuzzy_pairs', JSON.stringify(next)); } catch {}
      return next;
    });

    if (lastMatchedNotice && (
      lastMatchedNotice.purchase === cleanPurchase || 
      lastMatchedNotice.sales === cleanSales ||
      lastMatchedNotice.purchase === cleanSales || 
      lastMatchedNotice.sales === cleanPurchase
    )) {
      setLastMatchedNotice(null);
    }
  };

  const handleResetOverrides = () => {
    setManualPairs({});
    setUnlinkedPairs(new Set());
    try {
      localStorage.removeItem('efris_manual_fuzzy_pairs');
      localStorage.removeItem('efris_unlinked_pairs');
    } catch {}
  };

  // Build item price comparisons across all line items using intelligent fuzzy matching
  const allComparisons: ItemPriceComparison[] = useMemo(() => {
    return buildItemPriceComparisons(efrisLineItems, benchmarkDb, {
      fuzzyThreshold,
      manualPairs,
      unlinkedPairs
    });
  }, [efrisLineItems, benchmarkDb, fuzzyThreshold, manualPairs, unlinkedPairs]);

  // Distinct available months in the uploaded dataset
  const availableMonths = useMemo(() => {
    const monthMap = new Map<string, string>();
    efrisLineItems.forEach(item => {
      if (item.yearMonth) {
        monthMap.set(item.yearMonth, item.monthName || item.yearMonth);
      }
    });
    return Array.from(monthMap.entries())
      .map(([ym, name]) => ({ yearMonth: ym, monthName: name }))
      .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
  }, [efrisLineItems]);

  // Toggle item expanded state
  const toggleItemExpanded = (itemName: string) => {
    setExpandedItemNames(prev => {
      const next = new Set(prev);
      if (next.has(itemName)) next.delete(itemName);
      else next.add(itemName);
      return next;
    });
  };

  // Filtered Items based on Selected Month, Status, and Search Query
  const displayedItems = useMemo(() => {
    return allComparisons.filter(c => {
      // 1. Search Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.itemName.toLowerCase().includes(q);
        const matchSeller = c.sellerDescription && c.sellerDescription.toLowerCase().includes(q);
        const matchTaxpayer = c.taxpayerDescription && c.taxpayerDescription.toLowerCase().includes(q);
        const matchCat = c.goodsCategory.toLowerCase().includes(q);
        if (!matchName && !matchSeller && !matchTaxpayer && !matchCat) return false;
      }

      // If filtering by a specific month, check if this item has activity in that month
      if (selectedMonth !== 'ALL') {
        const mData = c.monthlyBreakdown[selectedMonth];
        if (!mData) return false;

        // 2. Status filter for the selected month
        if (statusFilter === 'BELOW_COST') return mData.isSellingBelowCost;
        if (statusFilter === 'ABOVE_COST') return !mData.isSellingBelowCost && mData.purchaseQty > 0 && mData.salesQty > 0;
        if (statusFilter === 'FUZZY_MATCHED') return c.matchType === 'FUZZY' || c.matchType === 'MANUAL';
        if (statusFilter === 'PURCHASE_ONLY') return mData.pricingStatus === 'PURCHASE_ONLY';
        if (statusFilter === 'UNMATCHED') return (c.purchaseCount > 0 && c.salesCount === 0) || (c.purchaseCount === 0 && c.salesCount > 0);

        return true;
      }

      // 2. Status filter for overall summary
      if (statusFilter === 'BELOW_COST') return c.isSellingBelowCost;
      if (statusFilter === 'ABOVE_COST') return !c.isSellingBelowCost && c.purchaseCount > 0 && c.salesCount > 0;
      if (statusFilter === 'FUZZY_MATCHED') return c.matchType === 'FUZZY' || c.matchType === 'MANUAL';
      if (statusFilter === 'PURCHASE_ONLY') return c.pricingStatus === 'PURCHASE_ONLY';
      if (statusFilter === 'UNMATCHED') return (c.purchaseCount > 0 && c.salesCount === 0) || (c.purchaseCount === 0 && c.salesCount > 0);

      return true;
    });
  }, [allComparisons, searchQuery, selectedMonth, statusFilter]);

  // Monthly Grid Rows: When user chooses "Monthly Schedule Grid", flatten items per month
  const monthlyGridRows = useMemo(() => {
    const rows: {
      item: ItemPriceComparison;
      monthData: MonthlyItemPrice;
    }[] = [];

    allComparisons.forEach(c => {
      (Object.values(c.monthlyBreakdown) as MonthlyItemPrice[]).forEach(mData => {
        if (selectedMonth !== 'ALL' && mData.yearMonth !== selectedMonth) return;

        // Search filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = c.itemName.toLowerCase().includes(q);
          const matchCat = c.goodsCategory.toLowerCase().includes(q);
          if (!matchName && !matchCat) return;
        }

        // Status filter
        if (statusFilter === 'BELOW_COST' && !mData.isSellingBelowCost) return;
        if (statusFilter === 'ABOVE_COST' && (mData.isSellingBelowCost || mData.purchaseQty === 0 || mData.salesQty === 0)) return;
        if (statusFilter === 'PURCHASE_ONLY' && mData.pricingStatus !== 'PURCHASE_ONLY') return;

        rows.push({
          item: c,
          monthData: mData
        });
      });
    });

    return rows.sort((a, b) => {
      // Below cost first, then chronological
      if (a.monthData.isSellingBelowCost && !b.monthData.isSellingBelowCost) return -1;
      if (!a.monthData.isSellingBelowCost && b.monthData.isSellingBelowCost) return 1;
      return a.monthData.yearMonth.localeCompare(b.monthData.yearMonth);
    });
  }, [allComparisons, selectedMonth, searchQuery, statusFilter]);

  // KPI Summary Metrics
  const summary = useMemo(() => {
    let totalItems = 0;
    let belowCostCount = 0;
    let totalUnderpricingLoss = 0;
    let aboveCostCount = 0;
    let totalMarkupSum = 0;
    let dualCount = 0;

    if (selectedMonth === 'ALL') {
      totalItems = allComparisons.length;
      allComparisons.forEach(c => {
        if (c.isSellingBelowCost) {
          belowCostCount++;
          totalUnderpricingLoss += c.potentialUnderpricingLoss;
        } else if (c.purchaseCount > 0 && c.salesCount > 0) {
          aboveCostCount++;
          totalMarkupSum += c.marginPercentage;
          dualCount++;
        }
      });
    } else {
      allComparisons.forEach(c => {
        const m = c.monthlyBreakdown[selectedMonth];
        if (m) {
          totalItems++;
          if (m.isSellingBelowCost) {
            belowCostCount++;
            totalUnderpricingLoss += m.potentialUnderpricingLoss;
          } else if (m.purchaseQty > 0 && m.salesQty > 0) {
            aboveCostCount++;
            totalMarkupSum += m.marginPercentage;
            dualCount++;
          }
        }
      });
    }

    const avgMargin = dualCount > 0 ? (totalMarkupSum / dualCount) : 0;

    return {
      totalItems,
      belowCostCount,
      totalUnderpricingLoss,
      aboveCostCount,
      avgMargin
    };
  }, [allComparisons, selectedMonth]);

  // Data source item counts to keep user informed of what is loaded
  const purchaseCount = useMemo(() => 
    efrisLineItems.filter(i => i.type === 'purchase').length, 
    [efrisLineItems]
  );
  const salesCount = useMemo(() => 
    efrisLineItems.filter(i => i.type === 'sale').length, 
    [efrisLineItems]
  );
  const dualMatchCount = useMemo(() => 
    allComparisons.filter(c => c.purchaseCount > 0 && c.salesCount > 0).length,
    [allComparisons]
  );
  const fuzzyMatchCount = useMemo(() => 
    allComparisons.filter(c => c.matchType === 'FUZZY').length,
    [allComparisons]
  );
  const exactMatchCount = useMemo(() => 
    allComparisons.filter(c => c.matchType === 'EXACT').length,
    [allComparisons]
  );
  const unmatchedCount = useMemo(() => 
    allComparisons.filter(c => (c.purchaseCount > 0 && c.salesCount === 0) || (c.purchaseCount === 0 && c.salesCount > 0)).length,
    [allComparisons]
  );

  // Handle uploaded data with defensive merge guarantee
  const handleDataLoadedFromUpload = (
    newRecords: MonthlySalesPurchaseRecord[],
    taxpayerInfo?: Partial<TaxpayerProfile>,
    newLineItems?: EfrisRawLineItem[]
  ) => {
    setRecords(newRecords);
    if (taxpayerInfo) {
      setTaxpayerProfile(prev => ({
        ...prev,
        ...taxpayerInfo
      }));
    }
    if (newLineItems && newLineItems.length > 0) {
      const hasPurchases = newLineItems.some(i => i.type === 'purchase');
      const hasSales = newLineItems.some(i => i.type === 'sale');

      let mergedItems = [...newLineItems];
      // Defensive safeguard: If caller supplied only purchases, preserve existing sales
      if (hasPurchases && !hasSales) {
        const existingSales = efrisLineItems.filter(i => i.type === 'sale');
        if (existingSales.length > 0) {
          mergedItems = [...existingSales, ...newLineItems];
        }
      }
      // Defensive safeguard: If caller supplied only sales, preserve existing purchases
      else if (hasSales && !hasPurchases) {
        const existingPurchases = efrisLineItems.filter(i => i.type === 'purchase');
        if (existingPurchases.length > 0) {
          mergedItems = [...existingPurchases, ...newLineItems];
        }
      }

      setEfrisLineItems(mergedItems);
      const updatedDb = ingestItemsIntoBenchmarkDatabase(mergedItems);
      setBenchmarkDb(updatedDb);
    }
    setSelectedMonth('ALL');
  };

  // Reset to Demo Sample
  const handleLoadSample = () => {
    const sampleItems = generateSampleEfrisLineItems();
    setEfrisLineItems(sampleItems);
    setTaxpayerProfile(DEFAULT_TAXPAYER_PROFILE);
    const updatedDb = ingestItemsIntoBenchmarkDatabase(sampleItems);
    setBenchmarkDb(updatedDb);
    setSelectedMonth('ALL');
  };

  // Clear figures
  const handleClear = () => {
    setEfrisLineItems([]);
    setRecords([]);
    setSelectedMonth('ALL');
  };

  // Export to Excel (.xlsx)
  const handleExportExcel = () => {
    const dataRows = (viewMode === 'monthlyGrid' ? monthlyGridRows : displayedItems).map(row => {
      if ('monthData' in row) {
        const { item, monthData } = row;
        return {
          'Item Name': item.itemName,
          'Category': item.goodsCategory,
          'Month': monthData.monthName,
          'Match Status': item.matchType || 'EXACT',
          'Similarity (%)': item.similarityScore ?? 100,
          'Seller Description (Purchase Invoice)': item.sellerDescription || item.itemName,
          'Taxpayer Description (Sales Invoice)': item.taxpayerDescription || item.itemName,
          'Purchase Unit Price (Cost)': monthData.avgPurchaseUnitPrice,
          'Purchased Quantity': monthData.purchaseQty,
          'Selling Unit Price': monthData.avgSalesUnitPrice,
          'Sold Quantity': monthData.salesQty,
          'Price Difference (Spread)': monthData.priceDifferential,
          'Gross Margin (%)': Number(monthData.marginPercentage.toFixed(2)),
          'Markup (%)': Number(monthData.markupPercentage.toFixed(2)),
          'Status': monthData.isSellingBelowCost ? '🚨 SELLING BELOW COST' : '✅ POSITIVE MARGIN',
          'Underpricing Shortfall (UGX)': monthData.potentialUnderpricingLoss
        };
      } else {
        const item = row as ItemPriceComparison;
        return {
          'Item Name': item.itemName,
          'Category': item.goodsCategory,
          'Match Status': item.matchType || 'EXACT',
          'Similarity (%)': item.similarityScore ?? 100,
          'Seller Description (Purchase Invoice)': item.sellerDescription || item.itemName,
          'Taxpayer Description (Sales Invoice)': item.taxpayerDescription || item.itemName,
          'Purchase Unit Price (Cost)': item.avgPurchaseUnitPrice,
          'Purchased Quantity': item.totalPurchaseQty,
          'Selling Unit Price': item.avgSalesUnitPrice,
          'Sold Quantity': item.totalSalesQty,
          'Price Difference (Spread)': item.priceDifferential,
          'Gross Margin (%)': Number(item.marginPercentage.toFixed(2)),
          'Markup (%)': Number(item.markupPercentage.toFixed(2)),
          'Status': item.isSellingBelowCost ? '🚨 SELLING BELOW COST' : '✅ POSITIVE MARGIN',
          'Underpricing Shortfall (UGX)': item.potentialUnderpricingLoss
        };
      }
    });

    const worksheet = XLSX.utils.json_to_sheet(dataRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Price & Margin Analysis');
    XLSX.writeFile(workbook, `Price_and_Margin_Analysis_${taxpayerProfile.taxpayerTin || 'Taxpayer'}.xlsx`);
  };

  return (
    <div className="space-y-4">

      {/* TOP HEADER & ACTION CONTROLS */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-700" />
              <span>{taxpayerProfile.taxpayerName}</span>
            </h2>
            <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              TIN: {taxpayerProfile.taxpayerTin}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare purchase prices and selling prices per item to determine commercial margins month by month.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => { setUploadInitialMode('purchases'); setIsUploadModalOpen(true); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-emerald-700 hover:bg-emerald-600 transition-colors shadow-2xs cursor-pointer"
            title="Upload EFRIS Purchases CSV / Excel (What the taxpayer was issued)"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Purchases</span>
          </button>

          <button
            onClick={() => { setUploadInitialMode('sales'); setIsUploadModalOpen(true); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-blue-700 hover:bg-blue-600 transition-colors shadow-2xs cursor-pointer"
            title="Upload EFRIS Sales CSV / Excel (What the taxpayer issued)"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Sales</span>
          </button>

          <button
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-colors cursor-pointer"
            title="Load sample demonstration invoices"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Demo Data</span>
          </button>

          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
            title="Clear all invoices"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* DATA SOURCE LIVE STATUS BAR - Guarantees visual confirmation that neither upload disappears */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">Active Data:</span>

          {/* Purchases Pill */}
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${purchaseCount > 0 ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
            <span className="text-slate-600 font-medium">Purchases:</span>
            {purchaseCount > 0 ? (
              <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                {purchaseCount.toLocaleString()} items loaded
              </span>
            ) : (
              <span className="text-slate-400 italic bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                Not uploaded yet
              </span>
            )}
          </div>

          <span className="text-slate-300">|</span>

          {/* Sales Pill */}
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${salesCount > 0 ? 'bg-blue-500' : 'bg-slate-300'}`}></span>
            <span className="text-slate-600 font-medium">Sales:</span>
            {salesCount > 0 ? (
              <span className="font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[11px] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-blue-600" />
                {salesCount.toLocaleString()} items loaded
              </span>
            ) : (
              <span className="text-slate-400 italic bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                Not uploaded yet
              </span>
            )}
          </div>
        </div>

        {/* Readiness Guidance & Fuzzy Matching Trigger */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Fuzzy Matching Button */}
          <button
            onClick={() => setIsFuzzyModalOpen(true)}
            className="px-2.5 py-1 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-[11px] font-bold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Inspect fuzzy matches, adjust similarity sensitivity, or manually pair descriptions"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fuzzy Matcher ({fuzzyMatchCount} matched)</span>
          </button>

          {unmatchedCount > 0 && purchaseCount > 0 && salesCount > 0 && (
            <button
              onClick={() => setStatusFilter('UNMATCHED')}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-bold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Click to view and match unmatched items"
            >
              <Link className="w-3.5 h-3.5 text-amber-600" />
              <span>{unmatchedCount} Unmatched to Link</span>
            </button>
          )}

          {dualMatchCount > 0 ? (
            <span className="font-semibold text-purple-900 bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1.5">
              <span>🎯</span>
              <span>{dualMatchCount.toLocaleString()} items compared ({fuzzyMatchCount} fuzzy, {exactMatchCount} exact)</span>
            </span>
          ) : purchaseCount > 0 && salesCount === 0 ? (
            <span className="font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
              <span>👉</span>
              <span>Upload your Sales file to compare selling prices against purchase costs</span>
            </span>
          ) : salesCount > 0 && purchaseCount === 0 ? (
            <span className="font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
              <span>👉</span>
              <span>Upload your Purchases file to compare purchase costs against selling prices</span>
            </span>
          ) : (
            <span className="text-slate-500 text-[11px]">
              Upload Purchases and Sales above to calculate profit margins and markups
            </span>
          )}
        </div>
      </div>

      {/* MONTH / PERIOD SELECTOR & VIEW MODE SWITCH */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        
        {/* Month Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <label className="font-bold text-slate-700 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>Select Tax Period:</span>
          </label>
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 cursor-pointer"
          >
            <option value="ALL">All Periods (Full Year Summary)</option>
            {availableMonths.map(m => (
              <option key={m.yearMonth} value={m.yearMonth}>
                {m.monthName} ({m.yearMonth})
              </option>
            ))}
          </select>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg flex-wrap">
          <button
            onClick={() => setViewMode('itemSummary')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              viewMode === 'itemSummary' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            By Item (With Monthly Expansion)
          </button>

          <button
            onClick={() => setViewMode('monthlyGrid')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              viewMode === 'monthlyGrid' ? 'bg-white text-blue-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Month-by-Month Schedule Grid</span>
          </button>

          <button
            onClick={() => setViewMode('fuzzyComparison')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              viewMode === 'fuzzyComparison' ? 'bg-white text-purple-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Side-by-side comparison of differing Seller descriptions vs Taxpayer descriptions"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Description Fuzzy Match Comparison ({fuzzyMatchCount})</span>
          </button>
        </div>

      </div>

      {/* 4 CORE SUMMARY METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        
        {/* Total Items */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
            Items Analyzed {selectedMonth !== 'ALL' && `(${selectedMonth})`}
          </span>
          <div className="text-xl font-bold text-slate-900 font-mono mt-0.5">
            {summary.totalItems}
          </div>
          <span className="text-[11px] text-slate-400">Unique goods SKUs</span>
        </div>

        {/* Selling Below Purchase Price (CRITICAL ALERT) */}
        <div className={`p-3.5 rounded-xl border shadow-xs ${
          summary.belowCostCount > 0 
            ? 'bg-rose-50/60 border-rose-300' 
            : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Selling Below Cost
            </span>
            {summary.belowCostCount > 0 && (
              <span className="text-[10px] bg-rose-600 text-white font-bold px-1.5 py-0.2 rounded animate-pulse">
                Loss Alert!
              </span>
            )}
          </div>
          <div className="text-xl font-bold text-rose-700 font-mono mt-0.5">
            {summary.belowCostCount} item(s)
          </div>
          <span className="text-[11px] text-rose-600 font-medium">
            Shortfall: {formatUGX(summary.totalUnderpricingLoss)}
          </span>
        </div>

        {/* Profitable Items */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
            Selling Above Cost
          </span>
          <div className="text-xl font-bold text-emerald-700 font-mono mt-0.5">
            {summary.aboveCostCount} item(s)
          </div>
          <span className="text-[11px] text-slate-500">Positive trading margin</span>
        </div>

        {/* Average Margin % */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
            Average Gross Margin
          </span>
          <div className={`text-xl font-bold font-mono mt-0.5 ${
            summary.avgMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'
          }`}>
            {summary.avgMargin > 0 ? `+${summary.avgMargin.toFixed(1)}%` : `${summary.avgMargin.toFixed(1)}%`}
          </div>
          <span className="text-[11px] text-slate-400">(Price Spread / Selling Price)</span>
        </div>

      </div>

      {/* BELOW COST ALERT BANNER */}
      {summary.belowCostCount > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-950">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <strong className="font-bold text-rose-900">
              Underpricing Audit Detection: {summary.belowCostCount} item(s) are being sold below the purchase cost.
            </strong>
            <p className="text-slate-700">
              Selling goods below purchase price suggests unrecorded cash sales or revenue suppression. Total underpricing shortfall across quantities sold: <strong>{formatUGX(summary.totalUnderpricingLoss)}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* FILTER & SEARCH TOOLBAR */}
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

        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              statusFilter === 'ALL' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({allComparisons.length})
          </button>

          <button
            onClick={() => setStatusFilter('BELOW_COST')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              statusFilter === 'BELOW_COST' ? 'bg-rose-600 text-white shadow-2xs' : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Below Cost ({summary.belowCostCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('ABOVE_COST')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              statusFilter === 'ABOVE_COST' ? 'bg-emerald-700 text-white shadow-2xs' : 'text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            Above Cost ({summary.aboveCostCount})
          </button>

          <button
            onClick={() => setStatusFilter('FUZZY_MATCHED')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              statusFilter === 'FUZZY_MATCHED' ? 'bg-purple-700 text-white shadow-2xs' : 'text-purple-700 hover:bg-purple-50'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Fuzzy Matched ({fuzzyMatchCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter('PURCHASE_ONLY')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              statusFilter === 'PURCHASE_ONLY' ? 'bg-slate-700 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            In Stock Only
          </button>

          <button
            onClick={() => setStatusFilter('UNMATCHED')}
            className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              statusFilter === 'UNMATCHED' ? 'bg-amber-600 text-white shadow-2xs' : 'text-amber-800 hover:bg-amber-50'
            }`}
            title="Filter items that only have purchases or only have sales"
          >
            <Link className="w-3 h-3" />
            <span>Unmatched ({unmatchedCount})</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="ml-auto px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded-md font-semibold transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
            title="Download Excel spreadsheet of item prices and margins"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* MATCH CONFIRMATION SUCCESS NOTIFICATION */}
      {lastMatchedNotice && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950 animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <span className="font-bold text-emerald-900 block">
                Item Successfully Matched & Costed!
              </span>
              <span className="text-emerald-800">
                Linked purchase <strong>"{lastMatchedNotice.purchase}"</strong> to sales item <strong>"{lastMatchedNotice.sales}"</strong>. Costing and profit margins are updated.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {statusFilter === 'UNMATCHED' && (
              <button
                onClick={() => setStatusFilter('ALL')}
                className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition-colors cursor-pointer text-[11px]"
              >
                View in All Items
              </button>
            )}
            <button
              onClick={() => handleUnlinkPair(lastMatchedNotice.purchase, lastMatchedNotice.sales)}
              className="text-[11px] font-semibold text-emerald-900 hover:text-rose-700 underline cursor-pointer"
            >
              Undo Link
            </button>
            <button
              onClick={() => setLastMatchedNotice(null)}
              className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
              title="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* UNMATCHED ITEMS RECONCILIATION HELPER BANNER */}
      {statusFilter === 'UNMATCHED' && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 animate-in fade-in duration-150">
          <div className="flex items-start sm:items-center gap-2.5">
            <Link className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <strong className="text-amber-900 block font-bold">Manual Item Matching Assistant:</strong>
              <span className="text-amber-800">
                These {unmatchedCount} items currently only have a purchase or sales record. Click <strong>"Match to Sales Item"</strong> or <strong>"Match to Cost"</strong> on any row to link them to the item you know they relate to.
              </span>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('ALL')}
            className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer"
          >
            Show All Items
          </button>
        </div>
      )}

      {/* MAIN PRICE & MARGIN COMPARISON TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        
        {/* VIEW 1: ITEM SUMMARY VIEW (WITH EXPANDABLE MONTHLY BREAKDOWN) */}
        {viewMode === 'itemSummary' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Item Name & Category</th>
                  <th className="py-2.5 px-3 text-right bg-emerald-50/40 text-emerald-950 font-bold">Purchase Unit Price (Cost)</th>
                  <th className="py-2.5 px-2.5 text-right text-slate-500">Qty Bought</th>
                  <th className="py-2.5 px-3 text-right bg-blue-50/40 text-blue-950 font-bold">Selling Unit Price</th>
                  <th className="py-2.5 px-2.5 text-right text-slate-500">Qty Sold</th>
                  <th className="py-2.5 px-3 text-right font-bold">Price Spread</th>
                  <th className="py-2.5 px-2.5 text-right font-bold">Margin %</th>
                  <th className="py-2.5 px-2.5 text-right font-bold">Markup %</th>
                  <th className="py-2.5 px-3 text-center">Margin Verdict</th>
                  <th className="py-2.5 px-3 text-center">Monthly Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {displayedItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      {efrisLineItems.length === 0 ? (
                        <div className="space-y-2">
                          <Package className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="font-semibold text-slate-700">No Item Invoices Loaded</p>
                          <p className="text-xs text-slate-500">
                            Upload EFRIS Purchases and Sales files above, or click "Demo Data" to preview price and margin analysis.
                          </p>
                        </div>
                      ) : (
                        'No items match the selected filter.'
                      )}
                    </td>
                  </tr>
                ) : (
                  displayedItems.map((item, idx) => {
                    const isExpanded = expandedItemNames.has(item.itemName);
                    const monthsCount = Object.keys(item.monthlyBreakdown).length;

                    // If a specific month is selected, show that month's numbers
                    const activeData = selectedMonth !== 'ALL' && item.monthlyBreakdown[selectedMonth]
                      ? item.monthlyBreakdown[selectedMonth]
                      : null;

                    const pCost = activeData ? activeData.avgPurchaseUnitPrice : item.avgPurchaseUnitPrice;
                    const pQty = activeData ? activeData.purchaseQty : item.totalPurchaseQty;
                    const sPrice = activeData ? activeData.avgSalesUnitPrice : item.avgSalesUnitPrice;
                    const sQty = activeData ? activeData.salesQty : item.totalSalesQty;
                    const spread = activeData ? activeData.priceDifferential : item.priceDifferential;
                    const margin = activeData ? activeData.marginPercentage : item.marginPercentage;
                    const markup = activeData ? activeData.markupPercentage : item.markupPercentage;
                    const isBelow = activeData ? activeData.isSellingBelowCost : item.isSellingBelowCost;

                    return (
                      <React.Fragment key={idx}>
                        <tr className={`hover:bg-slate-50 transition-colors ${
                          isBelow ? 'bg-rose-50/40 font-medium' : ''
                        }`}>
                          
                          {/* Item Name */}
                          <td className="py-2.5 px-3 max-w-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {isBelow && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                              <strong className="text-slate-900 truncate" title={item.itemName}>{item.itemName}</strong>
                              
                              {/* Fuzzy / Manual Match Indicator Badge */}
                              {item.matchType === 'FUZZY' && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setIsFuzzyModalOpen(true); }}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 cursor-pointer hover:bg-purple-200 transition-colors"
                                  title={`Fuzzy matched with ${item.similarityScore}% similarity. Click to inspect description breakdown.`}
                                >
                                  <Sparkles className="w-2.5 h-2.5 text-purple-600" />
                                  <span>{item.similarityScore}% Match</span>
                                </button>
                              )}
                              {item.matchType === 'MANUAL' && (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setIsFuzzyModalOpen(true); }}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 cursor-pointer hover:bg-purple-200 transition-colors"
                                    title="User manual match override. Click to inspect details."
                                  >
                                    <Link className="w-2.5 h-2.5 text-purple-600" />
                                    <span>Manual</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleUnlinkPair(item.sellerDescription || item.itemName, item.taxpayerDescription || item.itemName);
                                    }}
                                    className="p-0.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Unlink this pair"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Dual Description Cross-Reference (Seller vs Taxpayer descriptions) */}
                            {item.sellerDescription && item.taxpayerDescription && item.sellerDescription.toLowerCase() !== item.taxpayerDescription.toLowerCase() ? (
                              <div className="mt-1 text-[10px] bg-slate-50 p-1.5 rounded border border-slate-200 space-y-0.5">
                                <div className="truncate text-emerald-800" title={item.sellerDescription}>
                                  <span className="font-semibold text-slate-500">Seller:</span> {item.sellerDescription}
                                </div>
                                <div className="truncate text-blue-800" title={item.taxpayerDescription}>
                                  <span className="font-semibold text-slate-500">Sales:</span> {item.taxpayerDescription}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 block">{item.goodsCategory}</span>
                            )}
                          </td>

                          {/* Purchase Price */}
                          <td className="py-2.5 px-3 text-right font-mono text-emerald-950 font-bold bg-emerald-50/20">
                            {pCost > 0 ? formatUGX(pCost) : '—'}
                          </td>

                          {/* Qty Bought */}
                          <td className="py-2.5 px-2.5 text-right font-mono text-slate-500">
                            {pQty > 0 ? pQty.toLocaleString() : '—'}
                          </td>

                          {/* Selling Price */}
                          <td className={`py-2.5 px-3 text-right font-mono font-bold bg-blue-50/20 ${
                            isBelow ? 'text-rose-700' : 'text-blue-950'
                          }`}>
                            {sPrice > 0 ? formatUGX(sPrice) : '—'}
                          </td>

                          {/* Qty Sold */}
                          <td className="py-2.5 px-2.5 text-right font-mono text-slate-500">
                            {sQty > 0 ? sQty.toLocaleString() : '—'}
                          </td>

                          {/* Price Spread */}
                          <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : spread > 0 ? 'text-emerald-700' : 'text-slate-500'
                          }`}>
                            {pCost > 0 && sPrice > 0 ? (
                              `${spread >= 0 ? '+' : ''}${formatUGX(spread)}`
                            ) : '—'}
                          </td>

                          {/* Margin % */}
                          <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : margin > 0 ? 'text-emerald-700' : 'text-slate-500'
                          }`}>
                            {pCost > 0 && sPrice > 0 ? (
                              `${margin >= 0 ? '+' : ''}${margin.toFixed(1)}%`
                            ) : '—'}
                          </td>

                          {/* Markup % */}
                          <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : markup > 0 ? 'text-slate-700' : 'text-slate-500'
                          }`}>
                            {pCost > 0 && sPrice > 0 ? (
                              `${markup >= 0 ? '+' : ''}${markup.toFixed(1)}%`
                            ) : '—'}
                          </td>

                          {/* Margin Verdict */}
                          <td className="py-2.5 px-3 text-center">
                            {isBelow ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                🚨 BELOW COST ({margin.toFixed(1)}%)
                              </span>
                            ) : pCost > 0 && sPrice > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                ✅ +{margin.toFixed(1)}% Margin
                              </span>
                            ) : pCost > 0 ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-[10px] text-slate-500 font-medium">In Stock (Unsold)</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenQuickMatch(item)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 transition-colors cursor-pointer shadow-2xs"
                                  title="Match this purchased item to a sales item you know it relates to"
                                >
                                  <Link className="w-2.5 h-2.5 text-purple-600" />
                                  <span>Match to Sales Item</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-[10px] text-slate-500 font-medium">Sold (Uncosted)</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenQuickMatch(item)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 transition-colors cursor-pointer shadow-2xs"
                                  title="Match this sales item to its purchase invoice cost"
                                >
                                  <Link className="w-2.5 h-2.5 text-blue-600" />
                                  <span>Match to Cost</span>
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Expand Monthly History */}
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => toggleItemExpanded(item.itemName)}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="Toggle month-by-month purchase and selling price evolution"
                            >
                              <span>{monthsCount} Month(s)</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          </td>

                        </tr>

                        {/* EXPANDED MONTH-BY-MONTH ROWS SPECIFIC TO THIS ITEM */}
                        {isExpanded && (
                          <tr className="bg-slate-50/70 border-b border-slate-200">
                            <td colSpan={10} className="p-3 pl-8">
                              <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs">
                                <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-200 font-bold text-slate-700 text-[11px] flex items-center justify-between">
                                  <span>Month-by-Month Price & Margin Breakdown for: {item.itemName}</span>
                                  <span className="text-slate-500 font-normal">Evolution across tax periods</span>
                                </div>
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                    <tr>
                                      <th className="py-1.5 px-3">Tax Period / Month</th>
                                      <th className="py-1.5 px-3 text-right text-emerald-950 font-bold">Purchase Unit Price</th>
                                      <th className="py-1.5 px-2.5 text-right text-slate-500">Purchased Qty</th>
                                      <th className="py-1.5 px-3 text-right text-blue-950 font-bold">Selling Unit Price</th>
                                      <th className="py-1.5 px-2.5 text-right text-slate-500">Sold Qty</th>
                                      <th className="py-1.5 px-3 text-right font-bold">Difference</th>
                                      <th className="py-1.5 px-2.5 text-right font-bold">Margin %</th>
                                      <th className="py-1.5 px-2.5 text-right font-bold">Markup %</th>
                                      <th className="py-1.5 px-3 text-center">Status</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {(Object.values(item.monthlyBreakdown) as MonthlyItemPrice[]).map((m, mIdx) => (
                                      <tr key={mIdx} className={`hover:bg-slate-50 ${
                                        m.isSellingBelowCost ? 'bg-rose-50/50' : ''
                                      }`}>
                                        <td className="py-1.5 px-3 font-semibold text-slate-800">{m.monthName} ({m.yearMonth})</td>
                                        <td className="py-1.5 px-3 text-right font-mono text-emerald-950">
                                          {m.avgPurchaseUnitPrice > 0 ? formatUGX(m.avgPurchaseUnitPrice) : '—'}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-500">
                                          {m.purchaseQty > 0 ? m.purchaseQty.toLocaleString() : '—'}
                                        </td>
                                        <td className={`py-1.5 px-3 text-right font-mono font-bold ${
                                          m.isSellingBelowCost ? 'text-rose-700' : 'text-blue-950'
                                        }`}>
                                          {m.avgSalesUnitPrice > 0 ? formatUGX(m.avgSalesUnitPrice) : '—'}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right font-mono text-slate-500">
                                          {m.salesQty > 0 ? m.salesQty.toLocaleString() : '—'}
                                        </td>
                                        <td className={`py-1.5 px-3 text-right font-mono font-bold ${
                                          m.isSellingBelowCost ? 'text-rose-700' : m.priceDifferential > 0 ? 'text-emerald-700' : 'text-slate-500'
                                        }`}>
                                          {m.avgPurchaseUnitPrice > 0 && m.avgSalesUnitPrice > 0 ? (
                                            `${m.priceDifferential >= 0 ? '+' : ''}${formatUGX(m.priceDifferential)}`
                                          ) : '—'}
                                        </td>
                                        <td className={`py-1.5 px-2.5 text-right font-mono font-bold ${
                                          m.isSellingBelowCost ? 'text-rose-700' : m.marginPercentage > 0 ? 'text-emerald-700' : 'text-slate-500'
                                        }`}>
                                          {m.avgPurchaseUnitPrice > 0 && m.avgSalesUnitPrice > 0 ? (
                                            `${m.marginPercentage >= 0 ? '+' : ''}${m.marginPercentage.toFixed(1)}%`
                                          ) : '—'}
                                        </td>
                                        <td className={`py-1.5 px-2.5 text-right font-mono font-bold ${
                                          m.isSellingBelowCost ? 'text-rose-700' : m.markupPercentage > 0 ? 'text-slate-700' : 'text-slate-500'
                                        }`}>
                                          {m.avgPurchaseUnitPrice > 0 && m.avgSalesUnitPrice > 0 ? (
                                            `${m.markupPercentage >= 0 ? '+' : ''}${m.markupPercentage.toFixed(1)}%`
                                          ) : '—'}
                                        </td>
                                        <td className="py-1.5 px-3 text-center">
                                          {m.isSellingBelowCost ? (
                                            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                              Below Cost
                                            </span>
                                          ) : m.avgPurchaseUnitPrice > 0 && m.avgSalesUnitPrice > 0 ? (
                                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                              +{m.marginPercentage.toFixed(1)}%
                                            </span>
                                          ) : m.avgPurchaseUnitPrice > 0 ? (
                                            <span className="text-[10px] text-slate-500">In Stock</span>
                                          ) : (
                                            <span className="text-[10px] text-slate-500">Sold</span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : viewMode === 'monthlyGrid' ? (
          /* VIEW 2: MONTH-BY-MONTH FLATTENED GRID */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Tax Period</th>
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3 text-right bg-emerald-50/40 text-emerald-950 font-bold">Purchase Price (Cost)</th>
                  <th className="py-2.5 px-2.5 text-right text-slate-500">Qty Bought</th>
                  <th className="py-2.5 px-3 text-right bg-blue-50/40 text-blue-950 font-bold">Selling Price</th>
                  <th className="py-2.5 px-2.5 text-right text-slate-500">Qty Sold</th>
                  <th className="py-2.5 px-3 text-right font-bold">Difference</th>
                  <th className="py-2.5 px-2.5 text-right font-bold">Margin %</th>
                  <th className="py-2.5 px-2.5 text-right font-bold">Markup %</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {monthlyGridRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      No monthly records match the filter.
                    </td>
                  </tr>
                ) : (
                  monthlyGridRows.map((row, idx) => {
                    const { item, monthData } = row;
                    const isBelow = monthData.isSellingBelowCost;

                    return (
                      <tr key={idx} className={`hover:bg-slate-50 transition-colors ${
                        isBelow ? 'bg-rose-50/40 font-medium' : ''
                      }`}>
                        
                        {/* Period */}
                        <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {monthData.monthName}
                        </td>

                        {/* Item Name */}
                        <td className="py-2.5 px-3 max-w-xs">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isBelow && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                            <strong className="text-slate-900 truncate" title={item.itemName}>{item.itemName}</strong>
                            
                            {item.matchType === 'FUZZY' && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setIsFuzzyModalOpen(true); }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 cursor-pointer hover:bg-purple-200 transition-colors"
                                title={`Fuzzy matched (${item.similarityScore}% similarity)`}
                              >
                                <Sparkles className="w-2.5 h-2.5 text-purple-600" />
                                <span>{item.similarityScore}%</span>
                              </button>
                            )}
                          </div>

                          {/* Dual Description Cross-Reference */}
                          {item.sellerDescription && item.taxpayerDescription && item.sellerDescription.toLowerCase() !== item.taxpayerDescription.toLowerCase() ? (
                            <div className="mt-1 text-[10px] bg-slate-50 p-1 rounded border border-slate-200 space-y-0.5">
                              <div className="truncate text-emerald-800" title={item.sellerDescription}>
                                <span className="font-semibold text-slate-500">Seller:</span> {item.sellerDescription}
                              </div>
                              <div className="truncate text-blue-800" title={item.taxpayerDescription}>
                                <span className="font-semibold text-slate-500">Sales:</span> {item.taxpayerDescription}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 block">{item.goodsCategory}</span>
                          )}
                        </td>

                        {/* Purchase Price */}
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-950 font-bold bg-emerald-50/20">
                          {monthData.avgPurchaseUnitPrice > 0 ? formatUGX(monthData.avgPurchaseUnitPrice) : '—'}
                        </td>

                        {/* Qty Bought */}
                        <td className="py-2.5 px-2.5 text-right font-mono text-slate-500">
                          {monthData.purchaseQty > 0 ? monthData.purchaseQty.toLocaleString() : '—'}
                        </td>

                        {/* Selling Price */}
                        <td className={`py-2.5 px-3 text-right font-mono font-bold bg-blue-50/20 ${
                          isBelow ? 'text-rose-700' : 'text-blue-950'
                        }`}>
                          {monthData.avgSalesUnitPrice > 0 ? formatUGX(monthData.avgSalesUnitPrice) : '—'}
                        </td>

                        {/* Qty Sold */}
                        <td className="py-2.5 px-2.5 text-right font-mono text-slate-500">
                          {monthData.salesQty > 0 ? monthData.salesQty.toLocaleString() : '—'}
                        </td>

                        {/* Difference */}
                        <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                          isBelow ? 'text-rose-700' : monthData.priceDifferential > 0 ? 'text-emerald-700' : 'text-slate-500'
                        }`}>
                          {monthData.avgPurchaseUnitPrice > 0 && monthData.avgSalesUnitPrice > 0 ? (
                            `${monthData.priceDifferential >= 0 ? '+' : ''}${formatUGX(monthData.priceDifferential)}`
                          ) : '—'}
                        </td>

                        {/* Margin % */}
                        <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                          isBelow ? 'text-rose-700' : monthData.marginPercentage > 0 ? 'text-emerald-700' : 'text-slate-500'
                        }`}>
                          {monthData.avgPurchaseUnitPrice > 0 && monthData.avgSalesUnitPrice > 0 ? (
                            `${monthData.marginPercentage >= 0 ? '+' : ''}${monthData.marginPercentage.toFixed(1)}%`
                          ) : '—'}
                        </td>

                        {/* Markup % */}
                        <td className={`py-2.5 px-2.5 text-right font-mono font-bold ${
                          isBelow ? 'text-rose-700' : monthData.markupPercentage > 0 ? 'text-slate-700' : 'text-slate-500'
                        }`}>
                          {monthData.avgPurchaseUnitPrice > 0 && monthData.avgSalesUnitPrice > 0 ? (
                            `${monthData.markupPercentage >= 0 ? '+' : ''}${monthData.markupPercentage.toFixed(1)}%`
                          ) : '—'}
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3 text-center">
                          {isBelow ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                              🚨 BELOW COST ({monthData.marginPercentage.toFixed(1)}%)
                            </span>
                          ) : monthData.avgPurchaseUnitPrice > 0 && monthData.avgSalesUnitPrice > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                              ✅ +{monthData.marginPercentage.toFixed(1)}% Margin
                            </span>
                          ) : monthData.avgPurchaseUnitPrice > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleOpenQuickMatch(item)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 transition-colors cursor-pointer shadow-2xs"
                              title="Match this purchased item to a sales item you know it relates to"
                            >
                              <Link className="w-2.5 h-2.5 text-purple-600" />
                              <span>Match Item</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenQuickMatch(item)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 transition-colors cursor-pointer shadow-2xs"
                              title="Match this sales item to its purchase invoice cost"
                            >
                              <Link className="w-2.5 h-2.5 text-blue-600" />
                              <span>Match Item</span>
                            </button>
                          )}
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* VIEW 3: FUZZY DESCRIPTION COMPARISON VIEW */
          <div className="space-y-0">
            {/* Toolbar for Sensitivity & Controls */}
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-purple-700" />
                  <span>Matching Sensitivity:</span>
                </span>

                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
                  {[
                    { label: 'Relaxed (65%)', val: 65, title: 'Catches broader keyword differences' },
                    { label: 'Balanced (75%)', val: 75, title: 'Standard commodity matching threshold' },
                    { label: 'Strict (85%)', val: 85, title: 'Requires high keyword & spec identity' },
                    { label: 'Exact (100%)', val: 100, title: 'Word-for-word identity only' }
                  ].map(opt => (
                    <button
                      key={opt.val}
                      onClick={() => setFuzzyThreshold(opt.val)}
                      title={opt.title}
                      className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                        fuzzyThreshold === opt.val
                          ? 'bg-purple-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <span className="text-[11px] text-slate-500 font-mono">
                  Current: &ge; {fuzzyThreshold}% similarity
                </span>
              </div>

              <div className="flex items-center gap-2">
                {(Object.keys(manualPairs).length > 0 || unlinkedPairs.size > 0) && (
                  <button
                    onClick={handleResetOverrides}
                    className="text-xs text-rose-700 hover:text-rose-800 font-semibold underline cursor-pointer"
                  >
                    Reset Overrides
                  </button>
                )}

                <button
                  onClick={() => setIsFuzzyModalOpen(true)}
                  className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg font-bold text-xs shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Fuzzy Match Assistant & Manual Linker</span>
                </button>
              </div>
            </div>

            {/* Side-by-Side Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 bg-emerald-50/50 text-emerald-950 font-bold border-r border-slate-200">
                      Seller Description (Purchase Invoice)
                    </th>
                    <th className="py-2.5 px-3 text-center bg-purple-50/40 text-purple-950 font-bold border-r border-slate-200">
                      Similarity & Match Tokens
                    </th>
                    <th className="py-2.5 px-3 bg-blue-50/50 text-blue-950 font-bold border-r border-slate-200">
                      Taxpayer Description (Sales Invoice)
                    </th>
                    <th className="py-2.5 px-3 text-right font-bold">Price Spread</th>
                    <th className="py-2.5 px-2.5 text-right font-bold">Margin %</th>
                    <th className="py-2.5 px-2.5 text-right font-bold">Markup %</th>
                    <th className="py-2.5 px-3 text-center">Margin Verdict</th>
                    <th className="py-2.5 px-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {displayedItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        No items match the filter.
                      </td>
                    </tr>
                  ) : (
                    displayedItems.map((item, idx) => {
                      const score = item.similarityScore ?? 100;
                      const isFuzzy = item.matchType === 'FUZZY';
                      const isManual = item.matchType === 'MANUAL';
                      const sellerName = item.sellerDescription || item.itemName;
                      const taxpayerName = item.taxpayerDescription || item.itemName;
                      const isBelow = item.isSellingBelowCost;
                      const hasBoth = item.purchaseCount > 0 && item.salesCount > 0;

                      return (
                        <tr key={idx} className={`hover:bg-slate-50 transition-colors ${
                          isBelow ? 'bg-rose-50/40 font-medium' : ''
                        }`}>

                          {/* 1. Seller Description (Purchase Side) */}
                          <td className="py-3 px-3 max-w-xs border-r border-slate-100 bg-emerald-50/10">
                            {item.purchaseCount > 0 ? (
                              <div className="space-y-1">
                                <strong className="text-slate-900 block leading-snug" title={sellerName}>
                                  {sellerName}
                                </strong>
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>Unit Cost: <strong className="text-emerald-950 font-mono">{formatUGX(item.avgPurchaseUnitPrice)}</strong></span>
                                  <span>Qty: {item.totalPurchaseQty.toLocaleString()}</span>
                                </div>
                                {item.primarySuppliers.length > 0 && (
                                  <div className="text-[10px] text-slate-400 truncate">
                                    Supplier: {item.primarySuppliers.join(', ')}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">— No purchase invoice found (Sold only) —</span>
                            )}
                          </td>

                          {/* 2. Similarity & Matched Tokens */}
                          <td className="py-3 px-3 text-center border-r border-slate-100 bg-purple-50/10">
                            {hasBoth ? (
                              <div className="space-y-1.5 flex flex-col items-center">
                                {isManual ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200">
                                    <Link className="w-2.5 h-2.5 text-purple-600" />
                                    <span>Manual Link</span>
                                  </span>
                                ) : isFuzzy ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                                    <Sparkles className="w-2.5 h-2.5 text-indigo-600" />
                                    <span>{score}% Match</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                                    <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>100% Exact</span>
                                  </span>
                                )}

                                {/* Token tags */}
                                {(item.matchedTokens || []).length > 0 && (
                                  <div className="flex flex-wrap items-center justify-center gap-1 max-w-[180px]">
                                    {(item.matchedTokens || []).slice(0, 3).map((tok, tidx) => (
                                      <span
                                        key={tidx}
                                        className="text-[9px] font-mono bg-purple-50 text-purple-700 px-1 py-0.2 rounded border border-purple-200"
                                      >
                                        {tok}
                                      </span>
                                    ))}
                                    {(item.matchedTokens || []).length > 3 && (
                                      <span className="text-[9px] text-slate-400">
                                        +{(item.matchedTokens || []).length - 3}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Unpaired</span>
                            )}
                          </td>

                          {/* 3. Taxpayer Description (Sales Side) */}
                          <td className="py-3 px-3 max-w-xs border-r border-slate-100 bg-blue-50/10">
                            {item.salesCount > 0 ? (
                              <div className="space-y-1">
                                <strong className="text-slate-900 block leading-snug" title={taxpayerName}>
                                  {taxpayerName}
                                </strong>
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>Selling Price: <strong className="text-blue-950 font-mono">{formatUGX(item.avgSalesUnitPrice)}</strong></span>
                                  <span>Qty: {item.totalSalesQty.toLocaleString()}</span>
                                </div>
                                {item.primaryBuyers.length > 0 && (
                                  <div className="text-[10px] text-slate-400 truncate">
                                    Buyer: {item.primaryBuyers.join(', ')}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">— No sales invoice found (In stock) —</span>
                            )}
                          </td>

                          {/* 4. Price Spread */}
                          <td className={`py-3 px-3 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : item.priceDifferential > 0 ? 'text-emerald-700' : 'text-slate-500'
                          }`}>
                            {hasBoth ? (
                              `${item.priceDifferential >= 0 ? '+' : ''}${formatUGX(item.priceDifferential)}`
                            ) : '—'}
                          </td>

                          {/* 5. Margin % */}
                          <td className={`py-3 px-2.5 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : item.marginPercentage > 0 ? 'text-emerald-700' : 'text-slate-500'
                          }`}>
                            {hasBoth ? (
                              `${item.marginPercentage >= 0 ? '+' : ''}${item.marginPercentage.toFixed(1)}%`
                            ) : '—'}
                          </td>

                          {/* 6. Markup % */}
                          <td className={`py-3 px-2.5 text-right font-mono font-bold ${
                            isBelow ? 'text-rose-700' : item.markupPercentage > 0 ? 'text-slate-700' : 'text-slate-500'
                          }`}>
                            {hasBoth ? (
                              `${item.markupPercentage >= 0 ? '+' : ''}${item.markupPercentage.toFixed(1)}%`
                            ) : '—'}
                          </td>

                          {/* 7. Margin Verdict */}
                          <td className="py-3 px-3 text-center">
                            {isBelow ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                🚨 BELOW COST ({item.marginPercentage.toFixed(1)}%)
                              </span>
                            ) : hasBoth ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                ✅ +{item.marginPercentage.toFixed(1)}% Margin
                              </span>
                            ) : item.purchaseCount > 0 ? (
                              <span className="text-[10px] text-slate-500 font-medium">In Stock (Unsold)</span>
                            ) : (
                              <span className="text-[10px] text-slate-500 font-medium">Sold (Uncosted)</span>
                            )}
                          </td>

                          {/* 8. Action */}
                          <td className="py-3 px-2.5 text-center">
                            {hasBoth ? (
                              (item.matchType === 'FUZZY' || item.matchType === 'MANUAL') && (
                                <button
                                  type="button"
                                  onClick={() => handleUnlinkPair(sellerName, taxpayerName)}
                                  className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 hover:bg-rose-50 px-2 py-0.5 rounded transition-colors flex items-center gap-1 mx-auto cursor-pointer"
                                  title="Unlink this pair if these are different products"
                                >
                                  <Unlink className="w-3 h-3" />
                                  <span>Unlink</span>
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenQuickMatch(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-purple-700 hover:bg-purple-800 text-white shadow-2xs transition-colors cursor-pointer mx-auto"
                                title={`Match this ${item.purchaseCount > 0 ? 'purchase' : 'sales'} item to an item you know it relates to`}
                              >
                                <Link className="w-3 h-3" />
                                <span>Match Item</span>
                              </button>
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
        )}

      </div>

      {/* UPLOAD MODAL */}
      <UploadSalesPurchaseModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onDataLoaded={handleDataLoadedFromUpload}
        existingRecords={records}
        existingLineItems={efrisLineItems}
        initialMode={uploadInitialMode}
      />

      {/* FUZZY MATCH & MANUAL LINK MODAL */}
      <FuzzyMatchModal
        isOpen={isFuzzyModalOpen}
        onClose={() => setIsFuzzyModalOpen(false)}
        comparisons={allComparisons}
        fuzzyThreshold={fuzzyThreshold}
        onThresholdChange={setFuzzyThreshold}
        onManualPair={handleManualPair}
        onUnlinkPair={handleUnlinkPair}
        onResetOverrides={handleResetOverrides}
        hasManualOverrides={Object.keys(manualPairs).length > 0 || unlinkedPairs.size > 0}
      />

      {/* QUICK MATCH MODAL FOR UNMATCHED ITEMS */}
      {isQuickMatchOpen && quickMatchTargetItem && (
        <QuickMatchItemModal
          key={`${quickMatchTargetItem.itemName}-${quickMatchTargetItem.purchaseCount}-${quickMatchTargetItem.salesCount}`}
          isOpen={isQuickMatchOpen}
          onClose={() => {
            setIsQuickMatchOpen(false);
            setQuickMatchTargetItem(null);
          }}
          targetItem={quickMatchTargetItem}
          allComparisons={allComparisons}
          onConfirmMatch={handleManualPair}
        />
      )}

    </div>
  );
};
