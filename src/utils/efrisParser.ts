import { MonthlySalesPurchaseRecord } from '../types/salesPurchaseTypes';
import { EfrisRawLineItem } from '../types/itemPriceTypes';
import { computeMonthlyRecord } from './salesPurchaseEngine';

/**
 * Standard URA EFRIS Invoice & Transaction export columns
 */
export const EFRIS_EXPECTED_COLUMNS = [
  'Net Amount Ugx',
  'Tax Amount Ugx',
  'Number of Invoices',
  'Number of Devices',
  'VAT Amount',
  'Vat Charged',
  'Unit Value',
  'Sales Quantity',
  'LED Payable',
  'Month Name',
  'Calendar Month',
  'Calendar Year',
  'Taxpayer Buyer TIN',
  'Tax Payer Buyer Name',
  'Business Activty Desc',
  'Seller TIN',
  'Legal Name',
  'Tax Category Cd',
  'Fisical Document Number',
  'Item Name (By the Client)',
  'Invoice Category Nm',
  'Goods Category Name',
  'Date',
  'Financial Year',
  'Net Amount Ugx + LED Payable',
  'Fiscal Year',
] as const;

export interface ParsedMonthlyEfris {
  yearMonth: string; // "2024-07"
  monthName: string; // "July 2024"
  netAmount: number; // Gross Net Amount (including LED if present)
  taxAmount: number; // VAT Amount
  standardRatedNet: number;
  zeroRatedNet: number;
  exemptNet: number;
  ledPayable: number;
  invoiceCount: number;
  deviceCount: number;
  lineItemCount: number;
  counterpartyTins: Set<string>;
  counterpartyNames: Set<string>;
  taxpayerTin?: string;
  taxpayerName?: string;
}

export interface EfrisParseResult {
  mode: 'purchases' | 'sales';
  fileName?: string;
  totalNetAmount: number;
  totalTaxAmount: number;
  totalInvoiceCount: number;
  totalLineItems: number;
  distinctMonths: string[];
  monthlyData: Map<string, ParsedMonthlyEfris>;
  lineItems: EfrisRawLineItem[];
  detectedTaxpayerTin?: string;
  detectedTaxpayerName?: string;
  matchedHeaders: string[];
  missingHeaders: string[];
  rawRowCount: number;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_ABBR = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
];

/**
 * Normalizes any text key into clean searchable alphanumeric lowercase
 */
function cleanKey(val: any): string {
  if (val === undefined || val === null) return '';
  return String(val)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves a date / month string or numbers into a normalized yearMonth ("YYYY-MM") and display month ("July 2024")
 */
export function resolveYearMonth(
  dateVal?: any,
  calMonthVal?: any,
  calYearVal?: any,
  monthNameVal?: any,
  fiscalYearVal?: any
): { yearMonth: string; monthName: string } {
  let year = 2024;
  let month = 1; // 1-indexed

  // 1. Try Calendar Year & Calendar Month
  if (calYearVal) {
    const y = parseInt(String(calYearVal).trim(), 10);
    if (!isNaN(y) && y > 1990 && y < 2100) {
      year = y;
    }
  }

  if (calMonthVal !== undefined && calMonthVal !== null) {
    const mStr = String(calMonthVal).trim().toLowerCase();
    const mNum = parseInt(mStr, 10);
    if (!isNaN(mNum) && mNum >= 1 && mNum <= 12) {
      month = mNum;
    } else {
      const idx = MONTH_ABBR.findIndex(abbr => mStr.startsWith(abbr));
      if (idx !== -1) {
        month = idx + 1;
      }
    }
  }

  // 2. Try Date column if available
  if (dateVal && (!calYearVal || !calMonthVal)) {
    // Check if Excel serial date number
    if (typeof dateVal === 'number' && dateVal > 25000 && dateVal < 60000) {
      const parsedDate = new Date(Math.round((dateVal - 25569) * 86400 * 1000));
      if (!isNaN(parsedDate.getTime())) {
        year = parsedDate.getFullYear();
        month = parsedDate.getMonth() + 1;
      }
    } else {
      const dateStr = String(dateVal).trim();
      // Test ISO YYYY-MM-DD or YYYY/MM/DD
      const isoMatch = dateStr.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
      if (isoMatch) {
        year = parseInt(isoMatch[1], 10);
        month = parseInt(isoMatch[2], 10);
      } else {
        // Test DD-MM-YYYY or DD/MM/YYYY
        const dmyMatch = dateStr.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
        if (dmyMatch) {
          year = parseInt(dmyMatch[3], 10);
          month = parseInt(dmyMatch[2], 10);
        } else {
          const d = new Date(dateStr);
          if (!isNaN(d.getTime())) {
            year = d.getFullYear();
            month = d.getMonth() + 1;
          }
        }
      }
    }
  }

  // 3. Try Month Name column (e.g. "July", "July 2024", "Jul-24")
  if (monthNameVal && (!calMonthVal || month === 1)) {
    const mnStr = String(monthNameVal).trim().toLowerCase();
    const idx = MONTH_ABBR.findIndex(abbr => mnStr.includes(abbr));
    if (idx !== -1) {
      month = idx + 1;
    }
    const yearMatch = mnStr.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      year = parseInt(yearMatch[1], 10);
    }
  }

  // 4. Fallback to Fiscal Year if year is still not resolved
  if (fiscalYearVal && year === 2024 && !calYearVal) {
    const fyMatch = String(fiscalYearVal).match(/(20\d{2})/);
    if (fyMatch) {
      year = parseInt(fyMatch[1], 10);
    }
  }

  const mm = String(month).padStart(2, '0');
  const yearMonth = `${year}-${mm}`;
  const displayMonthName = `${MONTH_NAMES[month - 1] || 'Month'} ${year}`;

  return { yearMonth, monthName: displayMonthName };
}

