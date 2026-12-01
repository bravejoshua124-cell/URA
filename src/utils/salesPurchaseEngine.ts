import { MonthlySalesPurchaseRecord, SalesPurchaseAnalysisSummary } from '../types/salesPurchaseTypes';

export const VAT_RATE = 0.18; // 18% standard VAT rate in Uganda
export const WHT_VAT_RATE = 0.06; // 6% statutory withholding VAT rate

/**
 * Recalculates and derives all fields for a single monthly record
 */
export function computeMonthlyRecord(raw: Partial<MonthlySalesPurchaseRecord> & { month: string; yearMonth: string }): MonthlySalesPurchaseRecord {
  const standardRatedSales = raw.standardRatedSales ?? 0;
  const zeroRatedSales = raw.zeroRatedSales ?? 0;
  const exemptSales = raw.exemptSales ?? 0;
  const grossSales = raw.grossSales ?? (standardRatedSales + zeroRatedSales + exemptSales);

  // If outputVat is not provided, standard 18% of standard rated sales
  const outputVat = raw.outputVat !== undefined ? raw.outputVat : Math.round(standardRatedSales * VAT_RATE);
  const salesEfris = raw.salesEfris ?? grossSales;
  const salesReturn = raw.salesReturn ?? grossSales;
  const salesVariance = salesEfris - salesReturn;

  const standardRatedPurchases = raw.standardRatedPurchases ?? 0;
  const zeroRatedPurchases = raw.zeroRatedPurchases ?? 0;
  const exemptPurchases = raw.exemptPurchases ?? 0;
  const grossPurchases = raw.grossPurchases ?? (standardRatedPurchases + zeroRatedPurchases + exemptPurchases);

  const purchasesEfris = raw.purchasesEfris ?? grossPurchases;
  const purchasesReturn = raw.purchasesReturn ?? grossPurchases;
  const purchasesVariance = purchasesEfris - purchasesReturn;

  const inputVatIncurred = raw.inputVatIncurred !== undefined ? raw.inputVatIncurred : Math.round(standardRatedPurchases * VAT_RATE);
  const disallowedInputVat = raw.disallowedInputVat ?? 0;
  const allowableInputVat = raw.allowableInputVat !== undefined ? raw.allowableInputVat : Math.max(0, inputVatIncurred - disallowedInputVat);

  const valueAddition = grossSales - grossPurchases;
  const marginPercentage = grossSales > 0 ? (valueAddition / grossSales) * 100 : 0;

  const netVatPosition = outputVat - allowableInputVat;
  const withholdingVatDeducted = raw.withholdingVatDeducted ?? 0;
  const vatPaidOrRefundable = raw.vatPaidOrRefundable ?? (netVatPosition - withholdingVatDeducted);

  // Evaluate risk factors and flags
  const auditFlags: string[] = [];
  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';

  // 1. Negative Margin Flag: Purchases exceed sales
  if (valueAddition < 0) {
    auditFlags.push('Negative Gross Margin (Purchases > Sales)');
    riskLevel = 'HIGH';
  } else if (grossSales > 0 && marginPercentage < 5) {
    auditFlags.push('Sub-benchmark Margin (< 5%)');
    if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
  }

  // 2. EFRIS Sales Discrepancy
  const salesDiff = Math.abs(salesVariance);
  if (salesDiff > 10_000_000 || (grossSales > 0 && (salesDiff / grossSales) > 0.05)) {
    if (salesVariance > 0) {
      auditFlags.push('EFRIS Sales Undeclared in VAT Return');
      riskLevel = 'CRITICAL';
    } else {
      auditFlags.push('VAT Return Exceeds Fiscalized EFRIS Sales');
      riskLevel = 'HIGH';
    }
  }

  // 3. EFRIS Purchase Discrepancy (claiming inputs unsupported by EFRIS invoices)
  if (purchasesReturn > purchasesEfris + 5_000_000) {
    auditFlags.push('Unsupported Input Claims (Return > EFRIS Invoices)');
    if (riskLevel === 'LOW' || riskLevel === 'MEDIUM') riskLevel = 'HIGH';
  }

  // 4. Excessive Disallowed Input Tax
  if (disallowedInputVat > 0 && inputVatIncurred > 0 && (disallowedInputVat / inputVatIncurred) > 0.25) {
    auditFlags.push('High Disallowed Input VAT (> 25% of Incurred)');
    if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
  }

  // 5. Net Credit Position
  if (netVatPosition < 0 && zeroRatedSales === 0) {
    auditFlags.push('VAT Credit Claimed without Zero-Rated Exports');
    if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
  }

  return {
    id: raw.id || `sp-${raw.yearMonth}`,
    month: raw.month,
    yearMonth: raw.yearMonth,
    salesEfris,
    salesReturn,
    standardRatedSales,
    zeroRatedSales,
    exemptSales,
    grossSales,
    outputVat,
    purchasesEfris,
    purchasesReturn,
    standardRatedPurchases,
    zeroRatedPurchases,
    exemptPurchases,
    grossPurchases,
    inputVatIncurred,
    disallowedInputVat,
    allowableInputVat,
    valueAddition,
    marginPercentage,
    netVatPosition,
    withholdingVatDeducted,
    vatPaidOrRefundable,
    salesVariance,
    purchasesVariance,
    riskLevel,
    auditFlags,
    auditRemarks: raw.auditRemarks,
    verifiedByOfficer: raw.verifiedByOfficer ?? false
  };
}

