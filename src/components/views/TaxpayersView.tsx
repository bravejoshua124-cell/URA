import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, ApiClientError } from '../../api/client';
import type { EntityType, Taxpayer } from '../../types/api';
import { DataBadge, formatUtcDateTime } from '../ui/DataBadge';

interface TaxpayersViewProps {
  taxpayers: Taxpayer[];
  loading: boolean;
  onRefresh: (query?: string) => Promise<void>;
  onCreateCaseForTaxpayer: (taxpayerId: string) => void;
}

const ENTITY_TYPES: EntityType[] = [
  'COMPANY',
  'INDIVIDUAL',
  'PARTNERSHIP',
  'GOVERNMENT_ENTITY',
  'NGO',
  'UNKNOWN',
];

export function TaxpayersView({
  taxpayers,
  loading,
  onRefresh,
  onCreateCaseForTaxpayer,
}: TaxpayersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [tin, setTin] = useState('');
  const [legalName, setLegalName] = useState('');
  const [tradingName, setTradingName] = useState('');
  const [vatRegNo, setVatRegNo] = useState('');
  const [taxStation, setTaxStation] = useState('');
  const [sector, setSector] = useState('');
  const [entityType, setEntityType] = useState<EntityType>('COMPANY');
  const [fyEndMonth, setFyEndMonth] = useState('6');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRefresh(searchQuery);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await api.createTaxpayer({
        tin: tin.trim(),
        legal_name: legalName.trim(),
        trading_name: tradingName.trim() || null,
        vat_registration_no: vatRegNo.trim() || null,
        tax_station: taxStation.trim() || null,
        sector: sector.trim() || null,
        entity_type: entityType,
        fiscal_year_end_month: fyEndMonth ? Number(fyEndMonth) : null,
      });
      setTin('');
      setLegalName('');
      setTradingName('');
      setVatRegNo('');
      setTaxStation('');
      setSector('');
      setShowForm(false);
      await onRefresh(searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Failed to register taxpayer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-slate-900">Taxpayer Registry</h1>
          <p className="text-[13px] text-slate-600 mt-0.5">
            Register audited taxpayers by URA TIN without merging distinct entities automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium bg-[#1D4ED8] text-white rounded hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Form' : 'Register Taxpayer'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded p-4 space-y-4"
        >
          <h2 className="text-[14px] font-semibold text-slate-900">Register Taxpayer Entity</h2>

          {errorMsg && (
            <div role="alert" className="p-2.5 text-[12px] bg-red-50 border border-red-200 text-red-900 rounded">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="tp-tin" className="block text-[12px] font-medium text-slate-700 mb-1">
                TIN <span className="text-red-600">*</span>
              </label>
              <input
                id="tp-tin"
                required
                minLength={3}
                maxLength={20}
                value={tin}
                onChange={(e) => setTin(e.target.value)}
                placeholder="e.g. 1001234567"
                className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="tp-legal-name" className="block text-[12px] font-medium text-slate-700 mb-1">
                Legal Name <span className="text-red-600">*</span>
              </label>
              <input
                id="tp-legal-name"
                required
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="e.g. Kampala Logistics & Distributors Ltd"
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="tp-entity-type" className="block text-[12px] font-medium text-slate-700 mb-1">
                Entity Type
              </label>
              <select
                id="tp-entity-type"
                value={entityType}
                onChange={(e) => setEntityType(e.target.value as EntityType)}
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tp-trading-name" className="block text-[12px] font-medium text-slate-700 mb-1">
                Trading Name
              </label>
              <input
                id="tp-trading-name"
                value={tradingName}
                onChange={(e) => setTradingName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="tp-vat" className="block text-[12px] font-medium text-slate-700 mb-1">
                VAT Reg No
              </label>
              <input
                id="tp-vat"
                value={vatRegNo}
                onChange={(e) => setVatRegNo(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="tp-station" className="block text-[12px] font-medium text-slate-700 mb-1">
                Tax Station
              </label>
              <input
                id="tp-station"
                value={taxStation}
                onChange={(e) => setTaxStation(e.target.value)}
                placeholder="e.g. LTO / Kampala Central"
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="tp-fy" className="block text-[12px] font-medium text-slate-700 mb-1">
                FY End Month (1-12)
              </label>
              <input
                id="tp-fy"
                type="number"
                min={1}
                max={12}
                value={fyEndMonth}
                onChange={(e) => setFyEndMonth(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="tp-sector" className="block text-[12px] font-medium text-slate-700 mb-1">
                Sector / Business Activity
              </label>
              <input
                id="tp-sector"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="e.g. Wholesale Hardware & Construction Supplies"
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-3 py-1.5 text-[13px] font-medium text-white bg-[#1D4ED8] rounded hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Taxpayer'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded overflow-hidden">
        <form onSubmit={handleSearch} className="p-3 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by TIN or legal name..."
              aria-label="Search taxpayers by TIN or legal name"
              className="w-full pl-8 pr-3 py-1.5 text-[13px] bg-slate-50 border border-slate-300 rounded focus:outline-none focus:bg-white focus:border-blue-700"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 text-[13px] font-medium bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50"
          >
            Filter
          </button>
        </form>

        {loading ? (
          <div className="p-6 text-[13px] text-slate-500">Loading taxpayers...</div>
        ) : taxpayers.length === 0 ? (
          <div className="p-6 text-[13px] text-slate-600">
            No taxpayers match the current filter. Register a taxpayer to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">TIN</th>
                  <th className="py-2.5 px-4">Legal & Trading Name</th>
                  <th className="py-2.5 px-4">Entity Type</th>
                  <th className="py-2.5 px-4">Tax Station</th>
                  <th className="py-2.5 px-4">FY End</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {taxpayers.map((tp) => (
                  <tr key={tp.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-[12px] font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {tp.tin}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{tp.legal_name}</div>
                      {tp.trading_name && (
                        <div className="text-[11px] text-slate-500">t/a {tp.trading_name}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <DataBadge label={tp.entity_type} mono />
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{tp.tax_station || '-'}</td>
                    <td className="py-2.5 px-4 font-mono text-[12px] tabular-nums text-slate-700">
                      {tp.fiscal_year_end_month ? `M${String(tp.fiscal_year_end_month).padStart(2, '0')}` : '-'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">
                      {formatUtcDateTime(tp.created_at)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onCreateCaseForTaxpayer(tp.id)}
                        className="px-2.5 py-1 text-[12px] font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                      >
                        New Audit Case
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
