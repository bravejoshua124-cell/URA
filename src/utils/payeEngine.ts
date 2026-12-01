import {
  RawPayeRecord,
  FlaggedEmployeeRecord,
  EmployerEmploymentSummary,
  EmployerType,
  ConcurrentMonthDetail,
  EmploymentRelationship,
  RiskRating,
  DataQualityReportItem,
  EmployerMonthlyIncome
} from '../types';
import { checkIsGovernmentEmployer } from '../data/governmentEntities';

/**
 * Normalizes any date string into a standardized YYYY-MM format.
 * Supports: YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, YYYY-MM, or Calendar Year + Date month.
 */
export function normalizeYearMonth(dateStr: string, calendarYear?: number | string): string {
  if (!dateStr && !calendarYear) return 'UNKNOWN';

  const clean = String(dateStr || '').trim();

  // Pattern: YYYY-MM-DD or YYYY-MM
  const matchIso = clean.match(/^(\d{4})[-/](\d{1,2})/);
  if (matchIso) {
    const y = matchIso[1];
    const m = matchIso[2].padStart(2, '0');
    return `${y}-${m}`;
  }

  // Pattern: DD/MM/YYYY or DD-MM-YYYY
  const matchDmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    const m = matchDmy[2].padStart(2, '0');
    const y = matchDmy[3];
    return `${y}-${m}`;
  }

  // Month names e.g. "March 2026" or "Mar 2026"
  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  for (let i = 0; i < monthNames.length; i++) {
    if (clean.toLowerCase().includes(monthNames[i])) {
      const m = String(i + 1).padStart(2, '0');
      const yMatch = clean.match(/\b(20\d{2})\b/) || (calendarYear ? String(calendarYear).match(/\b(20\d{2})\b/) : null);
      const y = yMatch ? yMatch[1] : (calendarYear ? String(calendarYear) : '2026');
      return `${y}-${m}`;
    }
  }

  if (calendarYear && clean.match(/^\d{1,2}$/)) {
    return `${calendarYear}-${clean.padStart(2, '0')}`;
  }

  return clean || String(calendarYear || 'UNKNOWN');
}

/**
 * Formats YYYY-MM into a friendly string e.g. "March 2026"
 */
export function formatMonthName(yearMonth: string): string {
  if (!yearMonth || yearMonth === 'UNKNOWN') return 'N/A';
  const parts = yearMonth.split('-');
  if (parts.length === 2) {
    const monthNum = parseInt(parts[1], 10);
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    if (monthNum >= 1 && monthNum <= 12) {
      return `${months[monthNum - 1]} ${parts[0]}`;
    }
  }
  return yearMonth;
}

/**
 * Determines whether a given year-month string falls under the new PAYE bracket regime
 * taking effect starting 01/07/2026.
 */
export function isPostJuly2026(yearMonth?: string): boolean {
  if (!yearMonth || yearMonth === 'UNKNOWN') return false;
  const match = String(yearMonth).trim().match(/^(\d{4})[-/](\d{1,2})/);
  if (match) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (y > 2026) return true;
    if (y === 2026 && m >= 7) return true;
    return false;
  }
  return false;
}

/**
 * Determines whether a given year-month string falls on or after 1st April 2026,
 * when the statutory secondary employment flat/fixed rate changed from 30% to 40%.
 */
export function isPostApril2026(yearMonth?: string): boolean {
  if (!yearMonth || yearMonth === 'UNKNOWN') return false;
  const match = String(yearMonth).trim().match(/^(\d{4})[-/](\d{1,2})/);
  if (match) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (y > 2026) return true;
    if (y === 2026 && m >= 4) return true;
    return false;
  }
  return false;
}

export interface PayeRegimeInfo {
  regime: 'PRE_JULY_2026' | 'POST_JULY_2026';
  label: string;
  effectivePeriod: string;
  taxFreeThreshold: number;
  highestMarginalRate: string;
  excelFormula: string;
  thresholdsDescription: string;
}

/**
 * Returns metadata about the applicable Uganda PAYE tax regime based on the payroll period.
 */
export function getPayeRegimeInfo(yearMonth?: string): PayeRegimeInfo {
  const isPost = isPostJuly2026(yearMonth);
  if (isPost) {
    return {
      regime: 'POST_JULY_2026',
      label: 'New PAYE Rates (Effective 1 July 2026)',
      effectivePeriod: 'In effect starting 01/07/2026',
      taxFreeThreshold: 335000,
      highestMarginalRate: '30% (40% for excess over UGX 10,000,000)',
      excelFormula: '=IF(H2<=335000,0, IF(H2<=410000,(H2-335000)*0.2, IF(H2<=485000,15000+(H2-410000)*0.25, IF(H2<=10000000,33750+(H2-485000)*0.3, 33750+(H2-485000)*0.3+(H2-10000000)*0.1))))',
      thresholdsDescription: '0 - 335,000 (0%) | 335,001 - 410,000 (20%) | 410,001 - 485,000 (15k + 25%) | 485,001 - 10,000,000 (33.75k + 30%) | >10,000,000 (+10% / 40%)'
    };
  }
  return {
    regime: 'PRE_JULY_2026',
    label: 'Statutory PAYE Rates (Cap 338)',
    effectivePeriod: 'In effect until 30/06/2026',
    taxFreeThreshold: 235000,
    highestMarginalRate: '30% (40% for excess over UGX 10,000,000)',
    excelFormula: '=IF(H2<=235000,0, IF(H2<=335000,(H2-235000)*0.1, IF(H2<=410000,10000+(H2-335000)*0.2, IF(H2<=10000000,25000+(H2-410000)*0.3, 25000+(H2-410000)*0.3+(H2-10000000)*0.1))))',
    thresholdsDescription: '0 - 235,000 (0%) | 235,001 - 335,000 (10%) | 335,001 - 410,000 (10k + 20%) | 410,001 - 10,000,000 (25k + 30%) | >10,000,000 (+10% / 40%)'
  };
}

