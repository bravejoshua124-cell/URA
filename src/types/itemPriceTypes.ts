export interface EfrisRawLineItem {
  id: string;
  type: 'purchase' | 'sale';
  itemName: string;
  goodsCategory: string;
  unitPrice: number; // Unit Value from EFRIS
  quantity: number; // Sales / Purchase Quantity
  netAmount: number; // Net Amount Ugx
  taxAmount: number; // Tax Amount Ugx
  taxCategory: string; // '01' Standard, '02' Zero, '03' Exempt
  fiscalDocNumber: string; // Fisical Document Number
  invoiceCategory: string; // Invoice Category Nm
  date: string;
  yearMonth: string;
  monthName: string;
  buyerTin: string;
  buyerName: string;
  sellerTin: string;
  sellerName: string;
  counterpartyTin: string;
  counterpartyName: string;
}

export type PricingStatus = 
  | 'BELOW_PURCHASE_PRICE' // Selling below purchase price (Red Alert)
  | 'AT_COST' // 0% - 2% markup
  | 'LOW_MARKUP' // 2% - 10% markup
  | 'NORMAL_MARKUP' // 10% - 35% markup
  | 'HIGH_MARKUP' // > 35% markup
  | 'PURCHASE_ONLY' // Purchased but no sales record found
  | 'SALE_ONLY'; // Sold without corresponding EFRIS purchase record

export interface MonthlyItemPrice {
  yearMonth: string;
  monthName: string;
  purchaseQty: number;
  purchaseAmount: number;
  avgPurchaseUnitPrice: number;
  salesQty: number;
  salesAmount: number;
  avgSalesUnitPrice: number;
  priceDifferential: number; // avgSalesUnitPrice - avgPurchaseUnitPrice
  markupPercentage: number; // ((avgSalesUnitPrice - avgPurchaseUnitPrice) / avgPurchaseUnitPrice) * 100
  marginPercentage: number; // ((avgSalesUnitPrice - avgPurchaseUnitPrice) / avgSalesUnitPrice) * 100
  pricingStatus: PricingStatus;
  isSellingBelowCost: boolean;
  potentialUnderpricingLoss: number;
}

export interface ItemPriceComparison {
  itemName: string;
  goodsCategory: string;
  
  // Purchases
  purchaseCount: number;
  totalPurchaseQty: number;
  totalPurchaseAmount: number;
  avgPurchaseUnitPrice: number;
  minPurchaseUnitPrice: number;
  maxPurchaseUnitPrice: number;
  recentPurchaseDate?: string;
  primarySuppliers: string[];

  // Sales
  salesCount: number;
  totalSalesQty: number;
  totalSalesAmount: number;
  avgSalesUnitPrice: number;
  minSalesUnitPrice: number;
  maxSalesUnitPrice: number;
  recentSaleDate?: string;
  primaryBuyers: string[];

  // Comparative Price Intelligence
  priceDifferential: number; // avgSalesUnitPrice - avgPurchaseUnitPrice
  markupPercentage: number; // (priceDifferential / avgPurchaseUnitPrice) * 100
  marginPercentage: number; // (priceDifferential / avgSalesUnitPrice) * 100
  pricingStatus: PricingStatus;
  isSellingBelowCost: boolean;
  potentialUnderpricingLoss: number; // If below cost: (avgPurchaseUnitPrice - avgSalesUnitPrice) * totalSalesQty

  // Industrial Average Benchmark
  industrialAvgUnitPrice: number;
  industrialAvgMarkup: number;
  varianceFromIndustrialAvg: number; // Difference in unit price vs industry average
  variancePercentFromIndustrialAvg: number;
  benchmarkConfidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';

  // Month-by-month breakdown
  monthlyBreakdown: Record<string, MonthlyItemPrice>;

  // Fuzzy Description Matching Intelligence
  matchType?: 'EXACT' | 'FUZZY' | 'MANUAL' | 'UNMATCHED';
  similarityScore?: number; // 0 to 100%
  matchedTokens?: string[];
  specMatch?: boolean | null;
  sellerDescription?: string; // Original description from supplier/purchase invoice
  taxpayerDescription?: string; // Original description from taxpayer/sales invoice
  allSellerDescriptions?: string[];
  allTaxpayerDescriptions?: string[];
  matchExplanation?: string;
}

export interface FuzzyMatchPairReview {
  purchaseKey: string;
  salesKey: string;
  sellerDescription: string;
  taxpayerDescription: string;
  similarityScore: number;
  matchedTokens: string[];
  specMatch: boolean | null;
  purchaseCost: number;
  sellingPrice: number;
  marginPercent: number;
  matchType: 'EXACT' | 'FUZZY' | 'MANUAL';
  explanation: string;
}

export interface IndustryBenchmarkItem {
  itemName: string;
  normalizedKey: string;
  goodsCategory: string;
  benchmarkAvgUnitPrice: number;
  benchmarkMinUnitPrice: number;
  benchmarkMaxUnitPrice: number;
  benchmarkAvgMarkup: number;
  sampleTransactionCount: number;
  lastUpdated: string;
  sourceTaxpayersCount: number;
}
