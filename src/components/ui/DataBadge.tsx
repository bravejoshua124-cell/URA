import React from 'react';

export type BadgeTone = 'neutral' | 'blue' | 'emerald' | 'amber' | 'red' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  slate: 'bg-slate-800 text-slate-100 border-slate-700',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
};

export function DataBadge({
  label,
  tone = 'neutral',
  mono = false,
}: {
  label: string;
  tone?: BadgeTone;
  mono?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium leading-4 border rounded ${
        mono ? 'font-mono' : ''
      } ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}

export function statusToneForCase(status: string): BadgeTone {
  switch (status) {
    case 'OPEN':
      return 'blue';
    case 'IN_ANALYSIS':
      return 'amber';
    case 'WORKING_PAPERS_READY':
      return 'emerald';
    case 'CLOSED':
    case 'ARCHIVED':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function toneForVerification(status: string): BadgeTone {
  switch (status) {
    case 'VERIFIED':
      return 'emerald';
    case 'UNVERIFIED':
      return 'amber';
    case 'PROPOSED_UNENACTED':
      return 'red';
    default:
      return 'neutral';
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatUgx(raw: string | number): string {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return String(raw);
  return new Intl.NumberFormat('en-UG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatUtcDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}
