import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, ApiClientError } from '../../api/client';
import type { AuditCase, AuditCaseStatus, Taxpayer } from '../../types/api';
import { DataBadge, formatUtcDateTime, statusToneForCase } from '../ui/DataBadge';

interface AuditCasesViewProps {
  taxpayers: Taxpayer[];
  cases: AuditCase[];
  loading: boolean;
  preselectedTaxpayerId?: string | null;
  onClearPreselectedTaxpayer: () => void;
  onRefresh: () => Promise<void>;
  onOpenCase: (caseId: string) => void;
}

const CASE_STATUSES: AuditCaseStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WORKING_PAPERS_READY',
  'CLOSED',
  'ARCHIVED',
];

export function AuditCasesView({
  taxpayers,
  cases,
  loading,
  preselectedTaxpayerId,
  onClearPreselectedTaxpayer,
  onRefresh,
  onOpenCase,
}: AuditCasesViewProps) {
  const [showForm, setShowForm] = useState(Boolean(preselectedTaxpayerId));
  const [statusFilter, setStatusFilter] = useState<AuditCaseStatus | ''>('');

  const [taxpayerId, setTaxpayerId] = useState(preselectedTaxpayerId || '');
  const [caseRef, setCaseRef] = useState('');
  const [title, setTitle] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [scopeSummary, setScopeSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedTaxpayerId) {
      setTaxpayerId(preselectedTaxpayerId);
      setShowForm(true);
    } else if (!taxpayerId && taxpayers.length > 0) {
      setTaxpayerId(taxpayers[0].id);
    }
  }, [preselectedTaxpayerId, taxpayers, taxpayerId]);

  const filteredCases = statusFilter ? cases.filter((c) => c.status === statusFilter) : cases;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!taxpayerId) {
      setErrorMsg('Please register and select a taxpayer first.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createCase({
        taxpayer_id: taxpayerId,
        case_reference: caseRef.trim(),
        title: title.trim(),
        period_start: periodStart || null,
        period_end: periodEnd || null,
        base_currency: 'UGX',
        status: 'OPEN',
        audit_scope_summary: scopeSummary.trim() || null,
        investigator_notes: notes.trim() || null,
      });
      setCaseRef('');
      setTitle('');
      setPeriodStart('');
      setPeriodEnd('');
      setScopeSummary('');
      setNotes('');
      setShowForm(false);
      onClearPreselectedTaxpayer();
      await onRefresh();
      onOpenCase(created.id);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Failed to create audit case.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">Audit Cases</h1>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Manage taxpayer investigation workspaces, audit periods, and source evidence bundles.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Form' : 'New Audit Case'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded p-4 space-y-4">
          <h2 className="text-[14px] font-semibold text-slate-900">Open Audit Case</h2>

          {errorMsg && (
            <div role="alert" className="p-2.5 text-[12px] bg-red-50 border border-red-200 text-red-900 rounded">
              {errorMsg}
            </div>
          )}

          {taxpayers.length === 0 ? (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[13px] rounded">
              Register at least one Taxpayer before creating an Audit Case.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="case-taxpayer" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Taxpayer <span className="text-red-600">*</span>
                </label>
                <select
                  id="case-taxpayer"
                  required
                  value={taxpayerId}
                  onChange={(e) => setTaxpayerId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                >
                  <option value="">Select taxpayer...</option>
                  {taxpayers.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.tin} — {tp.legal_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="case-ref" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Case Reference <span className="text-red-600">*</span>
                </label>
                <input
                  id="case-ref"
                  required
                  value={caseRef}
                  onChange={(e) => setCaseRef(e.target.value)}
                  placeholder="e.g. URA-2026-001"
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label htmlFor="case-currency" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Base Currency
                </label>
                <input
                  id="case-currency"
                  disabled
                  value="UGX"
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-slate-100 border border-slate-300 text-slate-600 rounded"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="case-title" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Case Title <span className="text-red-600">*</span>
                </label>
                <input
                  id="case-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Comprehensive VAT, EFRIS & CIT Audit FY2023/24"
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label htmlFor="case-start" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Period Start (optional)
                </label>
                <input
                  id="case-start"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label htmlFor="case-end" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Period End (optional)
                </label>
                <input
                  id="case-end"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="case-scope" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Audit Scope Summary
                </label>
                <input
                  id="case-scope"
                  value={scopeSummary}
                  onChange={(e) => setScopeSummary(e.target.value)}
                  placeholder="e.g. VAT returns vs EFRIS sales/purchases & inventory gross margin"
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="case-notes" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Investigator Notes
                </label>
                <input
                  id="case-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                onClearPreselectedTaxpayer();
              }}
              className="px-3 py-1.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || taxpayers.length === 0}
              className="px-3 py-1.5 text-[13px] font-medium text-white bg-[#1D4ED8] rounded hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Audit Case'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label htmlFor="case-status-filter" className="text-[12px] font-medium text-slate-600">
              Status Filter:
            </label>
            <select
              id="case-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AuditCaseStatus | '')}
              className="px-2.5 py-1 text-[12px] bg-slate-50 border border-slate-300 rounded"
            >
              <option value="">All Statuses ({cases.length})</option>
              {CASE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-[13px] text-slate-500">Loading audit cases...</div>
        ) : filteredCases.length === 0 ? (
          <div className="p-6 text-[13px] text-slate-600">No audit cases found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">Reference</th>
                  <th className="py-2.5 px-4">Taxpayer / TIN</th>
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-4">Audit Period</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCases.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-[12px] font-medium text-slate-900 whitespace-nowrap">
                      {c.case_reference}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{c.taxpayer_legal_name || '-'}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">{c.taxpayer_tin || '-'}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{c.title}</td>
                    <td className="py-2.5 px-4 font-mono text-[12px] text-slate-600 whitespace-nowrap">
                      {c.period_start && c.period_end
                        ? `${c.period_start} -> ${c.period_end}`
                        : 'UNSPECIFIED'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <DataBadge label={c.status} tone={statusToneForCase(c.status)} mono />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">
                      {formatUtcDateTime(c.created_at)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenCase(c.id)}
                        className="px-2.5 py-1 text-[12px] font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                      >
                        Open Case
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
