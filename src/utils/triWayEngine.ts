import { MonthlySalesPurchaseRecord, TaxpayerProfile } from '../types/salesPurchaseTypes';
import { TriWayPeriodRecord, TriWaySummary } from '../types/triWayReconciliationTypes';
import { formatUGX } from './salesPurchaseEngine';

export interface CustomReturnData {
  // Income Tax Return (ITR)
  annualItrTurnover?: number;
  annualItrCostOfSales?: number;
  itrMonthlyOverrides?: Record<string, { itrSales: number; itrPurchases: number }>;

  // VAT Return (VAT 10)
  annualVatSales?: number;
  annualVatPurchases?: number;
  vatMonthlyOverrides?: Record<string, { vatSales: number; vatPurchases: number; vatOutput?: number; vatInput?: number }>;
}

/**
 * Builds the 3-Way Comparative Reconciliation Schedule between Income Tax Returns, VAT Returns, and EFRIS Invoices
 */
export function buildTriWaySchedule(
  records: MonthlySalesPurchaseRecord[],
  customData?: CustomReturnData
): {
  periods: TriWayPeriodRecord[];
  summary: TriWaySummary;
} {
  const periods: TriWayPeriodRecord[] = [];

  const totalVatSalesAll = records.reduce((s, r) => s + r.grossSales, 0);
  const totalVatPurchasesAll = records.reduce((s, r) => s + r.grossPurchases, 0);
  const totalEfrisSalesAll = records.reduce((s, r) => s + (r.salesEfris > 0 ? r.salesEfris : r.grossSales), 0);
  const totalEfrisPurchasesAll = records.reduce((s, r) => s + (r.purchasesEfris > 0 ? r.purchasesEfris : r.grossPurchases), 0);

  // If custom annual ITR figures are given, distribute proportionately or evenly across months
  const referenceSales = totalVatSalesAll > 0 ? totalVatSalesAll : totalEfrisSalesAll;
  const referencePurchases = totalVatPurchasesAll > 0 ? totalVatPurchasesAll : totalEfrisPurchasesAll;

  const annualItrSales = customData?.annualItrTurnover ?? (referenceSales > 0 ? Math.round(referenceSales * 1.08) : 0);
  const annualItrCostOfSales = customData?.annualItrCostOfSales ?? (referencePurchases > 0 ? Math.round(referencePurchases * 1.12) : 0);

  const monthsCount = Math.max(1, records.length);

  records.forEach((r, idx) => {
    // 1. ITR Figures for this period
    let itrSales = 0;
    let itrPurchases = 0;

    if (customData?.itrMonthlyOverrides && customData.itrMonthlyOverrides[r.yearMonth]) {
      itrSales = customData.itrMonthlyOverrides[r.yearMonth].itrSales;
      itrPurchases = customData.itrMonthlyOverrides[r.yearMonth].itrPurchases;
    } else if (referenceSales > 0) {
      // Allocate annual ITR proportionally based on sales weight
      const weight = (r.grossSales > 0 ? r.grossSales : (r.salesEfris > 0 ? r.salesEfris : 0)) / referenceSales;
      itrSales = Math.round(annualItrSales * (weight > 0 ? weight : 1 / monthsCount));
      const purWeight = referencePurchases > 0 
        ? (r.grossPurchases > 0 ? r.grossPurchases : (r.purchasesEfris > 0 ? r.purchasesEfris : 0)) / referencePurchases 
        : (1 / monthsCount);
      itrPurchases = Math.round(annualItrCostOfSales * (purWeight > 0 ? purWeight : 1 / monthsCount));
    } else {
      itrSales = Math.round(annualItrSales / monthsCount);
      itrPurchases = Math.round(annualItrCostOfSales / monthsCount);
    }

    const itrGrossProfit = itrSales - itrPurchases;

    // 2. VAT Return Figures
    let vatGrossSales = r.grossSales;
    let vatStandardSales = r.standardRatedSales > 0 ? r.standardRatedSales : r.grossSales;
    let vatOutputTax = r.outputVat;
    let vatGrossPurchases = r.grossPurchases;
    let vatInputTaxClaimed = r.allowableInputVat;

    if (customData?.vatMonthlyOverrides && customData.vatMonthlyOverrides[r.yearMonth]) {
      const ov = customData.vatMonthlyOverrides[r.yearMonth];
      vatGrossSales = ov.vatSales;
      vatGrossPurchases = ov.vatPurchases;
      vatStandardSales = ov.vatSales;
      vatOutputTax = ov.vatOutput !== undefined ? ov.vatOutput : Math.round(vatGrossSales * 0.18);
      vatInputTaxClaimed = ov.vatInput !== undefined ? ov.vatInput : Math.round(vatGrossPurchases * 0.18);
    } else if (customData?.annualVatSales !== undefined && customData.annualVatSales > 0) {
      const weight = referenceSales > 0 
        ? ((r.salesEfris > 0 ? r.salesEfris : r.grossSales) / referenceSales) 
        : (1 / monthsCount);
      vatGrossSales = Math.round(customData.annualVatSales * (weight > 0 ? weight : 1 / monthsCount));
      vatStandardSales = vatGrossSales;
      vatOutputTax = Math.round(vatGrossSales * 0.18);

      const annPurchases = customData.annualVatPurchases ?? Math.round(customData.annualVatSales * 0.75);
      const purWeight = referencePurchases > 0 
        ? ((r.purchasesEfris > 0 ? r.purchasesEfris : r.grossPurchases) / referencePurchases) 
        : (1 / monthsCount);
      vatGrossPurchases = Math.round(annPurchases * (purWeight > 0 ? purWeight : 1 / monthsCount));
      vatInputTaxClaimed = Math.round(vatGrossPurchases * 0.18);
    }

    const vatNetPosition = vatOutputTax - vatInputTaxClaimed;

    // 3. EFRIS Invoices Figures
    const efrisGrossSales = r.salesEfris > 0 ? r.salesEfris : r.grossSales;
    const efrisOutputTax = Math.round((r.standardRatedSales > 0 ? r.standardRatedSales : efrisGrossSales) * 0.18);
    const efrisGrossPurchases = r.purchasesEfris > 0 ? r.purchasesEfris : r.grossPurchases;
    const efrisInputTax = Math.round((r.standardRatedPurchases > 0 ? r.standardRatedPurchases : efrisGrossPurchases) * 0.18);
    const efrisNetPosition = efrisOutputTax - efrisInputTax;

    // Variances
    const salesVarianceEfrisVat = efrisGrossSales - vatGrossSales;
    const salesVarianceVatItr = itrSales - vatGrossSales;
    const salesVarianceEfrisItr = efrisGrossSales - itrSales;

    const purchasesVarianceEfrisVat = vatGrossPurchases - efrisGrossPurchases;
    const purchasesVarianceVatItr = itrPurchases - vatGrossPurchases;
    const purchasesVarianceEfrisItr = efrisGrossPurchases - itrPurchases;

    const inputVatDisallowedNonEfris = Math.max(0, vatInputTaxClaimed - efrisInputTax);

    // Risk flags
    const auditFlags: string[] = [];
    if (salesVarianceEfrisVat > 5_000_000) auditFlags.push('EFRIS Invoices Omitted from VAT Return');
    if (salesVarianceEfrisVat < -5_000_000) auditFlags.push('Off-EFRIS Sales In Return (Non-Fiscalized)');
    if (purchasesVarianceEfrisVat > 5_000_000) auditFlags.push('Non-EFRIS Input Claims (Ineligible under S.28)');
    if (Math.abs(salesVarianceVatItr) > 10_000_000) auditFlags.push('Material Revenue Gap (ITR vs VAT)');
    if (itrGrossProfit < 0) auditFlags.push('ITR Negative Gross Profit');

    periods.push({
      id: `tri-${r.yearMonth}`,
      yearMonth: r.yearMonth,
      periodName: r.month,
      itrSales,
      itrPurchases,
      itrGrossProfit,
      vatGrossSales,
      vatStandardSales,
      vatOutputTax,
      vatGrossPurchases,
      vatInputTaxClaimed,
      vatNetPosition,
      efrisGrossSales,
      efrisOutputTax,
      efrisGrossPurchases,
      efrisInputTax,
      efrisNetPosition,
      salesVarianceEfrisVat,
      salesVarianceVatItr,
      salesVarianceEfrisItr,
      purchasesVarianceEfrisVat,
      purchasesVarianceVatItr,
      purchasesVarianceEfrisItr,
      inputVatDisallowedNonEfris,
      auditFlags
    });
  });

  // Calculate Aggregates
  let totalItrSales = 0;
  let totalVatSales = 0;
  let totalEfrisSales = 0;

  let totalItrPurchases = 0;
  let totalVatPurchases = 0;
  let totalEfrisPurchases = 0;

  let totalVatOutputTax = 0;
  let totalEfrisOutputTax = 0;

  let totalVatInputTaxClaimed = 0;
  let totalEfrisInputTax = 0;

  let unreportedEfrisSalesExposure = 0;
  let disallowedInputVatExposure = 0;

  periods.forEach(p => {
    totalItrSales += p.itrSales;
    totalVatSales += p.vatGrossSales;
    totalEfrisSales += p.efrisGrossSales;

    totalItrPurchases += p.itrPurchases;
    totalVatPurchases += p.vatGrossPurchases;
    totalEfrisPurchases += p.efrisGrossPurchases;

    totalVatOutputTax += p.vatOutputTax;
    totalEfrisOutputTax += p.efrisOutputTax;

    totalVatInputTaxClaimed += p.vatInputTaxClaimed;
    totalEfrisInputTax += p.efrisInputTax;

    // Potential tax exposure on EFRIS sales omitted from return
    if (p.salesVarianceEfrisVat > 0) {
      unreportedEfrisSalesExposure += Math.round(p.salesVarianceEfrisVat * 0.18);
    }

    // Ineligible input VAT claims without fiscal receipt
    if (p.purchasesVarianceEfrisVat > 0) {
      disallowedInputVatExposure += Math.round(p.purchasesVarianceEfrisVat * 0.18);
    }
  });

  const totalItrGrossProfit = totalItrSales - totalItrPurchases;
  const totalVatGrossProfit = totalVatSales - totalVatPurchases;
  const totalEfrisGrossProfit = totalEfrisSales - totalEfrisPurchases;

  const netSalesVarianceEfrisVat = totalEfrisSales - totalVatSales;
  const netSalesVarianceVatItr = totalItrSales - totalVatSales;
  const netPurchasesVarianceEfrisVat = totalVatPurchases - totalEfrisPurchases;
  const netPurchasesVarianceVatItr = totalItrPurchases - totalVatPurchases;

  // Corporation Tax exposure on unexplained suppressed revenue (30%)
  const suppressedTurnoverCorpTaxExposure = Math.max(0, Math.round(Math.max(netSalesVarianceEfrisVat, netSalesVarianceVatItr) * 0.30));

  // Corporation Tax exposure on inflated cost of sales (30%)
  const overstatedCostCorpTaxExposure = Math.max(0, Math.round(Math.max(0, netPurchasesVarianceVatItr) * 0.30));

  const totalDirectTaxExposure = unreportedEfrisSalesExposure + disallowedInputVatExposure + suppressedTurnoverCorpTaxExposure + overstatedCostCorpTaxExposure;
  const estimatedPenaltyAndInterest = Math.round(totalDirectTaxExposure * 0.20); // 20% statutory penalty estimate under TPCA
  const totalEstimatedTaxExposure = totalDirectTaxExposure + estimatedPenaltyAndInterest;

  // Determine Overall Status
  let reconciliationStatus: TriWaySummary['reconciliationStatus'] = 'RECONCILED_CLEAN';
  if (totalDirectTaxExposure > 100_000_000 || Math.abs(netSalesVarianceEfrisVat) > 100_000_000) {
    reconciliationStatus = 'CRITICAL_TAX_EVASION_RISK';
  } else if (totalDirectTaxExposure > 15_000_000 || Math.abs(netSalesVarianceEfrisVat) > 15_000_000) {
    reconciliationStatus = 'MATERIAL_DISCREPANCY';
  } else if (totalDirectTaxExposure > 0) {
    reconciliationStatus = 'MINOR_TIMING_DIFFERENCES';
  }

  const summary: TriWaySummary = {
    totalItrSales,
    totalVatSales,
    totalEfrisSales,
    totalItrPurchases,
    totalVatPurchases,
    totalEfrisPurchases,
    totalItrGrossProfit,
    totalVatGrossProfit,
    totalEfrisGrossProfit,
    totalVatOutputTax,
    totalEfrisOutputTax,
    totalVatInputTaxClaimed,
    totalEfrisInputTax,
    netSalesVarianceEfrisVat,
    netSalesVarianceVatItr,
    netPurchasesVarianceEfrisVat,
    netPurchasesVarianceVatItr,
    unreportedEfrisSalesTaxExposure: unreportedEfrisSalesExposure,
    disallowedInputVatExposure,
    suppressedTurnoverCorpTaxExposure,
    overstatedCostCorpTaxExposure,
    estimatedPenaltyAndInterest,
    totalEstimatedTaxExposure,
    reconciliationStatus
  };

  return { periods, summary };
}

