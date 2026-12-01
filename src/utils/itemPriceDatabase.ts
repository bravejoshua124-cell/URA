import { 
  EfrisRawLineItem, 
  ItemPriceComparison, 
  IndustryBenchmarkItem, 
  PricingStatus,
  MonthlyItemPrice
} from '../types/itemPriceTypes';
import { matchPurchasesAndSales, FuzzyMatchResultItem } from './fuzzyItemMatcher';

const LOCAL_STORAGE_BENCHMARK_KEY = 'ura_item_price_database_v1';

/**
 * Standard Ugandan commercial market baseline benchmarks for reference
 */
export const DEFAULT_UGANDA_INDUSTRY_BENCHMARKS: IndustryBenchmarkItem[] = [
  {
    itemName: 'Cement (Portland Pozzolana 32.5R - 50Kg Bag)',
    normalizedKey: 'cement50kg',
    goodsCategory: 'Building & Construction Materials',
    benchmarkAvgUnitPrice: 38500,
    benchmarkMinUnitPrice: 34000,
    benchmarkMaxUnitPrice: 42000,
    benchmarkAvgMarkup: 12.5,
    sampleTransactionCount: 450,
    lastUpdated: '2026-03-15',
    sourceTaxpayersCount: 18
  },
  {
    itemName: 'Corrugated Iron Sheets (28 Gauge - 3 Metres)',
    normalizedKey: 'ironsheets28g',
    goodsCategory: 'Building & Construction Materials',
    benchmarkAvgUnitPrice: 48000,
    benchmarkMinUnitPrice: 43000,
    benchmarkMaxUnitPrice: 54000,
    benchmarkAvgMarkup: 14.0,
    sampleTransactionCount: 320,
    lastUpdated: '2026-03-20',
    sourceTaxpayersCount: 14
  },
  {
    itemName: 'Industrial Refined Sugar (50Kg Bag)',
    normalizedKey: 'sugar50kg',
    goodsCategory: 'Food Products & Beverages',
    benchmarkAvgUnitPrice: 195000,
    benchmarkMinUnitPrice: 180000,
    benchmarkMaxUnitPrice: 215000,
    benchmarkAvgMarkup: 8.5,
    sampleTransactionCount: 680,
    lastUpdated: '2026-03-10',
    sourceTaxpayersCount: 22
  },
  {
    itemName: 'Refined Edible Cooking Oil (20 Litre Jerrycan)',
    normalizedKey: 'cookingoil20l',
    goodsCategory: 'Food Products & Beverages',
    benchmarkAvgUnitPrice: 118000,
    benchmarkMinUnitPrice: 105000,
    benchmarkMaxUnitPrice: 130000,
    benchmarkAvgMarkup: 9.8,
    sampleTransactionCount: 540,
    lastUpdated: '2026-03-12',
    sourceTaxpayersCount: 19
  },
  {
    itemName: 'Fortified Maize Flour (Grade 1 - 50Kg Bag)',
    normalizedKey: 'maizeflour50kg',
    goodsCategory: 'Food Products & Beverages',
    benchmarkAvgUnitPrice: 110000,
    benchmarkMinUnitPrice: 95000,
    benchmarkMaxUnitPrice: 125000,
    benchmarkAvgMarkup: 11.2,
    sampleTransactionCount: 410,
    lastUpdated: '2026-03-05',
    sourceTaxpayersCount: 15
  },
  {
    itemName: 'Automotive Gas Oil (AGO Diesel - Per Litre Bulk)',
    normalizedKey: 'dieselperlitre',
    goodsCategory: 'Petroleum & Energy',
    benchmarkAvgUnitPrice: 4850,
    benchmarkMinUnitPrice: 4600,
    benchmarkMaxUnitPrice: 5100,
    benchmarkAvgMarkup: 6.2,
    sampleTransactionCount: 890,
    lastUpdated: '2026-03-25',
    sourceTaxpayersCount: 31
  },
  {
    itemName: 'Premium Motor Spirit (PMS Petrol - Per Litre Bulk)',
    normalizedKey: 'petrolperlitre',
    goodsCategory: 'Petroleum & Energy',
    benchmarkAvgUnitPrice: 5350,
    benchmarkMinUnitPrice: 5100,
    benchmarkMaxUnitPrice: 5600,
    benchmarkAvgMarkup: 6.5,
    sampleTransactionCount: 940,
    lastUpdated: '2026-03-25',
    sourceTaxpayersCount: 31
  },
  {
    itemName: 'Commercial Freight Logistics (Per Ton / 100 Km)',
    normalizedKey: 'freightlogistics',
    goodsCategory: 'Transportation & Logistics',
    benchmarkAvgUnitPrice: 145000,
    benchmarkMinUnitPrice: 120000,
    benchmarkMaxUnitPrice: 175000,
    benchmarkAvgMarkup: 22.0,
    sampleTransactionCount: 260,
    lastUpdated: '2026-02-28',
    sourceTaxpayersCount: 11
  },
  {
    itemName: 'Standard Steel Deformed Rebars (12mm x 12m)',
    normalizedKey: 'steelrebars12mm',
    goodsCategory: 'Metals & Metallurgy',
    benchmarkAvgUnitPrice: 42500,
    benchmarkMinUnitPrice: 38000,
    benchmarkMaxUnitPrice: 47000,
    benchmarkAvgMarkup: 15.0,
    sampleTransactionCount: 380,
    lastUpdated: '2026-03-18',
    sourceTaxpayersCount: 16
  },
  {
    itemName: 'Corporate Enterprise Laptop Core i5 / 16GB / 512GB SSD',
    normalizedKey: 'laptopi5',
    goodsCategory: 'IT & Office Equipment',
    benchmarkAvgUnitPrice: 2650000,
    benchmarkMinUnitPrice: 2400000,
    benchmarkMaxUnitPrice: 3100000,
    benchmarkAvgMarkup: 18.5,
    sampleTransactionCount: 175,
    lastUpdated: '2026-03-01',
    sourceTaxpayersCount: 9
  }
];

