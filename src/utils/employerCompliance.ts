import { 
  FlaggedEmployeeRecord, 
  RawPayeRecord, 
  EmployerComplianceProfile, 
  EmployerSecondaryStaffItem, 
  EmployerPrimaryStaffItem,
  EmployerType
} from '../types';
import { checkIsGovernmentEmployer } from '../data/governmentEntities';
import { 
  computeStatutorySecondaryPaye, 
  computeUgandaMonthlyPaye,
  isPostJuly2026,
  isPostApril2026,
  getSecondaryFlatRateInfo
} from './payeEngine';

/**
 * Builds compliance profiles for all distinct employers involved in PAYE returns,
 * with particular focus on secondary PAYE withholding compliance under Cap 338 Section 126.
 */
export function buildEmployerComplianceProfiles(
  flaggedEmployees: FlaggedEmployeeRecord[],
  rawRecords: RawPayeRecord[]
): {
  profiles: EmployerComplianceProfile[];
  profilesByName: Map<string, EmployerComplianceProfile>;
  secondaryRiskEmployers: EmployerComplianceProfile[];
} {
  // 1. Collect all distinct employer names and basic metadata
  const employerMetaMap = new Map<string, {
    name: string;
    tin: string;
    employerType: EmployerType;
    isGovernment: boolean;
    basis?: string;
  }>();

  rawRecords.forEach(r => {
    const name = (r.taxpayerName || '').trim();
    if (!name) return;
    if (!employerMetaMap.has(name)) {
      const govCheck = checkIsGovernmentEmployer(name, r.taxpayerIdentificationNumber);
      employerMetaMap.set(name, {
        name,
        tin: (r.taxpayerIdentificationNumber || '').trim(),
        employerType: govCheck.isGov ? 'Government' : 'Private',
        isGovernment: govCheck.isGov,
        basis: govCheck.basis
      });
    }
  });

  // Ensure any employers in flagged records are also tracked
  flaggedEmployees.forEach(emp => {
    if (emp.primaryEmployer && !employerMetaMap.has(emp.primaryEmployer)) {
      employerMetaMap.set(emp.primaryEmployer, {
        name: emp.primaryEmployer,
        tin: emp.primaryEmployerTin,
        employerType: emp.primaryEmployerType,
        isGovernment: emp.primaryEmployerType === 'Government',
        basis: emp.primaryEmployerDeterminationBasis
      });
    }
    emp.secondaryEmployers.forEach(sec => {
      if (sec.taxpayerName && !employerMetaMap.has(sec.taxpayerName)) {
        employerMetaMap.set(sec.taxpayerName, {
          name: sec.taxpayerName,
          tin: sec.taxpayerTin,
          employerType: sec.employerType,
          isGovernment: sec.employerType === 'Government',
          basis: sec.determinationBasis
        });
      }
    });
  });

  const profilesMap = new Map<string, EmployerComplianceProfile>();

  // 2. Compute profiles for each employer
  employerMetaMap.forEach((meta, employerName) => {
    const secondaryStaff: EmployerSecondaryStaffItem[] = [];
    const primaryStaff: EmployerPrimaryStaffItem[] = [];

    // Check flagged employees (who have concurrent months)
    flaggedEmployees.forEach(emp => {
      // Is this employer a Secondary Employer for this employee?
      const isSec = emp.secondaryEmployers.some(s => s.taxpayerName.toLowerCase() === employerName.toLowerCase());
      if (isSec) {
        // Compute gross and actual PAYE paid by this employer during concurrent months,
        // and compute statutory secondary PAYE (highest marginal rate) vs normal primary PAYE
        let empGross = 0;
        let empPaye = 0;
        let expectedSecPaye = 0;
        let primaryProgressivePaye = 0;
        const activeOverlapMonths: string[] = [];
        const regimesUsed = new Set<string>();
        const monthlyBreakdown: EmployerSecondaryStaffItem['monthlyBreakdown'] = [];

        emp.concurrentMonthDetails.forEach(cmd => {
          // Check secondary employers in this month
          let matchedMonthGross = 0;
          let matchedMonthPaye = 0;
          let matched = false;

          for (const [secName, grossVal] of Object.entries(cmd.secondaryIncomes)) {
            if (secName.toLowerCase() === employerName.toLowerCase()) {
              matched = true;
              matchedMonthGross += grossVal;
              matchedMonthPaye += (cmd.secondaryPayes[secName] || 0);
            }
          }

          if (matched && matchedMonthGross > 0) {
            empGross += matchedMonthGross;
            empPaye += matchedMonthPaye;
            activeOverlapMonths.push(cmd.yearMonth);
            const mExp = computeStatutorySecondaryPaye(matchedMonthGross, cmd.yearMonth);
            const mProg = computeUgandaMonthlyPaye(matchedMonthGross, cmd.yearMonth);
            expectedSecPaye += mExp;
            primaryProgressivePaye += mProg;
            regimesUsed.add(isPostApril2026(cmd.yearMonth) ? 'Post-1/04/2026 (40% Flat Rate)' : 'Pre-1/04/2026 (30% Flat Rate)');

            monthlyBreakdown.push({
              yearMonth: cmd.yearMonth,
              grossPaid: matchedMonthGross,
              actualPayeDeducted: matchedMonthPaye,
              expectedSecondaryPaye: mExp,
              primaryProgressivePaye: mProg,
              shortfall: Math.max(0, mExp - matchedMonthPaye),
              effectiveRate: matchedMonthGross > 0 ? (matchedMonthPaye / matchedMonthGross) : 0
            });
          }
        });

        // Fallback to secondary summary if month details were sparse
        if (empGross === 0) {
          const secSummary = emp.secondaryEmployers.find(s => s.taxpayerName.toLowerCase() === employerName.toLowerCase());
          if (secSummary) {
            empGross = secSummary.secondaryEmployerTotalIncome;
            empPaye = secSummary.secondaryEmployerPaye;
            activeOverlapMonths.push(...emp.concurrentMonths);
            expectedSecPaye = computeStatutorySecondaryPaye(empGross, emp.concurrentMonths[0]);
            primaryProgressivePaye = computeUgandaMonthlyPaye(empGross, emp.concurrentMonths[0]);
            monthlyBreakdown.push({
              yearMonth: emp.concurrentMonths[0] || 'Unknown',
              grossPaid: empGross,
              actualPayeDeducted: empPaye,
              expectedSecondaryPaye: expectedSecPaye,
              primaryProgressivePaye,
              shortfall: Math.max(0, expectedSecPaye - empPaye),
              effectiveRate: empGross > 0 ? (empPaye / empGross) : 0
            });
          }
        }

        const shortfall = Math.max(0, expectedSecPaye - empPaye);
        const effRate = empGross > 0 ? (empPaye / empGross) : 0;
        const failedToApplyFlatRate = shortfall > 1000;

        const sampleMonth = activeOverlapMonths[activeOverlapMonths.length - 1] || emp.concurrentMonths[0];
        const flatRateInfo = getSecondaryFlatRateInfo(sampleMonth);

        let finding = `Compliant: Remitted secondary PAYE at statutory flat rate (${flatRateInfo.ratePercent}).`;
        if (empPaye === 0) {
          finding = `Zero Withholding: Deducted UGX 0 PAYE on secondary employment earnings (${flatRateInfo.ratePercent} flat rate statutory requirement).`;
        } else if (failedToApplyFlatRate) {
          finding = `Failed to apply secondary flat rate: Deducted UGX ${empPaye.toLocaleString()} (eff. ${(effRate * 100).toFixed(1)}%) using primary progressive brackets instead of statutory flat rate (${flatRateInfo.ratePercent}). Statutory secondary PAYE is UGX ${expectedSecPaye.toLocaleString()} (Shortfall: UGX ${shortfall.toLocaleString()}).`;
        }

        secondaryStaff.push({
          employeeTin: emp.employeeTin,
          employeeName: emp.employeeName,
          primaryEmployerName: emp.primaryEmployer,
          primaryEmployerTin: emp.primaryEmployerTin,
          concurrentMonths: Array.from(new Set(activeOverlapMonths)).sort(),
          totalGrossPaid: empGross,
          actualPayeDeducted: empPaye,
          expectedSecondaryPaye: expectedSecPaye,
          primaryProgressivePaye,
          underpaymentShortfall: shortfall,
          effectiveRate: effRate,
          withholdingFinding: finding,
          failedToApplyHighestMarginalRate: failedToApplyFlatRate,
          taxRegime: Array.from(regimesUsed).join(', ') || 'Cap 338 Standard',
          flaggedRecord: emp,
          monthlyBreakdown
        });
      }

      // Is this employer the Primary Employer for this employee?
      if (emp.primaryEmployer.toLowerCase() === employerName.toLowerCase()) {
        primaryStaff.push({
          employeeTin: emp.employeeTin,
          employeeName: emp.employeeName,
          secondaryEmployerNames: emp.secondaryEmployers.map(s => s.taxpayerName),
          concurrentMonths: emp.concurrentMonths,
          totalGrossPaid: emp.primaryEmployerTotalIncome,
          totalPayeDeducted: emp.primaryEmployerPaye,
          flaggedRecord: emp
        });
      }
    });

    const totalSecondaryGross = secondaryStaff.reduce((sum, s) => sum + s.totalGrossPaid, 0);
    const totalSecondaryPayeRemitted = secondaryStaff.reduce((sum, s) => sum + s.actualPayeDeducted, 0);
    const totalExpectedSecondaryPaye = secondaryStaff.reduce((sum, s) => sum + s.expectedSecondaryPaye, 0);
    const totalUnderpaymentShortfall = secondaryStaff.reduce((sum, s) => sum + s.underpaymentShortfall, 0);
    const effectiveSecondaryRate = totalSecondaryGross > 0 ? (totalSecondaryPayeRemitted / totalSecondaryGross) : 0;

    // Determine remittance status
    let remittanceStatus: EmployerComplianceProfile['remittanceStatus'] = 'NO_CONCURRENT';
    let remittanceStatusLabel = 'No Concurrent Employment Activity';
    let remittanceStatusDescription = 'This employer has no recorded overlapping concurrent employment in the audited period.';
    let recommendedAction = 'No immediate action required.';

    if (secondaryStaff.length > 0) {
      if (totalSecondaryPayeRemitted === 0 || effectiveSecondaryRate < 0.05) {
        remittanceStatus = 'DOES_NOT_REMIT';
        remittanceStatusLabel = 'Does NOT Remit Secondary PAYE (Zero Withholding)';
        remittanceStatusDescription = `Employer failed to deduct any secondary PAYE on ${secondaryStaff.length} concurrent employee(s), remitting an effective rate of ${(effectiveSecondaryRate * 100).toFixed(1)}% vs the mandatory flat rate (30% prior to 1/04/2026, 40% starting 1/04/2026).`;
        recommendedAction = 'Issue Withholding Tax Assessment Notice under Section 133 of the Income Tax Act (Cap 338) for unwithheld secondary PAYE plus penal interest.';
      } else if (effectiveSecondaryRate < 0.28 || totalUnderpaymentShortfall > 10000) {
        remittanceStatus = 'UNDER_REMITTING';
        remittanceStatusLabel = 'Does NOT Remit Secondary PAYE (Primary Brackets Applied)';
        remittanceStatusDescription = `Employer remits PAYE on secondary staff but failed to consider their secondary employment status, failing to withhold at the statutory flat rate (30% prior to 1/04/2026, 40% starting 1/04/2026). Normal primary progressive brackets and zero-rate thresholds were improperly applied, causing an underwithholding shortfall of UGX ${totalUnderpaymentShortfall.toLocaleString()} (Effective rate: ${(effectiveSecondaryRate * 100).toFixed(1)}%).`;
        recommendedAction = 'Issue Withholding Tax Assessment under Section 126(2) and Section 133 of Income Tax Act (Cap 338) to recover the secondary PAYE shortfall of UGX ' + totalUnderpaymentShortfall.toLocaleString() + ' plus statutory penal interest.';
      } else {
        remittanceStatus = 'COMPLIANT_REMITTANT';
        remittanceStatusLabel = 'Compliant: Remits Secondary PAYE (Statutory Flat Rate)';
        remittanceStatusDescription = `Employer consistently withholds secondary PAYE at or above the statutory flat rate (Effective ${(effectiveSecondaryRate * 100).toFixed(1)}%).`;
        recommendedAction = 'Maintain standard monitoring. Conclude audit finding as compliant for secondary withholding.';
      }
    } else if (primaryStaff.length > 0) {
      remittanceStatus = 'PRIMARY_ONLY';
      remittanceStatusLabel = 'Primary Employer Only';
      remittanceStatusDescription = `This entity is the verified Primary Employer for ${primaryStaff.length} employee(s) who moonlight or hold secondary positions with other organizations. The secondary withholding obligation rests on the other employers.`;
      recommendedAction = 'Ensure primary tax records remain updated. Verify employee declaration Form PAYE-01 on file.';
    }

    const profile: EmployerComplianceProfile = {
      taxpayerName: meta.name,
      taxpayerTin: meta.tin,
      employerType: meta.employerType,
      isGovernment: meta.isGovernment,
      governmentBasis: meta.basis,
      secondaryStaff,
      secondaryEmployeesCount: secondaryStaff.length,
      totalSecondaryGross,
      totalSecondaryPayeRemitted,
      totalExpectedSecondaryPaye,
      totalUnderpaymentShortfall,
      effectiveSecondaryRate,
      primaryStaff,
      primaryEmployeesCount: primaryStaff.length,
      remittanceStatus,
      remittanceStatusLabel,
      remittanceStatusDescription,
      recommendedAction
    };

    profilesMap.set(employerName, profile);
  });

  // Sort profiles:
  // 1. Secondary employers with underpayments (highest shortfall first)
  // 2. Secondary compliant employers
  // 3. Primary only employers
  // 4. No concurrent activity
  const profiles = Array.from(profilesMap.values()).sort((a, b) => {
    const statusWeight: Record<EmployerComplianceProfile['remittanceStatus'], number> = {
      'DOES_NOT_REMIT': 1,
      'UNDER_REMITTING': 2,
      'COMPLIANT_REMITTANT': 3,
      'PRIMARY_ONLY': 4,
      'NO_CONCURRENT': 5
    };

    const diff = statusWeight[a.remittanceStatus] - statusWeight[b.remittanceStatus];
    if (diff !== 0) return diff;
    return b.totalUnderpaymentShortfall - a.totalUnderpaymentShortfall;
  });

  const secondaryRiskEmployers = profiles.filter(p => p.secondaryEmployeesCount > 0);

  return {
    profiles,
    profilesByName: profilesMap,
    secondaryRiskEmployers
  };
}
