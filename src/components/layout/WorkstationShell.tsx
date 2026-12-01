import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  Database,
  FileText,
  HardDrive,
  LayoutDashboard,
  Menu,
  Scale,
  Settings,
  X,
} from 'lucide-react';
import type { SystemStatus } from '../../types/api';

export type NavRoute = 'overview' | 'taxpayers' | 'cases' | 'case_detail' | 'documents' | 'settings';

interface WorkstationShellProps {
  activeRoute: NavRoute;
  breadcrumbLabel: string;
  systemStatus: SystemStatus | null;
  systemError: string | null;
  onNavigate: (route: NavRoute) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: Exclude<NavRoute, 'case_detail'>; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'taxpayers', label: 'Taxpayers', icon: Building2 },
  { id: 'cases', label: 'Audit Cases', icon: Briefcase },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function WorkstationShell({
  activeRoute,
  breadcrumbLabel,
  systemStatus,
  systemError,
  onNavigate,
  children,
}: WorkstationShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isHealthy = Boolean(systemStatus?.database.connected && systemStatus?.vault.writable);

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-slate-900 truncate leading-tight">
              URA Audit Studio
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate">
              Local Workstation
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 rounded focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-2.5 space-y-0.5" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id || (item.id === 'cases' && activeRoute === 'case_detail');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded border text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-transparent text-slate-700 border-transparent hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2 text-[11px] text-slate-600">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Database className="w-3.5 h-3.5 text-slate-500" />
            PostgreSQL
          </span>
          <span
            className={`font-mono font-medium ${
              systemStatus?.database.connected ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {systemStatus?.database.connected ? 'READY' : 'OFFLINE'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <HardDrive className="w-3.5 h-3.5 text-slate-500" />
            SHA-256 Vault
          </span>
          <span
            className={`font-mono font-medium tabular-nums ${
              systemStatus?.vault.writable ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {systemStatus ? `${systemStatus.vault.blob_count} blobs` : 'CHECKING'}
          </span>
        </div>
        <div className="pt-1 border-t border-slate-200 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>AI Mode</span>
          <span>{systemStatus?.ai_extraction_mode ?? 'disabled'}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-lg">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-13 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded border border-slate-200 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="font-medium text-slate-500 hidden sm:inline">Workstation</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded border focus-visible:outline-2 focus-visible:outline-blue-700 ${
                systemError || (systemStatus !== null && !isHealthy)
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  systemError || (systemStatus !== null && !isHealthy)
                    ? 'bg-red-600'
                    : systemStatus === null
                      ? 'bg-slate-400'
                      : 'bg-emerald-600'
                }`}
              />
              <span className="hidden sm:inline">
                {systemStatus ? `${systemStatus.bind_host}:${systemStatus.bind_port}` : 'Connecting...'}
              </span>
              <span className="sm:hidden">{systemStatus === null ? '...' : isHealthy ? 'OK' : 'ERR'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {systemError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded border border-red-200 bg-red-50 text-red-900 text-[13px] flex items-center justify-between gap-3"
            >
              <span>Backend connection warning: {systemError}</span>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="px-2.5 py-1 text-[12px] font-medium bg-white border border-red-300 rounded hover:bg-red-100 shrink-0"
              >
                Inspect Diagnostics
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
