import React from 'react';
import { ArrowRight, Briefcase, Building2, FileText, HardDrive, Plus, Scale } from 'lucide-react';
import type { AuditCase, SystemStatus } from '../../types/api';
import { DataBadge, formatBytes, formatUtcDateTime, statusToneForCase } from '../ui/DataBadge';
import type { NavRoute } from '../layout/WorkstationShell';

interface OverviewViewProps {
  systemStatus: SystemStatus | null;
  cases: AuditCase[];
  loading: boolean;
  onNavigate: (route: NavRoute) => void;
  onOpenCase: (caseId: string) => void;
}

export function OverviewView({
  systemStatus,
  cases,
  loading,
  onNavigate,
  onOpenCase,
}: OverviewViewProps) {
  const counts = systemStatus?.counts;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">
            Audit Workstation Overview
          </h1>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Single-user local tax investigation workspace backed by PostgreSQL and the private SHA-256 document vault.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('taxpayers')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-white border border-slate-300 text-slate-800 rounded hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            New Taxpayer
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cases')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            New Audit Case
          </button>
        </div>
      </div>

      <section aria-label="Workstation metrics" className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[12px] font-medium">
            <span>Taxpayers</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-[22px] font-semibold font-mono tabular-nums text-slate-900">
            {counts?.taxpayers ?? 0}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[12px] font-medium">
            <span>Audit Cases</span>
            <Briefcase className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-[22px] font-semibold font-mono tabular-nums text-slate-900">
            {counts?.audit_cases ?? cases.length}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[12px] font-medium">
            <span>Source Documents</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-[22px] font-semibold font-mono tabular-nums text-slate-900">
            {counts?.source_documents ?? 0}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[12px] font-medium">
            <span>Vault Footprint</span>
            <HardDrive className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-[22px] font-semibold font-mono tabular-nums text-slate-900">
            {systemStatus ? formatBytes(systemStatus.vault.total_bytes) : '0 B'}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[12px] font-medium">
            <span>Rule Sets / Runs</span>
            <Scale className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-[22px] font-semibold font-mono tabular-nums text-slate-900">
            {counts?.rule_sets ?? 0} <span className="text-slate-400 text-[15px]">/ {counts?.calculation_runs ?? 0}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-slate-900">Active & Recent Audit Cases</h2>
            <button
              type="button"
              onClick={() => onNavigate('cases')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1D4ED8] hover:underline"
            >
              View all cases
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="p-6 text-[13px] text-slate-500">Loading audit cases...</div>
          ) : cases.length === 0 ? (
            <div className="p-6 text-[13px] text-slate-600">
              No audit cases registered yet. Register a taxpayer and open an audit case to begin assembling source documents.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 px-3">Case Ref</th>
                    <th className="py-2.5 px-3">Taxpayer / TIN</th>
                    <th className="py-2.5 px-3">Audit Title</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 hidden 2xl:table-cell">Updated</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {cases.slice(0, 8).map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono text-[12px] font-medium text-slate-900 whitespace-nowrap">
                        {c.case_reference}
                      </td>
                      <td className="py-2.5 px-3 max-w-[190px]">
                        <div className="font-medium text-slate-900 truncate" title={c.taxpayer_legal_name || ''}>
                          {c.taxpayer_legal_name || '-'}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">{c.taxpayer_tin || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 max-w-[200px] truncate" title={c.title}>
                        {c.title}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <DataBadge label={c.status} tone={statusToneForCase(c.status)} mono />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap hidden 2xl:table-cell">
                        {formatUtcDateTime(c.updated_at).slice(0, 16)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenCase(c.id)}
                          className="px-2.5 py-1 text-[12px] font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-700"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded p-4 space-y-3">
          <h2 className="text-[14px] font-semibold text-slate-900">Data Integrity & Local Guardrails</h2>
          <dl className="space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-600">Access Model</dt>
              <dd className="font-mono font-medium text-slate-900">{systemStatus?.auth_mode ?? 'SINGLE_USER_LOCAL_ONLY'}</dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-600">External AI Extraction</dt>
              <dd className="font-mono font-medium text-slate-900">{systemStatus?.ai_extraction_mode ?? 'disabled'}</dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-600">Static Vault Exposure</dt>
              <dd className="font-mono font-medium text-emerald-700">
                {systemStatus?.static_serving_enabled === false ? 'DISABLED (PRIVATE)' : 'CHECK'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <dt className="text-slate-600">Alembic Schema Head</dt>
              <dd className="font-mono text-slate-900">{systemStatus?.database.alembic_revision ?? '-'}</dd>
            </div>
            <div className="pt-1">
              <dt className="text-slate-600 mb-1">Private Vault Path</dt>
              <dd className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded p-2 text-slate-800 break-all">
                {systemStatus?.vault.vault_root ?? '-'}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