/**
 * Normalizes text to help match item names (removing special characters, unit suffixes, and lowercasing)
 */
export function normalizeItemKey(name: string): string {
  if (!name) return 'unknown_item';
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Loads the current cumulative industry benchmark database from localStorage
 */
export function loadIndustryBenchmarkDatabase(): IndustryBenchmarkItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_BENCHMARK_KEY);
    if (!raw) {
      saveIndustryBenchmarkDatabase(DEFAULT_UGANDA_INDUSTRY_BENCHMARKS);
      return DEFAULT_UGANDA_INDUSTRY_BENCHMARKS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.error('Error loading industry benchmark database:', err);
  }
  return DEFAULT_UGANDA_INDUSTRY_BENCHMARKS;
}

/**
 * Saves the cumulative benchmark database to localStorage
 */
export function saveIndustryBenchmarkDatabase(items: IndustryBenchmarkItem[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_BENCHMARK_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Error saving industry benchmark database:', err);
  }
}

/**
 * Updates the cumulative benchmark database with newly uploaded line items
 */
export function ingestItemsIntoBenchmarkDatabase(
  newItems: EfrisRawLineItem[]
): IndustryBenchmarkItem[] {
  const currentDb = loadIndustryBenchmarkDatabase();
  const dbMap = new Map<string, IndustryBenchmarkItem>();

  currentDb.forEach(item => {
    dbMap.set(item.normalizedKey, { ...item });
  });

  // Group new items by normalized key
  const newGrouped = new Map<string, {
    itemName: string;
    category: string;
    unitPrices: number[];
  }>();

  newItems.forEach(item => {
    if (!item.itemName || item.unitPrice <= 0) return;
    const key = normalizeItemKey(item.itemName);
    let entry = newGrouped.get(key);
    if (!entry) {
      entry = {
        itemName: item.itemName,
        category: item.goodsCategory || 'Commercial Merchandise',
        unitPrices: []
      };
      newGrouped.set(key, entry);
    }
    entry.unitPrices.push(item.unitPrice);
  });

  const todayStr = new Date().toISOString().split('T')[0];

  newGrouped.forEach((group, key) => {
    const existing = dbMap.get(key);
    const newCount = group.unitPrices.length;
    const newSum = group.unitPrices.reduce((a, b) => a + b, 0);
    const newAvg = Math.round(newSum / newCount);
    const newMin = Math.min(...group.unitPrices);
    const newMax = Math.max(...group.unitPrices);

    if (existing) {
      // Weighted blend with existing historical samples
      const totalCount = existing.sampleTransactionCount + newCount;
      const blendedAvg = Math.round(((existing.benchmarkAvgUnitPrice * existing.sampleTransactionCount) + newSum) / totalCount);
      const blendedMin = Math.min(existing.benchmarkMinUnitPrice, newMin);
      const blendedMax = Math.max(existing.benchmarkMaxUnitPrice, newMax);

      dbMap.set(key, {
        ...existing,
        benchmarkAvgUnitPrice: blendedAvg,
        benchmarkMinUnitPrice: blendedMin,
        benchmarkMaxUnitPrice: blendedMax,
        sampleTransactionCount: totalCount,
        lastUpdated: todayStr,
        sourceTaxpayersCount: existing.sourceTaxpayersCount + 1
      });
    } else {
      // New item added to database
      dbMap.set(key, {
        itemName: group.itemName,
        normalizedKey: key,
        goodsCategory: group.category,
        benchmarkAvgUnitPrice: newAvg,
        benchmarkMinUnitPrice: newMin,
        benchmarkMaxUnitPrice: newMax,
        benchmarkAvgMarkup: 15.0, // Default estimate until dual matched
        sampleTransactionCount: newCount,
        lastUpdated: todayStr,
        sourceTaxpayersCount: 1
      });
    }
  });

  const updatedDb = Array.from(dbMap.values()).sort((a, b) => a.itemName.localeCompare(b.itemName));
  saveIndustryBenchmarkDatabase(updatedDb);
  return updatedDb;
}