/**
 * Cleans numerical strings, removing currency prefixes, commas, and spaces
 */
export function cleanEfrisNumber(val: any): number {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = String(val).replace(/[^0-9.-]/g, '');
  const n = parseFloat(str);
  return isNaN(n) ? 0 : n;
}

/**
 * Parses raw 2D array or JSON from Excel / CSV containing URA EFRIS transaction columns
 */
export function parseEfrisTransactions(
  rows: any[][],
  targetMode: 'purchases' | 'sales'
): EfrisParseResult {
  if (!rows || rows.length < 2) {
    throw new Error('The file contains insufficient data rows. Header and at least one transaction row are required.');
  }

  // 1. Locate header row
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const rowClean = rows[i].map(c => cleanKey(c));
    const hasNet = rowClean.some(c => c.includes('netamount') || c.includes('amountugx') || c.includes('taxableamount'));
    const hasMonthOrDate = rowClean.some(c => c.includes('calendarmonth') || c.includes('monthname') || c.includes('date'));
    if (hasNet || hasMonthOrDate) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0; // Fallback to first row
  }

  const rawHeaders = rows[headerIdx].map(h => String(h || '').trim());
  const cleanHeaders = rawHeaders.map(h => cleanKey(h));

  // Find column indices
  const findCol = (...patterns: string[]) => {
    return cleanHeaders.findIndex(h => patterns.some(p => h.includes(cleanKey(p))));
  };

  const colNetPlusLed = findCol('netamountugxledpayable', 'netamountledpayable', 'netplusled');
  const colNet = findCol('netamountugx', 'netamount', 'taxablevalue', 'taxableamount');
  const colTax = findCol('taxamountugx', 'taxamount', 'vatamount', 'vatcharged', 'outputvat', 'inputvat');
  const colVatCharged = findCol('vatcharged');
  const colInvoices = findCol('numberofinvoices', 'invoicecount', 'countofinvoices', 'numinvoices', 'totalinvoices');
  const colDevices = findCol('numberofdevices', 'devices', 'devicecount');
  const colLed = findCol('ledpayable', 'exciseduty', 'led');
  const colMonthName = findCol('monthname');
  const colCalMonth = findCol('calendarmonth', 'monthno', 'monthnum');
  const colCalYear = findCol('calendaryear', 'year');
  const colDate = findCol('invoicedate', 'date');
  const colFinancialYear = findCol('financialyear', 'fiscalyear');
  const colTaxCategory = findCol('taxcategorycd', 'taxcategory', 'vatcategory', 'taxcode');
  const colBuyerTin = findCol('taxpayerbuyertin', 'buyertin', 'customertin', 'clienttin');
  const colBuyerName = findCol('taxpayerbuyername', 'buyername', 'customername', 'clientname');
  const colSellerTin = findCol('taxpayersellertin', 'sellertin', 'suppliertin', 'vendortin');
  const colSellerName = findCol('legalname', 'sellername', 'suppliername', 'vendorname');
  const colItemName = findCol(
    'itemnamebytheclient', 
    'itemname', 
    'goodsnamebytheclient', 
    'goodsname', 
    'productname', 
    'itemdescription', 
    'goodsdescription', 
    'description', 
    'particulars', 
    'commodity', 
    'item', 
    'product'
  );
  const colUnitValue = findCol(
    'unitvalue', 
    'unitprice', 
    'priceperunit', 
    'unitcost', 
    'sellingprice', 
    'costprice', 
    'unitrate', 
    'price', 
    'rate'
  );
  const colSalesQuantity = findCol(
    'salesquantity', 
    'purchasequantity', 
    'purchasedquantity', 
    'quantity', 
    'qty', 
    'qtyinvoiced', 
    'volume', 
    'units'
  );
  const colGoodsCategory = findCol(
    'goodscategoryname', 
    'categoryname', 
    'itemcategory', 
    'goodscategory', 
    'category'
  );
  const colFiscalDoc = findCol(
    'fisicaldocumentnumber', 
    'fiscaldocumentnumber', 
    'invoicenumber', 
    'invoiceno', 
    'documentnumber', 
    'docnumber', 
    'docno', 
    'fdn'
  );
  const colInvoiceCategory = findCol('invoicecategorynm', 'invoicecategory');

  const matchedHeaders: string[] = [];
  const missingHeaders: string[] = [];

  EFRIS_EXPECTED_COLUMNS.forEach(expectedCol => {
    const found = cleanHeaders.some(h => h.includes(cleanKey(expectedCol)));
    if (found) {
      matchedHeaders.push(expectedCol);
    } else {
      missingHeaders.push(expectedCol);
    }
  });

  const monthlyData = new Map<string, ParsedMonthlyEfris>();
  const lineItems: EfrisRawLineItem[] = [];
  let totalNetAmount = 0;
  let totalTaxAmount = 0;
  let totalInvoiceCount = 0;
  let totalLineItems = 0;

  let detectedTaxpayerTin: string | undefined;
  let detectedTaxpayerName: string | undefined;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    // Check if empty or total row
    const rowStr = row.map(c => String(c || '').trim()).join(' ').toLowerCase();
    if (!rowStr || rowStr.includes('grand total') || rowStr.includes('summary total')) {
      continue;
    }

    // Determine Net & Tax
    const netPlusLedVal = colNetPlusLed !== -1 ? cleanEfrisNumber(row[colNetPlusLed]) : 0;
    const netVal = colNet !== -1 ? cleanEfrisNumber(row[colNet]) : 0;
    const grossNet = netPlusLedVal > 0 ? netPlusLedVal : netVal;

    let taxVal = colTax !== -1 ? cleanEfrisNumber(row[colTax]) : 0;
    if (taxVal === 0 && colVatCharged !== -1) {
      taxVal = cleanEfrisNumber(row[colVatCharged]);
    }

    const ledVal = colLed !== -1 ? cleanEfrisNumber(row[colLed]) : 0;
    const invoices = colInvoices !== -1 ? Math.max(1, cleanEfrisNumber(row[colInvoices])) : 1;
    const devices = colDevices !== -1 ? cleanEfrisNumber(row[colDevices]) : 0;

    // Item-level fields
    const rawItemName = colItemName !== -1 ? String(row[colItemName] || '').trim() : '';
    const rawGoodsCategory = colGoodsCategory !== -1 ? String(row[colGoodsCategory] || '').trim() : 'Commercial Goods';
    const rawFiscalDoc = colFiscalDoc !== -1 ? String(row[colFiscalDoc] || '').trim() : `DOC-${r}`;
    const rawInvoiceCat = colInvoiceCategory !== -1 ? String(row[colInvoiceCategory] || '').trim() : 'Standard Invoice';
    
    let rawQty = colSalesQuantity !== -1 ? cleanEfrisNumber(row[colSalesQuantity]) : 0;
    let rawUnitVal = colUnitValue !== -1 ? cleanEfrisNumber(row[colUnitValue]) : 0;

    // If unit value is missing but net amount & qty exist, compute unit value
    if (rawUnitVal === 0 && grossNet > 0 && rawQty > 0) {
      rawUnitVal = Math.round(grossNet / rawQty);
    } else if (rawQty === 0 && grossNet > 0 && rawUnitVal > 0) {
      rawQty = Math.round(grossNet / rawUnitVal);
    } else if (rawQty === 0 && grossNet > 0) {
      rawQty = 1;
      rawUnitVal = grossNet;
    }

    // If completely blank amounts and no invoices, skip
    if (grossNet === 0 && taxVal === 0 && !row[colDate] && !row[colCalMonth]) {
      continue;
    }

    // Resolve date and period
    const rawDateVal = colDate !== -1 ? row[colDate] : undefined;
    const { yearMonth, monthName } = resolveYearMonth(
      rawDateVal,
      colCalMonth !== -1 ? row[colCalMonth] : undefined,
      colCalYear !== -1 ? row[colCalYear] : undefined,
      colMonthName !== -1 ? row[colMonthName] : undefined,
      colFinancialYear !== -1 ? row[colFinancialYear] : undefined
    );

    // Determine Tax Category (01=Standard 18%, 02=Zero rated 0%, 03=Exempt)
    const taxCatRaw = colTaxCategory !== -1 ? String(row[colTaxCategory] || '').trim().toLowerCase() : '';
    let isZeroRated = false;
    let isExempt = false;
    let isStandard = false;
    let taxCategoryCode = '01';

    if (taxCatRaw.includes('02') || taxCatRaw.includes('zero') || taxCatRaw.includes('export')) {
      isZeroRated = true;
      taxCategoryCode = '02';
    } else if (taxCatRaw.includes('03') || taxCatRaw.includes('exempt') || taxCatRaw.includes('sched 2')) {
      isExempt = true;
      taxCategoryCode = '03';
    } else if (taxCatRaw.includes('01') || taxCatRaw.includes('std') || taxCatRaw.includes('standard') || taxCatRaw.includes('18')) {
      isStandard = true;
      taxCategoryCode = '01';
    } else {
      if (taxVal > 0) {
        isStandard = true;
        taxCategoryCode = '01';
      } else if (grossNet > 0) {
        isExempt = true;
        taxCategoryCode = '03';
      }
    }

    // Capture counterparty and taxpayer info
    const buyerTin = colBuyerTin !== -1 ? String(row[colBuyerTin] || '').trim() : '';
    const buyerName = colBuyerName !== -1 ? String(row[colBuyerName] || '').trim() : '';
    const sellerTin = colSellerTin !== -1 ? String(row[colSellerTin] || '').trim() : '';
    const sellerName = colSellerName !== -1 ? String(row[colSellerName] || '').trim() : '';

    if (targetMode === 'purchases') {
      // In purchases, Buyer is the Taxpayer, Seller is the supplier
      if (buyerTin && !detectedTaxpayerTin) detectedTaxpayerTin = buyerTin;
      if (buyerName && !detectedTaxpayerName) detectedTaxpayerName = buyerName;
    } else {
      // In sales, Seller is the Taxpayer, Buyer is customer
      if (sellerTin && !detectedTaxpayerTin) detectedTaxpayerTin = sellerTin;
      if (sellerName && !detectedTaxpayerName) detectedTaxpayerName = sellerName;
    }

    const counterpartyTin = targetMode === 'purchases' ? sellerTin : buyerTin;
    const counterpartyName = targetMode === 'purchases' ? sellerName : buyerName;

    // Capture raw line item for item price intelligence
    const cleanItemName = rawItemName || (targetMode === 'purchases' ? 'Commercial Purchase Item' : 'Commercial Sale Item');
    lineItems.push({
      id: `efris-item-${targetMode}-${r}`,
      type: targetMode === 'purchases' ? 'purchase' : 'sale',
      itemName: cleanItemName,
      goodsCategory: rawGoodsCategory,
      unitPrice: rawUnitVal,
      quantity: rawQty,
      netAmount: grossNet,
      taxAmount: taxVal,
      taxCategory: taxCategoryCode,
      fiscalDocNumber: rawFiscalDoc,
      invoiceCategory: rawInvoiceCat,
      date: rawDateVal ? String(rawDateVal).trim() : `${yearMonth}-15`,
      yearMonth,
      monthName,
      buyerTin,
      buyerName,
      sellerTin,
      sellerName,
      counterpartyTin,
      counterpartyName
    });

    // Aggregate into monthly bucket
    let monthEntry = monthlyData.get(yearMonth);
    if (!monthEntry) {
      monthEntry = {
        yearMonth,
        monthName,
        netAmount: 0,
        taxAmount: 0,
        standardRatedNet: 0,
        zeroRatedNet: 0,
        exemptNet: 0,
        ledPayable: 0,
        invoiceCount: 0,
        deviceCount: 0,
        lineItemCount: 0,
        counterpartyTins: new Set<string>(),
        counterpartyNames: new Set<string>(),
        taxpayerTin: targetMode === 'purchases' ? buyerTin : sellerTin,
        taxpayerName: targetMode === 'purchases' ? buyerName : sellerName,
      };
      monthlyData.set(yearMonth, monthEntry);
    }

    monthEntry.netAmount += grossNet;
    monthEntry.taxAmount += taxVal;
    monthEntry.ledPayable += ledVal;
    monthEntry.invoiceCount += invoices;
    monthEntry.deviceCount = Math.max(monthEntry.deviceCount, devices);
    monthEntry.lineItemCount += 1;

    if (isStandard) {
      monthEntry.standardRatedNet += grossNet;
    } else if (isZeroRated) {
      monthEntry.zeroRatedNet += grossNet;
    } else {
      monthEntry.exemptNet += grossNet;
    }

    if (counterpartyTin) monthEntry.counterpartyTins.add(counterpartyTin);
    if (counterpartyName) monthEntry.counterpartyNames.add(counterpartyName);

    totalNetAmount += grossNet;
    totalTaxAmount += taxVal;
    totalInvoiceCount += invoices;
    totalLineItems += 1;
  }

  // Sort distinct months chronologically
  const distinctMonths = Array.from(monthlyData.keys()).sort();

  return {
    mode: targetMode,
    totalNetAmount,
    totalTaxAmount,
    totalInvoiceCount,
    totalLineItems,
    distinctMonths,
    monthlyData,
    lineItems,
    detectedTaxpayerTin,
    detectedTaxpayerName,
    matchedHeaders,
    missingHeaders,
    rawRowCount: rows.length - 1
  };
}

