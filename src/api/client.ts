import type {
  AccountingPeriod,
  AccountingPeriodCreate,
  AuditCase,
  AuditCaseCreate,
  AuditCaseStatus,
  CalculationRun,
  DocumentCategory,
  DocumentDetail,
  DocumentUploadResult,
  ExtractedField,
  LocatorType,
  ManualOverride,
  SourceDocument,
  StatutoryRule,
  StatutoryRuleSet,
  SystemStatus,
  TaxHeadRule,
  TaxHeadSnapshot,
  Taxpayer,
  TaxpayerCreate,
  VerificationStatus,
} from '../types/api';

export class ApiClientError extends Error {
  code: string;
  status: number;
  requestId?: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    code = 'API_ERROR',
    status = 500,
    requestId?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.details = details;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await response.json() : null;

  if (!response.ok) {
    if (body && typeof body === 'object' && 'error' in body) {
      const err = (body as { error: { code?: string; message?: string; details?: Record<string, unknown> }; request_id?: string });
      throw new ApiClientError(
        err.error?.message || `Request failed (${response.status})`,
        err.error?.code || 'HTTP_ERROR',
        response.status,
        err.request_id,
        err.error?.details,
      );
    }
    throw new ApiClientError(`Request failed with HTTP ${response.status}`, 'HTTP_ERROR', response.status);
  }

  return body as T;
}

export const api = {
  getSystemStatus: () => requestJson<SystemStatus>('/api/system/status'),

  listTaxpayers: (q?: string) => {
    const params = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return requestJson<Taxpayer[]>(`/api/taxpayers${params}`);
  },
  createTaxpayer: (payload: TaxpayerCreate) =>
    requestJson<Taxpayer>('/api/taxpayers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listCases: (filters?: { taxpayer_id?: string; status?: AuditCaseStatus | '' }) => {
    const params = new URLSearchParams();
    if (filters?.taxpayer_id) params.set('taxpayer_id', filters.taxpayer_id);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();
    return requestJson<AuditCase[]>(`/api/cases${qs ? `?${qs}` : ''}`);
  },
  getCase: (caseId: string) => requestJson<AuditCase>(`/api/cases/${caseId}`),
  createCase: (payload: AuditCaseCreate) =>
    requestJson<AuditCase>('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updateCase: (caseId: string, payload: Partial<Pick<AuditCase, 'title' | 'status' | 'audit_scope_summary' | 'investigator_notes'>>) =>
    requestJson<AuditCase>(`/api/cases/${caseId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listPeriods: (caseId: string) => requestJson<AccountingPeriod[]>(`/api/cases/${caseId}/periods`),
  createPeriod: (caseId: string, payload: AccountingPeriodCreate) =>
    requestJson<AccountingPeriod>(`/api/cases/${caseId}/periods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listDocuments: (caseId?: string) => {
    if (caseId) {
      return requestJson<SourceDocument[]>(`/api/cases/${caseId}/documents`);
    }
    return requestJson<SourceDocument[]>('/api/documents');
  },
  getDocumentDetail: (documentId: string) => requestJson<DocumentDetail>(`/api/documents/${documentId}`),
  uploadDocument: (
    caseId: string,
    file: File,
    documentCategory: DocumentCategory,
    sourceOriginNote?: string,
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('document_category', documentCategory);
    if (sourceOriginNote && sourceOriginNote.trim()) {
      formData.append('source_origin_note', sourceOriginNote.trim());
    }
    return requestJson<DocumentUploadResult>(`/api/cases/${caseId}/documents`, {
      method: 'POST',
      body: formData,
    });
  },
  getDocumentDownloadUrl: (documentId: string) => `/api/documents/${documentId}/download`,

  recordProvenanceField: (
    documentId: string,
    payload: {
      locator_type: LocatorType;
      sheet_name?: string | null;
      row_index?: number | null;
      column_name?: string | null;
      cell_ref?: string | null;
      raw_excerpt?: string | null;
      target_domain: string;
      field_key: string;
      raw_string_value: string;
      parsed_decimal_value?: string | null;
    },
  ) =>
    requestJson<ExtractedField>(`/api/documents/${documentId}/provenance-records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        lineage_stage: 'EXTRACTED',
        extraction_method: 'DETERMINISTIC_CELL',
      }),
    }),

  createManualOverride: (
    fieldId: string,
    payload: {
      override_reason: string;
      new_value_text: string;
      new_decimal_value?: string | null;
    },
  ) =>
    requestJson<ManualOverride>(`/api/extracted-fields/${fieldId}/overrides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listRuleSets: () => requestJson<StatutoryRuleSet[]>('/api/rule-sets'),
  createRuleSet: (payload: { version_tag: string; description: string }) =>
    requestJson<StatutoryRuleSet>('/api/rule-sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  addRule: (
    ruleSetId: string,
    payload: {
      tax_head: TaxHeadRule;
      rule_code: string;
      effective_from: string;
      effective_to?: string | null;
      verification_status: VerificationStatus;
      legal_citation: string;
      parameters_json: Record<string, unknown>;
    },
  ) =>
    requestJson<StatutoryRule>(`/api/rule-sets/${ruleSetId}/rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, rounding_mode: 'ROUND_HALF_UP' }),
    }),
  freezeRuleSet: (ruleSetId: string) =>
    requestJson<StatutoryRuleSet>(`/api/rule-sets/${ruleSetId}/freeze`, {
      method: 'POST',
    }),

  listCalculationRuns: (caseId: string) =>
    requestJson<CalculationRun[]>(`/api/cases/${caseId}/calculation-runs`),
  createCalculationRun: (
    caseId: string,
    payload: {
      rule_set_id: string;
      engine_name: string;
      engine_version: string;
      include_unverified_rules: boolean;
      snapshots: Array<{
        tax_head: TaxHeadSnapshot;
        accounting_period_id?: string | null;
        subject_ref?: string | null;
        input_payload_json: Record<string, unknown>;
        output_payload_json: Record<string, unknown>;
        confirmed_exposure_ugx: string;
        unverified_scenario_exposure_ugx: string;
        fact_classification:
          | 'CONFIRMED_OBSERVED'
          | 'DERIVED_FROM_CONFIRMED'
          | 'ESTIMATED_INSUFFICIENT_EVIDENCE'
          | 'ANALYTICAL_PROJECTION';
      }>;
    },
  ) =>
    requestJson<CalculationRun>(`/api/cases/${caseId}/calculation-runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};