/**
 * Returns metadata about the statutory secondary employment flat rate.
 * Statutory change: Effective 1st April 2026, the secondary flat/fixed rate changed from 30% to 40%.
 */
export function getSecondaryFlatRateInfo(yearMonth?: string): { 
  rate: number; 
  label: string; 
  ratePercent: string; 
  periodLabel: string;
  isPostApril2026: boolean;
} {
  const isPost = isPostApril2026(yearMonth);
  if (isPost) {
    return {
      rate: 0.40,
      label: 'Flat 40%',
      ratePercent: '40%',
      periodLabel: 'Effective 1st April 2026: Statutory Flat Rate 40%',
      isPostApril2026: true
    };
  }
  return {
    rate: 0.30,
    label: 'Flat 30%',
    ratePercent: '30%',
    periodLabel: 'In effect until 31/03/2026: Statutory Flat Rate 30% (40% >10M)',
    isPostApril2026: false
  };
}

/**
 * Calculates Uganda PAYE on monthly employment income under normal primary progressive brackets.
 * Implements the exact statutory formulas:
 *
 * 1. Rates in effect until 30/06/2026:
 *    =IF(H2<=235000,0,
 *     IF(H2<=335000,(H2-235000)*0.1,
 *     IF(H2<=410000,10000+(H2-335000)*0.2,
 *     IF(H2<=10000000,25000+(H2-410000)*0.3,
 *     25000+(H2-410000)*0.3+(H2-10000000)*0.1))))
 *
 * 2. Rates taking effect starting 01/07/2026:
 *    =IF(H2<=335000,0,
 *     IF(H2<=410000,(H2-335000)*0.2,
 *     IF(H2<=485000,15000+(H2-410000)*0.25,
 *     IF(H2<=10000000,33750+(H2-485000)*0.3,
 *     33750+(H2-485000)*0.3+(H2-10000000)*0.1))))
 */
export function computeUgandaMonthlyPaye(grossIncome: number, yearMonth?: string): number {
  if (grossIncome <= 0) return 0;

  if (isPostJuly2026(yearMonth)) {
    // Starting 1/07/2026
    if (grossIncome <= 335000) {
      return 0;
    }
    if (grossIncome <= 410000) {
      return Math.round((grossIncome - 335000) * 0.20);
    }
    if (grossIncome <= 485000) {
      return Math.round(15000 + (grossIncome - 410000) * 0.25);
    }
    let tax = 33750 + (grossIncome - 485000) * 0.30;
    if (grossIncome > 10000000) {
      tax += (grossIncome - 10000000) * 0.10;
    }
    return Math.round(tax);
  } else {
    // In effect until 30/06/2026
    if (grossIncome <= 235000) {
      return 0;
    }
    if (grossIncome <= 335000) {
      return Math.round((grossIncome - 235000) * 0.10);
    }
    if (grossIncome <= 410000) {
      return Math.round(10000 + (grossIncome - 335000) * 0.20);
    }
    let tax = 25000 + (grossIncome - 410000) * 0.30;
    if (grossIncome > 10000000) {
      tax += (grossIncome - 10000000) * 0.10;
    }
    return Math.round(tax);
  }
}

/**
 * Calculates Statutory Secondary PAYE at the mandatory flat/fixed rate under Uganda PAYE regulations.
 * When an employer is determined to be a secondary employer, they are NOT permitted to apply
 * progressive brackets or the zero-rate threshold (UGX 235,000 or UGX 335,000).
 * Instead, as per Section 126 PAYE regulations, they are required to withhold tax at the statutory flat/fixed rate:
 * - Prior to 1st April 2026: 30% flat rate on income up to UGX 10,000,000 (and 40% on portion exceeding 10M)
 * - Effective 1st April 2026: The flat/fixed rate changed from 30% to 40% across all secondary gross income.
 */
export function computeStatutorySecondaryPaye(grossIncome: number, yearMonth?: string): number {
  if (grossIncome <= 0) return 0;
  if (isPostApril2026(yearMonth)) {
    // Effective 1st April 2026: 40% flat rate
    return Math.round(grossIncome * 0.40);
  } else {
    // In effect until 31/03/2026: 30% flat rate (and 40% on excess over UGX 10,000,000)
    let tax = grossIncome * 0.30;
    if (grossIncome > 10000000) {
      tax += (grossIncome - 10000000) * 0.10;
    }
    return Math.round(tax);
  }
}

/**
 * Core PAYE Payroll Engine for URA Employment-Income Analysis.
 */