/**
 * Merges newly uploaded Purchases records into the current audit schedule
 */
export function mergePurchasesIntoSchedule(
  existingRecords: MonthlySalesPurchaseRecord[],
  purchasesResult: EfrisParseResult,
  disallowedInputRate: number = 0 // Optional percentage of input VAT disallowed
): MonthlySalesPurchaseRecord[] {
  const recordMap = new Map<string, MonthlySalesPurchaseRecord>();
  
  // Seed with existing records
  existingRecords.forEach(r => {
    recordMap.set(r.yearMonth, { ...r });
  });

  // Apply parsed purchases to each month
  purchasesResult.monthlyData.forEach((parsedMonth, ym) => {
    const existing = recordMap.get(ym);

    const standardPurchases = Math.round(parsedMonth.standardRatedNet);
    const zeroPurchases = Math.round(parsedMonth.zeroRatedNet);
    const exemptPurchases = Math.round(parsedMonth.exemptNet);
    const grossPurchases = Math.round(parsedMonth.netAmount);
    const purchasesEfris = grossPurchases;
    const inputVatIncurred = parsedMonth.taxAmount > 0 
      ? Math.round(parsedMonth.taxAmount) 
      : Math.round(standardPurchases * 0.18);
    const disallowedInputVat = Math.round(inputVatIncurred * disallowedInputRate);
    const allowableInputVat = Math.max(0, inputVatIncurred - disallowedInputVat);

    if (existing) {
      // Update purchases components while preserving sales components
      const updated = computeMonthlyRecord({
        ...existing,
        standardRatedPurchases: standardPurchases,
        zeroRatedPurchases: zeroPurchases,
        exemptPurchases: exemptPurchases,
        grossPurchases: grossPurchases,
        purchasesEfris: purchasesEfris,
        purchasesReturn: grossPurchases,
        inputVatIncurred,
        disallowedInputVat,
        allowableInputVat
      });
      recordMap.set(ym, updated);
    } else {
      // Create new monthly record for this period
      const newRec = computeMonthlyRecord({
        id: `sp-${ym}`,
        month: parsedMonth.monthName,
        yearMonth: ym,
        standardRatedSales: 0,
        zeroRatedSales: 0,
        exemptSales: 0,
        grossSales: 0,
        salesEfris: 0,
        salesReturn: 0,
        outputVat: 0,
        standardRatedPurchases: standardPurchases,
        zeroRatedPurchases: zeroPurchases,
        exemptPurchases: exemptPurchases,
        grossPurchases: grossPurchases,
        purchasesEfris: purchasesEfris,
        purchasesReturn: grossPurchases,
        inputVatIncurred,
        disallowedInputVat,
        allowableInputVat
      });
      recordMap.set(ym, newRec);
    }
  });

  return Array.from(recordMap.values()).sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
}

