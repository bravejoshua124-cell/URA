import { RawPayeRecord } from '../types';

export const SAMPLE_PAYE_RECORDS: RawPayeRecord[] = [
  // =========================================================================
  // SCENARIO 1: Government Primary (Mbarara City) + Private Secondary (ABC Ltd)
  // Employee TIN: 1001234567 | Dr. Okello Joseph
  // Concurrent Months: 2026-03, 2026-04, 2026-05, 2026-06
  // =========================================================================
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    housingAllowance: 300000,
    calendarYear: 2026,
    date: '2026-01-28',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    housingAllowance: 300000,
    calendarYear: 2026,
    date: '2026-02-27',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    housingAllowance: 300000,
    calendarYear: 2026,
    date: '2026-03-30',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'ABC Logistics & Consulting Ltd',
    taxpayerIdentificationNumber: '1009988771',
    employeeTin: '1001234567',
    employeeName: 'Okello Joseph',
    basicSalary: 1200000,
    grossTotalIncome: 1400000,
    totalTaxDeducted: 222000, // Treated with primary threshold incorrectly!
    calendarYear: 2026,
    date: '2026-03-31',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    calendarYear: 2026,
    date: '2026-04-29',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'ABC Logistics & Consulting Ltd',
    taxpayerIdentificationNumber: '1009988771',
    employeeTin: '1001234567',
    employeeName: 'Okello Joseph',
    basicSalary: 1200000,
    grossTotalIncome: 1400000,
    totalTaxDeducted: 222000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    calendarYear: 2026,
    date: '2026-05-28',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'ABC Logistics & Consulting Ltd',
    taxpayerIdentificationNumber: '1009988771',
    employeeTin: '1001234567',
    employeeName: 'Okello Joseph',
    basicSalary: 1200000,
    grossTotalIncome: 1400000,
    totalTaxDeducted: 222000,
    calendarYear: 2026,
    date: '2026-05-31',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Mbarara City',
    taxpayerIdentificationNumber: '1000020002',
    employeeTin: '1001234567',
    employeeName: 'Dr. Okello Joseph',
    basicSalary: 3200000,
    grossTotalIncome: 3500000,
    totalTaxDeducted: 852000,
    calendarYear: 2026,
    date: '2026-06-29',
    yearMonth: '2026-06'
  },
  {
    taxpayerName: 'ABC Logistics & Consulting Ltd',
    taxpayerIdentificationNumber: '1009988771',
    employeeTin: '1001234567',
    employeeName: 'Okello Joseph',
    basicSalary: 1200000,
    grossTotalIncome: 1400000,
    totalTaxDeducted: 222000,
    calendarYear: 2026,
    date: '2026-06-30',
    yearMonth: '2026-06'
  },

  // =========================================================================
  // SCENARIO 2: Ministry (Govt) + Private Education / Institute
  // Employee TIN: 1002345678 | Eng. Grace Atuhaire
  // Concurrent Months: 2026-02, 2026-03, 2026-04, 2026-05
  // =========================================================================
  {
    taxpayerName: 'Ministry of Works and Transport',
    taxpayerIdentificationNumber: '1000040005',
    employeeTin: '1002345678',
    employeeName: 'Grace Atuhaire',
    basicSalary: 4200000,
    grossTotalIncome: 4500000,
    totalTaxDeducted: 1152000,
    calendarYear: 2026,
    date: '2026-01-25',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Ministry of Works and Transport',
    taxpayerIdentificationNumber: '1000040005',
    employeeTin: '1002345678',
    employeeName: 'Grace Atuhaire',
    basicSalary: 4200000,
    grossTotalIncome: 4500000,
    totalTaxDeducted: 1152000,
    calendarYear: 2026,
    date: '2026-02-25',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Victoria Institute of Technology Ltd',
    taxpayerIdentificationNumber: '1009944332',
    employeeTin: '1002345678',
    employeeName: 'Atuhaire Grace',
    basicSalary: 1800000,
    grossTotalIncome: 2000000,
    totalTaxDeducted: 402000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Ministry of Works and Transport',
    taxpayerIdentificationNumber: '1000040005',
    employeeTin: '1002345678',
    employeeName: 'Grace Atuhaire',
    basicSalary: 4200000,
    grossTotalIncome: 4500000,
    totalTaxDeducted: 1152000,
    calendarYear: 2026,
    date: '2026-03-25',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Victoria Institute of Technology Ltd',
    taxpayerIdentificationNumber: '1009944332',
    employeeTin: '1002345678',
    employeeName: 'Atuhaire Grace',
    basicSalary: 1800000,
    grossTotalIncome: 2000000,
    totalTaxDeducted: 402000,
    calendarYear: 2026,
    date: '2026-03-31',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Ministry of Works and Transport',
    taxpayerIdentificationNumber: '1000040005',
    employeeTin: '1002345678',
    employeeName: 'Grace Atuhaire',
    basicSalary: 4200000,
    grossTotalIncome: 4500000,
    totalTaxDeducted: 1152000,
    calendarYear: 2026,
    date: '2026-04-25',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Victoria Institute of Technology Ltd',
    taxpayerIdentificationNumber: '1009944332',
    employeeTin: '1002345678',
    employeeName: 'Atuhaire Grace',
    basicSalary: 1800000,
    grossTotalIncome: 2000000,
    totalTaxDeducted: 402000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Ministry of Works and Transport',
    taxpayerIdentificationNumber: '1000040005',
    employeeTin: '1002345678',
    employeeName: 'Grace Atuhaire',
    basicSalary: 4200000,
    grossTotalIncome: 4500000,
    totalTaxDeducted: 1152000,
    calendarYear: 2026,
    date: '2026-05-25',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Victoria Institute of Technology Ltd',
    taxpayerIdentificationNumber: '1009944332',
    employeeTin: '1002345678',
    employeeName: 'Atuhaire Grace',
    basicSalary: 1800000,
    grossTotalIncome: 2000000,
    totalTaxDeducted: 402000,
    calendarYear: 2026,
    date: '2026-05-31',
    yearMonth: '2026-05'
  },

  // =========================================================================
  // SCENARIO 3: Multiple Secondary Employers (Section 9)
  // Employee TIN: 1003456789 | David Mukasa
  // Primary: Wakiso District Local Government (Govt)
  // Secondary 1: Apex Advisory Services Ltd
  // Secondary 2: Kampala Diagnostic Clinic Ltd
  // Concurrent Months: 2026-03, 2026-04
  // =========================================================================
  {
    taxpayerName: 'Wakiso District Local Government',
    taxpayerIdentificationNumber: '1000030003',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 2800000,
    grossTotalIncome: 3000000,
    totalTaxDeducted: 702000,
    calendarYear: 2026,
    date: '2026-01-28',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Wakiso District Local Government',
    taxpayerIdentificationNumber: '1000030003',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 2800000,
    grossTotalIncome: 3000000,
    totalTaxDeducted: 702000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Wakiso District Local Government',
    taxpayerIdentificationNumber: '1000030003',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 2800000,
    grossTotalIncome: 3000000,
    totalTaxDeducted: 702000,
    calendarYear: 2026,
    date: '2026-03-28',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Apex Advisory Services Ltd',
    taxpayerIdentificationNumber: '1008811223',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 650000,
    grossTotalIncome: 700000,
    totalTaxDeducted: 55000,
    calendarYear: 2026,
    date: '2026-03-31',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Kampala Diagnostic Clinic Ltd',
    taxpayerIdentificationNumber: '1008822334',
    employeeTin: '1003456789',
    employeeName: 'Mukasa David',
    basicSalary: 450000,
    grossTotalIncome: 500000,
    totalTaxDeducted: 25000,
    calendarYear: 2026,
    date: '2026-03-30',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Wakiso District Local Government',
    taxpayerIdentificationNumber: '1000030003',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 2800000,
    grossTotalIncome: 3000000,
    totalTaxDeducted: 702000,
    calendarYear: 2026,
    date: '2026-04-28',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Apex Advisory Services Ltd',
    taxpayerIdentificationNumber: '1008811223',
    employeeTin: '1003456789',
    employeeName: 'David Mukasa',
    basicSalary: 650000,
    grossTotalIncome: 700000,
    totalTaxDeducted: 55000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Kampala Diagnostic Clinic Ltd',
    taxpayerIdentificationNumber: '1008822334',
    employeeTin: '1003456789',
    employeeName: 'Mukasa David',
    basicSalary: 450000,
    grossTotalIncome: 500000,
    totalTaxDeducted: 25000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },

  // =========================================================================
  // SCENARIO 4: Change of Employment (Section 4 & 12 Example B)
  // Employee TIN: 1004567890 | Sarah Namagembe
  // Employer A: Stanbic Support Services Ltd (2026-01 to 2026-05)
  // Employer B: Centenary Tech Solutions Ltd (2026-06 to 2026-11)
  // Result: Sequential, 0 concurrent months -> Change of employment, Low Risk
  // =========================================================================
  {
    taxpayerName: 'Stanbic Support Services Ltd',
    taxpayerIdentificationNumber: '1007711223',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 2500000,
    grossTotalIncome: 2700000,
    totalTaxDeducted: 612000,
    calendarYear: 2026,
    date: '2026-01-28',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Stanbic Support Services Ltd',
    taxpayerIdentificationNumber: '1007711223',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 2500000,
    grossTotalIncome: 2700000,
    totalTaxDeducted: 612000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Stanbic Support Services Ltd',
    taxpayerIdentificationNumber: '1007711223',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 2500000,
    grossTotalIncome: 2700000,
    totalTaxDeducted: 612000,
    calendarYear: 2026,
    date: '2026-03-28',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Stanbic Support Services Ltd',
    taxpayerIdentificationNumber: '1007711223',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 2500000,
    grossTotalIncome: 2700000,
    totalTaxDeducted: 612000,
    calendarYear: 2026,
    date: '2026-04-28',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Stanbic Support Services Ltd',
    taxpayerIdentificationNumber: '1007711223',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 2500000,
    grossTotalIncome: 2700000,
    totalTaxDeducted: 612000,
    calendarYear: 2026,
    date: '2026-05-28',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Centenary Tech Solutions Ltd',
    taxpayerIdentificationNumber: '1007722334',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 3800000,
    grossTotalIncome: 4100000,
    totalTaxDeducted: 1032000,
    calendarYear: 2026,
    date: '2026-06-28',
    yearMonth: '2026-06'
  },
  {
    taxpayerName: 'Centenary Tech Solutions Ltd',
    taxpayerIdentificationNumber: '1007722334',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 3800000,
    grossTotalIncome: 4100000,
    totalTaxDeducted: 1032000,
    calendarYear: 2026,
    date: '2026-07-28',
    yearMonth: '2026-07'
  },
  {
    taxpayerName: 'Centenary Tech Solutions Ltd',
    taxpayerIdentificationNumber: '1007722334',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 3800000,
    grossTotalIncome: 4100000,
    totalTaxDeducted: 1032000,
    calendarYear: 2026,
    date: '2026-08-28',
    yearMonth: '2026-08'
  },
  {
    taxpayerName: 'Centenary Tech Solutions Ltd',
    taxpayerIdentificationNumber: '1007722334',
    employeeTin: '1004567890',
    employeeName: 'Sarah Namagembe',
    basicSalary: 3800000,
    grossTotalIncome: 4100000,
    totalTaxDeducted: 1032000,
    calendarYear: 2026,
    date: '2026-09-28',
    yearMonth: '2026-09'
  },

  // =========================================================================
  // SCENARIO 5: Highest-Income Rule (Section 6) - Both Private Employers
  // Employee TIN: 1005678901 | Moses Kigozi
  // Nile Breweries Distribution Ltd (UGX 4,800,000/mo) -> Highest income Primary
  // Pearl Media Consult Ltd (UGX 1,500,000/mo) -> Potential Secondary
  // Overlap: 2026-03, 2026-04, 2026-05
  // =========================================================================
  {
    taxpayerName: 'Nile Breweries Distribution Ltd',
    taxpayerIdentificationNumber: '1006611001',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 4500000,
    grossTotalIncome: 4800000,
    totalTaxDeducted: 1242000,
    calendarYear: 2026,
    date: '2026-01-28',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Nile Breweries Distribution Ltd',
    taxpayerIdentificationNumber: '1006611001',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 4500000,
    grossTotalIncome: 4800000,
    totalTaxDeducted: 1242000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Nile Breweries Distribution Ltd',
    taxpayerIdentificationNumber: '1006611001',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 4500000,
    grossTotalIncome: 4800000,
    totalTaxDeducted: 1242000,
    calendarYear: 2026,
    date: '2026-03-28',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Pearl Media Consult Ltd',
    taxpayerIdentificationNumber: '1006622002',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 1300000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-03-31',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Nile Breweries Distribution Ltd',
    taxpayerIdentificationNumber: '1006611001',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 4500000,
    grossTotalIncome: 4800000,
    totalTaxDeducted: 1242000,
    calendarYear: 2026,
    date: '2026-04-28',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Pearl Media Consult Ltd',
    taxpayerIdentificationNumber: '1006622002',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 1300000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Nile Breweries Distribution Ltd',
    taxpayerIdentificationNumber: '1006611001',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 4500000,
    grossTotalIncome: 4800000,
    totalTaxDeducted: 1242000,
    calendarYear: 2026,
    date: '2026-05-28',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Pearl Media Consult Ltd',
    taxpayerIdentificationNumber: '1006622002',
    employeeTin: '1005678901',
    employeeName: 'Moses Kigozi',
    basicSalary: 1300000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-05-31',
    yearMonth: '2026-05'
  },

  // =========================================================================
  // SCENARIO 6: First-Employer Rule (Section 7)
  // Employee TIN: 1006789012 | Jane Kembabazi
  // Rukundo Retail Group Ltd (Jan 2026 - Dec 2026, continuous, UGX 2,500,000)
  // Horizon Trading Ltd (Similar pay UGX 2,550,000, only Oct-Dec 2026)
  // Earliest sustained relationship -> Rukundo Retail is Primary
  // =========================================================================
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-01-28',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-03-28',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-04-28',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-05-28',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Rukundo Retail Group Ltd',
    taxpayerIdentificationNumber: '1005511001',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2300000,
    grossTotalIncome: 2500000,
    totalTaxDeducted: 552000,
    calendarYear: 2026,
    date: '2026-06-28',
    yearMonth: '2026-06'
  },
  {
    taxpayerName: 'Horizon Trading Ltd',
    taxpayerIdentificationNumber: '1005522002',
    employeeTin: '1006789012',
    employeeName: 'Jane Kembabazi',
    basicSalary: 2400000,
    grossTotalIncome: 2550000,
    totalTaxDeducted: 567000,
    calendarYear: 2026,
    date: '2026-06-30',
    yearMonth: '2026-06'
  },

  // =========================================================================
  // SCENARIO 7: Intermittent / Alternating Months (Section 12 Example C)
  // Employee TIN: 1007890123 | Emmanuel Ochieng
  // Employer A: Jan, Mar, May | Employer B: Feb, Apr, Jun
  // Classification: Insufficient evidence / intermittent employment
  // =========================================================================
  {
    taxpayerName: 'East African Freight Logistics',
    taxpayerIdentificationNumber: '1004411001',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1500000,
    grossTotalIncome: 1600000,
    totalTaxDeducted: 282000,
    calendarYear: 2026,
    date: '2026-01-20',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'Lake Victoria Marine Services',
    taxpayerIdentificationNumber: '1004422002',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1400000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-02-20',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'East African Freight Logistics',
    taxpayerIdentificationNumber: '1004411001',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1500000,
    grossTotalIncome: 1600000,
    totalTaxDeducted: 282000,
    calendarYear: 2026,
    date: '2026-03-20',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Lake Victoria Marine Services',
    taxpayerIdentificationNumber: '1004422002',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1400000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-04-20',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'East African Freight Logistics',
    taxpayerIdentificationNumber: '1004411001',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1500000,
    grossTotalIncome: 1600000,
    totalTaxDeducted: 282000,
    calendarYear: 2026,
    date: '2026-05-20',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Lake Victoria Marine Services',
    taxpayerIdentificationNumber: '1004422002',
    employeeTin: '1007890123',
    employeeName: 'Emmanuel Ochieng',
    basicSalary: 1400000,
    grossTotalIncome: 1500000,
    totalTaxDeducted: 252000,
    calendarYear: 2026,
    date: '2026-06-20',
    yearMonth: '2026-06'
  },

  // =========================================================================
  // SCENARIO 8: Single Employer (Section 3)
  // Employee TIN: 1008901234 | Aisha Nakato
  // Only one employer throughout the period
  // =========================================================================
  {
    taxpayerName: 'MTN Uganda Partner Services Ltd',
    taxpayerIdentificationNumber: '1003311001',
    employeeTin: '1008901234',
    employeeName: 'Aisha Nakato',
    basicSalary: 3000000,
    grossTotalIncome: 3300000,
    totalTaxDeducted: 792000,
    calendarYear: 2026,
    date: '2026-01-25',
    yearMonth: '2026-01'
  },
  {
    taxpayerName: 'MTN Uganda Partner Services Ltd',
    taxpayerIdentificationNumber: '1003311001',
    employeeTin: '1008901234',
    employeeName: 'Aisha Nakato',
    basicSalary: 3000000,
    grossTotalIncome: 3300000,
    totalTaxDeducted: 792000,
    calendarYear: 2026,
    date: '2026-02-25',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'MTN Uganda Partner Services Ltd',
    taxpayerIdentificationNumber: '1003311001',
    employeeTin: '1008901234',
    employeeName: 'Aisha Nakato',
    basicSalary: 3000000,
    grossTotalIncome: 3300000,
    totalTaxDeducted: 792000,
    calendarYear: 2026,
    date: '2026-03-25',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'MTN Uganda Partner Services Ltd',
    taxpayerIdentificationNumber: '1003311001',
    employeeTin: '1008901234',
    employeeName: 'Aisha Nakato',
    basicSalary: 3000000,
    grossTotalIncome: 3300000,
    totalTaxDeducted: 792000,
    calendarYear: 2026,
    date: '2026-04-25',
    yearMonth: '2026-04'
  },

  // =========================================================================
  // SCENARIO 9: Data Quality Issue - Mismatched Names on same TIN (Section 17)
  // Employee TIN: 1009012345 | Name reported as Paul Ssemwogerere vs Peter Ssemwogerere
  // Overlap: 2026-04, 2026-05
  // =========================================================================
  {
    taxpayerName: 'Makerere University',
    taxpayerIdentificationNumber: '1000080008',
    employeeTin: '1009012345',
    employeeName: 'Paul Ssemwogerere',
    basicSalary: 3500000,
    grossTotalIncome: 3800000,
    totalTaxDeducted: 942000,
    calendarYear: 2026,
    date: '2026-03-27',
    yearMonth: '2026-03'
  },
  {
    taxpayerName: 'Makerere University',
    taxpayerIdentificationNumber: '1000080008',
    employeeTin: '1009012345',
    employeeName: 'Paul Ssemwogerere',
    basicSalary: 3500000,
    grossTotalIncome: 3800000,
    totalTaxDeducted: 942000,
    calendarYear: 2026,
    date: '2026-04-27',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Crown Heights Research Consult',
    taxpayerIdentificationNumber: '1002211001',
    employeeTin: '1009012345',
    employeeName: 'Peter Ssemwogerere', // MISMATCHED FIRST NAME!
    basicSalary: 1100000,
    grossTotalIncome: 1200000,
    totalTaxDeducted: 162000,
    calendarYear: 2026,
    date: '2026-04-30',
    yearMonth: '2026-04'
  },
  {
    taxpayerName: 'Makerere University',
    taxpayerIdentificationNumber: '1000080008',
    employeeTin: '1009012345',
    employeeName: 'Paul Ssemwogerere',
    basicSalary: 3500000,
    grossTotalIncome: 3800000,
    totalTaxDeducted: 942000,
    calendarYear: 2026,
    date: '2026-05-27',
    yearMonth: '2026-05'
  },
  {
    taxpayerName: 'Crown Heights Research Consult',
    taxpayerIdentificationNumber: '1002211001',
    employeeTin: '1009012345',
    employeeName: 'Peter Ssemwogerere',
    basicSalary: 1100000,
    grossTotalIncome: 1200000,
    totalTaxDeducted: 162000,
    calendarYear: 2026,
    date: '2026-05-30',
    yearMonth: '2026-05'
  },

  // =========================================================================
  // SCENARIO 10: Data Quality - Abnormal / Negative Income & Discrepancies
  // =========================================================================
  {
    taxpayerName: 'Kampala Capital City Authority',
    taxpayerIdentificationNumber: '1000010001',
    employeeTin: '1009999999',
    employeeName: 'Julius Wasswa',
    basicSalary: 2100000,
    grossTotalIncome: 2400000,
    totalTaxDeducted: 522000,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  },
  {
    taxpayerName: 'Equator Building Contractors Ltd',
    taxpayerIdentificationNumber: '1001199887',
    employeeTin: '1009999999',
    employeeName: 'Julius Wasswa',
    basicSalary: -500000, // NEGATIVE GROSS INCOME ANOMALY!
    grossTotalIncome: -500000,
    totalTaxDeducted: 0,
    calendarYear: 2026,
    date: '2026-02-28',
    yearMonth: '2026-02'
  }
];