/**
 * Compares Purchases and Sales at the Item Level using intelligent fuzzy matching
 * to reconcile differing seller descriptions vs taxpayer descriptions.
 */
export function buildItemPriceComparisons(
  lineItems: EfrisRawLineItem[],
  benchmarkDb?: IndustryBenchmarkItem[],
  options?: {
    fuzzyThreshold?: number; // Defaults to 50% acceptance margin
    manualPairs?: Record<string, string>; // purchaseKey -> salesKey
    unlinkedPairs?: Set<string>; // "purchaseKey||salesKey"
  }
): ItemPriceComparison[] {
  const db = benchmarkDb || loadIndustryBenchmarkDatabase();
  const dbMap = new Map<string, IndustryBenchmarkItem>();
  db.forEach(b => dbMap.set(b.normalizedKey, b));

  // Run the fuzzy matching engine across Purchases (Seller descriptions) and Sales (Taxpayer descriptions)
  const matchedGroups = matchPurchasesAndSales(lineItems, {
    fuzzyThreshold: options?.fuzzyThreshold ?? 50,
    manualPairs: options?.manualPairs,
    unlinkedPairs: options?.unlinkedPairs
  });

  const comparisons: ItemPriceComparison[] = [];

  matchedGroups.forEach(matched => {
    // Calculate Purchase Metrics
    let purchaseCount = matched.purchases.length;
    let totalPurchaseQty = 0;
    let totalPurchaseAmount = 0;
    let minPurchaseUnitPrice = Infinity;
    let maxPurchaseUnitPrice = 0;
    let recentPurchaseDate = '';
    const supplierSet = new Set<string>();

    matched.purchases.forEach(p => {
      const qty = p.quantity > 0 ? p.quantity : 1;
      const unit = p.unitPrice > 0 ? p.unitPrice : (p.netAmount > 0 && qty > 0 ? p.netAmount / qty : 0);
      totalPurchaseQty += qty;
      totalPurchaseAmount += p.netAmount > 0 ? p.netAmount : (unit * qty);
      if (unit > 0 && unit < minPurchaseUnitPrice) minPurchaseUnitPrice = unit;
      if (unit > maxPurchaseUnitPrice) maxPurchaseUnitPrice = unit;
      if (p.date && (!recentPurchaseDate || p.date > recentPurchaseDate)) recentPurchaseDate = p.date;
      if (p.sellerName) supplierSet.add(p.sellerName);
    });

    const avgPurchaseUnitPrice = totalPurchaseQty > 0 
      ? Math.round(totalPurchaseAmount / totalPurchaseQty) 
      : (minPurchaseUnitPrice !== Infinity ? minPurchaseUnitPrice : 0);

    if (minPurchaseUnitPrice === Infinity) minPurchaseUnitPrice = 0;

    // Calculate Sales Metrics
    let salesCount = matched.sales.length;
    let totalSalesQty = 0;
    let totalSalesAmount = 0;
    let minSalesUnitPrice = Infinity;
    let maxSalesUnitPrice = 0;
    let recentSaleDate = '';
    const buyerSet = new Set<string>();

    matched.sales.forEach(s => {
      const qty = s.quantity > 0 ? s.quantity : 1;
      const unit = s.unitPrice > 0 ? s.unitPrice : (s.netAmount > 0 && qty > 0 ? s.netAmount / qty : 0);
      totalSalesQty += qty;
      totalSalesAmount += s.netAmount > 0 ? s.netAmount : (unit * qty);
      if (unit > 0 && unit < minSalesUnitPrice) minSalesUnitPrice = unit;
      if (unit > maxSalesUnitPrice) maxSalesUnitPrice = unit;
      if (s.date && (!recentSaleDate || s.date > recentSaleDate)) recentSaleDate = s.date;
      if (s.buyerName) buyerSet.add(s.buyerName);
    });

    const avgSalesUnitPrice = totalSalesQty > 0 
      ? Math.round(totalSalesAmount / totalSalesQty) 
      : (minSalesUnitPrice !== Infinity ? minSalesUnitPrice : 0);

    if (minSalesUnitPrice === Infinity) minSalesUnitPrice = 0;

    // Price Differential & Markup
    const priceDifferential = avgSalesUnitPrice - avgPurchaseUnitPrice;
    let markupPercentage = 0;
    let marginPercentage = 0;

    if (avgPurchaseUnitPrice > 0) {
      markupPercentage = ((avgSalesUnitPrice - avgPurchaseUnitPrice) / avgPurchaseUnitPrice) * 100;
    }
    if (avgSalesUnitPrice > 0) {
      marginPercentage = ((avgSalesUnitPrice - avgPurchaseUnitPrice) / avgSalesUnitPrice) * 100;
    }

    // Determine Pricing Status
    let pricingStatus: PricingStatus = 'PURCHASE_ONLY';
    let isSellingBelowCost = false;
    let potentialUnderpricingLoss = 0;

    if (purchaseCount > 0 && salesCount > 0) {
      if (avgSalesUnitPrice < avgPurchaseUnitPrice) {
        pricingStatus = 'BELOW_PURCHASE_PRICE';
        isSellingBelowCost = true;
        potentialUnderpricingLoss = (avgPurchaseUnitPrice - avgSalesUnitPrice) * totalSalesQty;
      } else if (markupPercentage <= 2.0) {
        pricingStatus = 'AT_COST';
      } else if (markupPercentage <= 10.0) {
        pricingStatus = 'LOW_MARKUP';
      } else if (markupPercentage <= 35.0) {
        pricingStatus = 'NORMAL_MARKUP';
      } else {
        pricingStatus = 'HIGH_MARKUP';
      }
    } else if (purchaseCount > 0) {
      pricingStatus = 'PURCHASE_ONLY';
    } else if (salesCount > 0) {
      pricingStatus = 'SALE_ONLY';
    }

    // Industry Benchmark Comparison
    const key = normalizeItemKey(matched.canonicalName);
    const benchmark = dbMap.get(key) || findFuzzyBenchmark(matched.canonicalName, db);
    const industrialAvgUnitPrice = benchmark ? benchmark.benchmarkAvgUnitPrice : (avgPurchaseUnitPrice || avgSalesUnitPrice);
    const industrialAvgMarkup = benchmark ? benchmark.benchmarkAvgMarkup : 15.0;

    const referencePrice = avgSalesUnitPrice > 0 ? avgSalesUnitPrice : avgPurchaseUnitPrice;
    const varianceFromIndustrialAvg = referencePrice - industrialAvgUnitPrice;
    const variancePercentFromIndustrialAvg = industrialAvgUnitPrice > 0 
      ? (varianceFromIndustrialAvg / industrialAvgUnitPrice) * 100 
      : 0;

    const benchmarkConfidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA' = benchmark 
      ? (benchmark.sampleTransactionCount > 200 ? 'HIGH' : benchmark.sampleTransactionCount > 50 ? 'MEDIUM' : 'LOW')
      : 'INSUFFICIENT_DATA';

    // Calculate Month-by-Month Breakdown
    const monthlyBreakdown: Record<string, MonthlyItemPrice> = {};
    const allMonths = new Set<string>();
    matched.purchases.forEach(p => p.yearMonth && allMonths.add(p.yearMonth));
    matched.sales.forEach(s => s.yearMonth && allMonths.add(s.yearMonth));

    allMonths.forEach(ym => {
      const mPurchases = matched.purchases.filter(p => p.yearMonth === ym);
      const mSales = matched.sales.filter(s => s.yearMonth === ym);

      let mPurchaseQty = 0;
      let mPurchaseAmount = 0;
      mPurchases.forEach(p => {
        const qty = p.quantity > 0 ? p.quantity : 1;
        const unit = p.unitPrice > 0 ? p.unitPrice : (p.netAmount > 0 ? p.netAmount / qty : 0);
        mPurchaseQty += qty;
        mPurchaseAmount += p.netAmount > 0 ? p.netAmount : unit * qty;
      });
      const mAvgPurchase = mPurchaseQty > 0 ? Math.round(mPurchaseAmount / mPurchaseQty) : 0;

      let mSalesQty = 0;
      let mSalesAmount = 0;
      mSales.forEach(s => {
        const qty = s.quantity > 0 ? s.quantity : 1;
        const unit = s.unitPrice > 0 ? s.unitPrice : (s.netAmount > 0 ? s.netAmount / qty : 0);
        mSalesQty += qty;
        mSalesAmount += s.netAmount > 0 ? s.netAmount : unit * qty;
      });
      const mAvgSales = mSalesQty > 0 ? Math.round(mSalesAmount / mSalesQty) : 0;

      const mDiff = mAvgSales - mAvgPurchase;
      const mMarkup = mAvgPurchase > 0 ? ((mAvgSales - mAvgPurchase) / mAvgPurchase) * 100 : 0;
      const mMargin = mAvgSales > 0 ? ((mAvgSales - mAvgPurchase) / mAvgSales) * 100 : 0;

      let mStatus: PricingStatus = 'PURCHASE_ONLY';
      let mIsBelow = false;
      let mLoss = 0;

      if (mPurchases.length > 0 && mSales.length > 0) {
        if (mAvgSales < mAvgPurchase) {
          mStatus = 'BELOW_PURCHASE_PRICE';
          mIsBelow = true;
          mLoss = (mAvgPurchase - mAvgSales) * mSalesQty;
        } else if (mMarkup <= 2) {
          mStatus = 'AT_COST';
        } else if (mMarkup <= 10) {
          mStatus = 'LOW_MARKUP';
        } else if (mMarkup <= 35) {
          mStatus = 'NORMAL_MARKUP';
        } else {
          mStatus = 'HIGH_MARKUP';
        }
      } else if (mPurchases.length > 0) {
        mStatus = 'PURCHASE_ONLY';
      } else {
        mStatus = 'SALE_ONLY';
      }

      const sample = mPurchases[0] || mSales[0];
      const mName = sample?.monthName || ym;

      monthlyBreakdown[ym] = {
        yearMonth: ym,
        monthName: mName,
        purchaseQty: mPurchaseQty,
        purchaseAmount: mPurchaseAmount,
        avgPurchaseUnitPrice: mAvgPurchase,
        salesQty: mSalesQty,
        salesAmount: mSalesAmount,
        avgSalesUnitPrice: mAvgSales,
        priceDifferential: mDiff,
        markupPercentage: mMarkup,
        marginPercentage: mMargin,
        pricingStatus: mStatus,
        isSellingBelowCost: mIsBelow,
        potentialUnderpricingLoss: mLoss
      };
    });

    comparisons.push({
      itemName: matched.canonicalName,
      goodsCategory: matched.goodsCategory,
      purchaseCount,
      totalPurchaseQty,
      totalPurchaseAmount,
      avgPurchaseUnitPrice,
      minPurchaseUnitPrice,
      maxPurchaseUnitPrice,
      recentPurchaseDate,
      primarySuppliers: Array.from(supplierSet).slice(0, 3),

      salesCount,
      totalSalesQty,
      totalSalesAmount,
      avgSalesUnitPrice,
      minSalesUnitPrice,
      maxSalesUnitPrice,
      recentSaleDate,
      primaryBuyers: Array.from(buyerSet).slice(0, 3),

      priceDifferential,
      markupPercentage,
      marginPercentage,
      pricingStatus,
      isSellingBelowCost,
      potentialUnderpricingLoss,

      industrialAvgUnitPrice,
      industrialAvgMarkup,
      varianceFromIndustrialAvg,
      variancePercentFromIndustrialAvg,
      benchmarkConfidence,
      monthlyBreakdown,

      // Fuzzy description matching details
      matchType: matched.matchType,
      similarityScore: matched.similarityScore,
      matchedTokens: matched.matchedTokens,
      specMatch: matched.specMatch,
      sellerDescription: matched.sellerDescription,
      taxpayerDescription: matched.taxpayerDescription,
      allSellerDescriptions: matched.allSellerDescriptions,
      allTaxpayerDescriptions: matched.allTaxpayerDescriptions,
      matchExplanation: matched.explanation
    });
  });

  // Sort: Below purchase price first (critical risk), then by total transaction volume
  return comparisons.sort((a, b) => {
    if (a.isSellingBelowCost && !b.isSellingBelowCost) return -1;
    if (!a.isSellingBelowCost && b.isSellingBelowCost) return 1;
    return (b.totalSalesAmount + b.totalPurchaseAmount) - (a.totalSalesAmount + a.totalPurchaseAmount);
  });
}

