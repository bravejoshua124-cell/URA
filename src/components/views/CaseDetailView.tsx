import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSearch,
  Lock,
  Plus,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { api, ApiClientError } from '../../api/client';
import type {
  AccountingPeriod,
  AuditCase,
  AuditCaseStatus,
  CalculationRun,
  DocumentCategory,
  DocumentDetail,
  PeriodGranularity,
  SourceDocument,
  StatutoryRuleSet,
  VerificationStatus,
} from '../../types/api';
import {
  DataBadge,
  formatBytes,
  formatUgx,
  formatUtcDateTime,
  statusToneForCase,
  toneForVerification,
} from '../ui/DataBadge';

interface CaseDetailViewProps {
  caseId: string;
  initialDocumentId?: string | null;
  ruleSets: StatutoryRuleSet[];
  onRefreshGlobal: () => Promise<void>;
  onBack: () => void;
}

type CaseTab = 'documents' | 'periods' | 'snapshots';

const DOC_CATEGORIES: DocumentCategory[] = [
  'WEBFORM_VAT',
  'WEBFORM_ITR',
  'WEBFORM_PAYE',
  'WEBFORM_WHT',
  'AUDITED_FINANCIALS',
  'TRIAL_BALANCE',
  'EFRIS_SALES',
  'EFRIS_PURCHASES',
  'WHT_CERTIFICATES',
  'PAYROLL_SCHEDULE',
  'STOCK_SHEET',
  'TAX_COMPUTATION',
  'SUPPORTING_SCHEDULE',
  'UNCLASSIFIED',
];

const CASE_STATUSES: AuditCaseStatus[] = [
  'OPEN',
  'IN_ANALYSIS',
  'WORKING_PAPERS_READY',
  'CLOSED',
  'ARCHIVED',
];

