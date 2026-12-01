import React, { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { api } from '../../api/client';
import type { AuditCase, SourceDocument } from '../../types/api';
import { DataBadge, formatBytes, formatUtcDateTime } from '../ui/DataBadge';

interface DocumentsViewProps {
  cases: AuditCase[];
  onInspectDocumentInCase: (caseId: string, documentId: string) => void;
}

export function DocumentsView({ cases, onInspectDocumentInCase }: DocumentsViewProps) {
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listDocuments()
      .then((rows) => {
        if (active) setDocuments(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const caseMap = new Map(cases.map((c) => [c.id, c]));
  const categories = Array.from(new Set(documents.map((d) => d.document_category))).sort();
  const visible = categoryFilter
    ? documents.filter((d) => d.document_category === categoryFilter)
    : documents;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">Source Document Vault Ledger</h1>
        <p className="text-[13px] text-slate-600 mt-0.5">
          All immutable source documents stored in the private SHA-256 local vault across audit cases.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label htmlFor="doc-cat-filter" className="text-[12px] font-medium text-slate-600">
              Category:
            </label>
            <select
              id="doc-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1 text-[12px] bg-slate-50 border border-slate-300 rounded"
            >
              <option value="">All Categories ({documents.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-[13px] text-slate-500">Loading document vault ledger...</div>
        ) : visible.length === 0 ? (
          <div className="p-6 text-[13px] text-slate-600">
            No source documents registered yet. Open an audit case to upload source returns or schedules.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">Original Filename</th>
                  <th className="py-2.5 px-4">Audit Case</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Size</th>
                  <th className="py-2.5 px-4">SHA-256 Digest</th>
                  <th className="py-2.5 px-4">Ingested (UTC)</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visible.map((doc) => {
                  const owningCase = caseMap.get(doc.audit_case_id);
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-medium text-slate-900">{doc.original_filename}</td>
                      <td className="py-2.5 px-4 font-mono text-[12px] text-slate-700 whitespace-nowrap">
                        {owningCase?.case_reference ?? doc.audit_case_id.slice(0, 8)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <DataBadge label={doc.document_category} mono />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-[12px] tabular-nums text-slate-700 whitespace-nowrap">
                        {formatBytes(doc.file_size_bytes)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {doc.sha256_hash.slice(0, 16)}...
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">
                        {formatUtcDateTime(doc.ingested_at)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectDocumentInCase(doc.audit_case_id, doc.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Inspect
                          </button>
                          <a
                            href={api.getDocumentDownloadUrl(doc.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
