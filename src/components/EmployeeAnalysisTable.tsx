import React, { useState, useRef, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  AlertTriangle, 
  Landmark, 
  Building, 
  ArrowUpDown, 
  ChevronRight, 
  ChevronLeft, 
  HelpCircle,
  FileText,
  SlidersHorizontal,
  Calendar,
  ChevronDown,
  DollarSign
} from 'lucide-react';
import { FlaggedEmployeeRecord, RiskRating } from '../types';

interface EmployeeAnalysisTableProps {
  records: FlaggedEmployeeRecord[];
  onSelectEmployee: (record: FlaggedEmployeeRecord) => void;
  selectedRiskFilter: string;
  onSetRiskFilter: (filter: string) => void;
  onInspectEmployer?: (employerName: string) => void;
}

export const EmployeeAnalysisTable: React.FC<EmployeeAnalysisTableProps> = ({
  records,
  onSelectEmployee,
  selectedRiskFilter,
  onSetRiskFilter,
  onInspectEmployer
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('ALL');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState('ALL');
  const [perspectiveMode, setPerspectiveMode] = useState<'monthly' | 'cumulative'>('monthly');
  const [expandedTins, setExpandedTins] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<'risk' | 'concurrent' | 'exposure' | 'name'>('risk');
  const [sortAsc, setSortAsc] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Extract all distinct concurrent months available across records
  const allAvailableMonths = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => r.concurrentMonths.forEach(m => set.add(m)));
    return Array.from(set).sort();
  }, [records]);

  const toggleExpandTin = (tin: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedTins(prev => {
      const next = new Set(prev);
      if (next.has(tin)) next.delete(tin);
      else next.add(tin);
      return next;
    });
  };

  const scrollHorizontally = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const offset = direction === 'left' ? -380 : 380;
      tableContainerRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  // Filter records
  const filteredRecords = records.filter(rec => {
    // Risk filter
    if (selectedRiskFilter === 'HIGH RISK' && rec.riskRating !== 'HIGH RISK') return false;
    if (selectedRiskFilter === 'MEDIUM RISK' && rec.riskRating !== 'MEDIUM RISK') return false;
    if (selectedRiskFilter === 'LOW RISK' && rec.riskRating !== 'LOW RISK') return false;
    if (selectedRiskFilter === 'GOV_OVERLAP') {
      const isGovOverlap = rec.primaryEmployerType === 'Government' && 
        rec.secondaryEmployers.some(s => s.employerType !== 'Government') &&
        rec.numberOfConcurrentMonths > 0;
      if (!isGovOverlap) return false;
    }

    // Never show records of employees with only one single employer
    if (rec.secondaryEmployers.length === 0 && (!rec.secondaryEmployer || rec.secondaryEmployer === 'None')) {
      return false;
    }
    if (rec.classification && rec.classification.includes('Single Employer')) {
      return false;
    }

    // Never show employees who do not have concurrent months (risk is not manifesting on them)
    if (rec.numberOfConcurrentMonths <= 0 || rec.concurrentMonths.length === 0) {
      return false;
    }

    // Month filter if specific month selected
    if (selectedMonthFilter !== 'ALL') {
      if (!rec.concurrentMonths.includes(selectedMonthFilter)) {
        return false;
      }
    }

    // Classification filter
    if (classificationFilter !== 'ALL' && rec.classification !== classificationFilter) {
      return false;
    }

    // Search term
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTin = rec.employeeTin.toLowerCase().includes(q);
      const matchName = rec.employeeName.toLowerCase().includes(q);
      const matchPrimary = rec.primaryEmployer.toLowerCase().includes(q);
      const matchSecondary = rec.secondaryEmployers.some(s => s.taxpayerName.toLowerCase().includes(q));
      if (!matchTin && !matchName && !matchPrimary && !matchSecondary) return false;
    }

    return true;
  });

  // Sort
  const sortedRecords = [...filteredRecords].sort((a, b) => {
    let diff = 0;
    if (sortField === 'concurrent') {
      diff = b.numberOfConcurrentMonths - a.numberOfConcurrentMonths;
    } else if (sortField === 'exposure') {
      diff = b.totalPotentialPayeUnderpayment - a.totalPotentialPayeUnderpayment;
    } else if (sortField === 'name') {
      diff = a.employeeName.localeCompare(b.employeeName);
    } else {
      // Risk order
      const riskMap: { [key in RiskRating]: number } = {
        'HIGH RISK': 4,
        'MEDIUM RISK': 3,
        'LOW RISK': 2,
        'NO INDICATOR': 1
      };
      diff = riskMap[b.riskRating] - riskMap[a.riskRating];
      if (diff === 0) diff = b.numberOfConcurrentMonths - a.numberOfConcurrentMonths;
    }
    return sortAsc ? -diff : diff;
  });

  const handleSort = (field: 'risk' | 'concurrent' | 'exposure' | 'name') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const getRiskBadge = (risk: RiskRating) => {
    switch (risk) {
      case 'HIGH RISK':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
            HIGH RISK
          </span>
        );
      case 'MEDIUM RISK':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
            MEDIUM RISK
          </span>
        );
      case 'LOW RISK':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            LOW RISK
          </span>
        );
      case 'NO INDICATOR':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            NO INDICATOR
          </span>
        );
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Search and Filters Bar */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Employee TIN, Name, Primary or Secondary Employer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-2xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Audit Month Filter */}
          <div className="flex items-center space-x-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-xs font-semibold text-slate-600">Audit Month:</span>
            <select
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              className="text-xs border-0 bg-transparent py-0.5 pl-1 pr-4 focus:ring-0 text-slate-800 font-medium cursor-pointer"
            >
              <option value="ALL">All Overlapping Months</option>
              {allAvailableMonths.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* Monthly Perspective Mode Switcher */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setPerspectiveMode('monthly')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                perspectiveMode === 'monthly'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="View figures on a per-month basis as assessed by URA"
            >
              Monthly Perspective (UGX/mo)
            </button>
            <button
              type="button"
              onClick={() => setPerspectiveMode('cumulative')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                perspectiveMode === 'cumulative'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="View multi-month aggregated totals"
            >
              Period Total
            </button>
          </div>

          <div className="flex items-center space-x-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs font-semibold text-slate-600">Risk:</span>
            <select
              value={selectedRiskFilter}
              onChange={(e) => onSetRiskFilter(e.target.value)}
              className="text-xs border-0 bg-transparent py-0.5 pl-1 pr-4 focus:ring-0 text-slate-800 font-medium cursor-pointer"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="HIGH RISK">High Risk Only (2+ Concurrent Months)</option>
              <option value="MEDIUM RISK">Medium Risk Only (1 Concurrent Month)</option>
              <option value="GOV_OVERLAP">Govt-Private Overlap Only</option>
            </select>
          </div>

          <div className="flex items-center space-x-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs font-semibold text-slate-600">Category:</span>
            <select
              value={classificationFilter}
              onChange={(e) => setClassificationFilter(e.target.value)}
              className="text-xs border-0 bg-transparent py-0.5 pl-1 pr-4 focus:ring-0 text-slate-800 font-medium max-w-[210px] truncate cursor-pointer"
            >
              <option value="ALL">All Classifications</option>
              <option value="Potential Secondary Employment">Potential Secondary Employment</option>
            </select>
          </div>

          {/* Horizontal Scroll Navigation Controls */}
          <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-lg">
            <button
              onClick={() => scrollHorizontally('left')}
              title="Scroll table left"
              className="p-1 rounded bg-white hover:bg-slate-100 text-slate-700 shadow-2xs transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-semibold text-slate-600 px-1 whitespace-nowrap">
              Audit Sheet
            </span>
            <button
              onClick={() => scrollHorizontally('right')}
              title="Scroll table right"
              className="p-1 rounded bg-white hover:bg-slate-100 text-slate-700 shadow-2xs transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs text-slate-500 font-medium ml-1 whitespace-nowrap">
            Showing <strong className="text-slate-800">{sortedRecords.length}</strong> of {records.length}
          </span>
        </div>
      </div>

      {/* Statutory Monthly Perspective Guidance Bar */}
      <div className="px-4 py-2 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <DollarSign className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>
            <strong>Statutory Rule (Cap 338 Section 126):</strong> PAYE is evaluated on each month's gross employment income independently. Monthly figures represent each concurrent payroll period. Click any employee's <strong>"Monthly Ledger"</strong> button to view month-by-month statutory tax details.
          </span>
        </div>
        {selectedMonthFilter !== 'ALL' && (
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-200 text-blue-900 font-mono text-[11px] font-bold shrink-0">
            Filtered by Month: {selectedMonthFilter}
          </span>
        )}
      </div>

      {/* Main Expanded Table with Smooth Horizontal Scrolling */}
      <div 
        ref={tableContainerRef}
        className="overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100"
      >
        <table className="w-full min-w-[1860px] text-left text-sm text-slate-700 border-collapse">
          <thead className="bg-slate-100 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
            <tr>
              {/* 1. Employee TIN & Name */}
              <th 
                className="py-3.5 px-4 w-[240px] min-w-[240px] cursor-pointer hover:bg-slate-200/70 transition-colors" 
                onClick={() => handleSort('name')}
              >
                <div className="flex items-center gap-1.5">
                  <span>Employee TIN & Name</span>
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </th>

              {/* 2. Primary Employer */}
              <th className="py-3.5 px-4 w-[300px] min-w-[300px]">
                Primary Employer
              </th>

              {/* 3. Potential Secondary Employer(s) */}
              <th className="py-3.5 px-4 w-[320px] min-w-[320px]">
                Potential Secondary Employer(s)
              </th>

              {/* 4. Concurrent Months */}
              <th 
                className="py-3.5 px-4 w-[190px] min-w-[190px] cursor-pointer hover:bg-slate-200/70 transition-colors text-center" 
                onClick={() => handleSort('concurrent')}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Concurrent Months</span>
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </th>

              {/* 5. Est. Exposure */}
              <th 
                className="py-3.5 px-4 w-[220px] min-w-[220px] cursor-pointer hover:bg-slate-200/70 transition-colors text-right" 
                onClick={() => handleSort('exposure')}
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>{perspectiveMode === 'monthly' ? 'Est. Monthly Exposure' : 'Est. Period Exposure'}</span>
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </th>

              {/* 6. Risk Level */}
              <th 
                className="py-3.5 px-4 w-[170px] min-w-[170px] cursor-pointer hover:bg-slate-200/70 transition-colors text-center" 
                onClick={() => handleSort('risk')}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span>Risk Level</span>
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </th>

              {/* 7. Determination Basis */}
              <th className="py-3.5 px-4 w-[420px] min-w-[420px]">
                Determination Basis (Statutory Hierarchy)
              </th>

              {/* 8. Audit Action */}
              <th className="py-3.5 px-4 w-[180px] min-w-[180px] text-right">
                Audit Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {sortedRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-slate-500">
                  <AlertTriangle className="w-9 h-9 mx-auto text-slate-400 mb-2.5" />
                  <p className="font-semibold text-slate-800 text-base">No matching employees found</p>
                  <p className="text-xs text-slate-500 mt-1">Try resetting your filters or search query</p>
                </td>
              </tr>
            ) : (
              sortedRecords.map((record) => {
                const isExpanded = expandedTins.has(record.employeeTin);
                const avgMonthlyShortfall = record.numberOfConcurrentMonths > 0 
                  ? Math.round(record.totalPotentialPayeUnderpayment / record.numberOfConcurrentMonths) 
                  : 0;

                return (
                  <React.Fragment key={record.employeeTin}>
                    <tr
                      className={`hover:bg-blue-50/50 transition-colors cursor-pointer group ${
                        isExpanded ? 'bg-blue-50/30' : ''
                      }`}
                      onClick={() => onSelectEmployee(record)}
                    >
                      {/* 1. Employee TIN & Name */}
                      <td className="py-4 px-4 w-[240px] min-w-[240px] align-top">
                        <div className="font-semibold text-slate-900 group-hover:text-blue-700 flex items-start gap-1.5 leading-snug">
                          <span className="break-words">{record.employeeName}</span>
                          {record.hasDataQualityIssue && (
                            <span 
                              title="Data Quality Issue detected (TIN or Gross Discrepancy)" 
                              className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0 mt-1" 
                            />
                          )}
                        </div>
                        <div className="text-xs font-mono text-slate-500 flex flex-col gap-1 mt-1">
                          <span className="font-medium bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded w-fit border border-slate-200">
                            TIN: {record.employeeTin}
                          </span>
                          {record.allNamesObserved.length > 1 && (
                            <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-sans w-fit">
                              {record.allNamesObserved.length} Name Variants Recorded
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. Primary Employer */}
                      <td className="py-4 px-4 w-[300px] min-w-[300px] align-top">
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 shrink-0">
                            {record.primaryEmployerType === 'Government' ? (
                              <div className="p-1.5 rounded-md bg-amber-100 border border-amber-200 text-amber-800" title="Public Sector / Government Entity">
                                <Landmark className="w-4 h-4" />
                              </div>
                            ) : (
                              <div className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600">
                                <Building className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <p className="font-semibold text-slate-900 leading-snug break-words">
                              {record.primaryEmployer}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                record.primaryEmployerType === 'Government' 
                                  ? 'bg-amber-50 text-amber-900 border-amber-200' 
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                                {record.primaryEmployerType}
                              </span>
                              <span className="font-mono font-bold text-slate-800 text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                UGX {(record.primaryEmployerAvgMonthlyIncome).toLocaleString()} / mo
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 3. Potential Secondary Employer(s) */}
                      <td className="py-4 px-4 w-[320px] min-w-[320px] align-top">
                        {record.secondaryEmployers.length === 0 ? (
                          <span className="text-xs text-slate-400 italic">None (Single Employer Reported)</span>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-slate-900 leading-snug break-words">
                                {record.secondaryEmployer}
                              </p>
                              {onInspectEmployer && record.secondaryEmployer && record.secondaryEmployer !== 'None' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onInspectEmployer(record.secondaryEmployer);
                                  }}
                                  className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 hover:text-blue-900 border border-blue-200 px-1.5 py-0.5 rounded transition-colors"
                                  title={`Inspect ${record.secondaryEmployer} secondary PAYE withholding compliance`}
                                >
                                  <Building className="w-2.5 h-2.5" />
                                  <span>Inspect</span>
                                </button>
                              )}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              <span className="font-mono font-bold text-slate-800 text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                UGX {(record.secondaryEmployerAvgMonthlyIncome).toLocaleString()} / mo
                              </span>
                              {record.secondaryEmployers.length > 1 && (
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-semibold">
                                  +{record.secondaryEmployers.length - 1} more employer{record.secondaryEmployers.length > 2 ? 's' : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 bg-amber-50/70 border border-amber-200/60 rounded px-2 py-0.5 font-medium">
                              Combined Monthly: <strong className="font-mono text-slate-900">UGX {(record.primaryEmployerAvgMonthlyIncome + record.secondaryEmployerAvgMonthlyIncome).toLocaleString()} / mo</strong>
                            </div>
                            {record.secondaryEmployers.length > 1 && (
                              <div className="text-[11px] text-slate-500 space-y-0.5 mt-1 border-t border-slate-100 pt-1">
                                {record.secondaryEmployers.slice(1, 3).map((sec, sIdx) => (
                                  <div key={sIdx} className="truncate text-slate-600">
                                    • {sec.taxpayerName}
                                  </div>
                                ))}
                                {record.secondaryEmployers.length > 3 && (
                                  <div className="text-[10px] text-slate-400 italic">
                                    (+{record.secondaryEmployers.length - 3} other secondary entities)
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 4. Concurrent Months */}
                      <td className="py-4 px-4 w-[190px] min-w-[190px] align-top text-center">
                        {record.numberOfConcurrentMonths > 0 ? (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300 shadow-2xs whitespace-nowrap">
                              {record.numberOfConcurrentMonths} Concurrent Month{record.numberOfConcurrentMonths > 1 ? 's' : ''}
                            </span>
                            <div className="flex flex-wrap justify-center gap-1.5 max-w-[180px] mx-auto pt-0.5">
                              {record.concurrentMonths.map((m) => (
                                <span 
                                  key={m} 
                                  className={`text-[11px] font-mono px-2 py-0.5 rounded border font-medium shadow-2xs ${
                                    selectedMonthFilter === m
                                      ? 'bg-blue-600 text-white border-blue-700 font-bold'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {m}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">0 months (Sequential)</span>
                        )}
                      </td>

                      {/* 5. Est. Exposure */}
                      <td className="py-4 px-4 w-[220px] min-w-[220px] align-top text-right">
                        {record.totalPotentialPayeUnderpayment > 0 ? (
                          <div className="space-y-1">
                            {perspectiveMode === 'monthly' ? (
                              <>
                                <div className="font-bold text-rose-700 font-mono text-sm whitespace-nowrap">
                                  UGX {avgMonthlyShortfall.toLocaleString()} <span className="text-xs font-sans font-medium text-rose-600">/ mo</span>
                                </div>
                                <p className="text-[11px] text-slate-500 whitespace-nowrap">
                                  UGX {record.totalPotentialPayeUnderpayment.toLocaleString()} across {record.numberOfConcurrentMonths} mos
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="font-bold text-rose-700 font-mono text-sm whitespace-nowrap">
                                  UGX {record.totalPotentialPayeUnderpayment.toLocaleString()}
                                </div>
                                <p className="text-[11px] text-slate-500 whitespace-nowrap">
                                  Avg UGX {avgMonthlyShortfall.toLocaleString()} / mo
                                </p>
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-xs text-slate-500 font-mono font-medium">UGX 0</span>
                            <p className="text-[10px] text-slate-400">No progressive gap</p>
                          </div>
                        )}
                      </td>

                      {/* 6. Risk Level */}
                      <td className="py-4 px-4 w-[170px] min-w-[170px] align-top text-center">
                        {getRiskBadge(record.riskRating)}
                      </td>

                      {/* 7. Determination Basis */}
                      <td className="py-4 px-4 w-[420px] min-w-[420px] align-top">
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Audit Basis</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed font-sans break-words">
                            {record.primaryEmployerDeterminationBasis}
                          </p>
                          <div className="pt-1 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-medium text-slate-600 truncate max-w-[260px]">
                              Classification: {record.classification}
                            </span>
                            <span className="text-[10px] bg-slate-200/70 text-slate-700 px-1.5 py-0.2 rounded font-mono">
                              {record.periodsActive} mos active
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 8. Audit Actions */}
                      <td className="py-4 px-4 w-[180px] min-w-[180px] align-top text-right">
                        <div className="flex flex-col gap-1.5 items-end">
                          <button
                            type="button"
                            onClick={(e) => toggleExpandTin(record.employeeTin, e)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                              isExpanded 
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-300' 
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                            title="Expand month-by-month PAYE breakdown"
                          >
                            <Calendar className="w-3 h-3 text-indigo-600" />
                            <span>Monthly Ledger</span>
                            <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectEmployee(record);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white border border-blue-200 transition-all shadow-2xs whitespace-nowrap"
                          >
                            <span>View Dossier</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Inline Month-by-Month Breakdown Drawer */}
                    {isExpanded && (
                      <tr className="bg-slate-50/90 border-b border-slate-200">
                        <td colSpan={8} className="p-4">
                          <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
                            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-blue-600" />
                                <span className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                                  Monthly Statutory PAYE Audit Ledger for {record.employeeName} (TIN: {record.employeeTin})
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-500 font-mono">
                                Income Tax Act (Cap 338) • Section 126
                              </span>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                  <tr>
                                    <th className="py-2.5 px-3">Payroll Month</th>
                                    <th className="py-2.5 px-3">Primary Gross (UGX)</th>
                                    <th className="py-2.5 px-3">Secondary Gross (UGX)</th>
                                    <th className="py-2.5 px-3">Combined Gross (UGX)</th>
                                    <th className="py-2.5 px-3">PAYE Remitted (UGX)</th>
                                    <th className="py-2.5 px-3">Statutory PAYE Due (UGX)</th>
                                    <th className="py-2.5 px-3 text-right">Monthly Shortfall (UGX)</th>
                                    <th className="py-2.5 px-3 text-right">Tax Regime</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-mono">
                                  {record.concurrentMonthDetails && record.concurrentMonthDetails.length > 0 ? (
                                    record.concurrentMonthDetails.map((detail) => (
                                      <tr 
                                        key={detail.yearMonth} 
                                        className={`hover:bg-blue-50/40 transition-colors ${
                                          selectedMonthFilter === detail.yearMonth ? 'bg-blue-50/80 font-bold' : ''
                                        }`}
                                      >
                                        <td className="py-2.5 px-3 font-semibold text-slate-900 font-sans">
                                          {detail.yearMonth}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-800">
                                          {detail.primaryIncome.toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-800">
                                          {detail.secondaryIncome.toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 font-bold text-slate-900">
                                          {(detail.primaryIncome + detail.secondaryIncome).toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-600">
                                          {(detail.primaryPayeDeducted + detail.secondaryPayeDeducted).toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 font-bold text-indigo-700">
                                          {detail.combinedProgressivePaye.toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-bold text-rose-700">
                                          UGX {detail.monthlyShortfall.toLocaleString()}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-sans text-[11px] text-slate-500">
                                          {detail.regimeApplied?.includes('Post') ? 'Post-01/07/2026' : 'Pre-01/07/2026'}
                                        </td>
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td colSpan={8} className="py-3 text-center text-slate-400 italic">
                                        No concurrent month detail rows found for this record.
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer bar with scroll hint */}
      <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Full statutory audit table width: <strong>1,860px</strong>. Use touch, trackpad, or the arrow controls above to pan horizontally across all columns.</span>
        </div>
        <div className="text-[11px] text-slate-400 font-mono">
          Income Tax Act (Cap 338) • Section 126 Compliance Grid
        </div>
      </div>
    </div>
  );
};