/**
 * Generates a formal URA Tri-Way Statutory Audit Findings & Demand Notice under TPCA Section 38
 */
export function generateTriWayAuditNotice(
  profile: TaxpayerProfile,
  summary: TriWaySummary
): string {
  const todayStr = new Date().toLocaleDateString('en-GB');

  return `UGANDA REVENUE AUTHORITY
DOMESTIC TAXES DEPARTMENT • LARGE TAXPAYERS & AUDIT DIVISION
TAX AUDIT & RECONCILIATION BENCHMARK FINDINGS
REFERENCE: URA/DTD/AUDIT/TRI-WAY/${profile.taxpayerTin}/${profile.financialYear.replace(/[^a-zA-Z0-9]/g, '_')}
DATE OF AUDIT TRANSMISSION: ${todayStr}

TO: THE MANAGING DIRECTOR & PRINCIPAL TAX OFFICER
    ${profile.taxpayerName}
    TIN: ${profile.taxpayerTin}
    TAX STATION: ${profile.taxStation}

RE: FORMAL AUDIT QUERY UNDER SECTION 38 OF THE TAX PROCEDURES CODE ACT (TPCA, 2014)
    RECONCILIATION OF ELECTRONIC FISCAL INVOICING (EFRIS), VALUE ADDED TAX (VAT 10) AND CORPORATION INCOME TAX (ITR)
    FINANCIAL PERIOD UNDER EXAMINATION: ${profile.financialYear}

1. EXECUTIVE STATUTORY SUMMARY & RECONCILIATION MATRIX:
During the desk and field audit of your tax declarations for the financial year ${profile.financialYear}, the Uganda Revenue Authority performed a comprehensive tri-way concordance audit cross-matching three statutory data sources:
  A. Electronic Fiscal Receipts and Invoicing System (EFRIS) fiscal logs;
  B. Filed Value Added Tax (VAT 10) Monthly Returns;
  C. Annual Corporation Income Tax Return (ITR Form DT-101 / Audited Financial Statements).

The comparative reconciliation revealed the following statutory figures (Uganda Shillings):

---------------------------------------------------------------------------------------------------------
STATUTORY AUDIT RECONCILIATION DIMENSION          EFRIS LOGS              VAT 10 RETURNS          INCOME TAX (ITR)
---------------------------------------------------------------------------------------------------------
1. Gross Sales / Turnover Invoiced:               ${formatUGX(summary.totalEfrisSales).padEnd(24)} ${formatUGX(summary.totalVatSales).padEnd(24)} ${formatUGX(summary.totalItrSales)}
2. Gross Purchases / Direct Input Costs:          ${formatUGX(summary.totalEfrisPurchases).padEnd(24)} ${formatUGX(summary.totalVatPurchases).padEnd(24)} ${formatUGX(summary.totalItrPurchases)}
3. Gross Trading Margin / Value Addition:         ${formatUGX(summary.totalEfrisGrossProfit).padEnd(24)} ${formatUGX(summary.totalVatGrossProfit).padEnd(24)} ${formatUGX(summary.totalItrGrossProfit)}
4. Output Tax Liability:                          ${formatUGX(summary.totalEfrisOutputTax).padEnd(24)} ${formatUGX(summary.totalVatOutputTax).padEnd(24)} N/A (ITR Gross)
5. Claimed / Allowable Input Tax:                 ${formatUGX(summary.totalEfrisInputTax).padEnd(24)} ${formatUGX(summary.totalVatInputTaxClaimed).padEnd(24)} N/A (Cost Deduction)
---------------------------------------------------------------------------------------------------------

2. SPECIFIC AUDIT FINDINGS & STATUTORY CONTRAVENTIONS:

A. TURNOVER CONCORDANCE & REVENUE SUPPRESSION:
${summary.netSalesVarianceEfrisVat > 0 
  ? `• UNDECLARED FISCAL INVOICES: EFRIS records reflect total fiscalized supplies of ${formatUGX(summary.totalEfrisSales)}, whereas your monthly VAT Returns declared only ${formatUGX(summary.totalVatSales)}, establishing an unrepresented revenue variance of ${formatUGX(summary.netSalesVarianceEfrisVat)}. Under Section 10 and Section 19 of the Value Added Tax Act (Cap 349), output tax was avoided on these supplies, creating a direct VAT shortfall of ${formatUGX(summary.unreportedEfrisSalesTaxExposure)}.`
  : summary.netSalesVarianceEfrisVat < 0 
    ? `• OFF-EFRIS SALES DECLARED: VAT Returns reflect ${formatUGX(summary.totalVatSales)} in turnover, exceeding EFRIS logs by ${formatUGX(Math.abs(summary.netSalesVarianceEfrisVat))}. You are required to confirm whether fiscal invoices were issued without buyer TIN or offline, in contravention of EFRIS Invoicing Directives.`
    : `• EFRIS and VAT Turnover are in exact statutory concordance (${formatUGX(summary.totalEfrisSales)}).`
}

B. INPUT TAX CLAIMS & SECTION 28 DISALLOWANCE:
${summary.netPurchasesVarianceEfrisVat > 0
  ? `• NON-FISCALIZED INPUT VAT CLAIMS: Your VAT returns claimed input tax on ${formatUGX(summary.totalVatPurchases)} of purchases, whereas suppliers issued only ${formatUGX(summary.totalEfrisPurchases)} through the EFRIS portal. Under Section 28(3) of the VAT Act and Section 19 of the TPCA, input tax deductions are strictly prohibited without an authenticated fiscal invoice. Input tax totaling ${formatUGX(summary.disallowedInputVatExposure)} is hereby disallowed.`
  : `• Input VAT claimed matches valid EFRIS supplier receipts.`
}

C. INCOME TAX (ITR) TURNOVER & COST OF SALES RECONCILIATION:
• Variance between Audited ITR Turnover and VAT Turnover: ${formatUGX(summary.netSalesVarianceVatItr)}
• Estimated Corporate Tax (30%) on Suppressed Turnover: ${formatUGX(summary.suppressedTurnoverCorpTaxExposure)}
• Estimated Corporate Tax (30%) on Non-EFRIS/Inflated Costs: ${formatUGX(summary.overstatedCostCorpTaxExposure)}

3. TOTAL ASSESSED TAX EXPOSURE & LIABILITIES:
  • Unreported Output VAT (18%):                    ${formatUGX(summary.unreportedEfrisSalesTaxExposure)}
  • Disallowed Non-Fiscal Input VAT:                ${formatUGX(summary.disallowedInputVatExposure)}
  • Corporation Tax Exposure (30%):                 ${formatUGX(summary.suppressedTurnoverCorpTaxExposure + summary.overstatedCostCorpTaxExposure)}
  • Estimated Statutory Penalties & Interest (20%): ${formatUGX(summary.estimatedPenaltyAndInterest)}
  -------------------------------------------------------------------------------------------------------
  TOTAL ESTIMATED TAX RECOVERY PAYABLE:             ${formatUGX(summary.totalEstimatedTaxExposure)}

4. STATUTORY DEMAND & DIRECTIVE:
In accordance with Section 38(1) of the Tax Procedures Code Act 2014, you are hereby given TWENTY-ONE (21) DAYS from the date of receipt of this notice to:
  1. Show cause why additional assessments should not be confirmed for the total recoverable tax of ${formatUGX(summary.totalEstimatedTaxExposure)};
  2. Produce transaction-level reconciliations explaining the variances between your EFRIS fiscal receipts and annual ITR schedules;
  3. Furnish valid proof of physical inventory or supplier delivery notes for non-EFRIS input deductions.

Failure to respond within the stipulated timeframe shall lead to immediate default assessment under Section 24 and recovery enforcement under Section 33 of the TPCA.

ISSUED BY:
AUDIT DIVISION • COMMISSIONER DOMESTIC TAXES
UGANDA REVENUE AUTHORITY • KAMPALA`;
}