/**
 * Summarizes an entire annual or multi-month sales and purchases dataset
 */
export function computeSalesPurchaseSummary(records: MonthlySalesPurchaseRecord[]): SalesPurchaseAnalysisSummary {
  let totalGrossSales = 0;
  let totalStandardRatedSales = 0;
  let totalZeroRatedSales = 0;
  let totalExemptSales = 0;
  let totalSalesEfris = 0;
  let totalSalesVariance = 0;

  let totalGrossPurchases = 0;
  let totalStandardRatedPurchases = 0;
  let totalPurchasesEfris = 0;
  let totalPurchasesVariance = 0;

  let totalValueAddition = 0;
  let totalOutputVat = 0;
  let totalInputVatIncurred = 0;
  let totalDisallowedInputVat = 0;
  let totalAllowableInputVat = 0;

  let totalNetVatPayable = 0;
  let totalVatCreditAccumulated = 0;
  let totalWhtVat = 0;

  let flaggedMonthsCount = 0;
  let negativeMarginMonthsCount = 0;
  let efrisDiscrepancyMonthsCount = 0;

  records.forEach(r => {
    totalGrossSales += r.grossSales;
    totalStandardRatedSales += r.standardRatedSales;
    totalZeroRatedSales += r.zeroRatedSales;
    totalExemptSales += r.exemptSales;
    totalSalesEfris += r.salesEfris;
    totalSalesVariance += r.salesVariance;

    totalGrossPurchases += r.grossPurchases;
    totalStandardRatedPurchases += r.standardRatedPurchases;
    totalPurchasesEfris += r.purchasesEfris;
    totalPurchasesVariance += r.purchasesVariance;

    totalValueAddition += r.valueAddition;
    totalOutputVat += r.outputVat;
    totalInputVatIncurred += r.inputVatIncurred;
    totalDisallowedInputVat += r.disallowedInputVat;
    totalAllowableInputVat += r.allowableInputVat;
    totalWhtVat += r.withholdingVatDeducted;

    if (r.netVatPosition > 0) {
      totalNetVatPayable += r.netVatPosition;
    } else {
      totalVatCreditAccumulated += Math.abs(r.netVatPosition);
    }

    if (r.auditFlags.length > 0) flaggedMonthsCount++;
    if (r.valueAddition < 0) negativeMarginMonthsCount++;
    if (Math.abs(r.salesVariance) > 5_000_000) efrisDiscrepancyMonthsCount++;
  });

  const averageMarginPercentage = totalGrossSales > 0 ? (totalValueAddition / totalGrossSales) * 100 : 0;
  const netFiscalPosition = totalOutputVat - totalAllowableInputVat;

  // Check continuous credit accumulation (3+ consecutive months with credit)
  let maxConsecutiveCredits = 0;
  let currentCreditStreak = 0;
  records.forEach(r => {
    if (r.netVatPosition < 0) {
      currentCreditStreak++;
      if (currentCreditStreak > maxConsecutiveCredits) {
        maxConsecutiveCredits = currentCreditStreak;
      }
    } else {
      currentCreditStreak = 0;
    }
  });

  return {
    totalGrossSales,
    totalStandardRatedSales,
    totalZeroRatedSales,
    totalExemptSales,
    totalSalesEfris,
    totalSalesVariance,
    totalGrossPurchases,
    totalStandardRatedPurchases,
    totalPurchasesEfris,
    totalPurchasesVariance,
    totalValueAddition,
    averageMarginPercentage,
    totalOutputVat,
    totalInputVatIncurred,
    totalDisallowedInputVat,
    totalAllowableInputVat,
    totalNetVatPayable,
    totalVatCreditAccumulated,
    netFiscalPosition,
    totalWhtVat,
    monthsCount: records.length,
    flaggedMonthsCount,
    negativeMarginMonthsCount,
    efrisDiscrepancyMonthsCount,
    continuousCreditMonthsCount: maxConsecutiveCredits
  };
}

/**
 * Format currency in Uganda Shillings (UGX)
 */
export function formatUGX(amount: number): string {
  const isNegative = amount < 0;
  const formatted = Math.abs(Math.round(amount)).toLocaleString('en-US');
  return isNegative ? `(UGX ${formatted})` : `UGX ${formatted}`;
}

/**
 * Format compact currency for charts and cards (e.g. UGX 1.4B, UGX 245M)
 */
export function formatCompactUGX(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}UGX ${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}UGX ${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}UGX ${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}UGX ${abs.toFixed(0)}`;
}
