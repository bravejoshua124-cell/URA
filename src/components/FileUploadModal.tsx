import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { X, Upload, FileSpreadsheet, Check, AlertCircle, FileText, Calculator } from 'lucide-react';
import { RawPayeRecord } from '../types';

interface FileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataLoaded: (records: RawPayeRecord[]) => void;
}

export const FileUploadModal: React.FC<FileUploadModalProps> = ({ isOpen, onClose, onDataLoaded }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<'csv' | 'xlsx' | ''>('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<RawPayeRecord[]>([]);
  const [parsingError, setParsingError] = useState('');
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recomputedCount, setRecomputedCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Helper to match column variations flexibly
  const findField = (row: any, candidates: string[]): any => {
    for (const c of candidates) {
      for (const key of Object.keys(row)) {
        const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanCandidate = c.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanKey === cleanCandidate) {
          return row[key];
        }
      }
    }
    return undefined;
  };

  const parseMoney = (val: any): number => {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    if (!cleaned) return 0;
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  };

  // Format any date value (string, Date object, or Excel serial number)
  const formatCellDate = (val: any): string => {
    if (!val) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, '0');
      const d = String(val.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const s = String(val).trim();
    // Check if numeric excel serial (e.g. 45292)
    const num = Number(s);
    if (!isNaN(num) && num > 30000 && num < 60000 && !s.includes('-') && !s.includes('/')) {
      const parsedDate = new Date(Math.round((num - 25569) * 86400 * 1000));
      if (!isNaN(parsedDate.getTime())) {
        const y = parsedDate.getFullYear();
        const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
        const d = String(parsedDate.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }
    return s;
  };

  const mapRowsToRecords = (rawRows: any[]): RawPayeRecord[] => {
    return rawRows.map((row, idx) => {
      const taxpayerName = String(findField(row, ['Taxpayer Name', 'Employer Name', 'TaxpayerName', 'Employer', 'Company Name']) || '').trim();
      const taxpayerTin = String(findField(row, ['Taxpayer Identification Number', 'Taxpayer TIN', 'Employer TIN', 'TaxpayerIdentificationNumber', 'EmployerTin']) || '').trim();
      const employeeTin = String(findField(row, ['Employee Tin', 'Employee TIN', 'EmployeeTin', 'Emp TIN', 'TIN', 'Staff TIN']) || '').trim();
      const employeeName = String(findField(row, ['Employee Name', 'EmployeeName', 'Name', 'Staff Name', 'Full Name']) || '').trim();
      
      const basicSalary = parseMoney(findField(row, ['Basic Salary', 'BasicSalary', 'Basic_Salary', 'Basic', 'Salary', 'Base Salary']));
      
      // All 10 allowances specified by URA PAYE return schedule
      const housingAllowance = parseMoney(findField(row, [
        'Housing Allowance', 'HousingAllowance', 'Housing_Allowance', 'Housing Allow', 'Housing'
      ]));
      const housingBeneficialAmount = parseMoney(findField(row, [
        'Housing Beneficial Amount', 'HousingBeneficialAmount', 'Housing_Beneficial_Amount', 'Housing Benefit', 'Housing Beneficial'
      ]));
      const otherTaxAllowanceLeaveAmount = parseMoney(findField(row, [
        'Other Tax Allowance Leave Amount', 'OtherTaxAllowanceLeaveAmount', 'Other_Tax_Allowance_Leave_Amount', 'Leave Allowance Amount', 'Leave Allowance', 'Leave Amount'
      ]));
      const otherTaxAllowanceMedicalAmount = parseMoney(findField(row, [
        'Other Tax Allowance Medical Amount', 'OtherTaxAllowanceMedicalAmount', 'Other_Tax_Allowance_Medical_Amount', 'Medical Allowance Amount', 'Medical Allowance', 'Medical Amount'
      ]));
      const otherTaxableBeneficialAmount = parseMoney(findField(row, [
        'Other Taxable Beneficial Amount', 'OtherTaxableBeneficialAmount', 'Other_Taxable_Beneficial_Amount', 'Other Taxable Benefits Amount', 'Other Taxable Benefit', 'Other Taxable Benefits', 'Taxable Beneficial Amount'
      ]));
      const otherTaxableAllowance = parseMoney(findField(row, [
        'Other Taxable Allowance', 'OtherTaxableAllowance', 'Other_Taxable_Allowance', 'Taxable Allowance', 'Other Allowance'
      ]));
      const otherTaxAllowanceOvertimeAmount = parseMoney(findField(row, [
        'Other Tax Allowance Over time Amount', 'Other Tax Allowance Overtime Amount', 'OtherTaxAllowanceOvertimeAmount', 'OtherTaxAllowanceOverTimeAmount', 'Other_Tax_Allowance_Over_time_Amount', 'Other_Tax_Allowance_Overtime_Amount', 'Overtime Allowance Amount', 'Overtime Allowance', 'Overtime Amount', 'Overtime'
      ]));
      const otherTaxAllowanceTransportAmount = parseMoney(findField(row, [
        'Other Tax Allowance Transport Amount', 'OtherTaxAllowanceTransportAmount', 'Other_Tax_Allowance_Transport_Amount', 'Transport Allowance Amount', 'Transport Allowance', 'Transport Amount', 'Transport'
      ]));
      const domesticServiceBeneficialAmount = parseMoney(findField(row, [
        'Domestic Service Beneficial Amount', 'DomesticServiceBeneficialAmount', 'Domestic_Service_Beneficial_Amount', 'Domestic Beneficial Amount', 'Domestic Service Benefit', 'Domestic Benefit'
      ]));
      const mtrvBeneficialAmount = parseMoney(findField(row, [
        'MTRV Beneficial Amount', 'MTRVBeneficialAmount', 'MTRV_Beneficial_Amount', 'MTRV Beneficial', 'MTRV Benefit', 'MTRV Amount', 'Motor Vehicle Beneficial Amount', 'Motor Vehicle Benefit', 'Vehicle Benefit'
      ]));

      // Raw Gross Total Income reported in the file
      const rawGrossField = findField(row, ['Gross Total Income', 'GrossTotalIncome', 'Gross Income', 'Gross', 'Total Income', 'Gross Pay']);
      const originalFileGross = parseMoney(rawGrossField);

      // Total of all 10 statutory allowances & benefits
      const totalAllowances = 
        housingAllowance +
        housingBeneficialAmount +
        otherTaxAllowanceLeaveAmount +
        otherTaxAllowanceMedicalAmount +
        otherTaxableBeneficialAmount +
        otherTaxableAllowance +
        otherTaxAllowanceOvertimeAmount +
        otherTaxAllowanceTransportAmount +
        domesticServiceBeneficialAmount +
        mtrvBeneficialAmount;

      const sumOfComponents = basicSalary + totalAllowances;

      // Check if file provided any allowance fields or if basicSalary + allowances were computed
      const hasAnyAllowanceHeader = [
        'housingallowance', 'housingbeneficialamount', 'othertaxallowanceleaveamount',
        'othertaxallowancemedicalamount', 'othertaxablebeneficialamount', 'othertaxableallowance',
        'othertaxallowanceovertimeamount', 'othertaxallowancetransportamount',
        'domesticservicebeneficialamount', 'mtrvbeneficialamount'
      ].some(k => Object.keys(row).some(rk => rk.toLowerCase().replace(/[^a-z0-9]/g, '').includes(k)));

      let finalGross = originalFileGross;
      let wasRecomputed = false;
      let diff = 0;

      if (hasAnyAllowanceHeader || totalAllowances > 0 || (basicSalary > 0 && originalFileGross === 0)) {
        finalGross = sumOfComponents;
        if (originalFileGross > 0 && Math.abs(sumOfComponents - originalFileGross) > 1) {
          wasRecomputed = true;
          diff = sumOfComponents - originalFileGross;
        }
      } else if (sumOfComponents > 0 && originalFileGross > 0 && Math.abs(sumOfComponents - originalFileGross) > 1) {
        finalGross = sumOfComponents;
        wasRecomputed = true;
        diff = sumOfComponents - originalFileGross;
      } else if (originalFileGross > 0) {
        finalGross = originalFileGross;
      } else {
        finalGross = sumOfComponents;
      }
      
      const rawTax = findField(row, ['Total Tax Deducted', 'TotalTaxDeducted', 'PAYE', 'Tax Deducted', 'PAYE Deducted', 'Tax Paid']);
      const totalTaxDeducted = parseMoney(rawTax);
      
      const calendarYear = findField(row, ['Calendar Year', 'CalendarYear', 'Year', 'Tax Year']) || 2026;
      const rawDate = findField(row, ['Date', 'Payroll Date', 'Period', 'Month', 'Return Period', 'Year Month']);
      const date = formatCellDate(rawDate);

      return {
        id: `upload-${idx + 1}`,
        taxpayerName,
        taxpayerIdentificationNumber: taxpayerTin,
        employeeTin,
        employeeName,
        basicSalary,
        housingAllowance,
        housingBeneficialAmount,
        otherTaxAllowanceLeaveAmount,
        otherTaxAllowanceMedicalAmount,
        otherTaxableBeneficialAmount,
        otherTaxableAllowance,
        otherTaxAllowanceOvertimeAmount,
        otherTaxAllowanceTransportAmount,
        domesticServiceBeneficialAmount,
        mtrvBeneficialAmount,
        grossTotalIncome: finalGross,
        originalGrossTotalIncome: originalFileGross,
        wasGrossRecomputed: wasRecomputed,
        recomputedGrossDifference: diff,
        totalTaxDeducted,
        calendarYear,
        date
      };
    }).filter(r => r.taxpayerName || r.employeeTin || r.employeeName);
  };

  const processFile = (file: File) => {
    setFileName(file.name);
    setParsingError('');
    setParsedRows([]);
    setPreviewHeaders([]);
    setSheetNames([]);
    setIsProcessing(true);

    const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');

    if (isExcel) {
      setFileType('xlsx');
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const buffer = e.target?.result as ArrayBuffer;
          const workbook = XLSX.read(buffer, {
            type: 'array',
            cellDates: true,
            dateNF: 'yyyy-mm-dd'
          });

          if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            setParsingError('The Excel file contains no readable sheets.');
            setIsProcessing(false);
            return;
          }

          setSheetNames(workbook.SheetNames);

          // Extract data from all sheets that contain data, or primary sheet
          let allRawRows: any[] = [];
          let detectedHeaders: string[] = [];

          for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            const rows: any[] = XLSX.utils.sheet_to_json(worksheet, {
              defval: '',
              raw: false
            });

            if (rows.length > 0) {
              if (detectedHeaders.length === 0) {
                detectedHeaders = Object.keys(rows[0] as object);
              }
              allRawRows = allRawRows.concat(rows);
            }
          }

          if (allRawRows.length === 0) {
            setParsingError('No tabular data found across the worksheets in this Excel file.');
            setIsProcessing(false);
            return;
          }

          setPreviewHeaders(detectedHeaders);
          const records = mapRowsToRecords(allRawRows);

          if (records.length === 0) {
            setParsingError('Could not map Excel columns to URA PAYE fields. Expected columns like "Employee Tin", "Taxpayer Name", and "Gross Total Income".');
            setIsProcessing(false);
            return;
          }

          setParsedRows(records);
          const recomputed = records.filter(r => r.wasGrossRecomputed).length;
          setRecomputedCount(recomputed);
          setIsProcessing(false);
        } catch (err: any) {
          setParsingError(`Excel Read Error: ${err?.message || 'Unable to parse Excel workbook.'}`);
          setIsProcessing(false);
        }
      };

      reader.onerror = () => {
        setParsingError('Failed to read the Excel file.');
        setIsProcessing(false);
      };

      reader.readAsArrayBuffer(file);
    } else {
      // CSV / TSV file
      setFileType('csv');
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          setIsProcessing(false);
          if (!results.data || results.data.length === 0) {
            setParsingError('The CSV file contains no readable records or headers.');
            return;
          }

          const headers = Object.keys(results.data[0] as object);
          setPreviewHeaders(headers);

          const records = mapRowsToRecords(results.data as any[]);

          if (records.length === 0) {
            setParsingError('Could not map columns to URA PAYE fields. Ensure columns like "Employee Tin", "Taxpayer Name", and "Gross Total Income" are present.');
            return;
          }

          setParsedRows(records);
          const recomputed = records.filter(r => r.wasGrossRecomputed).length;
          setRecomputedCount(recomputed);
        },
        error: (err) => {
          setIsProcessing(false);
          setParsingError(`CSV Parse Error: ${err.message}`);
        }
      });
    }
  };

  const handleApply = () => {
    if (parsedRows.length > 0) {
      onDataLoaded(parsedRows);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Upload PAYE Payroll Dataset</h2>
              <p className="text-xs text-slate-400">
                Supports CSV and Microsoft Excel (.xlsx / .xls) formats
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center justify-center gap-3 mb-2">
              <FileSpreadsheet className="w-10 h-10 text-emerald-600" />
              <FileText className="w-8 h-8 text-blue-600" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Drag and drop your PAYE file here, or click to browse
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports <strong>.xlsx</strong>, <strong>.xls</strong>, or <strong>.csv</strong> files (URA standard 19-column export or custom payroll extracts)
            </p>
            <div className="flex items-center justify-center gap-2 mt-3">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                Excel (.xlsx / .xls)
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                CSV (.csv)
              </span>
            </div>
          </div>

          {isProcessing && (
            <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded-lg text-xs flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span>Parsing payroll dataset & validating gross total income...</span>
            </div>
          )}

          {parsingError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-lg text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{parsingError}</span>
            </div>
          )}

          {parsedRows.length > 0 && !isProcessing && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-emerald-900 font-semibold gap-1">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Successfully loaded "{fileName}"</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-900 uppercase font-bold">
                    {fileType}
                  </span>
                </div>
                <span>{parsedRows.length} PAYE records recognized</span>
              </div>

              {sheetNames.length > 1 && (
                <div className="text-[11px] text-emerald-700">
                  <span className="font-medium">Detected Sheets ({sheetNames.length}): </span>
                  {sheetNames.join(', ')}
                </div>
              )}

              <div className="text-[11px] text-emerald-800">
                <span className="font-medium">Detected Columns: </span>
                {previewHeaders.slice(0, 8).join(', ')} {previewHeaders.length > 8 && `(+${previewHeaders.length - 8} more)`}
              </div>

              {recomputedCount > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2.5">
                  <Calculator className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5 text-amber-900">
                      <span>Gross Total Income Recomputed ({recomputedCount} records)</span>
                      <span className="px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 text-[10px] font-bold uppercase">
                        Corrected
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Detected discrepancy in spreadsheet Gross Total Income column. The engine automatically recomputed Gross Total Income by adding Basic Salary and all 10 statutory taxable allowances/benefits (Housing, Medical, Leave, Overtime, Transport, Beneficial Amounts, and MTRV) per URA PAYE rules.
                    </p>
                  </div>
                </div>
              )}

              {/* Sample preview table */}
              <div className="bg-white rounded border border-emerald-200 overflow-x-auto max-h-48">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-100 text-slate-600 font-semibold sticky top-0">
                    <tr>
                      <th className="p-1.5">TIN</th>
                      <th className="p-1.5">Employee Name</th>
                      <th className="p-1.5">Employer</th>
                      <th className="p-1.5 text-right">Basic Salary</th>
                      <th className="p-1.5 text-right">Allowances</th>
                      <th className="p-1.5 text-right">Gross Total Income</th>
                      <th className="p-1.5">Period / Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 6).map((r, i) => {
                      const totalAllowances =
                        (r.housingAllowance || 0) +
                        (r.housingBeneficialAmount || 0) +
                        (r.otherTaxAllowanceLeaveAmount || 0) +
                        (r.otherTaxAllowanceMedicalAmount || 0) +
                        (r.otherTaxableBeneficialAmount || 0) +
                        (r.otherTaxableAllowance || 0) +
                        (r.otherTaxAllowanceOvertimeAmount || 0) +
                        (r.otherTaxAllowanceTransportAmount || 0) +
                        (r.domesticServiceBeneficialAmount || 0) +
                        (r.mtrvBeneficialAmount || 0);

                      return (
                        <tr key={i} className={r.wasGrossRecomputed ? 'bg-amber-50/50' : ''}>
                          <td className="p-1.5 font-mono">{r.employeeTin || 'N/A'}</td>
                          <td className="p-1.5 font-medium text-slate-900">{r.employeeName || 'N/A'}</td>
                          <td className="p-1.5 truncate max-w-[140px] text-slate-600">{r.taxpayerName || 'N/A'}</td>
                          <td className="p-1.5 text-right font-mono text-slate-700">
                            {r.basicSalary > 0 ? `UGX ${r.basicSalary.toLocaleString()}` : '—'}
                          </td>
                          <td className="p-1.5 text-right font-mono text-slate-600">
                            {totalAllowances > 0 ? `+${totalAllowances.toLocaleString()}` : '0'}
                          </td>
                          <td className="p-1.5 text-right font-mono">
                            <span className="font-semibold text-slate-900">
                              UGX {r.grossTotalIncome.toLocaleString()}
                            </span>
                            {r.wasGrossRecomputed && (
                              <span className="block text-[9px] text-amber-700 font-sans font-bold">
                                Recomputed (File: {r.originalGrossTotalIncome?.toLocaleString()})
                              </span>
                            )}
                          </td>
                          <td className="p-1.5 text-slate-500">{r.date || 'N/A'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center">
          <button
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-200 font-medium rounded text-xs transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            disabled={parsedRows.length === 0 || isProcessing}
            className={`px-5 py-1.5 text-xs font-semibold rounded text-white transition-colors ${
              parsedRows.length > 0 && !isProcessing
                ? 'bg-blue-700 hover:bg-blue-600 shadow-sm'
                : 'bg-slate-400 cursor-not-allowed'
            }`}
          >
            Run Secondary Employment Analysis ({parsedRows.length} records)
          </button>
        </div>

      </div>
    </div>
  );
};
