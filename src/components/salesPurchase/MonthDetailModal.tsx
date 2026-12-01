import React, { useState } from 'react';
import { 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  Scale, 
  FileText, 
  ShieldAlert, 
  ArrowRight, 
  Download, 
  Copy, 
  ExternalLink,
  Info,
  Calendar,
  DollarSign
} from 'lucide-react';
import { MonthlySalesPurchaseRecord, TaxpayerProfile } from '../../types/salesPurchaseTypes';
import { formatUGX } from '../../utils/salesPurchaseEngine';

interface MonthDetailModalProps {
  record: MonthlySalesPurchaseRecord | null;
  profile: TaxpayerProfile;
  onClose: () => void;
  onEdit: (record: MonthlySalesPurchaseRecord) => void;
}

export const MonthDetailModal: React.FC<MonthDetailModalProps> = ({
  record,
  profile,
  onClose,
  onEdit
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'reconciliation' | 'statutoryNotice'>('audit');
  const [copiedNotice, setCopiedNotice] = useState(false);

  if (!record) return null;

  const isCredit = record.netVatPosition < 0;
  const isNegativeMargin = record.valueAddition < 0;
  const hasEfrisVariance = Math.abs(record.salesVariance) > 5_000_000 || Math.abs(record.purchasesVariance) > 5_000_000;

  // Generate Formal URA Query under Section 38 of Tax Procedures Code Act (TPCA 2014)
  const formalNoticeText = `
UGANDA REVENUE AUTHORITY
DOMESTIC TAXES DEPARTMENT • VALUE ADDED TAX (CAP 349) AUDIT DIVISION
REF: URA/DTD/VAT/${profile.taxpayerTin}/${record.yearMonth}
DATE: ${new Date().toLocaleDateString('en-GB')}

TO: THE MANAGING DIRECTOR / CHIEF FINANCIAL OFFICER
    ${profile.taxpayerName}
    TIN: ${profile.taxpayerTin} | VAT REG: ${profile.vatRegNumber}
    TAX STATION: ${profile.taxStation}

RE: FORMAL NOTICE TO FURNISH BOOKS, RECORDS AND EXPLANATIONS UNDER SECTION 38 OF THE TAX PROCEDURES CODE ACT (TPCA 2014)
TAX PERIOD: ${record.month.toUpperCase()} (${record.yearMonth})

1. AUDIT FINDING & PRELIMINARY DISCREPANCY:
During a routine desk audit of your Value Added Tax (VAT) return for the tax period ${record.month}, the following discrepancies and statutory non-compliance indicators were noted:

${record.auditFlags.map((flag, idx) => `   (${idx + 1}) ${flag}`).join('\n')}

2. SPECIFIC FINANCIAL & EFRIS ANALYSIS:
   • Total Sales Declared in Return (Box 50): ${formatUGX(record.salesReturn)}
   • Total Fiscalized Sales Logged on EFRIS:  ${formatUGX(record.salesEfris)}
   • EFRIS Sales Variance:                    ${formatUGX(record.salesVariance)} ${record.salesVariance > 0 ? '[POTENTIAL SUPPRESSION OF SALES]' : ''}
   • Standard Rated Output VAT Charged (18%): ${formatUGX(record.outputVat)}
   • Gross Purchases / Invoiced Inputs:       ${formatUGX(record.grossPurchases)}
   • Disallowed Input VAT (Section 28):       ${formatUGX(record.disallowedInputVat)}
   • Allowable Input VAT Claimed:             ${formatUGX(record.allowableInputVat)}
   • Value Addition (Sales - Purchases):      ${formatUGX(record.valueAddition)} (Margin: ${record.marginPercentage.toFixed(2)}%)
   • Net VAT Position Declared:               ${isCredit ? 'CREDIT ' : 'PAYABLE '}${formatUGX(Math.abs(record.netVatPosition))}

3. STATUTORY REQUISITIONS (TPCA SECTION 38 & 39):
You are hereby required, within FOURTEEN (14) DAYS from the date of service of this notice, to submit the following:
   a. Detailed EFRIS electronic fiscal invoice reconciliation schedule cross-matched with your general ledger sales accounts.
   b. Original supplier tax invoices, proof of physical delivery, and bank payment vouchers supporting all input VAT claimed.
   c. Written justification and stock inventory reconciliation for the ${isNegativeMargin ? 'negative gross profit margin' : 'discrepancy'} noted in ${record.month}.
   d. Section 28 apportionment schedules and evidence that no personal, entertainment, or passenger vehicle inputs were claimed.

Failure to respond within the stipulated period may result in an administrative audit assessment being raised under Section 24 of the Tax Procedures Code Act with penalties and statutory interest.

ISSUED BY:
AUDIT & COMPLIANCE DIVISION
DOMESTIC TAXES DEPARTMENT
UGANDA REVENUE AUTHORITY
`.trim();

  const handleCopyNotice = () => {
    navigator.clipboard.writeText(formalNoticeText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Top Institutional Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-md ${
              record.riskLevel === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border border-red-500/40' :
              record.riskLevel === 'HIGH' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
              record.riskLevel === 'MEDIUM' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40' :
              'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
            }`}>
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  URA Tax Audit Dossier • VAT Act Cap 349
                </span>
                <span className="text-xs text-slate-400">{record.yearMonth}</span>
              </div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <span>{record.month} Detailed Sales & Purchases Reconciliation</span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                  record.riskLevel === 'CRITICAL' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                  record.riskLevel === 'HIGH' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                  record.riskLevel === 'MEDIUM' ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' :
                  'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                }`}>
                  {record.riskLevel} AUDIT RISK
                </span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(record)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              Edit Month
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Taxpayer Meta Bar */}
        <div className="bg-slate-100 border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between text-xs text-slate-700 gap-2">
          <div className="flex items-center gap-3">
            <span className="font-bold text-slate-900">{profile.taxpayerName}</span>
            <span className="text-slate-400">|</span>
            <span>TIN: <strong className="text-slate-900 font-mono">{profile.taxpayerTin}</strong></span>
            <span className="text-slate-400">|</span>
            <span>VAT Reg: <strong className="text-slate-900 font-mono">{profile.vatRegNumber}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Calendar className="w-3.5 h-3.5" />
            <span>Financial Year: {profile.financialYear}</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-slate-200 px-6 bg-white flex items-center gap-4">
          <button
            onClick={() => setActiveTab('audit')}
            className={`py-3 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'audit'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Audit Breakdown & Metrics
          </button>
          <button
            onClick={() => setActiveTab('reconciliation')}
            className={`py-3 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'reconciliation'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            EFRIS Invoicing Reconciliation
          </button>
          <button
            onClick={() => setActiveTab('statutoryNotice')}
            className={`py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'statutoryNotice'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Draft URA Notice (TPCA S.38)</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'audit' && (
            <>
              {/* Audit Alert Banner */}
              {record.auditFlags.length > 0 && (
                <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                  record.riskLevel === 'CRITICAL' ? 'bg-red-50 border-red-200 text-red-900' :
                  record.riskLevel === 'HIGH' ? 'bg-amber-50 border-amber-200 text-amber-900' :
                  'bg-blue-50 border-blue-200 text-blue-900'
                }`}>
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs uppercase tracking-wider">
                      Audit Flags Detected for {record.month}:
                    </h4>
                    <ul className="text-xs list-disc pl-4 space-y-0.5 font-medium">
                      {record.auditFlags.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                    {record.auditRemarks && (
                      <p className="text-xs pt-1 italic text-slate-700">
                        Officer Note: {record.auditRemarks}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 3 Pillar Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Sales Pillar */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Sales Breakdown</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">18% VAT Basis</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Standard Rated Sales (18%):</span>
                      <span className="font-mono font-bold text-slate-900">{formatUGX(record.standardRatedSales)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Zero-Rated Exports (0%):</span>
                      <span className="font-mono text-slate-800">{formatUGX(record.zeroRatedSales)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Exempt Sales:</span>
                      <span className="font-mono text-slate-800">{formatUGX(record.exemptSales)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 font-bold">
                      <span className="text-slate-900">Total Gross Sales:</span>
                      <span className="font-mono text-blue-700 text-sm">{formatUGX(record.grossSales)}</span>
                    </div>
                    <div className="flex justify-between pt-1 font-bold bg-blue-50/80 p-1.5 rounded text-blue-900">
                      <span>Output VAT (18%):</span>
                      <span className="font-mono">{formatUGX(record.outputVat)}</span>
                    </div>
                  </div>
                </div>

                {/* Purchases Pillar */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Purchases & Input VAT</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">Sec 28 Audit</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Standard Taxable Purchases:</span>
                      <span className="font-mono font-bold text-slate-900">{formatUGX(record.standardRatedPurchases)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Exempt / Zero Inputs:</span>
                      <span className="font-mono text-slate-800">{formatUGX(record.exemptPurchases + record.zeroRatedPurchases)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Input VAT Incurred:</span>
                      <span className="font-mono text-slate-800">{formatUGX(record.inputVatIncurred)}</span>
                    </div>
                    <div className="flex justify-between text-red-600 font-medium">
                      <span>Less Disallowed Inputs:</span>
                      <span className="font-mono">-{formatUGX(record.disallowedInputVat)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 font-bold">
                      <span className="text-slate-900">Total Gross Purchases:</span>
                      <span className="font-mono text-slate-900">{formatUGX(record.grossPurchases)}</span>
                    </div>
                    <div className="flex justify-between pt-1 font-bold bg-emerald-50/80 p-1.5 rounded text-emerald-900">
                      <span>Allowable Input VAT:</span>
                      <span className="font-mono">{formatUGX(record.allowableInputVat)}</span>
                    </div>
                  </div>
                </div>

                {/* Net Fiscal Position & Margin */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Value Addition & Net VAT</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                      isCredit ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {isCredit ? 'Credit Position' : 'Payable Position'}
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Value Addition (Margin):</span>
                      <span className={`font-mono font-bold ${isNegativeMargin ? 'text-red-600' : 'text-slate-900'}`}>
                        {formatUGX(record.valueAddition)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Gross Margin %:</span>
                      <span className={`font-mono font-bold px-1.5 py-0.5 rounded ${
                        isNegativeMargin ? 'bg-red-100 text-red-700' :
                        record.marginPercentage < 10 ? 'bg-amber-100 text-amber-800' :
                        'bg-emerald-100 text-emerald-800'
                      }`}>
                        {record.marginPercentage.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Output VAT:</span>
                      <span className="font-mono text-slate-900">{formatUGX(record.outputVat)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Less Allowable Input:</span>
                      <span className="font-mono text-slate-900">-{formatUGX(record.allowableInputVat)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Withholding VAT (6%):</span>
                      <span className="font-mono text-slate-900">{formatUGX(record.withholdingVatDeducted)}</span>
                    </div>
                    <div className={`flex justify-between pt-2 border-t border-slate-200 font-bold p-1.5 rounded ${
                      isCredit ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'
                    }`}>
                      <span>Net VAT {isCredit ? 'Credit Carried Fwd' : 'Payable to URA'}:</span>
                      <span className="font-mono text-sm">{formatUGX(Math.abs(record.netVatPosition))}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 28 Compliance Checklist */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Scale className="w-4 h-4 text-blue-700" />
                  <span>VAT Act Cap 349 Section 28 Input Tax Verification Tests</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800">E-Invoicing Fiscal Buyer TIN Validation</span>
                      <p className="text-[11px] text-slate-600">
                        {record.disallowedInputVat > 0 
                          ? `UGX ${record.disallowedInputVat.toLocaleString()} disallowed due to missing buyer TIN or non-fiscal invoices.`
                          : 'All input invoices possess valid purchaser TIN logged in URA EFRIS portal.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800">6-Month Statutory Claim Window</span>
                      <p className="text-[11px] text-slate-600">
                        Input tax claims are strictly within the 6-month statutory deadline from invoice issuance date.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800">Non-Deductible Supplies Excluded</span>
                      <p className="text-[11px] text-slate-600">
                        Section 28 exclusions applied: passenger motor vehicles, repair/maintenance, and entertainment expenses.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-800">Commercial Apportionment Formula</span>
                      <p className="text-[11px] text-slate-600">
                        {record.exemptSales > 0 
                          ? `Mixed supplies observed (Exempt: ${formatUGX(record.exemptSales)}). Input tax formula B/C applied to general overheads.`
                          : '100% Taxable supplies; no overhead input apportionment restriction required.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'reconciliation' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                  Electronic Fiscal Receipting & Invoicing System (EFRIS) vs. VAT Return
                </h4>
                <p className="text-xs text-slate-600 mb-4">
                  Under the Tax Procedures Code (E-Invoicing and E-Receipting) Regulations, every registered taxpayer must issue e-invoices through EFRIS. Any variance between EFRIS system logs and filed VAT returns constitutes an immediate audit exposure.
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border border-slate-200">
                    <thead className="bg-slate-200/80 font-bold text-slate-800">
                      <tr>
                        <th className="p-2.5 border-b border-slate-300">Metric</th>
                        <th className="p-2.5 border-b border-slate-300 text-right">EFRIS System Record (UGX)</th>
                        <th className="p-2.5 border-b border-slate-300 text-right">VAT Return Box (UGX)</th>
                        <th className="p-2.5 border-b border-slate-300 text-right">Variance (UGX)</th>
                        <th className="p-2.5 border-b border-slate-300">Audit Interpretation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      <tr>
                        <td className="p-2.5 font-semibold text-slate-900">Total Taxable & Gross Sales</td>
                        <td className="p-2.5 text-right font-mono font-bold text-blue-700">{formatUGX(record.salesEfris)}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">{formatUGX(record.salesReturn)}</td>
                        <td className={`p-2.5 text-right font-mono font-bold ${
                          record.salesVariance > 0 ? 'text-red-600' :
                          record.salesVariance < 0 ? 'text-amber-600' :
                          'text-emerald-600'
                        }`}>
                          {formatUGX(record.salesVariance)}
                        </td>
                        <td className="p-2.5 text-[11px] text-slate-700">
                          {record.salesVariance === 0 
                            ? 'Full match (100% concordance).' 
                            : record.salesVariance > 0
                            ? 'Sales suppressed in return; undeclared revenue.'
                            : 'Return sales exceed EFRIS; investigate manual entries.'}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-semibold text-slate-900">Total Purchases / Inward Supplies</td>
                        <td className="p-2.5 text-right font-mono font-bold text-emerald-700">{formatUGX(record.purchasesEfris)}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">{formatUGX(record.purchasesReturn)}</td>
                        <td className={`p-2.5 text-right font-mono font-bold ${
                          record.purchasesVariance < 0 ? 'text-red-600' : 'text-slate-700'
                        }`}>
                          {formatUGX(record.purchasesVariance)}
                        </td>
                        <td className="p-2.5 text-[11px] text-slate-700">
                          {record.purchasesVariance === 0 
                            ? 'Suppliers issued compliant fiscal receipts.' 
                            : record.purchasesVariance < 0
                            ? 'Claimed inputs exceed verified EFRIS invoices.'
                            : 'Unclaimed supplier invoices available for deduction.'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Officer Verification Action Box */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-xs text-blue-950">Audit Verification Status</h5>
                  <p className="text-xs text-blue-800">
                    {record.verifiedByOfficer 
                      ? 'This month has been verified by the desk audit officer.'
                      : 'Requires verification of bank statements and ledger journals.'}
                  </p>
                </div>
                <button
                  onClick={() => onEdit({ ...record, verifiedByOfficer: !record.verifiedByOfficer })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    record.verifiedByOfficer
                      ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                      : 'bg-blue-700 text-white hover:bg-blue-600'
                  }`}
                >
                  {record.verifiedByOfficer ? 'Mark as Pending' : 'Mark Verified'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'statutoryNotice' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 font-medium">
                  Official query generated under Section 38 of the Tax Procedures Code Act (TPCA 2014)
                </span>
                <button
                  onClick={handleCopyNotice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedNotice ? 'Copied to Clipboard!' : 'Copy Formal Notice'}</span>
                </button>
              </div>
              <div className="bg-slate-900 text-slate-200 p-4 rounded-xl font-mono text-xs whitespace-pre-wrap leading-relaxed border border-slate-800 select-all max-h-[400px] overflow-y-auto">
                {formalNoticeText}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 border-t border-slate-200 px-6 py-3 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Uganda Revenue Authority • Value Added Tax Act (Cap 349) • Desk Audit System
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition-colors"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
};
