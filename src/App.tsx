import React, { useState, useMemo } from 'react';
import { 
  ShieldAlert, 
  Info, 
  Landmark, 
  Scale, 
  Clock, 
  HelpCircle, 
  FileCheck, 
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Building2,
  Users,
  TrendingUp
} from 'lucide-react';
import { Header } from './components/Header';
import { EmployerAtAGlance } from './components/EmployerAtAGlance';
import { EmployeeDetailModal } from './components/EmployeeDetailModal';
import { DataQualityModal } from './components/DataQualityModal';
import { GovernmentReferenceModal } from './components/GovernmentReferenceModal';
import { FileUploadModal } from './components/FileUploadModal';
import { SalesPurchasePage } from './components/salesPurchase/SalesPurchasePage';
import { SAMPLE_PAYE_RECORDS } from './data/samplePayeData';
import { analyzePayeDataset } from './utils/payeEngine';
import { exportAnalysisToCsv, exportSelectedEmployerAuditToCsv } from './utils/exportUtils';
import { buildEmployerComplianceProfiles } from './utils/employerCompliance';
import { FlaggedEmployeeRecord, RawPayeRecord } from './types';

export default function App() {
  // Active Module: 'salesPurchase' (Sales & Purchase Analysis page) or 'paye' (Employer PAYE Inspection)
  const [activeModule, setActiveModule] = useState<'salesPurchase' | 'paye'>('salesPurchase');
  const [showPayeModule, setShowPayeModule] = useState(true);

  // PAYE State
  const [rawRecords, setRawRecords] = useState<RawPayeRecord[]>(SAMPLE_PAYE_RECORDS);
  const [customGovList, setCustomGovList] = useState<{ name: string; tin?: string }[]>([]);
  const [selectedRiskFilter, setSelectedRiskFilter] = useState<string>('ALL');
  const [selectedEmployeeTin, setSelectedEmployeeTin] = useState<string | null>(null);
  const [selectedDossierMonth, setSelectedDossierMonth] = useState<string | undefined>(undefined);
  const [selectedDossierEmployer, setSelectedDossierEmployer] = useState<string | undefined>(undefined);
  const [selectedEmployerName, setSelectedEmployerName] = useState<string>('');

  // Modals for PAYE
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isGovModalOpen, setIsGovModalOpen] = useState(false);
  const [isDqModalOpen, setIsDqModalOpen] = useState(false);

  // Run the URA PAYE Engine
  const analysisResult = useMemo(() => {
    return analyzePayeDataset(rawRecords, customGovList);
  }, [rawRecords, customGovList]);

  // Dynamically resolve the selected employee so changes in employee information immediately reflect
  const selectedEmployee = useMemo(() => {
    if (!selectedEmployeeTin) return null;
    return analysisResult.flaggedEmployees.find(e => e.employeeTin === selectedEmployeeTin) || null;
  }, [selectedEmployeeTin, analysisResult.flaggedEmployees]);

  const handleResetBenchmark = () => {
    setRawRecords(SAMPLE_PAYE_RECORDS);
    setSelectedRiskFilter('ALL');
    setSelectedEmployeeTin(null);
  };

  const handleDataLoaded = (newRecords: RawPayeRecord[]) => {
    setRawRecords(newRecords);
    setSelectedRiskFilter('ALL');
    setSelectedEmployeeTin(null);
  };

  const handleAddCustomGovEntity = (name: string, tin?: string) => {
    setCustomGovList(prev => [...prev, { name, tin }]);
  };

  const handleUpdateRecord = (updatedRecord: RawPayeRecord) => {
    setRawRecords(prev => {
      const idx = prev.findIndex(r => 
        (updatedRecord.id && r.id === updatedRecord.id) ||
        (r.employeeTin === updatedRecord.employeeTin && 
         r.taxpayerName.toLowerCase() === updatedRecord.taxpayerName.toLowerCase() &&
         (r.yearMonth === updatedRecord.yearMonth || r.date === updatedRecord.date || (updatedRecord.yearMonth && r.date?.startsWith(updatedRecord.yearMonth))))
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...updatedRecord };
        return next;
      }
      return [...prev, updatedRecord];
    });
  };

  const handleExportCsv = () => {
    const { profiles, secondaryRiskEmployers } = buildEmployerComplianceProfiles(analysisResult.flaggedEmployees, rawRecords);
    const targetName = selectedEmployerName || (secondaryRiskEmployers[0]?.taxpayerName || profiles[0]?.taxpayerName);
    const currentProfile = profiles.find(p => p.taxpayerName.toLowerCase() === (targetName || '').toLowerCase()) || profiles[0];
    if (currentProfile) {
      exportSelectedEmployerAuditToCsv(currentProfile);
    }
  };

  const handleInspectEmployer = (employerName: string) => {
    setSelectedEmployerName(employerName);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col selection:bg-blue-100 selection:text-blue-900">
      {/* Institutional URA Header with Module Navigation */}
      <Header
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onUploadClick={() => setIsUploadOpen(true)}
        onResetSampleClick={handleResetBenchmark}
        onOpenGovModal={() => setIsGovModalOpen(true)}
        onOpenDqModal={() => setIsDqModalOpen(true)}
        onExportCsv={handleExportCsv}
        dqCount={analysisResult.dataQualityIssues.length}
        totalRecords={analysisResult.totalRecordsProcessed}
        showPayeModule={showPayeModule}
        onClosePayeModule={() => {
          setShowPayeModule(false);
          setActiveModule('salesPurchase');
        }}
        onRestorePayeModule={() => {
          setShowPayeModule(true);
          setActiveModule('paye');
        }}
      />

      {/* Main Container */}
      <main className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1">
        
        {/* Render Sales & Purchase Analysis Page */}
        {activeModule === 'salesPurchase' ? (
          <SalesPurchasePage />
        ) : (
          /* Render PAYE Concurrent Audit Page */
          <>
            {/* Hierarchy Principles Banner */}
            <div className="bg-slate-900 text-slate-200 rounded-xl p-4 sm:p-5 border border-slate-800 shadow-sm relative overflow-hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                      URA Primary Determination Hierarchy
                    </span>
                    <span className="text-xs text-slate-400">• Standard Operating Procedure</span>
                  </div>
                  <h2 className="text-base font-bold text-white tracking-tight">
                    Secondary & Concurrent Employment Triage Protocol
                  </h2>
                  <p className="text-xs text-slate-400 max-w-3xl">
                    Employees are evaluated across 5 decision tiers: Government Primacy Rule → Highest Income Rule → Continuity & History → Earliest Sustained Relationship → Officer Verification. Single-month overlaps and sequential jobs are distinguished from concurrent employment.
                  </p>
                </div>

                {/* Visual hierarchy step indicators */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold shrink-0">
                  <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded border border-slate-700 text-amber-300">
                    <Landmark className="w-3.5 h-3.5 text-amber-400" />
                    <span>1. Govt Primacy</span>
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-600 hidden sm:block" />
                  <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded border border-slate-700 text-blue-300">
                    <Scale className="w-3.5 h-3.5 text-blue-400" />
                    <span>2. Highest Income</span>
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-600 hidden sm:block" />
                  <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded border border-slate-700 text-emerald-300">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>3. Continuity/First</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Employer Secondary PAYE Withholding Inspection View */}
            <EmployerAtAGlance
              flaggedEmployees={analysisResult.flaggedEmployees}
              rawRecords={rawRecords}
              selectedEmployerName={selectedEmployerName}
              onSelectEmployerName={(name) => setSelectedEmployerName(name)}
              onViewEmployeeDossier={(record, initialMonth, secondaryEmployerName) => {
                setSelectedEmployeeTin(record.employeeTin);
                setSelectedDossierMonth(initialMonth);
                setSelectedDossierEmployer(secondaryEmployerName);
              }}
              onUpdateRecord={handleUpdateRecord}
            />
          </>
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 text-xs py-4">
        <div className="max-w-[1800px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <span>Uganda Revenue Authority (URA) • Domestic Taxes Department • Institutional Compliance Audit Suite</span>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-3">
            <span>Income Tax Act (Cap 338) • S.126 PAYE</span>
            <span>•</span>
            <span>Value Added Tax Act (Cap 349) • EFRIS Invoicing & Value Addition</span>
          </div>
        </div>
      </footer>

      {/* PAYE Modals */}
      {selectedEmployee && (
        <EmployeeDetailModal
          record={selectedEmployee}
          initialMonth={selectedDossierMonth}
          initialSecondaryEmployer={selectedDossierEmployer}
          rawRecords={rawRecords}
          onUpdateRecord={handleUpdateRecord}
          onClose={() => {
            setSelectedEmployeeTin(null);
            setSelectedDossierMonth(undefined);
            setSelectedDossierEmployer(undefined);
          }}
          onInspectEmployer={handleInspectEmployer}
        />
      )}

      <DataQualityModal
        isOpen={isDqModalOpen}
        onClose={() => setIsDqModalOpen(false)}
        issues={analysisResult.dataQualityIssues}
      />

      <GovernmentReferenceModal
        isOpen={isGovModalOpen}
        onClose={() => setIsGovModalOpen(false)}
        customList={customGovList}
        onAddCustomEntity={handleAddCustomGovEntity}
      />

      <FileUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onDataLoaded={handleDataLoaded}
      />
    </div>
  );
}
