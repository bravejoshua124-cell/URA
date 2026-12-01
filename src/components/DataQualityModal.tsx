import React, { useState } from 'react';
import { X, AlertTriangle, Download, Filter, Search, ShieldAlert, CheckCircle } from 'lucide-react';
import { DataQualityReportItem } from '../types';
import { exportDataQualityToCsv } from '../utils/exportUtils';

interface DataQualityModalProps {
  isOpen: boolean;
  onClose: () => void;
  issues: DataQualityReportItem[];
}

export const DataQualityModal: React.FC<DataQualityModalProps> = ({ isOpen, onClose, issues }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedSeverity, setSelectedSeverity] = useState('ALL');

  if (!isOpen) return null;

  const filteredIssues = issues.filter(issue => {
    if (selectedType !== 'ALL' && issue.issueType !== selectedType) return false;
    if (selectedSeverity !== 'ALL' && issue.severity !== selectedSeverity) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTin = issue.employeeTin.toLowerCase().includes(q);
      const matchName = issue.employeeName.toLowerCase().includes(q);
      const matchEmp = issue.employerName.toLowerCase().includes(q);
      const matchDesc = issue.description.toLowerCase().includes(q);
      if (!matchTin && !matchName && !matchEmp && !matchDesc) return false;
    }
    return true;
  });

  const distinctTypes = Array.from(new Set(issues.map(i => i.issueType)));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Section 17: Data Quality & Officer Verification Register
                <span className="text-xs font-normal px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold">
                  {issues.length} Flagged Item{issues.length !== 1 ? 's' : ''}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Identified payroll anomalies requiring officer verification before concluding on tax violations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportDataQualityToCsv(issues)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-300" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex-1 min-w-[240px] relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by TIN, Name, or Description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Issue Type:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-white border border-slate-300 rounded px-2 py-1 text-xs max-w-[200px] truncate"
            >
              <option value="ALL">All Issue Types ({issues.length})</option>
              {distinctTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Severity:</span>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="bg-white border border-slate-300 rounded px-2 py-1 text-xs"
            >
              <option value="ALL">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="Warning">Warning</option>
            </select>
          </div>
        </div>

        {/* Content Table */}
        <div className="overflow-y-auto flex-1 p-6">
          {filteredIssues.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              <CheckCircle className="w-10 h-10 mx-auto text-emerald-500 mb-2" />
              <p className="font-semibold text-slate-800">No data quality issues match the filter</p>
              <p className="text-xs text-slate-400 mt-1">Payroll records meet verification threshold criteria</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className={`p-4 rounded-lg border text-xs shadow-xs transition-all ${
                    issue.severity === 'Critical'
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-amber-50/50 border-amber-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        issue.severity === 'Critical'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-600 text-white'
                      }`}>
                        {issue.severity}
                      </span>
                      <span className="font-semibold text-slate-900 text-sm">
                        {issue.issueType}
                      </span>
                    </div>

                    {issue.yearMonth && (
                      <span className="font-mono text-[11px] bg-white text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                        Period: {issue.yearMonth}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-slate-800 leading-relaxed font-sans">
                    {issue.description}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex flex-wrap items-center gap-4 text-slate-500 text-[11px]">
                    <div>
                      <span className="font-medium text-slate-600">Employee TIN: </span>
                      <span className="font-mono font-bold text-slate-800">{issue.employeeTin}</span>
                    </div>
                    <div>
                      <span className="font-medium text-slate-600">Employee Name: </span>
                      <span className="text-slate-800">{issue.employeeName}</span>
                    </div>
                    <div>
                      <span className="font-medium text-slate-600">Employer: </span>
                      <span className="text-slate-800">{issue.employerName}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-6 py-3 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500">
          <span>Section 17 Compliance: Data quality anomalies presented for verification rather than automatic violation</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded text-xs"
          >
            Close Register
          </button>
        </div>

      </div>
    </div>
  );
};