export function analyzePayeDataset(
  rawRecords: RawPayeRecord[],
  customGovList: { name: string; tin?: string }[] = []
): {
  flaggedEmployees: FlaggedEmployeeRecord[];
  dataQualityIssues: DataQualityReportItem[];
  totalRecordsProcessed: number;
  totalUniqueEmployees: number;
  totalUniqueEmployers: number;
} {
  const dqIssues: DataQualityReportItem[] = [];

  // 1. Validate & normalize raw records
  const cleanRecords: RawPayeRecord[] = [];

  rawRecords.forEach((rec, idx) => {
    const rawId = rec.id || `rec-${idx + 1}`;
    const ym = rec.yearMonth || normalizeYearMonth(rec.date, rec.calendarYear);

    // Data Quality Checks
    if (!rec.employeeTin || rec.employeeTin.trim() === '') {
      dqIssues.push({
        id: `dq-tin-${rawId}`,
        employeeTin: 'MISSING',
        employeeName: rec.employeeName || 'Unknown',
        employerName: rec.taxpayerName || 'Unknown',
        issueType: 'Missing Employee TIN',
        severity: 'Critical',
        description: `Record has blank or missing Employee TIN for taxpayer "${rec.taxpayerName}". Officer verification required.`,
        yearMonth: ym,
        rawRecordId: rawId
      });
      return; // Cannot reliably group by employee TIN
    }

    // Recompute statutory Gross Total Income from Basic Salary + Taxable Allowances / Benefits
    const allowancesSum = 
      (Number(rec.housingAllowance) || 0) +
      (Number(rec.housingBeneficialAmount) || 0) +
      (Number(rec.otherTaxAllowanceLeaveAmount) || 0) +
      (Number(rec.otherTaxAllowanceMedicalAmount) || 0) +
      (Number(rec.otherTaxableBeneficialAmount) || 0) +
      (Number(rec.otherTaxableAllowance) || 0) +
      (Number(rec.otherTaxAllowanceOvertimeAmount) || 0) +
      (Number(rec.otherTaxAllowanceTransportAmount) || 0) +
      (Number(rec.domesticServiceBeneficialAmount) || 0) +
      (Number(rec.mtrvBeneficialAmount) || 0);

    const hasAllowancesSpecified = 
      rec.housingAllowance !== undefined ||
      rec.housingBeneficialAmount !== undefined ||
      rec.otherTaxAllowanceLeaveAmount !== undefined ||
      rec.otherTaxAllowanceMedicalAmount !== undefined ||
      rec.otherTaxableBeneficialAmount !== undefined ||
      rec.otherTaxableAllowance !== undefined ||
      rec.otherTaxAllowanceOvertimeAmount !== undefined ||
      rec.otherTaxAllowanceTransportAmount !== undefined ||
      rec.domesticServiceBeneficialAmount !== undefined ||
      rec.mtrvBeneficialAmount !== undefined;

    const basicSalaryNum = Number(rec.basicSalary) || 0;
    const originalFileGross = rec.originalGrossTotalIncome !== undefined 
      ? Number(rec.originalGrossTotalIncome) 
      : (Number(rec.grossTotalIncome) || 0);
    let finalGross = Number(rec.grossTotalIncome) || 0;
    let wasRecomputed = !!rec.wasGrossRecomputed;
    let diff = rec.recomputedGrossDifference || 0;

    if (hasAllowancesSpecified || allowancesSum > 0 || (basicSalaryNum > 0 && originalFileGross === 0)) {
      const calculatedSum = basicSalaryNum + allowancesSum;
      if (calculatedSum > 0) {
        if (Math.abs(calculatedSum - originalFileGross) > 1 && originalFileGross > 0) {
          wasRecomputed = true;
          diff = calculatedSum - originalFileGross;
        }
        finalGross = calculatedSum;
      }
    }

    if (wasRecomputed && Math.abs(diff) > 1) {
      dqIssues.push({
        id: `dq-gross-${rawId}`,
        employeeTin: rec.employeeTin.trim(),
        employeeName: rec.employeeName || 'Unknown',
        employerName: rec.taxpayerName || 'Unknown',
        issueType: 'Gross Total Income Discrepancy',
        severity: 'Warning',
        description: `Reported Gross Total Income of UGX ${originalFileGross.toLocaleString()} was recomputed to UGX ${finalGross.toLocaleString()} from Basic Salary (UGX ${basicSalaryNum.toLocaleString()}) and Taxable Allowances/Benefits (UGX ${allowancesSum.toLocaleString()}). Discrepancy: ${diff > 0 ? '+' : ''}UGX ${diff.toLocaleString()}.`,
        yearMonth: ym,
        rawRecordId: rawId
      });
    }

    if (finalGross < 0) {
      dqIssues.push({
        id: `dq-neg-${rawId}`,
        employeeTin: rec.employeeTin.trim(),
        employeeName: rec.employeeName || 'Unknown',
        employerName: rec.taxpayerName || 'Unknown',
        issueType: 'Negative or Abnormal Gross Income',
        severity: 'Warning',
        description: `Reported negative Gross Total Income (UGX ${finalGross.toLocaleString()}) for period ${ym}. Verify payroll adjustment.`,
        yearMonth: ym,
        rawRecordId: rawId
      });
    }

    if (ym === 'UNKNOWN' || !ym) {
      dqIssues.push({
        id: `dq-date-${rawId}`,
        employeeTin: rec.employeeTin.trim(),
        employeeName: rec.employeeName || 'Unknown',
        employerName: rec.taxpayerName || 'Unknown',
        issueType: 'Invalid or Missing Date',
        severity: 'Warning',
        description: `Unable to derive valid Year-Month from Date: "${rec.date}" and Calendar Year: "${rec.calendarYear}".`,
        rawRecordId: rawId
      });
    }

    cleanRecords.push({
      ...rec,
      basicSalary: basicSalaryNum,
      grossTotalIncome: finalGross,
      originalGrossTotalIncome: originalFileGross,
      wasGrossRecomputed: wasRecomputed,
      recomputedGrossDifference: diff,
      employeeTin: rec.employeeTin.trim(),
      taxpayerName: (rec.taxpayerName || '').trim(),
      taxpayerIdentificationNumber: (rec.taxpayerIdentificationNumber || '').trim(),
      employeeName: (rec.employeeName || '').trim(),
      yearMonth: ym
    });
  });

  // 2. Group records strictly by Employee Tin (Section 1 & 3)
  const employeeGroups = new Map<string, RawPayeRecord[]>();
  const allEmployerNames = new Set<string>();

  cleanRecords.forEach(rec => {
    allEmployerNames.add(rec.taxpayerName);
    const existing = employeeGroups.get(rec.employeeTin) || [];
    existing.push(rec);
    employeeGroups.set(rec.employeeTin, existing);
  });

  const flaggedEmployees: FlaggedEmployeeRecord[] = [];

  // 3. Process each Employee TIN group
  for (const [employeeTin, records] of employeeGroups.entries()) {
    // Collect distinct employee names reported under this TIN
    const distinctNames = Array.from(new Set(records.map(r => r.employeeName).filter(Boolean)));
    const primaryName = distinctNames[0] || 'Unknown Employee';

    if (distinctNames.length > 1) {
      dqIssues.push({
        id: `dq-name-${employeeTin}`,
        employeeTin,
        employeeName: primaryName,
        employerName: records[0]?.taxpayerName || 'Multiple',
        issueType: 'Mismatched Employee Names',
        severity: 'Warning',
        description: `Same Employee TIN (${employeeTin}) reported under divergent names across employers: [${distinctNames.join(' | ')}]. Verify identity.`,
      });
    }

    // Identify all distinct employers (by Taxpayer Name)
    const employerRecordsMap = new Map<string, RawPayeRecord[]>();
    records.forEach(r => {
      const empKey = r.taxpayerName || 'Unknown Employer';
      const list = employerRecordsMap.get(empKey) || [];
      list.push(r);
      employerRecordsMap.set(empKey, list);
    });

    const distinctEmployersCount = employerRecordsMap.size;

    // Check Section 3: First Test - Single Employer vs Multiple Employers
    // If an employee has only one single employer, they do NOT have secondary or concurrent employment.
    // Exclude them from the secondary employment audit report table.
    if (distinctEmployersCount <= 1) {
      continue;
    }

    // =========================================================================
    // MULTIPLE EMPLOYERS: Construct Employment History (Section 4)
    // =========================================================================
    const employerSummaries: EmployerEmploymentSummary[] = [];

    for (const [empName, empRecs] of employerRecordsMap.entries()) {
      const empTin = empRecs[0]?.taxpayerIdentificationNumber || '';

      // Check Government status (Reference list, custom list, or regex)
      let govCheck = checkIsGovernmentEmployer(empName, empTin);
      if (!govCheck.isGov && customGovList.some(c => c.name.toLowerCase() === empName.toLowerCase())) {
        govCheck = { isGov: true, basis: 'Custom Approved Reference List' };
      }

      // Group by yearMonth (filtering Gross Total Income > 0 for active employment per Section 10)
      const monthlyRecords = new Map<string, EmployerMonthlyIncome>();
      let totalGross = 0;
      let totalPaye = 0;
      let highestGross = 0;

      empRecs.forEach(r => {
        const ym = r.yearMonth || 'UNKNOWN';
        const gross = Number(r.grossTotalIncome) || 0;
        const paye = Number(r.totalTaxDeducted) || 0;
        const basic = Number(r.basicSalary) || 0;

        totalGross += gross;
        totalPaye += paye;
        if (gross > highestGross) highestGross = gross;

        const existingMonth = monthlyRecords.get(ym);
        if (existingMonth) {
          existingMonth.grossIncome += gross;
          existingMonth.payeDeducted += paye;
          existingMonth.basicSalary += basic;
        } else {
          monthlyRecords.set(ym, {
            yearMonth: ym,
            grossIncome: gross,
            basicSalary: basic,
            payeDeducted: paye,
            dateStr: r.date
          });
        }
      });

      // Filter months with Gross > 0 for timing analysis
      const activeMonths = Array.from(monthlyRecords.entries())
        .filter(([_, data]) => data.grossIncome > 0)
        .map(([ym, _]) => ym)
        .sort();

      const allReportedMonths = Array.from(monthlyRecords.keys()).sort();
      const firstMonth = activeMonths[0] || allReportedMonths[0] || '';
      const lastMonth = activeMonths[activeMonths.length - 1] || allReportedMonths[allReportedMonths.length - 1] || '';
      const totalActiveMonths = activeMonths.length;
      const avgMonthlyIncome = totalActiveMonths > 0 ? totalGross / totalActiveMonths : totalGross;

      // Continuity check: are there gaps between first and last month?
      let isContinuous = true;
      let gaps = 0;
      if (activeMonths.length > 1) {
        for (let i = 0; i < activeMonths.length - 1; i++) {
          const m1 = activeMonths[i];
          const m2 = activeMonths[i + 1];
          const [y1, mo1] = m1.split('-').map(Number);
          const [y2, mo2] = m2.split('-').map(Number);
          if (!isNaN(y1) && !isNaN(y2)) {
            const diffMonths = (y2 - y1) * 12 + (mo2 - mo1);
            if (diffMonths > 1) {
              isContinuous = false;
              gaps += (diffMonths - 1);
            }
          }
        }
      }

      employerSummaries.push({
        taxpayerName: empName,
        taxpayerTin: empTin,
        employerType: govCheck.isGov ? 'Government' : 'Private',
        isGovernment: govCheck.isGov,
        governmentBasis: govCheck.basis,
        firstMonth,
        lastMonth,
        totalMonths: totalActiveMonths,
        totalGrossIncome: totalGross,
        averageMonthlyIncome: avgMonthlyIncome,
        highestMonthlyIncome: highestGross,
        totalPayeDeducted: totalPaye,
        isContinuous,
        paymentGaps: gaps,
        monthlyRecords
      });
    }

    // =========================================================================
    // SECTION 8: CONCURRENT MONTH TEST
    // "For each Employee Tin and each Year-Month:
    // Determine whether Employer A paid employment income AND Employer B paid
    // employment income during the SAME month (Gross Total Income > 0)"
    // =========================================================================
    const allMonthsSet = new Set<string>();
    employerSummaries.forEach(emp => {
      for (const [ym, data] of emp.monthlyRecords.entries()) {
        if (data.grossIncome > 0) {
          allMonthsSet.add(ym);
        }
      }
    });

    const sortedAllMonths = Array.from(allMonthsSet).sort();
    const concurrentMonthsList: string[] = [];
    const concurrentMonthDetails: ConcurrentMonthDetail[] = [];

    sortedAllMonths.forEach(ym => {
      const payingEmployers = employerSummaries.filter(emp => {
        const m = emp.monthlyRecords.get(ym);
        return m && m.grossIncome > 0;
      });

      if (payingEmployers.length >= 2) {
        concurrentMonthsList.push(ym);
      }
    });

    // =========================================================================
    // CONCURRENT MONTH FILTER
    // Do not include employees who do not have concurrent months,
    // as the secondary employment risk is not manifesting on them.
    // =========================================================================
    if (concurrentMonthsList.length === 0) {
      continue;
    }

    // =========================================================================
    // PRIMARY & SECONDARY EMPLOYER DETERMINATION HIERARCHY
    // 1. Government Employer Rule (Section 5)
    // 2. Highest Employment Income (Section 6)
    // 3. Employment History & Continuity (Section 7)
    // 4. Earliest Sustained Employer
    // =========================================================================
    let primaryEmp: EmployerEmploymentSummary;
    let primaryBasis = '';

    // Hierarchy 1: Government Employer Rule
    // Where employee has a government employer and private during overlapping periods,
    // treat government as PRIMARY.
    const govEmployers = employerSummaries.filter(e => e.isGovernment);
    const privateEmployers = employerSummaries.filter(e => !e.isGovernment);

    if (govEmployers.length > 0 && privateEmployers.length > 0 && concurrentMonthsList.length > 0) {
      // Check if any gov employer overlaps with a private employer
      const overlappingGov = govEmployers.find(gov => {
        return concurrentMonthsList.some(ym => {
          const govHas = (gov.monthlyRecords.get(ym)?.grossIncome || 0) > 0;
          const privHas = privateEmployers.some(p => (p.monthlyRecords.get(ym)?.grossIncome || 0) > 0);
          return govHas && privHas;
        });
      });

      if (overlappingGov) {
        primaryEmp = overlappingGov;
        primaryBasis = `Government-Employer Rule: ${overlappingGov.taxpayerName} is an approved public-sector institution (${overlappingGov.governmentBasis || 'Government Entity'}). Statutory primacy applied.`;
      } else {
        // Gov employer exists, but doesn't strictly overlap in concurrent months
        // Highest monthly income among gov or overall
        govEmployers.sort((a, b) => {
          if (Math.abs(b.averageMonthlyIncome - a.averageMonthlyIncome) > 1000) {
            return b.averageMonthlyIncome - a.averageMonthlyIncome;
          }
          return b.highestMonthlyIncome - a.highestMonthlyIncome;
        });
        primaryEmp = govEmployers[0];
        primaryBasis = `Government-Employer Rule: ${primaryEmp.taxpayerName} is an approved public-sector entity (paying UGX ${Math.round(primaryEmp.averageMonthlyIncome).toLocaleString()}/month average).`;
      }
    } else if (govEmployers.length > 1) {
      // Multiple government employers: evaluate by highest monthly salary paid
      govEmployers.sort((a, b) => {
        if (Math.abs(b.averageMonthlyIncome - a.averageMonthlyIncome) > 1000) {
          return b.averageMonthlyIncome - a.averageMonthlyIncome;
        }
        return b.highestMonthlyIncome - a.highestMonthlyIncome;
      });
      primaryEmp = govEmployers[0];
      primaryBasis = `Government Entity with Highest Public-Sector Monthly Income: ${primaryEmp.taxpayerName} (paying UGX ${Math.round(primaryEmp.averageMonthlyIncome).toLocaleString()}/month average, peak UGX ${primaryEmp.highestMonthlyIncome.toLocaleString()}/month)`;
    } else {
      // Hierarchy 2: Highest Income Rule (Section 6)
      // "Where no government-primary rule applies, compare employment income across employers."
      // "Do not aggregate the salary for the whole year but rather focus on the monthly salary paid to determine the Highest income."
      // "The employer paying the HIGHER monthly employment remuneration is prima facie the PRIMARY employer."
      // "In concurrent employment months, the employer providing the higher monthly income is the primary employer."

      // Helper to compute average monthly income during concurrent months for an employer
      const getConcurrentAvgIncome = (emp: EmployerEmploymentSummary): number => {
        if (concurrentMonthsList.length === 0) return 0;
        let sum = 0;
        let count = 0;
        concurrentMonthsList.forEach(ym => {
          const rec = emp.monthlyRecords.get(ym);
          if (rec && rec.grossIncome > 0) {
            sum += rec.grossIncome;
            count++;
          }
        });
        return count > 0 ? sum / count : 0;
      };

      // Rank employers strictly by monthly salary paid
      const sortedByMonthlyIncome = [...employerSummaries].sort((a, b) => {
        // First priority: monthly salary paid during concurrent (overlapping) months
        const concA = getConcurrentAvgIncome(a);
        const concB = getConcurrentAvgIncome(b);
        if (concA > 0 && concB > 0 && Math.abs(concB - concA) > 1000) {
          return concB - concA;
        }

        // Second priority: average monthly salary paid during active employment months
        if (Math.abs(b.averageMonthlyIncome - a.averageMonthlyIncome) > 1000) {
          return b.averageMonthlyIncome - a.averageMonthlyIncome;
        }

        // Third priority: peak single-month remuneration
        if (b.highestMonthlyIncome !== a.highestMonthlyIncome) {
          return b.highestMonthlyIncome - a.highestMonthlyIncome;
        }

        return b.totalMonths - a.totalMonths;
      });

      const highest = sortedByMonthlyIncome[0];
      const secondHighest = sortedByMonthlyIncome[1];

      // Hierarchy 3 & 4: First Employer / Continuity Rule (Section 7)
      // If monthly income difference is minimal (< 10%) and the other employer has earliest sustained relationship:
      const monthlyDiffRatio = secondHighest
        ? (highest.averageMonthlyIncome - secondHighest.averageMonthlyIncome) / (highest.averageMonthlyIncome || 1)
        : 1;
      const earliestEmp = [...employerSummaries].sort((a, b) => (a.firstMonth || '').localeCompare(b.firstMonth || ''))[0];

      if (monthlyDiffRatio < 0.10 && earliestEmp && earliestEmp.firstMonth < highest.firstMonth && earliestEmp.totalMonths >= highest.totalMonths) {
        primaryEmp = earliestEmp;
        primaryBasis = `First-Employer & Continuity Rule: Earliest sustained employment relationship established at ${earliestEmp.taxpayerName} (${formatMonthName(earliestEmp.firstMonth)} to ${formatMonthName(earliestEmp.lastMonth)}, ${earliestEmp.totalMonths} months, paying UGX ${Math.round(earliestEmp.averageMonthlyIncome).toLocaleString()}/month).`;
      } else {
        primaryEmp = highest;
        const concAvg = getConcurrentAvgIncome(highest);
        if (concAvg > 0 && concurrentMonthsList.length > 0) {
          primaryBasis = `Highest Monthly Income Rule: Highest monthly employment remuneration (paying UGX ${Math.round(concAvg).toLocaleString()}/month during concurrent periods; UGX ${Math.round(highest.averageMonthlyIncome).toLocaleString()}/month overall average across ${highest.totalMonths} active months). Evaluated on monthly salary paid.`;
        } else {
          primaryBasis = `Highest Monthly Income Rule: Highest monthly employment remuneration (averaging UGX ${Math.round(highest.averageMonthlyIncome).toLocaleString()}/month, peak UGX ${highest.highestMonthlyIncome.toLocaleString()}/month across ${highest.totalMonths} active months). Evaluated on monthly salary paid.`;
        }
      }
    }

    // Secondary Employers: all other employers
    const secondarySummaries = employerSummaries.filter(e => e.taxpayerName !== primaryEmp.taxpayerName);

    // Build secondary employers detail array (Section 9: retain each employer separately)
    const secondaryDetails = secondarySummaries.map(sec => {
      // Count how many concurrent months this specific secondary employer had with primary (or other)
      const secConcurrentMonths = sortedAllMonths.filter(ym => {
        const primHas = (primaryEmp.monthlyRecords.get(ym)?.grossIncome || 0) > 0;
        const secHas = (sec.monthlyRecords.get(ym)?.grossIncome || 0) > 0;
        return primHas && secHas;
      });

      let secBasis = '';
      if (primaryEmp.isGovernment && !sec.isGovernment) {
        secBasis = `Classified as Potential Secondary Employer under Government-Employer primacy rule.`;
      } else if (sec.averageMonthlyIncome < primaryEmp.averageMonthlyIncome) {
        secBasis = `Classified as Potential Secondary Employer due to lower monthly remuneration (paying UGX ${Math.round(sec.averageMonthlyIncome).toLocaleString()}/month vs UGX ${Math.round(primaryEmp.averageMonthlyIncome).toLocaleString()}/month for primary).`;
      } else {
        secBasis = `Secondary employment relationship identified based on temporal overlap and payroll timing.`;
      }

      return {
        taxpayerName: sec.taxpayerName,
        taxpayerTin: sec.taxpayerTin,
        employerType: sec.employerType,
        firstSecondaryEmploymentMonth: sec.firstMonth,
        lastSecondaryEmploymentMonth: sec.lastMonth,
        secondaryEmployerTotalIncome: sec.totalGrossIncome,
        secondaryEmployerAvgMonthlyIncome: sec.averageMonthlyIncome,
        secondaryEmployerPaye: sec.totalPayeDeducted,
        determinationBasis: secBasis,
        concurrentMonthsCount: secConcurrentMonths.length
      };
    });

    // Primary representative secondary employer for main column display
    // Sort secondary employers by concurrent months descending, then monthly income descending
    secondaryDetails.sort((a, b) => {
      if (b.concurrentMonthsCount !== a.concurrentMonthsCount) {
        return b.concurrentMonthsCount - a.concurrentMonthsCount;
      }
      return b.secondaryEmployerAvgMonthlyIncome - a.secondaryEmployerAvgMonthlyIncome;
    });

    const topSecondary = secondaryDetails[0] || {
      taxpayerName: 'None',
      taxpayerTin: '',
      employerType: 'Unknown' as EmployerType,
      firstSecondaryEmploymentMonth: '',
      lastSecondaryEmploymentMonth: '',
      secondaryEmployerTotalIncome: 0,
      secondaryEmployerAvgMonthlyIncome: 0,
      secondaryEmployerPaye: 0,
      determinationBasis: 'None',
      concurrentMonthsCount: 0
    };

    // =========================================================================
    // SECTION 13: PAYE ANALYSIS DURING CONCURRENT MONTHS
    // Calculate for each concurrent employment month:
    // - Total employment income from all employers
    // - PAYE deducted by each employer
    // - Total PAYE deducted
    // - Potential PAYE exposure under Uganda Income Tax Act
    // =========================================================================
    let totalIncomeInConcurrentMonths = 0;
    let totalPayeInConcurrentMonths = 0;
    let totalPotentialUnderpayment = 0;

    concurrentMonthsList.forEach(ym => {
      const primRec = primaryEmp.monthlyRecords.get(ym);
      const primIncome = primRec?.grossIncome || 0;
      const primPaye = primRec?.payeDeducted || 0;

      const secIncomes: { [name: string]: number } = {};
      const secPayes: { [name: string]: number } = {};
      let monthTotalIncome = primIncome;
      let monthTotalPaye = primPaye;

      secondarySummaries.forEach(sec => {
        const secRec = sec.monthlyRecords.get(ym);
        const sIncome = secRec?.grossIncome || 0;
        const sPaye = secRec?.payeDeducted || 0;
        if (sIncome > 0) {
          secIncomes[sec.taxpayerName] = sIncome;
          secPayes[sec.taxpayerName] = sPaye;
          monthTotalIncome += sIncome;
          monthTotalPaye += sPaye;
        }
      });

      // Calculate combined tax due on total employment income for this month using applicable date-dependent brackets
      const combinedTaxDue = computeUgandaMonthlyPaye(monthTotalIncome, ym);
      const underpayment = Math.max(0, combinedTaxDue - monthTotalPaye);

      // Compute statutory secondary PAYE required at flat/fixed rate (30% pre-April 2026, 40% effective 1st April 2026)
      let monthStatutorySecondaryPaye = 0;
      let monthActualSecondaryPaye = 0;
      Object.entries(secIncomes).forEach(([secName, secGross]) => {
        monthStatutorySecondaryPaye += computeStatutorySecondaryPaye(secGross, ym);
        monthActualSecondaryPaye += (secPayes[secName] || 0);
      });
      const monthSecondaryShortfall = Math.max(0, monthStatutorySecondaryPaye - monthActualSecondaryPaye);

      totalIncomeInConcurrentMonths += monthTotalIncome;
      totalPayeInConcurrentMonths += monthTotalPaye;
      totalPotentialUnderpayment += underpayment;

      concurrentMonthDetails.push({
        yearMonth: ym,
        primaryIncome: primIncome,
        primaryPaye: primPaye,
        secondaryIncomes: secIncomes,
        secondaryPayes: secPayes,
        totalIncome: monthTotalIncome,
        totalPayeDeducted: monthTotalPaye,
        estimatedUgandaPayeDue: combinedTaxDue,
        potentialPayeUnderpayment: underpayment,
        statutorySecondaryPayeDue: monthStatutorySecondaryPaye,
        secondaryWithholdingShortfall: monthSecondaryShortfall,
        taxRegimeLabel: isPostApril2026(ym)
          ? 'Flat 40% Secondary Rate (Effective 1 Apr 2026)'
          : 'Statutory 30% Flat Rate (Until 31 Mar 2026)'
      });
    });

    // =========================================================================
    // SECTION 12 & 14: EMPLOYMENT CHANGE TEST & RISK CLASSIFICATION
    // =========================================================================
    let classification: EmploymentRelationship;
    let riskRating: RiskRating;
    let reasonForFlag = '';
    let action = '';

    const numConcurrent = concurrentMonthsList.length;

    if (numConcurrent >= 2) {
      classification = 'Potential Secondary Employment';
      riskRating = 'HIGH RISK';
      reasonForFlag = primaryEmp.isGovernment
        ? `Simultaneous employment between public-sector entity (${primaryEmp.taxpayerName}) and private/other employer(s) across ${numConcurrent} overlapping months.`
        : `Sustained concurrent employment across ${numConcurrent} months with multiple employers paying income in the same payroll period.`;
      action = 'Issue formal URA Notice of Inquiry under Section 126 PAYE Regulations; request employment contracts and reconcile cumulative PAYE returns.';
    } else if (numConcurrent === 1) {
      classification = 'Potential Secondary Employment';
      riskRating = 'MEDIUM RISK';
      reasonForFlag = `Single month (${formatMonthName(concurrentMonthsList[0])}) with simultaneous employment income. May represent transition overlap, terminal leave payout, or genuine secondary employment.`;
      action = 'Review exit/termination dates and payroll remarks from both employers to verify if overlapping month was a transition settlement.';
    } else {
      // 0 Concurrent months: Check if sequential (Change of employment) or intermittent
      // Check if periods overlap at all
      const primFirst = primaryEmp.firstMonth;
      const primLast = primaryEmp.lastMonth;

      // Check if employers alternate
      let isIntermittent = false;
      if (employerSummaries.length === 2) {
        const empA = employerSummaries[0];
        const empB = employerSummaries[1];
        const monthsA = Array.from(empA.monthlyRecords.keys()).filter(m => (empA.monthlyRecords.get(m)?.grossIncome || 0) > 0);
        const monthsB = Array.from(empB.monthlyRecords.keys()).filter(m => (empB.monthlyRecords.get(m)?.grossIncome || 0) > 0);

        // Check if interspersed (e.g. A, B, A, B)
        const combined = [...monthsA.map(m => ({ m, emp: 'A' })), ...monthsB.map(m => ({ m, emp: 'B' }))]
          .sort((a, b) => a.m.localeCompare(b.m));
        
        let alternations = 0;
        for (let i = 0; i < combined.length - 1; i++) {
          if (combined[i].emp !== combined[i + 1].emp) alternations++;
        }
        if (alternations >= 3) {
          isIntermittent = true;
        }
      }

      if (isIntermittent) {
        classification = 'Insufficient evidence / intermittent employment – Officer verification required';
        riskRating = 'MEDIUM RISK';
        reasonForFlag = 'Intermittent or alternating payment patterns across employers with no exact single-month overlap. Requires officer verification.';
        action = 'Cross-examine bank statements, appointment letters, and consult employer PAYE schedules to clarify nature of alternating payments.';
      } else {
        classification = 'Likely Change of Employment – No strong concurrent employment indicator';
        riskRating = 'LOW RISK';
        reasonForFlag = 'Multiple employers recorded in the year but payments appear sequential with no concurrent payroll months.';
        action = 'Routine file check. Verify that change of employment dates match NSSF / URA notification records.';
      }
    }

    // Check additional Data Quality condition from Section 17:
    // "The same employee appears to have simultaneous government employment and multiple private employers"
    const isGovWithMultiplePrivate = primaryEmp.isGovernment && secondarySummaries.length >= 2 && numConcurrent > 0;
    if (isGovWithMultiplePrivate) {
      dqIssues.push({
        id: `dq-gov-multi-${employeeTin}`,
        employeeTin,
        employeeName: primaryName,
        employerName: primaryEmp.taxpayerName,
        issueType: 'Simultaneous Govt & Multiple Private Employers',
        severity: 'Critical',
        description: `Employee ${primaryName} (${employeeTin}) holds simultaneous public-sector employment at ${primaryEmp.taxpayerName} alongside ${secondarySummaries.length} private employers (${secondarySummaries.map(s => s.taxpayerName).join(', ')}). Potential Public Service Standing Orders conflict.`,
      });
    }

    // =========================================================================
    // SECTION 16: NARRATIVE EXPLANATION REQUIREMENT
    // "Every flagged employee must have an understandable explanation."
    // Follow the URA official narrative standard from Section 16.
    // =========================================================================
    let narrative = '';
    const formattedConcurrentMonths = concurrentMonthsList.map(formatMonthName);

    if (numConcurrent > 0) {
      const secNamesList = secondaryDetails.map(s => `${s.taxpayerName} (UGX ${s.secondaryEmployerTotalIncome.toLocaleString()})`).join(' and ');
      const secMonthsStr = formattedConcurrentMonths.length <= 3 
        ? formattedConcurrentMonths.join(', ') 
        : `${formattedConcurrentMonths.slice(0, 3).join(', ')} and ${formattedConcurrentMonths.length - 3} other month(s)`;

      narrative = `Employee TIN ${employeeTin} (${primaryName}) received employment income concurrently in ${secMonthsStr}. ` +
        `${primaryEmp.taxpayerName} is classified as ${primaryEmp.employerType.toLowerCase()} employer and has therefore been treated as the primary employer (${primaryBasis}). ` +
        `${secondaryDetails.map(s => s.taxpayerName).join(', ')} is classified as the potential secondary employer(s). ` +
        `During the concurrent period, the employee received UGX ${totalIncomeInConcurrentMonths.toLocaleString()} in combined employment income. ` +
        `Total PAYE deducted across employers was UGX ${totalPayeInConcurrentMonths.toLocaleString()}, compared to an estimated UGX ${(totalPayeInConcurrentMonths + totalPotentialUnderpayment).toLocaleString()} under cumulative progressive rates ` +
        `(Potential PAYE exposure: UGX ${totalPotentialUnderpayment.toLocaleString()}). PAYE treatment should be verified by the compliance officer.`;
    } else if (classification.includes('Change of Employment')) {
      const sortedEmpPeriods = [...employerSummaries].sort((a, b) => (a.firstMonth || '').localeCompare(b.firstMonth || ''));
      const periodDescriptions = sortedEmpPeriods.map(e => `${e.taxpayerName} from ${formatMonthName(e.firstMonth)} to ${formatMonthName(e.lastMonth)} (UGX ${e.totalGrossIncome.toLocaleString()})`).join(', followed by ');
      narrative = `Employee TIN ${employeeTin} (${primaryName}) appeared under ${employerSummaries.length} employers during the period: ${periodDescriptions}. ` +
        `Analysis of payment months indicates sequential employment with 0 overlapping concurrent months. ` +
        `The data strongly suggests a standard change of employment rather than secondary employment.`;
    } else {
      narrative = `Employee TIN ${employeeTin} (${primaryName}) received income from ${employerSummaries.length} employers (${employerSummaries.map(e => e.taxpayerName).join(' and ')}). ` +
        `Payments appear intermittent without direct month-on-month concurrent overlap. Officer verification is required to confirm whether this reflects freelance, contractual, or overlapping engagements.`;
    }

    const employeeDqFlags = dqIssues.filter(d => d.employeeTin === employeeTin).map(d => d.description);

    flaggedEmployees.push({
      employeeTin,
      employeeName: primaryName,
      allNamesObserved: distinctNames,
      classification,
      hasConcurrentEmployment: numConcurrent > 0,
      primaryEmployer: primaryEmp.taxpayerName,
      primaryEmployerTin: primaryEmp.taxpayerTin,
      primaryEmployerType: primaryEmp.employerType,
      firstPrimaryEmploymentMonth: primaryEmp.firstMonth,
      lastPrimaryEmploymentMonth: primaryEmp.lastMonth,
      primaryEmployerTotalIncome: primaryEmp.totalGrossIncome,
      primaryEmployerAvgMonthlyIncome: primaryEmp.averageMonthlyIncome,
      primaryEmployerPaye: primaryEmp.totalPayeDeducted,
      primaryEmployerDeterminationBasis: primaryBasis,
      secondaryEmployers: secondaryDetails,
      secondaryEmployer: topSecondary.taxpayerName,
      secondaryEmployerType: topSecondary.employerType,
      firstSecondaryEmploymentMonth: topSecondary.firstSecondaryEmploymentMonth,
      lastSecondaryEmploymentMonth: topSecondary.lastSecondaryEmploymentMonth,
      secondaryEmployerTotalIncome: topSecondary.secondaryEmployerTotalIncome,
      secondaryEmployerAvgMonthlyIncome: topSecondary.secondaryEmployerAvgMonthlyIncome,
      secondaryEmployerPaye: topSecondary.secondaryEmployerPaye,
      secondaryEmployerDeterminationBasis: topSecondary.determinationBasis,
      numberOfConcurrentMonths: numConcurrent,
      concurrentMonths: concurrentMonthsList,
      concurrentMonthDetails,
      totalEmploymentIncomeDuringConcurrentMonths: totalIncomeInConcurrentMonths,
      totalPayeDuringConcurrentMonths: totalPayeInConcurrentMonths,
      totalPotentialPayeUnderpayment: totalPotentialUnderpayment,
      riskRating,
      reasonForFlag,
      narrativeExplanation: narrative,
      recommendedOfficerAction: action,
      dataQualityIssues: employeeDqFlags,
      hasDataQualityIssue: employeeDqFlags.length > 0,
      allEmployers: employerSummaries
    });
  }

  // Sort: HIGH RISK first, then MEDIUM RISK, then LOW RISK, then NO INDICATOR
  const riskPriority: { [key in RiskRating]: number } = {
    'HIGH RISK': 1,
    'MEDIUM RISK': 2,
    'LOW RISK': 3,
    'NO INDICATOR': 4
  };

  flaggedEmployees.sort((a, b) => {
    const diff = riskPriority[a.riskRating] - riskPriority[b.riskRating];
    if (diff !== 0) return diff;
    return b.totalPotentialPayeUnderpayment - a.totalPotentialPayeUnderpayment;
  });

  return {
    flaggedEmployees,
    dataQualityIssues: dqIssues,
    totalRecordsProcessed: cleanRecords.length,
    totalUniqueEmployees: employeeGroups.size,
    totalUniqueEmployers: allEmployerNames.size
  };
}
