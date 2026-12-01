export interface RawPayeRecord {
  id?: string;
  taxpayerName: string; // Employer Name
  taxpayerIdentificationNumber: string; // Employer TIN
  employeeTin: string; // Primary employee identifier
  employeeName: string;
  basicSalary: number;
  totalTaxDeducted: number; // PAYE deducted
  grossTotalIncome: number;
  originalGrossTotalIncome?: number;
  wasGrossRecomputed?: boolean;
  recomputedGrossDifference?: number;
  housingAllowance?: number;
  housingBeneficialAmount?: number;
  otherTaxAllowanceLeaveAmount?: number;
  otherTaxAllowanceMedicalAmount?: number;
  otherTaxableBeneficialAmount?: number;
  otherTaxableAllowance?: number;
  otherTaxAllowanceOvertimeAmount?: number;
  otherTaxAllowanceTransportAmount?: number;
  domesticServiceBeneficialAmount?: number;
  mtrvBeneficialAmount?: number;
  calendarYear: number | string;
  date: string; // e.g. "2026-03-31", "2026-03", "03/2026"
  yearMonth?: string; // Standardized "YYYY-MM"
}

export type EmployerType = 'Government' | 'Private' | 'Parastatal' | 'NGO' | 'Unknown';

export interface EmployerMonthlyIncome {
  yearMonth: string; // e.g. "2026-03"
  grossIncome: number;
  basicSalary: number;
  payeDeducted: number;
  dateStr: string;
}

export interface EmployerEmploymentSummary {
  taxpayerName: string;
  taxpayerTin: string;
  employerType: EmployerType;
  isGovernment: boolean;
  governmentBasis?: string;
  firstMonth: string;
  lastMonth: string;
  totalMonths: number;
  totalGrossIncome: number;
  averageMonthlyIncome: number;
  highestMonthlyIncome: number;
  totalPayeDeducted: number;
  isContinuous: boolean;
  paymentGaps: number;
  monthlyRecords: Map<string, EmployerMonthlyIncome>;
}

export type RiskRating = 'HIGH RISK' | 'MEDIUM RISK' | 'LOW RISK' | 'NO INDICATOR';

export type EmploymentRelationship = 
  | 'Single Employer – No Secondary Employment Indicator'
  | 'Potential Secondary Employment'
  | 'Likely Change of Employment – No strong concurrent employment indicator'
  | 'Insufficient evidence / intermittent employment – Officer verification required';

export interface ConcurrentMonthDetail {
  yearMonth: string;
  primaryIncome: number;
  primaryPaye: number;
  secondaryIncomes: { [employerName: string]: number };
  secondaryPayes: { [employerName: string]: number };
  totalIncome: number;
  totalPayeDeducted: number;
  estimatedUgandaPayeDue: number; // Calculated on combined monthly gross
  potentialPayeUnderpayment: number;
  statutorySecondaryPayeDue?: number; // Secondary gross at highest marginal rate
  secondaryWithholdingShortfall?: number; // statutorySecondaryPayeDue - actual secondary PAYE
  taxRegimeLabel?: string;
}

export interface FlaggedEmployeeRecord {
  employeeTin: string;
  employeeName: string;
  allNamesObserved: string[];
  classification: EmploymentRelationship;
  hasConcurrentEmployment: boolean;

  // Primary Employer
  primaryEmployer: string;
  primaryEmployerTin: string;
  primaryEmployerType: EmployerType;
  firstPrimaryEmploymentMonth: string;
  lastPrimaryEmploymentMonth: string;
  primaryEmployerTotalIncome: number;
  primaryEmployerAvgMonthlyIncome: number;
  primaryEmployerPaye: number;
  primaryEmployerDeterminationBasis: string;

  // Secondary Employer(s) - retaining each separately
  secondaryEmployers: {
    taxpayerName: string;
    taxpayerTin: string;
    employerType: EmployerType;
    firstSecondaryEmploymentMonth: string;
    lastSecondaryEmploymentMonth: string;
    secondaryEmployerTotalIncome: number;
    secondaryEmployerAvgMonthlyIncome: number;
    secondaryEmployerPaye: number;
    determinationBasis: string;
    concurrentMonthsCount: number;
  }[];

