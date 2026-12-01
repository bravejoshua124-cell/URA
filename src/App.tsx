import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from './api/client';
import { WorkstationShell, type NavRoute } from './components/layout/WorkstationShell';
import { AuditCasesView } from './components/views/AuditCasesView';
import { CaseDetailView } from './components/views/CaseDetailView';
import { DocumentsView } from './components/views/DocumentsView';
import { OverviewView } from './components/views/OverviewView';
import { SettingsView } from './components/views/SettingsView';
import { TaxpayersView } from './components/views/TaxpayersView';
import type { AuditCase, StatutoryRuleSet, SystemStatus, Taxpayer } from './types/api';

export default function App() {
  const [route, setRoute] = useState<NavRoute>('overview');
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [preselectedTaxpayerId, setPreselectedTaxpayerId] = useState<string | null>(null);

  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [systemError, setSystemError] = useState<string | null>(null);
  const [taxpayers, setTaxpayers] = useState<Taxpayer[]>([]);
  const [cases, setCases] = useState<AuditCase[]>([]);
  const [ruleSets, setRuleSets] = useState<StatutoryRuleSet[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async (taxpayerQuery?: string) => {
    setLoading(true);
    try {
      const [statusData, taxpayerRows, caseRows, ruleSetRows] = await Promise.all([
        api.getSystemStatus(),
        api.listTaxpayers(taxpayerQuery),
        api.listCases(),
        api.listRuleSets(),
      ]);
      setSystemStatus(statusData);
      setSystemError(null);
      setTaxpayers(taxpayerRows);
      setCases(caseRows);
      setRuleSets(ruleSetRows);
    } catch (err) {
      setSystemError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reach local FastAPI workstation backend.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshTaxpayers = async (q?: string) => {
    const [tpRows, statusData] = await Promise.all([api.listTaxpayers(q), api.getSystemStatus()]);
    setTaxpayers(tpRows);
    setSystemStatus(statusData);
  };

  const openCase = (caseId: string, documentId?: string) => {
    setActiveCaseId(caseId);
    setActiveDocumentId(documentId ?? null);
    setRoute('case_detail');
  };

  const handleNavigate = (target: NavRoute) => {
    if (target !== 'case_detail') {
      setActiveDocumentId(null);
    }
    setRoute(target);
  };

  const activeCase = activeCaseId ? cases.find((c) => c.id === activeCaseId) : null;

  const breadcrumbLabel = (() => {
    switch (route) {
      case 'overview':
        return 'Overview';
      case 'taxpayers':
        return 'Taxpayers';
      case 'cases':
        return 'Audit Cases';
      case 'case_detail':
        return activeCase ? `${activeCase.case_reference} · ${activeCase.title}` : 'Case Workspace';
      case 'documents':
        return 'Documents';
      case 'settings':
        return 'Settings & Diagnostics';
    }
  })();

  return (
    <WorkstationShell
      activeRoute={route}
      breadcrumbLabel={breadcrumbLabel}
      systemStatus={systemStatus}
      systemError={systemError}
      onNavigate={handleNavigate}
    >
      {route === 'overview' && (
        <OverviewView
          systemStatus={systemStatus}
          cases={cases}
          loading={loading}
          onNavigate={handleNavigate}
          onOpenCase={(id) => openCase(id)}
        />
      )}

      {route === 'taxpayers' && (
        <TaxpayersView
          taxpayers={taxpayers}
          loading={loading}
          onRefresh={refreshTaxpayers}
          onCreateCaseForTaxpayer={(tpId) => {
            setPreselectedTaxpayerId(tpId);
            setRoute('cases');
          }}
        />
      )}

      {route === 'cases' && (
        <AuditCasesView
          taxpayers={taxpayers}
          cases={cases}
          loading={loading}
          preselectedTaxpayerId={preselectedTaxpayerId}
          onClearPreselectedTaxpayer={() => setPreselectedTaxpayerId(null)}
          onRefresh={() => loadAll()}
          onOpenCase={(id) => openCase(id)}
        />
      )}

      {route === 'case_detail' && activeCaseId && (
        <CaseDetailView
          caseId={activeCaseId}
          initialDocumentId={activeDocumentId}
          ruleSets={ruleSets}
          onRefreshGlobal={() => loadAll()}
          onBack={() => setRoute('cases')}
        />
      )}

      {route === 'documents' && (
        <DocumentsView
          cases={cases}
          onInspectDocumentInCase={(cId, dId) => openCase(cId, dId)}
        />
      )}

      {route === 'settings' && (
        <SettingsView
          systemStatus={systemStatus}
          ruleSets={ruleSets}
          onRefreshSystem={() => loadAll()}
        />
      )}
    </WorkstationShell>
  );
}
