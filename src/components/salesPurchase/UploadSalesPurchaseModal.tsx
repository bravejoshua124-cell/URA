import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight, 
  Download, 
  Check, 
  Layers, 
  HelpCircle, 
  Building2,
  Calendar,
  FileText,
  DollarSign,
  Scale
} from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { MonthlySalesPurchaseRecord, TaxpayerProfile } from '../../types/salesPurchaseTypes';
import { computeMonthlyRecord, formatUGX } from '../../utils/salesPurchaseEngine';
import { 
  parseEfrisTransactions, 
  mergePurchasesIntoSchedule, 
  mergeSalesIntoSchedule, 
  reconcileDualEfrisResults, 
  generateSampleEfrisCsv, 
  EFRIS_EXPECTED_COLUMNS, 
  EfrisParseResult 
} from '../../utils/efrisParser';
import { EfrisRawLineItem } from '../../types/itemPriceTypes';

interface UploadSalesPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataLoaded: (
    records: MonthlySalesPurchaseRecord[], 
    taxpayerInfo?: Partial<TaxpayerProfile>,
    lineItems?: EfrisRawLineItem[]
  ) => void;
  existingRecords?: MonthlySalesPurchaseRecord[];
  existingLineItems?: EfrisRawLineItem[];
  initialMode?: 'purchases' | 'sales' | 'dual' | 'summary';
}

