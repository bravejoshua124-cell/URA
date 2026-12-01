export interface MonthlySalesPurchaseRecord {
  id: string;
  month: string; // e.g. "July 2023", "Jul-23"
  yearMonth: string; // "2023-07"
  
  // Sales Breakdown (UGX)
  salesEfris: number; // Invoiced sales per EFRIS
  salesReturn: number; // Sales declared in VAT Return (Box 50)
  standardRatedSales: number; // Standard rated sales (18% VAT)
  zeroRatedSales: number; // Zero-rated sales (0% VAT - Exports, Schedule 3)
  exemptSales: number; // Exempt sales (Schedule 2)
  grossSales: number; // Total Sales = standard + zero + exempt
  outputVat: number; // Output VAT (18% of standard rated sales)

  // Purchases Breakdown (UGX)
  purchasesEfris: number; // Purchases with EFRIS fiscal receipts
  purchasesReturn: number; // Total purchases declared in VAT return
  standardRatedPurchases: number; // Taxable purchases (18% VAT)
  zeroRatedPurchases: number; // Zero-rated local/imported purchases
  exemptPurchases: number; // Exempt purchases / non-taxable inputs
  grossPurchases: number; // Total purchases
  inputVatIncurred: number; // Total input VAT incurred (18%)
  disallowedInputVat: number; // Ineligible / Disallowed input VAT (Sec 28: passenger cars, entertainment, no e-receipt)
  allowableInputVat: number; // Net Claimable Input VAT = inputVatIncurred - disallowedInputVat

  // Value Addition & Profitability
  valueAddition: number; // Gross Sales - Gross Purchases
  marginPercentage: number; // (Value Addition / Gross Sales) * 100

  // Tax Position & Settlement (UGX)
  netVatPosition: number; // Output VAT - Allowable Input VAT (positive = Payable, negative = Credit)
  withholdingVatDeducted: number; // 6% WHT VAT deducted by designated withholding agents
  vatPaidOrRefundable: number; // Net cash paid or carried forward credit

  // Variances & Audit Reconciliations
  salesVariance: number; // salesEfris - salesReturn (Positive = Sales suppressed in return; Negative = Return higher than EFRIS)
  purchasesVariance: number; // purchasesEfris - purchasesReturn

  // Audit Status
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  auditFlags: string[]; // e.g. ['Negative Margin Alert', 'EFRIS Sales Discrepancy', 'Continuous Credit Accumulation']
  auditRemarks?: string;
  verifiedByOfficer?: boolean;
}

export interface TaxpayerProfile {
  taxpayerName: string;
  taxpayerTin: string;
  vatRegNumber: string;
  financialYear: string;
  taxStation: string; // e.g. "Large Taxpayers Office (LTO)", "Kampala Central", "Nakawa"
  sector: string; // e.g. "General Wholesale & Retail Trading", "Manufacturing", "Construction"
  currency: string;
}

export interface SalesPurchaseAnalysisSummary {
  totalGrossSales: number;
  totalStandardRatedSales: number;
  totalZeroRatedSales: number;
  totalExemptSales: number;
  totalSalesEfris: number;
  totalSalesVariance: number;

  totalGrossPurchases: number;
  totalStandardRatedPurchases: number;
  totalPurchasesEfris: number;
  totalPurchasesVariance: number;

  totalValueAddition: number;
  averageMarginPercentage: number;

  totalOutputVat: number;
  totalInputVatIncurred: number;
  totalDisallowedInputVat: number;
  totalAllowableInputVat: number;

  totalNetVatPayable: number; // Sum of positive net VAT months
  totalVatCreditAccumulated: number; // Sum of negative net VAT months (absolute)
  netFiscalPosition: number; // Net total for the full year (Payable - Credit)
  totalWhtVat: number;

  monthsCount: number;
  flaggedMonthsCount: number;
  negativeMarginMonthsCount: number;
  efrisDiscrepancyMonthsCount: number;
  continuousCreditMonthsCount: number;
}
