import { Database, Radio, RefreshCw } from 'lucide-react';
import { useDataMode } from '../../context/DataModeContext';

export function DataModeBanner({ contextLabel = 'module' }) {
  const { useMockData, toggleDataMode, apiBaseUrl } = useDataMode();

  if (!useMockData) return null;

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#D97745] bg-[#FCFCF8] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97745] sm:mt-0" />
        <p className="text-[12px] leading-snug text-[#2E3A34]">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#A85326]">
            Demo Dataset Active
          </span>
          <span className="mx-2 text-[#C5C5B8]">|</span>
          Showing illustrative records for {contextLabel}. Live backend configured at{' '}
          <code className="font-mono text-[11px] text-[#18231F]">{apiBaseUrl}</code>.
        </p>
      </div>
      <button
        type="button"
        onClick={toggleDataMode}
        className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[2px] border border-[#18231F]/25 bg-[#F5F5EF] px-2.5 py-1 font-mono text-[11px] font-medium text-[#18231F] transition-colors hover:bg-[#18231F] hover:text-[#F5F5EF] sm:self-auto"
      >
        <Radio className="h-3 w-3" />
        Switch to Live API
      </button>
    </div>
  );
}

export function ErrorStateBanner({ error, onRetry, endpoint }) {
  const { toggleDataMode } = useDataMode();

  return (
    <div className="rounded-[2px] border border-[#B84D43]/40 border-l-[3px] border-l-[#B84D43] bg-[#FCFCF8] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#B84D43]">
            API Connection Unavailable
          </p>
          <h3 className="mt-1 text-[16px] font-semibold text-[#18231F]">
            Could not fetch data from {endpoint}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B5850]">
            {error?.message ||
              'The FastAPI backend did not respond. Verify the service is running and CORS allows this origin.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 text-[12px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Request
            </button>
          )}
          <button
            type="button"
            onClick={toggleDataMode}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3.5 py-2 text-[12px] font-medium text-[#18231F] transition-colors hover:border-[#18231F]"
          >
            Preview Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