export const UploadSalesPurchaseModal: React.FC<UploadSalesPurchaseModalProps> = ({
  isOpen,
  onClose,
  onDataLoaded,
  existingRecords = [],
  existingLineItems = [],
  initialMode = 'purchases'
}) => {
  const [activeTab, setActiveTab] = useState<'purchases' | 'sales' | 'dual' | 'summary'>(initialMode);
  
  // Drag & state
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showColumnGuide, setShowColumnGuide] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Staged parse results for single or dual uploads
  const [purchasesParseResult, setPurchasesParseResult] = useState<EfrisParseResult | null>(null);
  const [salesParseResult, setSalesParseResult] = useState<EfrisParseResult | null>(null);
  const [summaryPreviewRecords, setSummaryPreviewRecords] = useState<MonthlySalesPurchaseRecord[]>([]);

  // Existing items count
  const existingPurchaseCount = useMemo(() => 
    (existingLineItems || []).filter(i => i.type === 'purchase').length, 
    [existingLineItems]
  );
  const existingSaleCount = useMemo(() => 
    (existingLineItems || []).filter(i => i.type === 'sale').length, 
    [existingLineItems]
  );

  // File input refs
  const purchasesFileInputRef = useRef<HTMLInputElement>(null);
  const salesFileInputRef = useRef<HTMLInputElement>(null);
  const summaryFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialMode);
      setErrorMessage(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  // Handles reading an uploaded file into raw 2D array
  const readFileToRows = (file: File): Promise<any[][]> => {
    return new Promise((resolve, reject) => {
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
      const isCsv = file.name.endsWith('.csv');

      if (!isExcel && !isCsv) {
        reject(new Error('Please upload a valid Excel (.xlsx, .xls) or CSV (.csv) file.'));
        return;
      }

      if (isExcel) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const json: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            resolve(json);
          } catch (err: any) {
            reject(new Error(`Failed to parse Excel file: ${err.message}`));
          }
        };
        reader.onerror = () => reject(new Error('File reading error.'));
        reader.readAsArrayBuffer(file);
      } else {
        Papa.parse(file, {
          complete: (results) => {
            resolve(results.data as any[][]);
          },
          error: (err) => {
            reject(new Error(`Failed to parse CSV file: ${err.message}`));
          }
        });
      }
    });
  };

  // Upload handler for Purchases
  const handleUploadPurchasesFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setParsing(true);
    setErrorMessage(null);

    try {
      const rows = await readFileToRows(file);
      const parsed = parseEfrisTransactions(rows, 'purchases');
      parsed.fileName = file.name;
      setPurchasesParseResult(parsed);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error processing Purchases file.');
    } finally {
      setParsing(false);
    }
  };

  // Upload handler for Sales
  const handleUploadSalesFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setParsing(true);
    setErrorMessage(null);

    try {
      const rows = await readFileToRows(file);
      const parsed = parseEfrisTransactions(rows, 'sales');
      parsed.fileName = file.name;
      setSalesParseResult(parsed);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error processing Sales file.');
    } finally {
      setParsing(false);
    }
  };

  // Upload handler for Combined Monthly Summary (legacy or aggregated sheet)
  const handleUploadSummaryFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setParsing(true);
    setErrorMessage(null);

    try {
      const rows = await readFileToRows(file);
      if (rows.length < 2) throw new Error('File contains insufficient rows.');

      // Check header
      let headerIdx = -1;
      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const rowStr = rows[i].map(c => String(c).toLowerCase()).join(' ');
        if (rowStr.includes('month') || rowStr.includes('period') || (rowStr.includes('sales') && rowStr.includes('purchase'))) {
          headerIdx = i;
          break;
        }
      }
      if (headerIdx === -1) headerIdx = 0;

      const headers = rows[headerIdx].map(h => String(h || '').trim().toLowerCase());
      const monthCol = headers.findIndex(h => h.includes('month') || h.includes('period'));
      const salesCol = headers.findIndex(h => (h.includes('sale') || h.includes('turnover')) && !h.includes('efris') && !h.includes('std') && !h.includes('zero') && !h.includes('vat'));
      const stdSalesCol = headers.findIndex(h => h.includes('standard') && h.includes('sale'));
      const zeroSalesCol = headers.findIndex(h => h.includes('zero') && h.includes('sale'));
      const exemptSalesCol = headers.findIndex(h => h.includes('exempt') && h.includes('sale'));
      const salesEfrisCol = headers.findIndex(h => h.includes('efris') && h.includes('sale'));

      const purchasesCol = headers.findIndex(h => (h.includes('purchase') || h.includes('expense') || h.includes('cost')) && !h.includes('efris') && !h.includes('std') && !h.includes('input'));
      const stdPurchasesCol = headers.findIndex(h => h.includes('standard') && h.includes('purchase'));
      const purchasesEfrisCol = headers.findIndex(h => h.includes('efris') && h.includes('purchase'));
      const disallowedCol = headers.findIndex(h => h.includes('disallow') || h.includes('ineligible') || h.includes('sec 28'));
      const whtCol = headers.findIndex(h => h.includes('wht') || h.includes('withhold'));

      const cleanNum = (val: any) => {
        if (!val) return 0;
        if (typeof val === 'number') return isNaN(val) ? 0 : val;
        const cleaned = String(val).replace(/[^0-9.-]/g, '');
        const n = parseFloat(cleaned);
        return isNaN(n) ? 0 : n;
      };

      const parsedRecords: MonthlySalesPurchaseRecord[] = [];

      for (let i = headerIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;
        const rawMonth = monthCol !== -1 && row[monthCol] ? String(row[monthCol]).trim() : `Month ${i - headerIdx}`;
        if (!rawMonth || rawMonth.toLowerCase().includes('total') || rawMonth.toLowerCase().includes('average')) continue;

        const totalSales = salesCol !== -1 ? cleanNum(row[salesCol]) : 0;
        const stdSales = stdSalesCol !== -1 ? cleanNum(row[stdSalesCol]) : (totalSales > 0 ? totalSales : 0);
        const zeroSales = zeroSalesCol !== -1 ? cleanNum(row[zeroSalesCol]) : 0;
        const exemptSales = exemptSalesCol !== -1 ? cleanNum(row[exemptSalesCol]) : 0;
        const efrisSales = salesEfrisCol !== -1 ? cleanNum(row[salesEfrisCol]) : (totalSales || stdSales);

        const totalPurchases = purchasesCol !== -1 ? cleanNum(row[purchasesCol]) : 0;
        const stdPurchases = stdPurchasesCol !== -1 ? cleanNum(row[stdPurchasesCol]) : (totalPurchases > 0 ? totalPurchases : 0);
        const efrisPurchases = purchasesEfrisCol !== -1 ? cleanNum(row[purchasesEfrisCol]) : (totalPurchases || stdPurchases);
        const disallowed = disallowedCol !== -1 ? cleanNum(row[disallowedCol]) : 0;
        const wht = whtCol !== -1 ? cleanNum(row[whtCol]) : 0;

        if (totalSales === 0 && totalPurchases === 0 && stdSales === 0) continue;

        const record = computeMonthlyRecord({
          month: rawMonth,
          yearMonth: `2024-${String(i).padStart(2, '0')}`,
          standardRatedSales: stdSales,
          zeroRatedSales: zeroSales,
          exemptSales: exemptSales,
          grossSales: totalSales || (stdSales + zeroSales + exemptSales),
          salesEfris: efrisSales,
          salesReturn: totalSales || (stdSales + zeroSales + exemptSales),
          standardRatedPurchases: stdPurchases,
          zeroRatedPurchases: 0,
          exemptPurchases: Math.max(0, totalPurchases - stdPurchases),
          grossPurchases: totalPurchases || stdPurchases,
          purchasesEfris: efrisPurchases,
          purchasesReturn: totalPurchases || stdPurchases,
          disallowedInputVat: disallowed,
          withholdingVatDeducted: wht
        });
        parsedRecords.push(record);
      }

      setSummaryPreviewRecords(parsedRecords);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error processing Summary file.');
    } finally {
      setParsing(false);
    }
  };

  // Confirm Actions
  const handleApplyPurchasesOnly = () => {
    if (!purchasesParseResult) return;
    const base = replaceExisting ? [] : existingRecords;
    let merged = mergePurchasesIntoSchedule(base, purchasesParseResult);
    if (salesParseResult) {
      merged = mergeSalesIntoSchedule(merged, salesParseResult);
    }
    
    const profileUpdate: Partial<TaxpayerProfile> = {};
    if (purchasesParseResult.detectedTaxpayerName) profileUpdate.taxpayerName = purchasesParseResult.detectedTaxpayerName;
    if (purchasesParseResult.detectedTaxpayerTin) profileUpdate.taxpayerTin = purchasesParseResult.detectedTaxpayerTin;
    if (salesParseResult?.detectedTaxpayerName && !profileUpdate.taxpayerName) profileUpdate.taxpayerName = salesParseResult.detectedTaxpayerName;
    if (salesParseResult?.detectedTaxpayerTin && !profileUpdate.taxpayerTin) profileUpdate.taxpayerTin = salesParseResult.detectedTaxpayerTin;

    // Preserving sales line items so sales NEVER disappear when applying purchases
    const existingSales = replaceExisting ? [] : (existingLineItems || []).filter(item => item.type === 'sale');
    const salesFromModal = salesParseResult?.lineItems || [];
    const salesToKeep = salesFromModal.length > 0 ? salesFromModal : existingSales;

    const combinedLineItems = [
      ...salesToKeep,
      ...(purchasesParseResult.lineItems || [])
    ];

    onDataLoaded(
      merged, 
      Object.keys(profileUpdate).length > 0 ? profileUpdate : undefined,
      combinedLineItems
    );
    onClose();
  };

  const handleApplySalesOnly = () => {
    if (!salesParseResult) return;
    const base = replaceExisting ? [] : existingRecords;
    let merged = mergeSalesIntoSchedule(base, salesParseResult);
    if (purchasesParseResult) {
      merged = mergePurchasesIntoSchedule(merged, purchasesParseResult);
    }

    const profileUpdate: Partial<TaxpayerProfile> = {};
    if (salesParseResult.detectedTaxpayerName) profileUpdate.taxpayerName = salesParseResult.detectedTaxpayerName;
    if (salesParseResult.detectedTaxpayerTin) profileUpdate.taxpayerTin = salesParseResult.detectedTaxpayerTin;
    if (purchasesParseResult?.detectedTaxpayerName && !profileUpdate.taxpayerName) profileUpdate.taxpayerName = purchasesParseResult.detectedTaxpayerName;
    if (purchasesParseResult?.detectedTaxpayerTin && !profileUpdate.taxpayerTin) profileUpdate.taxpayerTin = purchasesParseResult.detectedTaxpayerTin;

    // Preserving purchase line items so purchases NEVER disappear when applying sales
    const existingPurchases = replaceExisting ? [] : (existingLineItems || []).filter(item => item.type === 'purchase');
    const purchasesFromModal = purchasesParseResult?.lineItems || [];
    const purchasesToKeep = purchasesFromModal.length > 0 ? purchasesFromModal : existingPurchases;

    const combinedLineItems = [
      ...purchasesToKeep,
      ...(salesParseResult.lineItems || [])
    ];

    onDataLoaded(
      merged, 
      Object.keys(profileUpdate).length > 0 ? profileUpdate : undefined,
      combinedLineItems
    );
    onClose();
  };

  const handleApplyDualUpload = () => {
    if (!purchasesParseResult && !salesParseResult) return;
    
    let combined: MonthlySalesPurchaseRecord[] = [];
    if (purchasesParseResult && salesParseResult) {
      combined = reconcileDualEfrisResults(purchasesParseResult, salesParseResult);
    } else if (purchasesParseResult) {
      combined = mergePurchasesIntoSchedule(replaceExisting ? [] : existingRecords, purchasesParseResult);
    } else if (salesParseResult) {
      combined = mergeSalesIntoSchedule(replaceExisting ? [] : existingRecords, salesParseResult);
    }

    const profileUpdate: Partial<TaxpayerProfile> = {};
    const name = purchasesParseResult?.detectedTaxpayerName || salesParseResult?.detectedTaxpayerName;
    const tin = purchasesParseResult?.detectedTaxpayerTin || salesParseResult?.detectedTaxpayerTin;
    if (name) profileUpdate.taxpayerName = name;
    if (tin) profileUpdate.taxpayerTin = tin;

    const existingPurchases = replaceExisting ? [] : (existingLineItems || []).filter(item => item.type === 'purchase');
    const existingSales = replaceExisting ? [] : (existingLineItems || []).filter(item => item.type === 'sale');

    const finalPurchases = purchasesParseResult ? (purchasesParseResult.lineItems || []) : existingPurchases;
    const finalSales = salesParseResult ? (salesParseResult.lineItems || []) : existingSales;

    const allLineItems = [
      ...finalPurchases,
      ...finalSales
    ];

    onDataLoaded(
      combined, 
      Object.keys(profileUpdate).length > 0 ? profileUpdate : undefined,
      allLineItems
    );
    onClose();
  };

  const handleApplySummaryUpload = () => {
    if (summaryPreviewRecords.length === 0) return;
    onDataLoaded(summaryPreviewRecords);
    onClose();
  };

  // Download Sample Templates
  const handleDownloadSample = (mode: 'purchases' | 'sales') => {
    const csvContent = generateSampleEfrisCsv(mode);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `URA_EFRIS_${mode === 'purchases' ? 'Purchases' : 'Sales'}_Template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Upload URA Sales & Purchases EFRIS Data
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload separate Purchases or Sales CSV/Excel files exported from URA EFRIS with matching statutory columns
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tab Navigation to eliminate confusion */}
        <div className="bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/80 rounded-lg">
            <button
              onClick={() => { setActiveTab('purchases'); setErrorMessage(null); }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'purchases'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-300"></span>
              <span>1. Upload Purchases</span>
              {purchasesParseResult && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200 ml-1" />
              )}
            </button>

            <button
              onClick={() => { setActiveTab('sales'); setErrorMessage(null); }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'sales'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-blue-300"></span>
              <span>2. Upload Sales</span>
              {salesParseResult && (
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-200 ml-1" />
              )}
            </button>

            <button
              onClick={() => { setActiveTab('dual'); setErrorMessage(null); }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'dual'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Dual Upload (Both)</span>
              {(purchasesParseResult || salesParseResult) && (
                <span className="text-[10px] bg-purple-900/60 text-purple-200 px-1.5 py-0.2 rounded font-bold">
                  {(purchasesParseResult ? 1 : 0) + (salesParseResult ? 1 : 0)}/2
                </span>
              )}
            </button>

            <button
              onClick={() => { setActiveTab('summary'); setErrorMessage(null); }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              <span>Monthly Summary Sheet</span>
            </button>
          </div>

          <button
            onClick={() => setShowColumnGuide(!showColumnGuide)}
            className="text-xs font-semibold text-slate-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-blue-600" />
            <span>{showColumnGuide ? 'Hide Column Guide' : 'View Expected Columns'}</span>
          </button>
        </div>

        {/* Expected Column Reference Drawer */}
        {showColumnGuide && (
          <div className="bg-blue-50/90 border-b border-blue-200 px-6 py-3.5 text-xs text-slate-700 space-y-2 shrink-0 animate-in fade-in duration-100">
            <div className="flex items-center justify-between">
              <span className="font-bold text-blue-900 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-blue-600" />
                Standard URA EFRIS Export Columns (Shared for both Purchases and Sales):
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadSample('purchases')}
                  className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-medium flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Sample Purchases CSV
                </button>
                <button
                  onClick={() => handleDownloadSample('sales')}
                  className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-medium flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Sample Sales CSV
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Because URA EFRIS outputs files with the same column names, uploading Purchases and Sales separately prevents field collision. The parser extracts Net Amount Ugx, Tax Amount Ugx, LED Payable, Calendar Year, Calendar Month, Date, Tax Category Cd (01 Standard, 02 Zero, 03 Exempt), and groups line items automatically into tax periods.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {EFRIS_EXPECTED_COLUMNS.map((col, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-950 font-mono text-[10px]"
                >
                  {col}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-3 text-xs text-rose-800 flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{errorMessage}</span>
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* TAB 1: PURCHASES UPLOAD */}
          {activeTab === 'purchases' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-bold">
                      Purchases Ledger
                    </span>
                    Upload Supplier Invoices & Input VAT
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload your URA Purchases report. In purchases, the Taxpayer is the Buyer, and Seller TIN identifies suppliers.
                  </p>
                </div>
                <button
                  onClick={() => handleDownloadSample('purchases')}
                  className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Purchases Template</span>
                </button>
              </div>

              {/* Upload Dropzone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files) handleUploadPurchasesFile(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-50/50'
                    : 'border-slate-300 hover:border-emerald-400 bg-slate-50/60'
                }`}
              >
                <input
                  ref={purchasesFileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => handleUploadPurchasesFile(e.target.files)}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  {purchasesParseResult ? 'Replace Purchases File' : 'Drop your Purchases CSV or Excel file here'}
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Supports .csv and .xlsx files with EFRIS columns: Net Amount Ugx, Tax Amount Ugx, Calendar Month, Date, Seller TIN, Tax Category Cd...
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => purchasesFileInputRef.current?.click()}
                    disabled={parsing}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    {parsing ? 'Parsing Purchases...' : 'Select Purchases File'}
                  </button>
                </div>
              </div>

              {/* Parsed Purchases Summary Card */}
              {purchasesParseResult && (
                <div className="bg-emerald-50/80 rounded-xl border border-emerald-300 p-5 space-y-4 animate-in fade-in duration-150">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200">
                    <div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span className="font-bold text-emerald-950 text-sm">
                          Purchases Data Successfully Extracted
                        </span>
                        {purchasesParseResult.fileName && (
                          <span className="text-xs font-mono bg-white px-2 py-0.5 rounded border border-emerald-300 text-emerald-900">
                            {purchasesParseResult.fileName}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-emerald-800 mt-1">
                        Detected Taxpayer: <span className="font-semibold">{purchasesParseResult.detectedTaxpayerName || 'Buyer'}</span>
                        {purchasesParseResult.detectedTaxpayerTin && ` • TIN: ${purchasesParseResult.detectedTaxpayerTin}`}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-200 text-emerald-900">
                        {purchasesParseResult.distinctMonths.length} Tax Periods Parsed
                      </span>
                    </div>
                  </div>

                  {/* 4 Stat Boxes */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="bg-white p-3 rounded-lg border border-emerald-200">
                      <span className="text-slate-500 font-medium block">Total Net Purchases:</span>
                      <span className="text-sm font-bold text-emerald-900 mt-0.5 block font-mono">
                        {formatUGX(purchasesParseResult.totalNetAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-emerald-200">
                      <span className="text-slate-500 font-medium block">Input VAT Claimed:</span>
                      <span className="text-sm font-bold text-emerald-700 mt-0.5 block font-mono">
                        {formatUGX(purchasesParseResult.totalTaxAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-emerald-200">
                      <span className="text-slate-500 font-medium block">Invoices / Line Items:</span>
                      <span className="text-sm font-bold text-slate-800 mt-0.5 block font-mono">
                        {purchasesParseResult.totalInvoiceCount.toLocaleString()} inv ({purchasesParseResult.totalLineItems.toLocaleString()} items)
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-emerald-200">
                      <span className="text-slate-500 font-medium block">Months Covered:</span>
                      <span className="text-xs font-semibold text-slate-800 mt-0.5 block truncate">
                        {purchasesParseResult.distinctMonths.join(', ')}
                      </span>
                    </div>
                  </div>

                  {/* Status banner if sales are already available */}
                  {(salesParseResult || existingSaleCount > 0) && (
                    <div className="bg-emerald-100/70 border border-emerald-300 rounded-lg p-2.5 text-xs text-emerald-950 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        {salesParseResult
                          ? `Sales file is also staged (${salesParseResult.totalLineItems.toLocaleString()} items). Applying will link purchases and sales together for price and margin comparison!`
                          : `${existingSaleCount.toLocaleString()} Sales line items already in analysis. Applying purchases will merge with them so you can compare prices.`}
                      </span>
                    </div>
                  )}

                  {/* Action row */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        id="repPur"
                        checked={replaceExisting}
                        onChange={(e) => setReplaceExisting(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <label htmlFor="repPur" className="text-slate-700">
                        Replace existing records completely (Leave unchecked to merge with sales)
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setActiveTab('sales'); }}
                        className="px-3.5 py-1.5 bg-blue-50 text-blue-700 border border-blue-300 hover:bg-blue-100 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <span>Next: Upload Sales File</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleApplyPurchasesOnly}
                        className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        {salesParseResult ? 'Apply Both (Purchases & Sales)' : 'Apply Purchases to Schedule'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SALES UPLOAD */}
          {activeTab === 'sales' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-xs font-bold">
                      Sales Ledger
                    </span>
                    Upload Customer Invoices & Output VAT
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload your URA Sales report. In sales, the Taxpayer is the Seller, and Buyer TIN identifies customers.
                  </p>
                </div>
                <button
                  onClick={() => handleDownloadSample('sales')}
                  className="inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sales Template</span>
                </button>
              </div>

              {/* Upload Dropzone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files) handleUploadSalesFile(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/50'
                    : 'border-slate-300 hover:border-blue-400 bg-slate-50/60'
                }`}
              >
                <input
                  ref={salesFileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => handleUploadSalesFile(e.target.files)}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 mx-auto flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  {salesParseResult ? 'Replace Sales File' : 'Drop your Sales CSV or Excel file here'}
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Supports .csv and .xlsx files with EFRIS columns: Net Amount Ugx, Tax Amount Ugx, Calendar Month, Date, Buyer TIN, Tax Category Cd...
                </p>
                <div className="mt-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => salesFileInputRef.current?.click()}
                    disabled={parsing}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    {parsing ? 'Parsing Sales...' : 'Select Sales File'}
                  </button>
                </div>
              </div>

              {/* Parsed Sales Summary Card */}
              {salesParseResult && (
                <div className="bg-blue-50/80 rounded-xl border border-blue-300 p-5 space-y-4 animate-in fade-in duration-150">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-blue-200">
                    <div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-700" />
                        <span className="font-bold text-blue-950 text-sm">
                          Sales Data Successfully Extracted
                        </span>
                        {salesParseResult.fileName && (
                          <span className="text-xs font-mono bg-white px-2 py-0.5 rounded border border-blue-300 text-blue-900">
                            {salesParseResult.fileName}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-blue-800 mt-1">
                        Detected Taxpayer: <span className="font-semibold">{salesParseResult.detectedTaxpayerName || 'Seller'}</span>
                        {salesParseResult.detectedTaxpayerTin && ` • TIN: ${salesParseResult.detectedTaxpayerTin}`}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-200 text-blue-900">
                        {salesParseResult.distinctMonths.length} Tax Periods Parsed
                      </span>
                    </div>
                  </div>

                  {/* 4 Stat Boxes */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <span className="text-slate-500 font-medium block">Total Net Sales:</span>
                      <span className="text-sm font-bold text-blue-900 mt-0.5 block font-mono">
                        {formatUGX(salesParseResult.totalNetAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <span className="text-slate-500 font-medium block">Output VAT Charged:</span>
                      <span className="text-sm font-bold text-blue-700 mt-0.5 block font-mono">
                        {formatUGX(salesParseResult.totalTaxAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <span className="text-slate-500 font-medium block">Invoices / Line Items:</span>
                      <span className="text-sm font-bold text-slate-800 mt-0.5 block font-mono">
                        {salesParseResult.totalInvoiceCount.toLocaleString()} inv ({salesParseResult.totalLineItems.toLocaleString()} items)
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-blue-200">
                      <span className="text-slate-500 font-medium block">Months Covered:</span>
                      <span className="text-xs font-semibold text-slate-800 mt-0.5 block truncate">
                        {salesParseResult.distinctMonths.join(', ')}
                      </span>
                    </div>
                  </div>

                  {/* Status banner if purchases are already available */}
                  {(purchasesParseResult || existingPurchaseCount > 0) && (
                    <div className="bg-blue-100/70 border border-blue-300 rounded-lg p-2.5 text-xs text-blue-950 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                        {purchasesParseResult
                          ? `Purchases file is also staged (${purchasesParseResult.totalLineItems.toLocaleString()} items). Applying will link purchases and sales together for price and margin comparison!`
                          : `${existingPurchaseCount.toLocaleString()} Purchases line items already in analysis. Applying sales will merge with them so you can compare prices.`}
                      </span>
                    </div>
                  )}

                  {/* Action row */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        id="repSales"
                        checked={replaceExisting}
                        onChange={(e) => setReplaceExisting(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <label htmlFor="repSales" className="text-slate-700">
                        Replace existing records completely (Leave unchecked to merge with purchases)
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setActiveTab('purchases'); }}
                        className="px-3.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <span>Upload Purchases File</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleApplySalesOnly}
                        className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        {purchasesParseResult ? 'Apply Both (Purchases & Sales)' : 'Apply Sales to Schedule'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DUAL UPLOAD (BOTH FILES TOGETHER) */}
          {activeTab === 'dual' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Dual Upload: Match Purchases & Sales Files
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload both your Purchases and Sales CSV files. The engine joins them month by month, calculating Value Addition, Margins, and Net VAT Positions.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Purchases Card */}
                <div className={`p-4 rounded-xl border ${purchasesParseResult ? 'bg-emerald-50/60 border-emerald-300' : 'bg-slate-50 border-slate-200'} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                      1. Purchases Ledger
                    </span>
                    {purchasesParseResult ? (
                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Check className="w-3 h-3" /> Ready
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Pending Upload</span>
                    )}
                  </div>

                  {purchasesParseResult ? (
                    <div className="space-y-1.5 text-xs text-slate-700 bg-white p-3 rounded-lg border border-emerald-200">
                      <div className="font-semibold text-slate-900">{purchasesParseResult.fileName}</div>
                      <div>Total Gross Purchases: <span className="font-bold text-emerald-900">{formatUGX(purchasesParseResult.totalNetAmount)}</span></div>
                      <div>Input VAT: <span className="font-semibold">{formatUGX(purchasesParseResult.totalTaxAmount)}</span></div>
                      <div>Periods: <span className="font-medium text-slate-600">{purchasesParseResult.distinctMonths.length} months</span></div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Upload the purchases export containing standard URA columns.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => purchasesFileInputRef.current?.click()}
                    className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {purchasesParseResult ? 'Change Purchases File' : 'Select Purchases File'}
                  </button>
                </div>

                {/* Sales Card */}
                <div className={`p-4 rounded-xl border ${salesParseResult ? 'bg-blue-50/60 border-blue-300' : 'bg-slate-50 border-slate-200'} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                      2. Sales Ledger
                    </span>
                    {salesParseResult ? (
                      <span className="text-[11px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Check className="w-3 h-3" /> Ready
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Pending Upload</span>
                    )}
                  </div>

                  {salesParseResult ? (
                    <div className="space-y-1.5 text-xs text-slate-700 bg-white p-3 rounded-lg border border-blue-200">
                      <div className="font-semibold text-slate-900">{salesParseResult.fileName}</div>
                      <div>Total Gross Sales: <span className="font-bold text-blue-900">{formatUGX(salesParseResult.totalNetAmount)}</span></div>
                      <div>Output VAT: <span className="font-semibold">{formatUGX(salesParseResult.totalTaxAmount)}</span></div>
                      <div>Periods: <span className="font-medium text-slate-600">{salesParseResult.distinctMonths.length} months</span></div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Upload the sales export containing standard URA columns.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => salesFileInputRef.current?.click()}
                    className="w-full py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {salesParseResult ? 'Change Sales File' : 'Select Sales File'}
                  </button>
                </div>
              </div>

              {/* Reconciled Combined Preview */}
              {purchasesParseResult && salesParseResult && (
                <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-5 space-y-4 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Scale className="w-5 h-5 text-purple-700" />
                      <h4 className="text-sm font-bold text-purple-950">
                        Reconciliation Preview (Purchases vs Sales Joined)
                      </h4>
                    </div>
                    <span className="text-xs font-bold text-purple-900 bg-purple-200 px-2.5 py-0.5 rounded-full">
                      Ready to Generate Schedule
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <span className="text-slate-500 block">Total Sales (Turnover):</span>
                      <span className="text-sm font-bold text-blue-900 font-mono mt-0.5 block">
                        {formatUGX(salesParseResult.totalNetAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <span className="text-slate-500 block">Total Purchases (Inputs):</span>
                      <span className="text-sm font-bold text-emerald-900 font-mono mt-0.5 block">
                        {formatUGX(purchasesParseResult.totalNetAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <span className="text-slate-500 block">Net Value Addition:</span>
                      <span className={`text-sm font-bold font-mono mt-0.5 block ${
                        salesParseResult.totalNetAmount - purchasesParseResult.totalNetAmount >= 0
                          ? 'text-purple-900'
                          : 'text-rose-600'
                      }`}>
                        {formatUGX(salesParseResult.totalNetAmount - purchasesParseResult.totalNetAmount)}
                      </span>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-purple-200">
                      <span className="text-slate-500 block">Overall Margin:</span>
                      <span className="text-sm font-bold text-slate-800 font-mono mt-0.5 block">
                        {salesParseResult.totalNetAmount > 0 
                          ? `${(((salesParseResult.totalNetAmount - purchasesParseResult.totalNetAmount) / salesParseResult.totalNetAmount) * 100).toFixed(1)}%`
                          : '0.0%'}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleApplyDualUpload}
                      className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Apply Complete Reconciled Schedule</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MONTHLY SUMMARY SHEET */}
          {activeTab === 'summary' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Upload Combined Monthly Summary Sheet
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload an aggregated spreadsheet where each row is a tax period with columns for both Total Sales and Total Purchases.
                </p>
              </div>

              {/* Upload Dropzone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files) handleUploadSummaryFile(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/50'
                    : 'border-slate-300 hover:border-blue-400 bg-slate-50/60'
                }`}
              >
                <input
                  ref={summaryFileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => handleUploadSummaryFile(e.target.files)}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-700 mx-auto flex items-center justify-center mb-3">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  Select or drop combined Monthly Summary file
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Expects columns: Month/Period, Total Sales, Standard Sales, Total Purchases, Standard Purchases, EFRIS Sales, EFRIS Purchases...
                </p>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => summaryFileInputRef.current?.click()}
                    disabled={parsing}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    {parsing ? 'Parsing Sheet...' : 'Select Summary File'}
                  </button>
                </div>
              </div>

              {/* Summary Preview */}
              {summaryPreviewRecords.length > 0 && (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">
                      Parsed {summaryPreviewRecords.length} monthly audit periods
                    </span>
                    <button
                      type="button"
                      onClick={handleApplySummaryUpload}
                      className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      Apply Summary Schedule
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500 shrink-0">
          <span>
            Complies with Value Added Tax Act (Cap 349) & URA Electronic Fiscal Receipting and Invoicing System (EFRIS) Rules
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
