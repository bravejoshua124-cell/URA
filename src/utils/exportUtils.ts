import { FlaggedEmployeeRecord, DataQualityReportItem, EmployerComplianceProfile } from '../types';
import { computeStatutorySecondaryPaye } from './payeEngine';

/**
 * Exports Secondary Withholding Audit Schedule for the SELECTED EMPLOYER to CSV.
 * Incorporates:
 * - Employee TIN
 * - Employee Name
 * - Primary Employer
 * - Primary Employer TIN
 * - Secondary Employer
 * - Secondary Employer TIN
 * - Month Under Secondary Employment (per row, not concatenated)
 * - Gross Pay (For Secondary Employer)
 * - PAYE Remitted (Secondary Employer)
 * - Actual PAYE under Flat/Fixed Rate (30% / 40%)
 * - Shortfall (Variance between remitted and actual)
 * - Audit Finding & Tax Regime
 */
export function exportSelectedEmployerAuditToCsv(
  profile: EmployerComplianceProfile,
  selectedMonthFilter: string = 'ALL'
): void {
  const headers = [
    'Employee TIN',
    'Employee Name',
    'Primary Employer',
    'Primary Employer TIN',
    'Secondary Employer',
    'Secondary Employer TIN',
    'Month Under Secondary Employment',
    'Gross Pay (Secondary Employer) [UGX]',
    'PAYE Remitted (Secondary Employer) [UGX]',
    'Actual PAYE Under Flat Rate (30%/40%) [UGX]',
    'Shortfall (Variance) [UGX]',
    'Effective Remitted Rate (%)',
    'Statutory Audit Finding',
    'Tax Regime'
  ];

  const rows: (string | number)[][] = [];

  profile.secondaryStaff.forEach(s => {
    if (s.monthlyBreakdown && s.monthlyBreakdown.length > 0) {
      s.monthlyBreakdown.forEach(mb => {
        if (selectedMonthFilter !== 'ALL' && mb.yearMonth !== selectedMonthFilter) return;

        rows.push([
          `"${s.employeeTin}"`,
          `"${s.employeeName.replace(/"/g, '""')}"`,
          `"${s.primaryEmployerName.replace(/"/g, '""')}"`,
          `"${s.primaryEmployerTin}"`,
          `"${profile.taxpayerName.replace(/"/g, '""')}"`,
          `"${profile.taxpayerTin}"`,
          `"${mb.yearMonth}"`,
          Math.round(mb.grossPaid),
          Math.round(mb.actualPayeDeducted),
          Math.round(mb.expectedSecondaryPaye),
          Math.round(mb.shortfall),
          `${(mb.effectiveRate * 100).toFixed(1)}%`,
          `"${s.withholdingFinding.replace(/"/g, '""')}"`,
          `"${s.taxRegime || 'Income Tax Act Cap 338'}"`
        ]);
      });
    } else {
      s.concurrentMonths.forEach(m => {
        if (selectedMonthFilter !== 'ALL' && m !== selectedMonthFilter) return;
        const div = Math.max(1, s.concurrentMonths.length);
        const g = Math.round(s.totalGrossPaid / div);
        const r = Math.round(s.actualPayeDeducted / div);
        const exp = computeStatutorySecondaryPaye(g, m);
        const sf = Math.max(0, exp - r);

        rows.push([
          `"${s.employeeTin}"`,
          `"${s.employeeName.replace(/"/g, '""')}"`,
          `"${s.primaryEmployerName.replace(/"/g, '""')}"`,
          `"${s.primaryEmployerTin}"`,
          `"${profile.taxpayerName.replace(/"/g, '""')}"`,
          `"${profile.taxpayerTin}"`,
          `"${m}"`,
          g,
          r,
          exp,
          sf,
          `${(s.effectiveRate * 100).toFixed(1)}%`,
          `"${s.withholdingFinding.replace(/"/g, '""')}"`,
          `"${s.taxRegime || 'Income Tax Act Cap 338'}"`
        ]);
      });
    }
  });

  // Calculate totals
  const totalGross = rows.reduce((acc, r) => acc + (typeof r[7] === 'number' ? (r[7] as number) : 0), 0);
  const totalRemitted = rows.reduce((acc, r) => acc + (typeof r[8] === 'number' ? (r[8] as number) : 0), 0);
  const totalExpected = rows.reduce((acc, r) => acc + (typeof r[9] === 'number' ? (r[9] as number) : 0), 0);
  const totalShortfall = rows.reduce((acc, r) => acc + (typeof r[10] === 'number' ? (r[10] as number) : 0), 0);

  const totalRow = [
    '"TOTALS"',
    `"${rows.length} Monthly Audit Records"`,
    '""',
    '""',
    `"${profile.taxpayerName.replace(/"/g, '""')}"`,
    `"${profile.taxpayerTin}"`,
    selectedMonthFilter === 'ALL' ? '"All Concurrent Months"' : `"${selectedMonthFilter}"`,
    totalGross,
    totalRemitted,
    totalExpected,
    totalShortfall,
    totalGross > 0 ? `${((totalRemitted / totalGross) * 100).toFixed(1)}%` : '0%',
    '"Total Withholding Assessment Under Cap 338 S.126"',
    '""'
  ];

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(row => row.join(',')), totalRow.join(',')].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const sanitizedName = profile.taxpayerName.replace(/[^a-zA-Z0-9]/g, '_');
  link.setAttribute('download', `URA_Secondary_PAYE_Audit_${sanitizedName}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports flagged employee records to CSV strictly incorporating all 25 fields
 * defined in Section 15 of the URA Employment-Income Analysis specification.
 */
export function exportAnalysisToCsv(records: FlaggedEmployeeRecord[]): void {
  const headers = [
    'Employee Tin',
    'Employee Name',
    'Primary Employer',
    'Primary Employer Type',
    'Secondary Employer',
    'Secondary Employer Type',
    'First Primary Employment Month',
    'First Secondary Employment Month',
    'Last Primary Employment Month',
    'Last Secondary Employment Month',
    'Number of Concurrent Months',
    'Concurrent Months',
    'Primary Employer Total Income (UGX)',
    'Secondary Employer Total Income (UGX)',
    'Primary Employer Average Monthly Income (UGX)',
    'Secondary Employer Average Monthly Income (UGX)',
    'Primary Employer PAYE (UGX)',
    'Secondary Employer PAYE (UGX)',
    'Total Employment Income During Concurrent Months (UGX)',
    'Total PAYE During Concurrent Months (UGX)',
    'Potential PAYE Exposure (UGX)',
    'Primary Employer Determination Basis',
    'Secondary Employer Determination Basis',
    'Risk Rating',
    'Reason for Flag',
    'Recommended Officer Action',
    'Narrative Explanation'
  ];

  const rows = records.map(r => {
    return [
      `"${r.employeeTin}"`,
      `"${r.employeeName.replace(/"/g, '""')}"`,
      `"${r.primaryEmployer.replace(/"/g, '""')}"`,
      `"${r.primaryEmployerType}"`,
      `"${r.secondaryEmployer.replace(/"/g, '""')}"`,
      `"${r.secondaryEmployerType}"`,
      `"${r.firstPrimaryEmploymentMonth}"`,
      `"${r.firstSecondaryEmploymentMonth}"`,
      `"${r.lastPrimaryEmploymentMonth}"`,
      `"${r.lastSecondaryEmploymentMonth}"`,
      r.numberOfConcurrentMonths,
      `"${r.concurrentMonths.join('; ')}"`,
      Math.round(r.primaryEmployerTotalIncome),
      Math.round(r.secondaryEmployerTotalIncome),
      Math.round(r.primaryEmployerAvgMonthlyIncome),
      Math.round(r.secondaryEmployerAvgMonthlyIncome),
      Math.round(r.primaryEmployerPaye),
      Math.round(r.secondaryEmployerPaye),
      Math.round(r.totalEmploymentIncomeDuringConcurrentMonths),
      Math.round(r.totalPayeDuringConcurrentMonths),
      Math.round(r.totalPotentialPayeUnderpayment),
      `"${r.primaryEmployerDeterminationBasis.replace(/"/g, '""')}"`,
      `"${r.secondaryEmployerDeterminationBasis.replace(/"/g, '""')}"`,
      `"${r.riskRating}"`,
      `"${r.reasonForFlag.replace(/"/g, '""')}"`,
      `"${r.recommendedOfficerAction.replace(/"/g, '""')}"`,
      `"${r.narrativeExplanation.replace(/"/g, '""')}"`
    ];
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(row => row.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `URA_Secondary_Employment_Analysis_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports Data Quality anomalies to CSV for officer audit verification.
 */
export function exportDataQualityToCsv(issues: DataQualityReportItem[]): void {
  const headers = [
    'Log ID',
    'Employee TIN',
    'Employee Name',
    'Taxpayer / Employer Name',
    'Issue Type',
    'Severity',
    'Year-Month',
    'Description'
  ];

  const rows = issues.map(i => [
    `"${i.id}"`,
    `"${i.employeeTin}"`,
    `"${(i.employeeName || '').replace(/"/g, '""')}"`,
    `"${(i.employerName || '').replace(/"/g, '""')}"`,
    `"${i.issueType}"`,
    `"${i.severity}"`,
    `"${i.yearMonth || 'N/A'}"`,
    `"${i.description.replace(/"/g, '""')}"`
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(row => row.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `URA_Data_Quality_Exceptions_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
