import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { StatutoryRuleSet, SystemStatus } from '../../types/api';
import { DataBadge, formatBytes, formatUtcDateTime, toneForVerification } from '../ui/DataBadge';

interface SettingsViewProps {
  systemStatus: SystemStatus | null;
  ruleSets: StatutoryRuleSet[];
  onRefreshSystem: () => Promise<void>;
}

export function SettingsView({ systemStatus, ruleSets, onRefreshSystem }: SettingsViewProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">
            Workstation Diagnostics & Statutory Registry
          </h1>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Local PostgreSQL connectivity, private SHA-256 vault storage diagnostics, and versioned Ugandan rule sets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefreshSystem()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-white border border-slate-300 text-slate-800 rounded hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Status
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-slate-200 rounded p-4 space-y-3">
          <h2 className="text-[14px] font-semibold text-slate-900">Runtime & PostgreSQL Status</h2>
          <dl className="divide-y divide-slate-100 text-[13px]">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Service</dt>
              <dd className="font-medium text-slate-900 text-right">{systemStatus?.service ?? '-'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Version / Environment</dt>
              <dd className="font-mono text-[12px] text-slate-900">
                {systemStatus ? `${systemStatus.version} (${systemStatus.environment})` : '-'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Local Bind Address</dt>
              <dd className="font-mono text-[12px] text-slate-900">
                {systemStatus ? `${systemStatus.bind_host}:${systemStatus.bind_port}` : '-'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Authentication Mode</dt>
              <dd className="font-mono text-[12px] text-slate-900">{systemStatus?.auth_mode ?? '-'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">PostgreSQL Connected</dt>
              <dd>
                <DataBadge
                  label={systemStatus?.database.connected ? 'CONNECTED' : 'DISCONNECTED'}
                  tone={systemStatus?.database.connected ? 'emerald' : 'red'}
                  mono
                />
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Alembic Revision</dt>
              <dd className="font-mono text-[12px] text-slate-900">
                {systemStatus?.database.alembic_revision ?? '-'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-white border border-slate-200 rounded p-4 space-y-3">
          <h2 className="text-[14px] font-semibold text-slate-900">Private Local Document Vault</h2>
          <dl className="divide-y divide-slate-100 text-[13px]">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Vault Writable</dt>
              <dd>
                <DataBadge
                  label={systemStatus?.vault.writable ? 'WRITABLE' : 'READONLY / ERROR'}
                  tone={systemStatus?.vault.writable ? 'emerald' : 'red'}
                  mono
                />
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Static File Serving</dt>
              <dd>
                <DataBadge
                  label={systemStatus?.static_serving_enabled ? 'ENABLED' : 'DISABLED'}
                  tone={systemStatus?.static_serving_enabled ? 'red' : 'emerald'}
                  mono
                />
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">AI Extraction Default</dt>
              <dd className="font-mono text-[12px] text-slate-900">{systemStatus?.ai_extraction_mode ?? 'disabled'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-600">Stored Blobs / Size</dt>
              <dd className="font-mono text-[12px] tabular-nums text-slate-900">
                {systemStatus ? `${systemStatus.vault.blob_count} blobs (${formatBytes(systemStatus.vault.total_bytes)})` : '-'}
              </dd>
            </div>
            <div className="py-2">
              <dt className="text-slate-600 mb-1">Vault Root Directory (URA_VAULT_ROOT)</dt>
              <dd className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded p-2 text-slate-800 break-all">
                {systemStatus?.vault.vault_root ?? '-'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-slate-900">Statutory Rule Sets Registry</h2>
          <span className="text-[12px] text-slate-500">
            Empty until populated; unverified rules remain explicitly flagged.
          </span>
        </div>
        {ruleSets.length === 0 ? (
          <div className="p-5 text-[13px] text-slate-600">
            No statutory rule sets registered yet. Create or inspect rule sets inside an Audit Case workspace.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {ruleSets.map((rs) => (
              <div key={rs.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[13px] font-semibold text-slate-900">{rs.version_tag}</span>
                    <DataBadge label={rs.is_frozen ? 'FROZEN' : 'EDITABLE'} tone={rs.is_frozen ? 'slate' : 'blue'} mono />
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">{formatUtcDateTime(rs.published_at)}</span>
                </div>
                <p className="text-[12px] text-slate-600">{rs.description}</p>
                {rs.rules.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 rounded">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                          <th className="py-1.5 px-3">Tax Head</th>
                          <th className="py-1.5 px-3">Rule Code</th>
                          <th className="py-1.5 px-3">Effective From</th>
                          <th className="py-1.5 px-3">Verification</th>
                          <th className="py-1.5 px-3">Legal Citation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rs.rules.map((r) => (
                          <tr key={r.id}>
                            <td className="py-1.5 px-3 font-mono">{r.tax_head}</td>
                            <td className="py-1.5 px-3 font-mono">{r.rule_code}</td>
                            <td className="py-1.5 px-3 font-mono">{r.effective_from}</td>
                            <td className="py-1.5 px-3">
                              <DataBadge label={r.verification_status} tone={toneForVerification(r.verification_status)} mono />
                            </td>
                            <td className="py-1.5 px-3 text-slate-700">{r.legal_citation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