export function CaseDetailView({
  caseId,
  initialDocumentId,
  ruleSets,
  onRefreshGlobal,
  onBack,
}: CaseDetailViewProps) {
  const [auditCase, setAuditCase] = useState<AuditCase | null>(null);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [runs, setRuns] = useState<CalculationRun[]>([]);
  const [activeTab, setActiveTab] = useState<CaseTab>('documents');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Selected document inspector state
  const [selectedDocId, setSelectedDocId] = useState<string | null>(initialDocumentId || null);
  const [docDetail, setDocDetail] = useState<DocumentDetail | null>(null);
  const [docLoading, setDocLoading] = useState(false);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('WEBFORM_VAT');
  const [uploadOriginNote, setUploadOriginNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{
    kind: 'success' | 'duplicate' | 'error';
    message: string;
  } | null>(null);

  // Provenance field form
  const [provFieldKey, setProvFieldKey] = useState('');
  const [provRawValue, setProvRawValue] = useState('');
  const [provSheetName, setProvSheetName] = useState('');
  const [provCellRef, setProvCellRef] = useState('');
  const [provSubmitting, setProvSubmitting] = useState(false);

  // Override modal/inline state
  const [overrideTargetFieldId, setOverrideTargetFieldId] = useState<string | null>(null);
  const [overrideNewVal, setOverrideNewVal] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);

  // Period creation state
  const [periodCode, setPeriodCode] = useState('');
  const [periodGranularity, setPeriodGranularity] = useState<PeriodGranularity>('MONTH');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [periodFyLabel, setPeriodFyLabel] = useState('');
  const [periodError, setPeriodError] = useState<string | null>(null);
  const [periodSaving, setPeriodSaving] = useState(false);

  // Rules & Snapshot run state
  const [newRuleSetTag, setNewRuleSetTag] = useState('');
  const [newRuleSetDesc, setNewRuleSetDesc] = useState('');
  const [ruleSetSaving, setRuleSetSaving] = useState(false);
  const [selectedRuleSetId, setSelectedRuleSetId] = useState('');
  const [newRuleCode, setNewRuleCode] = useState('');
  const [newRuleVerification, setNewRuleVerification] = useState<VerificationStatus>('UNVERIFIED');
  const [newRuleCitation, setNewRuleCitation] = useState('');
  const [snapshotTaxBase, setSnapshotTaxBase] = useState('1000000.00');
  const [snapshotScenarioExposure, setSnapshotScenarioExposure] = useState('180000.00');
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [snapshotSaving, setSnapshotSaving] = useState(false);

  const loadCaseBundle = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [caseData, periodRows, docRows, runRows] = await Promise.all([
        api.getCase(caseId),
        api.listPeriods(caseId),
        api.listDocuments(caseId),
        api.listCalculationRuns(caseId),
      ]);
      setAuditCase(caseData);
      setPeriods(periodRows);
      setDocuments(docRows);
      setRuns(runRows);
      setSelectedDocId((prev) => {
        if (initialDocumentId && docRows.some((d) => d.id === initialDocumentId)) {
          return initialDocumentId;
        }
        if (prev && docRows.some((d) => d.id === prev)) {
          return prev;
        }
        return docRows[0]?.id ?? null;
      });
    } catch (err) {
      setPageError(err instanceof ApiClientError ? err.message : 'Failed to load audit case details.');
    } finally {
      setLoading(false);
    }
  }, [caseId, initialDocumentId]);

  useEffect(() => {
    void loadCaseBundle();
  }, [loadCaseBundle]);

  useEffect(() => {
    if (!selectedRuleSetId && ruleSets.length > 0) {
      setSelectedRuleSetId(ruleSets[0].id);
    }
  }, [ruleSets, selectedRuleSetId]);

  const loadDocumentDetail = useCallback(async (docId: string | null) => {
    if (!docId) {
      setDocDetail(null);
      return;
    }
    setDocLoading(true);
    try {
      const detail = await api.getDocumentDetail(docId);
      setDocDetail(detail);
    } catch {
      setDocDetail(null);
    } finally {
      setDocLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocumentDetail(selectedDocId);
  }, [selectedDocId, loadDocumentDetail]);

  const handleStatusChange = async (newStatus: AuditCaseStatus) => {
    if (!auditCase) return;
    try {
      const updated = await api.updateCase(auditCase.id, { status: newStatus });
      setAuditCase(updated);
      await onRefreshGlobal();
    } catch (err) {
      setPageError(err instanceof ApiClientError ? err.message : 'Failed to update case status.');
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setUploadFeedback({ kind: 'error', message: 'Select a file to upload into the SHA-256 vault.' });
      return;
    }
    setUploading(true);
    setUploadFeedback(null);
    try {
      const result = await api.uploadDocument(caseId, uploadFile, uploadCategory, uploadOriginNote);
      setUploadFeedback({
        kind: result.duplicate_detected ? 'duplicate' : 'success',
        message: result.message,
      });
      setUploadFile(null);
      setUploadOriginNote('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadCaseBundle();
      setSelectedDocId(result.document.id);
      await loadDocumentDetail(result.document.id);
      await onRefreshGlobal();
    } catch (err) {
      setUploadFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRecordProvenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) return;
    setProvSubmitting(true);
    try {
      await api.recordProvenanceField(selectedDocId, {
        locator_type: 'SPREADSHEET_CELL',
        sheet_name: provSheetName.trim() || 'Sheet1',
        cell_ref: provCellRef.trim() || 'A1',
        target_domain: 'MANUAL_WORKPAPER_NOTE',
        field_key: provFieldKey.trim(),
        raw_string_value: provRawValue,
      });
      setProvFieldKey('');
      setProvRawValue('');
      setProvSheetName('');
      setProvCellRef('');
      await loadDocumentDetail(selectedDocId);
    } finally {
      setProvSubmitting(false);
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTargetFieldId || !selectedDocId) return;
    setOverrideSubmitting(true);
    try {
      await api.createManualOverride(overrideTargetFieldId, {
        new_value_text: overrideNewVal.trim(),
        override_reason: overrideReason.trim(),
      });
      setOverrideTargetFieldId(null);
      setOverrideNewVal('');
      setOverrideReason('');
      await loadDocumentDetail(selectedDocId);
    } finally {
      setOverrideSubmitting(false);
    }
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    setPeriodError(null);
    setPeriodSaving(true);
    try {
      await api.createPeriod(caseId, {
        period_code: periodCode.trim(),
        period_granularity: periodGranularity,
        start_date: periodGranularity === 'UNKNOWN' ? null : periodStart || null,
        end_date: periodGranularity === 'UNKNOWN' ? null : periodEnd || null,
        fiscal_year_label: periodFyLabel.trim() || null,
        is_synthetic: periodGranularity === 'UNKNOWN',
      });
      setPeriodCode('');
      setPeriodStart('');
      setPeriodEnd('');
      setPeriodFyLabel('');
      await loadCaseBundle();
    } catch (err) {
      setPeriodError(err instanceof ApiClientError ? err.message : 'Failed to add period.');
    } finally {
      setPeriodSaving(false);
    }
  };

  const handleCreateRuleSet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSnapshotError(null);
    setRuleSetSaving(true);
    try {
      const created = await api.createRuleSet({
        version_tag: newRuleSetTag.trim(),
        description: newRuleSetDesc.trim(),
      });
      if (newRuleCode.trim()) {
        await api.addRule(created.id, {
          tax_head: 'VAT',
          rule_code: newRuleCode.trim(),
          effective_from: '2023-07-01',
          verification_status: newRuleVerification,
          legal_citation:
            newRuleCitation.trim() ||
            'UNVERIFIED WORKSPACE FIXTURE — NOT AUTHORITATIVE STATUTORY CITATION',
          parameters_json: { placeholder_rate: '0.180000' },
        });
      }
      setNewRuleSetTag('');
      setNewRuleSetDesc('');
      setNewRuleCode('');
      setNewRuleCitation('');
      setSelectedRuleSetId(created.id);
      await onRefreshGlobal();
    } catch (err) {
      setSnapshotError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Failed to create rule set.');
    } finally {
      setRuleSetSaving(false);
    }
  };

  const handleRunSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRuleSetId) {
      setSnapshotError('Create or select a statutory rule set first.');
      return;
    }
    setSnapshotError(null);
    setSnapshotSaving(true);
    try {
      const targetSet = ruleSets.find((rs) => rs.id === selectedRuleSetId);
      const hasVerified = Boolean(targetSet?.rules.some((r) => r.verification_status === 'VERIFIED'));

      await api.createCalculationRun(caseId, {
        rule_set_id: selectedRuleSetId,
        engine_name: 'phase1_snapshot_verifier',
        engine_version: '0.1.0',
        include_unverified_rules: !hasVerified,
        snapshots: [
          {
            tax_head: 'VAT',
            accounting_period_id: periods[0]?.id ?? null,
            subject_ref: 'PHASE1-REPRODUCIBILITY-CHECK',
            input_payload_json: {
              taxable_base_ugx: snapshotTaxBase.trim(),
              case_reference: auditCase?.case_reference || caseId,
            },
            output_payload_json: {
              scenario_exposure_ugx: snapshotScenarioExposure.trim(),
            },
            confirmed_exposure_ugx: hasVerified ? snapshotScenarioExposure.trim() : '0.00',
            unverified_scenario_exposure_ugx: hasVerified ? '0.00' : snapshotScenarioExposure.trim(),
            fact_classification: hasVerified ? 'DERIVED_FROM_CONFIRMED' : 'ANALYTICAL_PROJECTION',
          },
        ],
      });
      await loadCaseBundle();
      await onRefreshGlobal();
    } catch (err) {
      setSnapshotError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Snapshot execution failed.');
    } finally {
      setSnapshotSaving(false);
    }
  };

  if (loading && !auditCase) {
    return <div className="p-6 text-[13px] text-slate-500">Loading audit case workspace...</div>;
  }

  if (pageError && !auditCase) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded text-[13px] text-red-900 space-y-2">
        <div>{pageError}</div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1 bg-white border border-red-300 rounded text-[12px] font-medium"
        >
          Return to Cases
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Case Summary Bar */}
      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Cases
              </button>
              <span className="font-mono text-[13px] font-semibold text-slate-900">
                {auditCase?.case_reference}
              </span>
              {auditCase && (
                <DataBadge label={auditCase.status} tone={statusToneForCase(auditCase.status)} mono />
              )}
            </div>
            <h1 className="text-[19px] font-semibold text-slate-900">{auditCase?.title}</h1>
            <div className="text-[12px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Taxpayer: <strong className="text-slate-900">{auditCase?.taxpayer_legal_name || '-'}</strong>{' '}
                (<span className="font-mono tabular-nums">{auditCase?.taxpayer_tin || '-'}</span>)
              </span>
              <span className="font-mono">
                Period:{' '}
                {auditCase?.period_start && auditCase?.period_end
                  ? `${auditCase.period_start} -> ${auditCase.period_end}`
                  : 'UNSPECIFIED'}
              </span>
              <span className="font-mono">Currency: {auditCase?.base_currency}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="detail-case-status" className="text-[12px] font-medium text-slate-600">
              Case Status:
            </label>
            <select
              id="detail-case-status"
              value={auditCase?.status || 'OPEN'}
              onChange={(e) => void handleStatusChange(e.target.value as AuditCaseStatus)}
              className="px-2.5 py-1 text-[12px] font-mono bg-white border border-slate-300 rounded"
            >
              {CASE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5" role="tablist">
          {(
            [
              { id: 'documents', label: `Documents & Provenance (${documents.length})` },
              { id: 'periods', label: `Accounting Periods (${periods.length})` },
              { id: 'snapshots', label: `Rules & Snapshot Runs (${runs.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-[12px] font-medium rounded border transition-colors ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {pageError && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-900 text-[13px] rounded">
          {pageError}
        </div>
      )}

      {/* TAB 1: DOCUMENTS & PROVENANCE */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <form onSubmit={handleUpload} className="bg-white border border-slate-200 rounded p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h2 className="text-[14px] font-semibold text-slate-900">
                Upload Source Document to Private SHA-256 Vault
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                Original bytes preserved · Duplicates non-destructive
              </span>
            </div>

            {uploadFeedback && (
              <div
                role="status"
                className={`p-2.5 text-[12px] rounded border flex items-center gap-2 ${
                  uploadFeedback.kind === 'error'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : uploadFeedback.kind === 'duplicate'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {uploadFeedback.kind === 'duplicate' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{uploadFeedback.message}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label htmlFor="doc-upload-file" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Source File <span className="text-red-600">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  id="doc-upload-file"
                  type="file"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-[12px] file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-slate-300 file:text-[12px] file:font-medium file:bg-slate-50 file:text-slate-800 hover:file:bg-slate-100 border border-slate-300 rounded p-1 bg-white"
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="doc-upload-cat" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Document Category
                </label>
                <select
                  id="doc-upload-cat"
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded"
                >
                  {DOC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label htmlFor="doc-upload-note" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Source Origin Note
                </label>
                <input
                  id="doc-upload-note"
                  value={uploadOriginNote}
                  onChange={(e) => setUploadOriginNote(e.target.value)}
                  placeholder="e.g. URA e-Tax Webform download"
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Storing...' : 'Upload'}
                </button>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Pane: Registered Case Documents */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-slate-900">Registered Source Documents</h2>
                <span className="text-[11px] font-mono text-slate-500">{documents.length} files</span>
              </div>

              {documents.length === 0 ? (
                <div className="p-6 text-[13px] text-slate-600">
                  No documents uploaded to this case yet. Upload a CSV, Excel workbook, PDF, or webform return above.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-2 px-3">File</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3 text-right">Size</th>
                        <th className="py-2 px-3">SHA-256</th>
                        <th className="py-2 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {documents.map((doc) => {
                        const isSelected = doc.id === selectedDocId;
                        return (
                          <tr
                            key={doc.id}
                            className={isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'}
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-900 break-all">{doc.original_filename}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {doc.latest_job?.job_status || 'REGISTERED'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <DataBadge label={doc.document_category} mono />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatBytes(doc.file_size_bytes)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                              {doc.sha256_hash.slice(0, 12)}...
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedDocId(doc.id)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border ${
                                    isSelected
                                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                  }`}
                                >
                                  <FileSearch className="w-3 h-3" />
                                  Inspect
                                </button>
                                <a
                                  href={api.getDocumentDownloadUrl(doc.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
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
            </section>

            {/* Right Pane: Provenance & Location Inspector */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <h2 className="text-[14px] font-semibold text-slate-900">Provenance & Vault Inspector</h2>
                {docDetail && (
                  <DataBadge
                    label={docDetail.vault_integrity_ok ? 'SHA-256 VERIFIED' : 'INTEGRITY ERROR'}
                    tone={docDetail.vault_integrity_ok ? 'emerald' : 'red'}
                    mono
                  />
                )}
              </div>

              {!selectedDocId ? (
                <div className="text-[13px] text-slate-500">
                  Select a document to inspect its SHA-256 vault path, ingestion job lineage, and field overrides.
                </div>
              ) : docLoading ? (
                <div className="text-[13px] text-slate-500">Verifying vault checksum and loading provenance...</div>
              ) : !docDetail ? (
                <div className="text-[13px] text-red-700">Failed to load document provenance.</div>
              ) : (
                <div className="space-y-4">
                  <dl className="space-y-1.5 text-[12px] bg-slate-50 border border-slate-200 rounded p-3">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Original File</dt>
                      <dd className="font-medium text-slate-900 text-right break-all">
                        {docDetail.document.original_filename}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Ingested UTC</dt>
                      <dd className="font-mono text-[11px] text-slate-800">
                        {formatUtcDateTime(docDetail.document.ingested_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">SHA-256 Digest</dt>
                      <dd className="font-mono text-[11px] text-slate-900 break-all mt-0.5">
                        {docDetail.document.sha256_hash}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Private Vault Path</dt>
                      <dd className="font-mono text-[11px] text-slate-700 break-all mt-0.5">
                        {docDetail.document.vault_relative_path}
                      </dd>
                    </div>
                    {docDetail.document.source_origin_note && (
                      <div>
                        <dt className="text-slate-500">Origin Note</dt>
                        <dd className="text-slate-800 mt-0.5">{docDetail.document.source_origin_note}</dd>
                      </div>
                    )}
                  </dl>

                  {/* Extracted Fields & Active Overrides */}
                  <div className="space-y-2">
                    <h3 className="text-[12px] font-semibold uppercase tracking-wide text-slate-600">
                      Extracted Fields & Lineage ({docDetail.extracted_fields.length})
                    </h3>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {docDetail.extracted_fields.map((field) => (
                        <div
                          key={field.id}
                          data-testid={`extracted-field-${field.field_key}`}
                          className="border border-slate-200 rounded p-2.5 text-[12px] space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-mono font-medium text-slate-900">{field.field_key}</span>
                            <div className="flex items-center gap-1">
                              <DataBadge label={field.lineage_stage} tone="blue" mono />
                              {field.active_override && (
                                <DataBadge label="USER OVERRIDE" tone="amber" mono />
                              )}
                            </div>
                          </div>

                          <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3">
                            <span>
                              Raw: <code className="font-mono text-slate-900">{field.raw_string_value ?? 'null'}</code>
                            </span>
                            {field.active_override && (
                              <span>
                                Effective:{' '}
                                <code className="font-mono font-semibold text-amber-900">
                                  {field.effective_value_text}
                                </code>
                              </span>
                            )}
                          </div>

                          {field.location && (
                            <div className="text-[11px] font-mono text-slate-500">
                              Locator: {field.location.locator_type}
                              {field.location.sheet_name ? ` · ${field.location.sheet_name}` : ''}
                              {field.location.cell_ref ? ` · ${field.location.cell_ref}` : ''}
                              {field.location.row_index ? ` · row ${field.location.row_index}` : ''}
                            </div>
                          )}

                          {overrideTargetFieldId === field.id ? (
                            <form onSubmit={handleSaveOverride} className="pt-2 border-t border-slate-200 space-y-2">
                              <input
                                required
                                value={overrideNewVal}
                                onChange={(e) => setOverrideNewVal(e.target.value)}
                                placeholder="New effective value (preserves raw)"
                                className="w-full px-2 py-1 text-[12px] font-mono border border-slate-300 rounded"
                              />
                              <input
                                required
                                minLength={3}
                                value={overrideReason}
                                onChange={(e) => setOverrideReason(e.target.value)}
                                placeholder="Audit justification reason"
                                className="w-full px-2 py-1 text-[12px] border border-slate-300 rounded"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setOverrideTargetFieldId(null)}
                                  className="px-2 py-1 text-[11px] border border-slate-300 rounded"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={overrideSubmitting}
                                  className="px-2 py-1 text-[11px] font-medium bg-amber-700 text-white rounded"
                                >
                                  Save Override
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setOverrideTargetFieldId(field.id);
                                setOverrideNewVal(field.effective_value_text || '');
                                setOverrideReason('');
                              }}
                              className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                            >
                              Append Manual Override
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Provenance Field Registration */}
                  <form onSubmit={handleRecordProvenance} className="pt-3 border-t border-slate-200 space-y-2">
                    <h3 className="text-[12px] font-semibold text-slate-800">Record Source Field Provenance</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        value={provFieldKey}
                        onChange={(e) => setProvFieldKey(e.target.value)}
                        placeholder="Field key (e.g. box_1_sales)"
                        className="px-2 py-1 text-[12px] font-mono border border-slate-300 rounded"
                      />
                      <input
                        required
                        value={provRawValue}
                        onChange={(e) => setProvRawValue(e.target.value)}
                        placeholder="Exact raw value"
                        className="px-2 py-1 text-[12px] font-mono border border-slate-300 rounded"
                      />
                      <input
                        value={provSheetName}
                        onChange={(e) => setProvSheetName(e.target.value)}
                        placeholder="Sheet / Section"
                        className="px-2 py-1 text-[12px] border border-slate-300 rounded"
                      />
                      <input
                        value={provCellRef}
                        onChange={(e) => setProvCellRef(e.target.value)}
                        placeholder="Cell / Row ref"
                        className="px-2 py-1 text-[12px] font-mono border border-slate-300 rounded"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={provSubmitting}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {provSubmitting ? 'Recording...' : 'Record Field'}
                    </button>
                  </form>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ACCOUNTING PERIODS */}
      {activeTab === 'periods' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleCreatePeriod} className="lg:col-span-5 bg-white border border-slate-200 rounded p-4 space-y-3">
            <h2 className="text-[14px] font-semibold text-slate-900">Define Accounting Period</h2>
            <p className="text-[12px] text-slate-600">
              Select <code className="font-mono">UNKNOWN</code> when source records lack dates; start and end dates remain explicitly null.
            </p>

            {periodError && (
              <div role="alert" className="p-2.5 text-[12px] bg-red-50 border border-red-200 text-red-900 rounded">
                {periodError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="period-granularity" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Granularity
                </label>
                <select
                  id="period-granularity"
                  value={periodGranularity}
                  onChange={(e) => setPeriodGranularity(e.target.value as PeriodGranularity)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded"
                >
                  <option value="MONTH">MONTH</option>
                  <option value="QUARTER">QUARTER</option>
                  <option value="FISCAL_YEAR">FISCAL_YEAR</option>
                  <option value="CALENDAR_YEAR">CALENDAR_YEAR</option>
                  <option value="UNKNOWN">UNKNOWN (Null Dates)</option>
                </select>
              </div>

              <div>
                <label htmlFor="period-code" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Period Code <span className="text-red-600">*</span>
                </label>
                <input
                  id="period-code"
                  required
                  value={periodCode}
                  onChange={(e) => setPeriodCode(e.target.value)}
                  placeholder={periodGranularity === 'UNKNOWN' ? 'UNKNOWN' : 'e.g. 2024-01 or FY2023/24'}
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="period-start" className="block text-[12px] font-medium text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    id="period-start"
                    type="date"
                    disabled={periodGranularity === 'UNKNOWN'}
                    required={periodGranularity !== 'UNKNOWN'}
                    value={periodGranularity === 'UNKNOWN' ? '' : periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="period-end" className="block text-[12px] font-medium text-slate-700 mb-1">
                    End Date
                  </label>
                  <input
                    id="period-end"
                    type="date"
                    disabled={periodGranularity === 'UNKNOWN'}
                    required={periodGranularity !== 'UNKNOWN'}
                    value={periodGranularity === 'UNKNOWN' ? '' : periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="period-fy" className="block text-[12px] font-medium text-slate-700 mb-1">
                  Fiscal Year Label
                </label>
                <input
                  id="period-fy"
                  value={periodFyLabel}
                  onChange={(e) => setPeriodFyLabel(e.target.value)}
                  placeholder="e.g. FY2023/24"
                  className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded"
                />
              </div>

              <button
                type="submit"
                disabled={periodSaving}
                className="w-full px-3 py-1.5 text-[13px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 disabled:opacity-60"
              >
                {periodSaving ? 'Saving Period...' : 'Add Accounting Period'}
              </button>
            </div>
          </form>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-[14px] font-semibold text-slate-900">Case Accounting Periods</h2>
            </div>
            {periods.length === 0 ? (
              <div className="p-6 text-[13px] text-slate-600">No accounting periods created for this case yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-2 px-4">Code</th>
                      <th className="py-2 px-4">Granularity</th>
                      <th className="py-2 px-4">Start Date</th>
                      <th className="py-2 px-4">End Date</th>
                      <th className="py-2 px-4">FY Label</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {periods.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-900">{p.period_code}</td>
                        <td className="py-2.5 px-4">
                          <DataBadge
                            label={p.period_granularity}
                            tone={p.period_granularity === 'UNKNOWN' ? 'amber' : 'neutral'}
                            mono
                          />
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-700">{p.start_date ?? 'NULL'}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-700">{p.end_date ?? 'NULL'}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">{p.fiscal_year_label || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: STATUTORY RULES & SNAPSHOT RUNS */}
      {activeTab === 'snapshots' && (
        <div className="space-y-4">
          {snapshotError && (
            <div role="alert" className="p-3 text-[12px] bg-red-50 border border-red-200 text-red-900 rounded">
              {snapshotError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateRuleSet} className="bg-white border border-slate-200 rounded p-4 space-y-3">
              <h2 className="text-[14px] font-semibold text-slate-900">Register Statutory Rule Set</h2>
              <p className="text-[12px] text-slate-600">
                Unverified rules remain explicitly flagged and cannot generate confirmed UGX tax exposure.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={newRuleSetTag}
                  onChange={(e) => setNewRuleSetTag(e.target.value)}
                  placeholder="Version tag (e.g. UG-TEST-V1)"
                  className="px-2.5 py-1.5 text-[12px] font-mono border border-slate-300 rounded"
                />
                <input
                  required
                  value={newRuleSetDesc}
                  onChange={(e) => setNewRuleSetDesc(e.target.value)}
                  placeholder="Description"
                  className="px-2.5 py-1.5 text-[12px] border border-slate-300 rounded"
                />
                <input
                  value={newRuleCode}
                  onChange={(e) => setNewRuleCode(e.target.value)}
                  placeholder="Initial rule code (optional)"
                  className="px-2.5 py-1.5 text-[12px] font-mono border border-slate-300 rounded"
                />
                <select
                  value={newRuleVerification}
                  onChange={(e) => setNewRuleVerification(e.target.value as VerificationStatus)}
                  className="px-2.5 py-1.5 text-[12px] bg-white border border-slate-300 rounded"
                >
                  <option value="UNVERIFIED">UNVERIFIED</option>
                  <option value="PROPOSED_UNENACTED">PROPOSED_UNENACTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                </select>
                <input
                  value={newRuleCitation}
                  onChange={(e) => setNewRuleCitation(e.target.value)}
                  placeholder="Legal citation / verification note"
                  className="sm:col-span-2 px-2.5 py-1.5 text-[12px] border border-slate-300 rounded"
                />
              </div>
              <button
                type="submit"
                disabled={ruleSetSaving}
                className="px-3 py-1.5 text-[12px] font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
              >
                {ruleSetSaving ? 'Creating...' : 'Create Rule Set'}
              </button>
            </form>

            <form onSubmit={handleRunSnapshot} className="bg-white border border-slate-200 rounded p-4 space-y-3">
              <h2 className="text-[14px] font-semibold text-slate-900">Execute Snapshot Reproducibility Run</h2>
              <p className="text-[12px] text-slate-600">
                Freezes the selected rule set on execution and computes an immutable SHA-256 input manifest.
              </p>
              <div className="space-y-2.5">
                <select
                  value={selectedRuleSetId}
                  onChange={(e) => setSelectedRuleSetId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-slate-300 rounded"
                >
                  <option value="">Select rule set...</option>
                  {ruleSets.map((rs) => (
                    <option key={rs.id} value={rs.id}>
                      {rs.version_tag} ({rs.is_frozen ? 'FROZEN' : 'EDITABLE'} · {rs.rules.length} rules)
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Tax Base Input (UGX Decimal)</label>
                    <input
                      value={snapshotTaxBase}
                      onChange={(e) => setSnapshotTaxBase(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-[12px] font-mono tabular-nums border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Scenario Output (UGX Decimal)</label>
                    <input
                      value={snapshotScenarioExposure}
                      onChange={(e) => setSnapshotScenarioExposure(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-[12px] font-mono tabular-nums border border-slate-300 rounded"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={snapshotSaving || !selectedRuleSetId}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 disabled:opacity-60"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {snapshotSaving ? 'Running...' : 'Freeze Rule Set & Record Snapshot'}
                </button>
              </div>
            </form>
          </div>

          <section className="bg-white border border-slate-200 rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-[14px] font-semibold text-slate-900">Recorded Calculation Runs & Snapshots</h2>
            </div>
            {runs.length === 0 ? (
              <div className="p-6 text-[13px] text-slate-600">No calculation snapshots recorded for this case yet.</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {runs.map((run) => (
                  <div key={run.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[12px] font-semibold text-slate-900">
                          {run.engine_name} v{run.engine_version}
                        </span>
                        <DataBadge label={run.rule_set_version_tag || run.rule_set_id.slice(0, 8)} mono />
                        <DataBadge
                          label={run.manifest_integrity_verified ? 'MANIFEST VERIFIED' : 'MANIFEST MISMATCH'}
                          tone={run.manifest_integrity_verified ? 'emerald' : 'red'}
                          mono
                        />
                        {run.include_unverified_rules && (
                          <DataBadge label="UNVERIFIED RULE SCENARIO" tone="amber" mono />
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">{formatUtcDateTime(run.executed_at)}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px] bg-slate-50 border border-slate-200 rounded p-2.5">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Confirmed Exposure (UGX)</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatUgx(run.total_confirmed_exposure_ugx)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Unverified Scenario Exposure (UGX)</span>
                        <span className="font-mono font-semibold tabular-nums text-amber-800">
                          {formatUgx(run.total_unverified_scenario_exposure_ugx)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Input Manifest SHA-256</span>
                        <span className="font-mono text-[11px] text-slate-700 break-all">
                          {run.input_manifest_sha256}
                        </span>
                      </div>
                    </div>

                    {run.snapshots.map((snap) => (
                      <div key={snap.id} className="text-[11px] font-mono text-slate-600 flex flex-wrap items-center gap-2">
                        <DataBadge label={snap.tax_head} mono />
                        <DataBadge label={snap.fact_classification} tone={toneForVerification(snap.fact_classification === 'ANALYTICAL_PROJECTION' ? 'UNVERIFIED' : 'VERIFIED')} mono />
                        <span>Input: {JSON.stringify(snap.input_payload_json)}</span>
                        <span>Output: {JSON.stringify(snap.output_payload_json)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