/**
 * Merges newly uploaded Sales records into the current audit schedule
 */
export function mergeSalesIntoSchedule(
  existingRecords: MonthlySalesPurchaseRecord[],
  salesResult: EfrisParseResult
): MonthlySalesPurchaseRecord[] {
  const recordMap = new Map<string, MonthlySalesPurchaseRecord>();

  // Seed with existing records
  existingRecords.forEach(r => {
    recordMap.set(r.yearMonth, { ...r });
  });

  // Apply parsed sales to each month
  salesResult.monthlyData.forEach((parsedMonth, ym) => {
    const existing = recordMap.get(ym);

    const standardSales = Math.round(parsedMonth.standardRatedNet);
    const zeroSales = Math.round(parsedMonth.zeroRatedNet);
    const exemptSales = Math.round(parsedMonth.exemptNet);
    const grossSales = Math.round(parsedMonth.netAmount);
    const salesEfris = grossSales;
    const outputVat = parsedMonth.taxAmount > 0 
      ? Math.round(parsedMonth.taxAmount) 
      : Math.round(standardSales * 0.18);

    if (existing) {
      // Update sales components while preserving purchases components
      const updated = computeMonthlyRecord({
        ...existing,
        standardRatedSales: standardSales,
        zeroRatedSales: zeroSales,
        exemptSales: exemptSales,
        grossSales: grossSales,
        salesEfris: salesEfris,
        salesReturn: grossSales,
        outputVat
      });
      recordMap.set(ym, updated);
    } else {
      // Create new monthly record for this period
      const newRec = computeMonthlyRecord({
        id: `sp-${ym}`,
        month: parsedMonth.monthName,
        yearMonth: ym,
        standardRatedSales: standardSales,
        zeroRatedSales: zeroSales,
        exemptSales: exemptSales,
        grossSales: grossSales,
        salesEfris: salesEfris,
        salesReturn: grossSales,
        outputVat,
        standardRatedPurchases: 0,
        zeroRatedPurchases: 0,
        exemptPurchases: 0,
        grossPurchases: 0,
        purchasesEfris: 0,
        purchasesReturn: 0,
        inputVatIncurred: 0,
        disallowedInputVat: 0,
        allowableInputVat: 0
      });
      recordMap.set(ym, newRec);
    }
  });

  return Array.from(recordMap.values()).sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
}

