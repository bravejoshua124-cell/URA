import React from 'react';
import { Users, AlertOctagon, Landmark, DollarSign, CheckCircle2, AlertTriangle } from 'lucide-react';
import { FlaggedEmployeeRecord, RiskRating } from '../types';

interface SummaryCardsProps {
  records: FlaggedEmployeeRecord[];
  dqCount: number;
  totalRawRecords: number;
  onSelectRiskFilter: (risk: RiskRating | 'ALL' | 'GOV_OVERLAP' | 'DQ') => void;
  activeFilter: string;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  records,
  dqCount,
  totalRawRecords,
  onSelectRiskFilter,
  activeFilter
}) => {
  const highRiskCount = records.filter(r => r.riskRating === 'HIGH RISK').length;
  const medRiskCount = records.filter(r => r.riskRating === 'MEDIUM RISK').length;
  const lowRiskCount = records.filter(r => r.riskRating === 'LOW RISK').length;
  const noIndicatorCount = records.filter(r => r.riskRating === 'NO INDICATOR').length;

  const govOverlapCount = records.filter(r => 
    r.primaryEmployerType === 'Government' && 
    r.secondaryEmployers.some(s => s.employerType !== 'Government') &&
    r.numberOfConcurrentMonths > 0
  ).length;

  const totalPotentialExposure = records.reduce((sum, r) => sum + r.totalPotentialPayeUnderpayment, 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {/* Total Employees */}
      <div
        onClick={() => onSelectRiskFilter('ALL')}
        className={`bg-white rounded-lg border p-4 cursor-pointer transition-all hover:shadow-md ${
          activeFilter === 'ALL' ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Concurrent Audits</span>
          <div className="w-8 h-8 rounded bg-slate-100 flex items-center justify-center text-slate-700">
            <Users className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{records.length}</span>
          <span className="text-xs text-slate-500">({totalRawRecords} PAYE lines)</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Employees with active concurrent months</p>
      </div>

      {/* High Risk Flagged */}
      <div
        onClick={() => onSelectRiskFilter('HIGH RISK')}
        className={`bg-white rounded-lg border p-4 cursor-pointer transition-all hover:shadow-md ${
          activeFilter === 'HIGH RISK' ? 'border-rose-500 ring-2 ring-rose-100 bg-rose-50/20' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-rose-700 uppercase tracking-wide">High Risk Flags</span>
          <div className="w-8 h-8 rounded bg-rose-100 flex items-center justify-center text-rose-700">
            <AlertOctagon className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-rose-900">{highRiskCount}</span>
          <span className="text-xs font-medium text-rose-600">Urgent Audit</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Sustained concurrent employment months</p>
      </div>

      {/* Government Overlap */}
      <div
        onClick={() => onSelectRiskFilter('GOV_OVERLAP')}
        className={`bg-white rounded-lg border p-4 cursor-pointer transition-all hover:shadow-md ${
          activeFilter === 'GOV_OVERLAP' ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/20' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-amber-800 uppercase tracking-wide">Govt-Private Overlap</span>
          <div className="w-8 h-8 rounded bg-amber-100 flex items-center justify-center text-amber-800">
            <Landmark className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold text-amber-950">{govOverlapCount}</span>
          <span className="text-xs font-medium text-amber-700">Govt Primacy</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Public sector + private dual payees</p>
      </div>

      {/* Potential PAYE Underpayment */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">Est. PAYE Exposure</span>
          <div className="w-8 h-8 rounded bg-emerald-100 flex items-center justify-center text-emerald-800">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-xs font-bold text-emerald-700">UGX</span>
          <span className="text-xl font-bold text-emerald-950">
            {totalPotentialExposure > 0 ? (totalPotentialExposure / 1000000).toFixed(2) + 'M' : '0.00'}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Cumulative rate variance in overlap mos</p>
      </div>

      {/* Medium Risk Overlaps */}
      <div
        onClick={() => onSelectRiskFilter('MEDIUM RISK')}
        className={`bg-white rounded-lg border p-4 cursor-pointer transition-all hover:shadow-md ${
          activeFilter === 'MEDIUM RISK' ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Medium Risk Flags</span>
          <div className="w-8 h-8 rounded bg-blue-50 flex items-center justify-center text-blue-700">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl font-bold text-slate-900">{medRiskCount}</span>
          <span className="text-xs text-slate-500">1 concurrent month</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Transition overlap / single dual-pay month</p>
      </div>
    </div>
  );
};
