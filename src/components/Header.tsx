import React from 'react';
import { 
  ShieldAlert, 
  FileSpreadsheet, 
  Upload, 
  BookOpen, 
  AlertTriangle, 
  Download, 
  RefreshCw,
  Users,
  TrendingUp,
  Scale,
  Building2,
  X,
  Plus
} from 'lucide-react';

interface HeaderProps {
  activeModule: 'paye' | 'salesPurchase';
  onSelectModule: (module: 'paye' | 'salesPurchase') => void;
  onUploadClick: () => void;
  onResetSampleClick: () => void;
  onOpenGovModal: () => void;
  onOpenDqModal: () => void;
  onExportCsv: () => void;
  dqCount: number;
  totalRecords: number;
  showPayeModule?: boolean;
  onClosePayeModule?: () => void;
  onRestorePayeModule?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  onSelectModule,
  onUploadClick,
  onResetSampleClick,
  onOpenGovModal,
  onOpenDqModal,
  onExportCsv,
  dqCount,
  totalRecords,
  showPayeModule = true,
  onClosePayeModule,
  onRestorePayeModule
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-30 shadow-md">
      <div className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between py-3 gap-4">
          
          {/* Logo and Authority Title */}
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-inner">
              <ShieldAlert className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  UGANDA REVENUE AUTHORITY
                </span>
                <span className="text-xs text-slate-400">Domestic Taxes Department • Compliance Audit Suite</span>
              </div>
              <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                <span>URA Tax Audit & Compliance Assistant</span>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                  activeModule === 'paye'
                    ? 'bg-blue-900/60 text-blue-200 border-blue-700'
                    : 'bg-emerald-900/60 text-emerald-200 border-emerald-700'
                }`}>
                  {activeModule === 'paye' ? 'Income Tax (Cap 338) S.126 • Employer Withholding' : 'Purchase & Sales Price & Margin Analysis'}
                </span>
              </h1>
            </div>
          </div>

          {/* Module Action buttons (When on PAYE view) */}
          {activeModule === 'paye' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onResetSampleClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors shadow-sm"
                title="Reload official URA benchmark test cases"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                <span>Reset Benchmark</span>
              </button>

              <button
                onClick={onUploadClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-blue-700 hover:bg-blue-600 text-white transition-colors shadow-sm"
                title="Upload PAYE Payroll CSV or Excel (.xlsx / .xls) extract"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload PAYE</span>
              </button>

              <button
                onClick={onOpenGovModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors shadow-sm"
                title="View Approved Government Employers Reference Register"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>Govt Entities</span>
              </button>

              <button
                onClick={onOpenDqModal}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors shadow-sm ${
                  dqCount > 0
                    ? 'bg-amber-950/60 hover:bg-amber-900/60 text-amber-200 border-amber-700/60'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
                title="Data Quality and Verification Issues"
              >
                <AlertTriangle className={`w-3.5 h-3.5 ${dqCount > 0 ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>DQ Issues</span>
                {dqCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                    {dqCount}
                  </span>
                )}
              </button>

              <button
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white transition-colors shadow-sm"
                title="Export complete PAYE analysis to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          )}

          {/* Module Action indicators (When on Sales & Purchase view) */}
          {activeModule === 'salesPurchase' && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 text-xs bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>VAT Act Cap 349 • Electronic Fiscal Invoicing (EFRIS)</span>
              </div>
            </div>
          )}

        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-2 border-t border-slate-800 pt-2 pb-2 overflow-x-auto">
          {showPayeModule ? (
            <div className="inline-flex items-center rounded-lg bg-slate-800/80 border border-slate-700/60 p-0.5">
              <button
                onClick={() => onSelectModule('paye')}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
                  activeModule === 'paye'
                    ? 'bg-blue-700 text-white shadow-sm ring-1 ring-blue-500'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                <Building2 className="w-4 h-4 text-blue-300" />
                <span>Employer PAYE Inspection (Cap 338 • S.126)</span>
                <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-900/60 text-blue-200">
                  Secondary Remittance
                </span>
              </button>
              {onClosePayeModule && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onClosePayeModule();
                  }}
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors ml-0.5"
                  title="Hide Employer PAYE Tab"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            onRestorePayeModule && (
              <button
                onClick={onRestorePayeModule}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 border-dashed transition-all"
                title="Restore Employer PAYE Inspection tab"
              >
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <span>Employer PAYE Inspection</span>
              </button>
            )
          )}

          <button
            onClick={() => onSelectModule('salesPurchase')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              activeModule === 'salesPurchase'
                ? 'bg-emerald-700 text-white shadow-sm ring-1 ring-emerald-500'
                : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-emerald-300" />
            <span>Item Price & Margin Analysis (Purchases vs. Sales)</span>
          </button>
        </div>

      </div>
    </header>
  );
};