/**
 * Reconciles both Purchases and Sales EFRIS parse results together
 */
export function reconcileDualEfrisResults(
  purchasesResult: EfrisParseResult,
  salesResult: EfrisParseResult,
  disallowedInputRate: number = 0
): MonthlySalesPurchaseRecord[] {
  const allMonths = new Set<string>([
    ...purchasesResult.distinctMonths,
    ...salesResult.distinctMonths
  ]);

  const sortedMonths = Array.from(allMonths).sort();

  return sortedMonths.map(ym => {
    const pMonth = purchasesResult.monthlyData.get(ym);
    const sMonth = salesResult.monthlyData.get(ym);

    const monthName = pMonth?.monthName || sMonth?.monthName || ym;

    const standardSales = sMonth ? Math.round(sMonth.standardRatedNet) : 0;
    const zeroSales = sMonth ? Math.round(sMonth.zeroRatedNet) : 0;
    const exemptSales = sMonth ? Math.round(sMonth.exemptNet) : 0;
    const grossSales = sMonth ? Math.round(sMonth.netAmount) : 0;
    const salesEfris = grossSales;
    const outputVat = sMonth 
      ? (sMonth.taxAmount > 0 ? Math.round(sMonth.taxAmount) : Math.round(standardSales * 0.18)) 
      : 0;

    const standardPurchases = pMonth ? Math.round(pMonth.standardRatedNet) : 0;
    const zeroPurchases = pMonth ? Math.round(pMonth.zeroRatedNet) : 0;
    const exemptPurchases = pMonth ? Math.round(pMonth.exemptNet) : 0;
    const grossPurchases = pMonth ? Math.round(pMonth.netAmount) : 0;
    const purchasesEfris = grossPurchases;
    const inputVatIncurred = pMonth 
      ? (pMonth.taxAmount > 0 ? Math.round(pMonth.taxAmount) : Math.round(standardPurchases * 0.18)) 
      : 0;
    const disallowedInputVat = Math.round(inputVatIncurred * disallowedInputRate);
    const allowableInputVat = Math.max(0, inputVatIncurred - disallowedInputVat);

    return computeMonthlyRecord({
      id: `sp-${ym}`,
      month: monthName,
      yearMonth: ym,
      standardRatedSales: standardSales,
      zeroRatedSales: zeroSales,
      exemptSales: exemptSales,
      grossSales: grossSales,
      salesEfris: salesEfris,
      salesReturn: grossSales,
      outputVat,
      standardRatedPurchases: standardPurchases,
      zeroRatedPurchases: zeroPurchases,
      exemptPurchases: exemptPurchases,
      grossPurchases: grossPurchases,
      purchasesEfris: purchasesEfris,
      purchasesReturn: grossPurchases,
      inputVatIncurred,
      disallowedInputVat,
      allowableInputVat
    });
  });
}

