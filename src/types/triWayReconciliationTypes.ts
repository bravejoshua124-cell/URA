export interface TriWayPeriodRecord {
  id: string;
  yearMonth: string; // "2023-07"
  periodName: string; // "July 2023"

  // 1. Income Tax Return (ITR) Figures (Pro-rated / Declared per Audited Accounts)
  itrSales: number; // Gross Turnover per ITR Form DT-101
  itrPurchases: number; // Cost of Sales / Direct Cost of Inputs per ITR
  itrGrossProfit: number; // itrSales - itrPurchases

  // 2. VAT Return (VAT 10) Figures
  vatGrossSales: number; // Box 50 (Total Sales = Standard + Zero + Exempt)
  vatStandardSales: number;
  vatOutputTax: number;
  vatGrossPurchases: number; // Box 60/65 Total Purchases
  vatInputTaxClaimed: number; // Box 70/80 Claimed Allowable Input Tax
  vatNetPosition: number; // vatOutputTax - vatInputTaxClaimed

  // 3. EFRIS Invoices Figures
  efrisGrossSales: number; // Fiscalized Sales Invoices issued
  efrisOutputTax: number;
  efrisGrossPurchases: number; // Fiscalized Purchase Receipts received
  efrisInputTax: number;
  efrisNetPosition: number; // efrisOutputTax - efrisInputTax

  // Core Variances
  salesVarianceEfrisVat: number; // efrisGrossSales - vatGrossSales (Positive = EFRIS omitted from VAT; Negative = Off-EFRIS sales in VAT)
  salesVarianceVatItr: number; // itrSales - vatGrossSales (Turnover gap between accounts and VAT)
  salesVarianceEfrisItr: number; // efrisGrossSales - itrSales

  purchasesVarianceEfrisVat: number; // vatGrossPurchases - efrisGrossPurchases (Fictitious / Non-EFRIS input purchases in VAT)
  purchasesVarianceVatItr: number; // itrPurchases - vatGrossPurchases
  purchasesVarianceEfrisItr: number; // efrisGrossPurchases - itrPurchases

  inputVatDisallowedNonEfris: number; // Non-fiscalized input VAT claimed (vatInputTaxClaimed - efrisInputTax)

  // Risk Flagging
  auditFlags: string[];
}

export interface TriWaySummary {
  // Totals
  totalItrSales: number;
  totalVatSales: number;
  totalEfrisSales: number;

  totalItrPurchases: number;
  totalVatPurchases: number;
  totalEfrisPurchases: number;

  totalItrGrossProfit: number;
  totalVatGrossProfit: number;
  totalEfrisGrossProfit: number;

  totalVatOutputTax: number;
  totalEfrisOutputTax: number;

  totalVatInputTaxClaimed: number;
  totalEfrisInputTax: number;

  // Variances
  netSalesVarianceEfrisVat: number; // EFRIS Sales vs VAT Sales
  netSalesVarianceVatItr: number; // ITR Sales vs VAT Sales
  netPurchasesVarianceEfrisVat: number; // VAT Purchases vs EFRIS Purchases
  netPurchasesVarianceVatItr: number; // ITR Purchases vs VAT Purchases

  // Tax Risk & Potential Liabilities
  unreportedEfrisSalesTaxExposure: number; // EFRIS Sales omitted from VAT * 18%
  disallowedInputVatExposure: number; // Non-EFRIS inputs claimed in VAT * 18%
  suppressedTurnoverCorpTaxExposure: number; // 30% Corporation Tax on turnover suppressed in ITR
  overstatedCostCorpTaxExposure: number; // 30% Corporation Tax on fictitious / non-EFRIS purchases
  estimatedPenaltyAndInterest: number; // Section 65 / TPCA Section 38

  totalEstimatedTaxExposure: number;

  // Audit Status
  reconciliationStatus: 'RECONCILED_CLEAN' | 'MINOR_TIMING_DIFFERENCES' | 'MATERIAL_DISCREPANCY' | 'CRITICAL_TAX_EVASION_RISK';
}