/**
 * Fuzzy search to match an item name against known benchmark items
 */
function findFuzzyBenchmark(
  itemName: string, 
  db: IndustryBenchmarkItem[]
): IndustryBenchmarkItem | undefined {
  const clean = itemName.toLowerCase();
  return db.find(b => {
    const bKey = b.normalizedKey;
    const bName = b.itemName.toLowerCase();
    return clean.includes(bKey) || bName.includes(clean) || clean.split(' ').some(word => word.length > 3 && bName.includes(word));
  });
}

/**
 * Sample line items generator for demonstration and testing of item price analysis.
 * Incorporates real-world differences between Seller invoice descriptions and Taxpayer sales descriptions
 * to demonstrate automatic fuzzy matching.
 */
export function generateSampleEfrisLineItems(): EfrisRawLineItem[] {
  const items: EfrisRawLineItem[] = [];

  const catalog = [
    { 
      sellerDesc: 'Lugazi sugar 20*1 kg', 
      taxpayerDesc: 'Lugazi Bag 1*20',
      cat: 'Food Products', 
      pCost: 82000, 
      sPrice: 94000, 
      pQty: 2400, 
      sQty: 2350 
    },
    { 
      sellerDesc: 'TORORO POZZOLANA CEMENT CEM II 32.5R (50KG BAG)', 
      taxpayerDesc: 'Tororo Pozzolana Cement 50kg',
      cat: 'Building Materials', 
      pCost: 38000, 
      sPrice: 42500, 
      pQty: 4000, 
      sQty: 3800 
    },
    { 
      sellerDesc: 'Corrugated Galvanised Iron Roofing Sheets (28 Gauge x 3m)', 
      taxpayerDesc: 'Iron Sheets 28G 3m',
      cat: 'Building Materials', 
      pCost: 47500, 
      sPrice: 53000, 
      pQty: 2500, 
      sQty: 2400 
    },
    // INTENTIONAL UNDERPRICING / BELOW COST SALE CASE FOR AUDIT DEMO:
    { 
      sellerDesc: 'Kakira Refined White Sugar (50Kg Bag - Grade 1)', 
      taxpayerDesc: 'Refined Sugar 50kg (Kakira)',
      cat: 'Food Products', 
      pCost: 195000, 
      sPrice: 165000, 
      pQty: 1200, 
      sQty: 1100 
    }, // SELLING BELOW PURCHASE PRICE (-15.4% Margin!)
    { 
      sellerDesc: 'Fortune Pure Vegetable Cooking Oil (20 Litre Jerrycan)', 
      taxpayerDesc: 'Fortune Cooking Oil 20L Jerry Can',
      cat: 'Food Products', 
      pCost: 115000, 
      sPrice: 128000, 
      pQty: 1500, 
      sQty: 1450 
    },
    // ANOTHER BELOW COST CASE:
    { 
      sellerDesc: 'High-Tensile Deformed Steel Rebars (12mm x 12m B500B)', 
      taxpayerDesc: 'Steel Deformed Bars 12mm',
      cat: 'Metals & Metallurgy', 
      pCost: 44000, 
      sPrice: 39000, 
      pQty: 3000, 
      sQty: 2800 
    }, // SELLING BELOW PURCHASE PRICE (-11.4%)
    { 
      sellerDesc: 'Automotive Gas Oil (AGO Diesel Fuel - Bulk Litres)', 
      taxpayerDesc: 'AGO Diesel Fuel (Litres)',
      cat: 'Petroleum & Energy', 
      pCost: 4700, 
      sPrice: 5050, 
      pQty: 25000, 
      sQty: 24500 
    },
    { 
      sellerDesc: 'Commercial Heavy Freight Transport (Per Ton/100Km)', 
      taxpayerDesc: 'Road Freight Transport (Per Ton/100Km)',
      cat: 'Transportation', 
      pCost: 120000, 
      sPrice: 155000, 
      pQty: 450, 
      sQty: 450 
    }
  ];

  catalog.forEach((catItem, idx) => {
    // Generate 3 purchase invoices across months (using Seller's description)
    for (let m = 1; m <= 3; m++) {
      const monthStr = m === 1 ? '2023-07' : m === 2 ? '2023-08' : '2023-09';
      const mName = m === 1 ? 'July 2023' : m === 2 ? 'August 2023' : 'September 2023';
      const pQty = Math.round(catItem.pQty / 3);
      const pNet = pQty * catItem.pCost;
      const pTax = Math.round(pNet * 0.18);

      items.push({
        id: `sample-pur-${idx}-${m}`,
        type: 'purchase',
        itemName: catItem.sellerDesc,
        goodsCategory: catItem.cat,
        unitPrice: catItem.pCost,
        quantity: pQty,
        netAmount: pNet,
        taxAmount: pTax,
        taxCategory: '01',
        fiscalDocNumber: `FD-IN-${1000 + idx * 10 + m}`,
        invoiceCategory: 'Normal Invoice',
        date: `${monthStr}-12`,
        yearMonth: monthStr,
        monthName: mName,
        buyerTin: '1000998877',
        buyerName: 'Victoria Agro-Industrial Ltd',
        sellerTin: `100200${10 + idx}`,
        sellerName: `Industrial Supplier ${idx + 1} Ltd`,
        counterpartyTin: `100200${10 + idx}`,
        counterpartyName: `Industrial Supplier ${idx + 1} Ltd`
      });

      // Generate sales invoices (using Taxpayer's description)
      const sQty = Math.round(catItem.sQty / 3);
      const sNet = sQty * catItem.sPrice;
      const sTax = Math.round(sNet * 0.18);

      items.push({
        id: `sample-sal-${idx}-${m}`,
        type: 'sale',
        itemName: catItem.taxpayerDesc,
        goodsCategory: catItem.cat,
        unitPrice: catItem.sPrice,
        quantity: sQty,
        netAmount: sNet,
        taxAmount: sTax,
        taxCategory: '01',
        fiscalDocNumber: `FD-OUT-${5000 + idx * 10 + m}`,
        invoiceCategory: 'Normal Invoice',
        date: `${monthStr}-22`,
        yearMonth: monthStr,
        monthName: mName,
        buyerTin: `100900${20 + idx}`,
        buyerName: `Commercial Distributor ${idx + 1} Ltd`,
        sellerTin: '1000998877',
        sellerName: 'Victoria Agro-Industrial Ltd',
        counterpartyTin: `100900${20 + idx}`,
        counterpartyName: `Commercial Distributor ${idx + 1} Ltd`
      });
    }
  });

  // REALISTIC UNMATCHED ITEMS FOR INSTANT AUDIT RECONCILIATION DEMO
  // 1. In-Stock Purchased Item with no matching sales yet
  for (let m = 1; m <= 3; m++) {
    const monthStr = m === 1 ? '2023-07' : m === 2 ? '2023-08' : '2023-09';
    const mName = m === 1 ? 'July 2023' : m === 2 ? 'August 2023' : 'September 2023';
    items.push({
      id: `sample-unmatched-pur-${m}`,
      type: 'purchase',
      itemName: 'TOTAL LUBRICANTS HYDRAULIC OIL ISO VG 68 (208L DRUM)',
      goodsCategory: 'Petroleum & Lubricants',
      unitPrice: 1450000,
      quantity: 15,
      netAmount: 15 * 1450000,
      taxAmount: Math.round(15 * 1450000 * 0.18),
      taxCategory: '01',
      fiscalDocNumber: `FD-IN-HYD-${200 + m}`,
      invoiceCategory: 'Normal Invoice',
      date: `${monthStr}-15`,
      yearMonth: monthStr,
      monthName: mName,
      buyerTin: '1000998877',
      buyerName: 'Victoria Agro-Industrial Ltd',
      sellerTin: '1003445566',
      sellerName: 'TotalEnergies Marketing Uganda Ltd',
      counterpartyTin: '1003445566',
      counterpartyName: 'TotalEnergies Marketing Uganda Ltd'
    });
  }

  // 2. Uncosted Sold Item with no supplier purchase invoice found yet
  for (let m = 1; m <= 3; m++) {
    const monthStr = m === 1 ? '2023-07' : m === 2 ? '2023-08' : '2023-09';
    const mName = m === 1 ? 'July 2023' : m === 2 ? 'August 2023' : 'September 2023';
    items.push({
      id: `sample-unmatched-sal-${m}`,
      type: 'sale',
      itemName: 'Hybrid Solar Inverter 5kVA 48V Pure Sine Wave',
      goodsCategory: 'Electrical & Power Equipment',
      unitPrice: 2850000,
      quantity: 8,
      netAmount: 8 * 2850000,
      taxAmount: Math.round(8 * 2850000 * 0.18),
      taxCategory: '01',
      fiscalDocNumber: `FD-OUT-INV-${600 + m}`,
      invoiceCategory: 'Normal Invoice',
      date: `${monthStr}-25`,
      yearMonth: monthStr,
      monthName: mName,
      buyerTin: '1009887766',
      buyerName: 'Kampala Solar Solutions Ltd',
      sellerTin: '1000998877',
      sellerName: 'Victoria Agro-Industrial Ltd',
      counterpartyTin: '1009887766',
      counterpartyName: 'Kampala Solar Solutions Ltd'
    });
  }

  return items;
}