/**
 * Generates an authentic sample CSV string formatted with the exact URA EFRIS columns
 */
export function generateSampleEfrisCsv(mode: 'purchases' | 'sales'): string {
  const headers = EFRIS_EXPECTED_COLUMNS.join(',');
  const isPurchases = mode === 'purchases';

  const rows: string[] = [headers];

  const months = [
    { name: 'July', num: '07', year: '2023', net: 185000000, tax: 33300000, cat: '01' },
    { name: 'August', num: '08', year: '2023', net: 195000000, tax: 35100000, cat: '01' },
    { name: 'September', num: '09', year: '2023', net: 210000000, tax: 37800000, cat: '01' },
    { name: 'October', num: '10', year: '2023', net: 190000000, tax: 34200000, cat: '01' },
    { name: 'November', num: '11', year: '2023', net: 220000000, tax: 39600000, cat: '01' },
    { name: 'December', num: '12', year: '2023', net: 280000000, tax: 50400000, cat: '01' },
    { name: 'January', num: '01', year: '2024', net: 175000000, tax: 31500000, cat: '01' },
    { name: 'February', num: '02', year: '2024', net: 180000000, tax: 32400000, cat: '01' },
    { name: 'March', num: '03', year: '2024', net: 205000000, tax: 36900000, cat: '01' },
    { name: 'April', num: '04', year: '2024', net: 215000000, tax: 38700000, cat: '01' },
    { name: 'May', num: '05', year: '2024', net: 230000000, tax: 41400000, cat: '01' },
    { name: 'June', num: '06', year: '2024', net: 240000000, tax: 43200000, cat: '01' },
  ];

  const sampleProducts = [
    { 
      purchaseName: 'Lugazi sugar 20*1 kg',
      salesName: 'Lugazi Bag 1*20',
      cat: 'Food Products & Beverages', 
      purchasePrice: 82000, 
      salesPrice: 94000, 
      qtyPerMonth: 800 
    },
    { 
      purchaseName: 'TORORO POZZOLANA CEMENT CEM II 32.5R (50KG BAG)',
      salesName: 'Tororo Pozzolana Cement 50kg',
      cat: 'Building & Construction Materials', 
      purchasePrice: 32000, 
      salesPrice: 38000, 
      qtyPerMonth: 1500 
    },
    { 
      purchaseName: 'Kakira Refined Industrial White Sugar (50Kg Bag)',
      salesName: 'Refined Sugar 50kg (Kakira)',
      cat: 'Food Products & Beverages', 
      purchasePrice: 185000, 
      salesPrice: 210000, 
      qtyPerMonth: 400 
    },
    { 
      purchaseName: 'Fortune Pure Vegetable Cooking Oil (20 Litre Jerrycan)',
      salesName: 'Fortune Cooking Oil 20L Jerry Can',
      cat: 'Food Products & Beverages', 
      purchasePrice: 105000, 
      salesPrice: 122000, 
      qtyPerMonth: 650 
    },
    { 
      purchaseName: 'Corrugated Galvanised Iron Roofing Sheets (28 Gauge x 3m)',
      salesName: 'Iron Sheets 28G 3m',
      cat: 'Building & Construction Materials', 
      purchasePrice: 38000, 
      salesPrice: 45000, 
      qtyPerMonth: 900 
    },
    { 
      purchaseName: 'Automotive Gas Oil (AGO Diesel Fuel - Bulk Litres)',
      salesName: 'AGO Diesel Fuel (Litres)',
      cat: 'Petroleum & Fuels', 
      purchasePrice: 4700, 
      salesPrice: 5100, 
      qtyPerMonth: 12000 
    },
  ];

  let itemSequence = 1000;

  months.forEach((m) => {
    sampleProducts.forEach((prod) => {
      itemSequence++;
      const unitVal = isPurchases ? prod.purchasePrice : prod.salesPrice;
      const qty = Math.round(prod.qtyPerMonth * (0.85 + ((itemSequence % 5) * 0.07)));
      const baseNet = unitVal * qty;
      const baseTax = Math.round(baseNet * 0.18);
      const dateStr = `${m.year}-${m.num}-${String(10 + (itemSequence % 18)).padStart(2, '0')}`;
      const docNo = `FD-${m.year}${m.num}-${itemSequence}`;
      const invCount = 1;
      const devCount = 1;

      const buyerTin = isPurchases ? '1000998877' : `1001${String(itemSequence % 50).padStart(4, '0')}`;
      const buyerName = isPurchases ? 'Victoria Agro-Industrial Ltd' : `Wholesale Buyer Ltd ${itemSequence % 25 + 1}`;
      const sellerTin = isPurchases ? `1002${String(itemSequence % 40).padStart(4, '0')}` : '1000998877';
      const sellerName = isPurchases ? `Primary Producer Ltd ${itemSequence % 15 + 1}` : 'Victoria Agro-Industrial Ltd';
      const itemDesc = isPurchases ? prod.purchaseName : prod.salesName;

      const row = [
        baseNet, // Net Amount Ugx
        baseTax, // Tax Amount Ugx
        invCount, // Number of Invoices
        devCount, // Number of Devices
        baseTax, // VAT Amount
        baseTax, // Vat Charged
        unitVal, // Unit Value
        qty, // Sales Quantity
        0, // LED Payable
        `${m.name} ${m.year}`, // Month Name
        m.num, // Calendar Month
        m.year, // Calendar Year
        buyerTin, // Taxpayer Buyer TIN
        `"${buyerName}"`, // Tax Payer Buyer Name
        '"General Wholesale & Distribution"', // Business Activty Desc
        sellerTin, // Seller TIN
        `"${sellerName}"`, // Legal Name
        m.cat, // Tax Category Cd
        docNo, // Fisical Document Number
        `"${itemDesc}"`, // Item Name (By the Client)
        '"Normal Invoice"', // Invoice Category Nm
        `"${prod.cat}"`, // Goods Category Name
        dateStr, // Date
        '2023/2024', // Financial Year
        baseNet, // Net Amount Ugx + LED Payable
        '2023/2024', // Fiscal Year
      ];

      rows.push(row.join(','));
    });
  });

  return rows.join('\n');
}