  // Primary representative secondary employer for tabular view
  secondaryEmployer: string;
  secondaryEmployerType: EmployerType;
  firstSecondaryEmploymentMonth: string;
  lastSecondaryEmploymentMonth: string;
  secondaryEmployerTotalIncome: number;
  secondaryEmployerAvgMonthlyIncome: number;
  secondaryEmployerPaye: number;
  secondaryEmployerDeterminationBasis: string;

  // Concurrent metrics
  numberOfConcurrentMonths: number;
  concurrentMonths: string[]; // List of Year-Months e.g. ["2026-03", "2026-04"]
  concurrentMonthDetails: ConcurrentMonthDetail[];

  totalEmploymentIncomeDuringConcurrentMonths: number;
  totalPayeDuringConcurrentMonths: number;
  totalPotentialPayeUnderpayment: number;

  riskRating: RiskRating;
  reasonForFlag: string;
  narrativeExplanation: string;
  recommendedOfficerAction: string;

  // Data Quality Flags
  dataQualityIssues: string[];
  hasDataQualityIssue: boolean;

  // Raw summaries
  allEmployers: EmployerEmploymentSummary[];
}

export interface EmployerSecondaryStaffItem {
  employeeTin: string;
  employeeName: string;
  primaryEmployerName: string;
  primaryEmployerTin: string;
  concurrentMonths: string[];
  totalGrossPaid: number;
  actualPayeDeducted: number;
  expectedSecondaryPaye: number;
  primaryProgressivePaye?: number; // What normal progressive primary brackets would yield
  underpaymentShortfall: number;
  effectiveRate: number;
  withholdingFinding: string;
  failedToApplyHighestMarginalRate?: boolean;
  taxRegime?: string;
  flaggedRecord: FlaggedEmployeeRecord;
  monthlyBreakdown: {
    yearMonth: string;
    grossPaid: number;
    actualPayeDeducted: number;
    expectedSecondaryPaye: number;
    primaryProgressivePaye: number;
    shortfall: number;
    effectiveRate: number;
  }[];
}

export interface EmployerPrimaryStaffItem {
  employeeTin: string;
  employeeName: string;
  secondaryEmployerNames: string[];
  concurrentMonths: string[];
  totalGrossPaid: number;
  totalPayeDeducted: number;
  flaggedRecord: FlaggedEmployeeRecord;
}

export type EmployerRemittanceStatus = 
  | 'DOES_NOT_REMIT' 
  | 'UNDER_REMITTING' 
  | 'COMPLIANT_REMITTANT' 
  | 'PRIMARY_ONLY' 
  | 'NO_CONCURRENT';

export interface EmployerComplianceProfile {
  taxpayerName: string;
  taxpayerTin: string;
  employerType: EmployerType;
  isGovernment: boolean;
  governmentBasis?: string;

  // Secondary Role Metrics (Where this employer is the secondary employer)
  secondaryStaff: EmployerSecondaryStaffItem[];
  secondaryEmployeesCount: number;
  totalSecondaryGross: number;
  totalSecondaryPayeRemitted: number;
  totalExpectedSecondaryPaye: number; // At flat 30% statutory rate
  totalUnderpaymentShortfall: number; // Potential assessment on this employer
  effectiveSecondaryRate: number; // e.g. 0.15 = 15%

  // Primary Role Metrics (Where this employer is the primary employer)
  primaryStaff: EmployerPrimaryStaffItem[];
  primaryEmployeesCount: number;

  // Remittance verdict
  remittanceStatus: EmployerRemittanceStatus;
  remittanceStatusLabel: string;
  remittanceStatusDescription: string;
  recommendedAction: string;
}

export interface DataQualityReportItem {
  id: string;
  employeeTin: string;
  employeeName: string;
  employerName: string;
  issueType: 
    | 'Mismatched Employee Names'
    | 'Multiple Employer TINs/Names'
    | 'Missing Employee TIN'
    | 'Ambiguous Employer Identity'
    | 'Invalid or Missing Date'
    | 'Negative or Abnormal Gross Income'
    | 'Simultaneous Govt & Multiple Private Employers'
    | 'Unexplained Employment Gap'
    | 'Gross Total Income Discrepancy';
  severity: 'Warning' | 'Critical';
  description: string;
  yearMonth?: string;
  rawRecordId?: string;
}
