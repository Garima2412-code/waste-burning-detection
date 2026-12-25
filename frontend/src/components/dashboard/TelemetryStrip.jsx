import { Link } from 'react-router-dom';
import { ArrowUpRight, Flame, MapPinned, ClipboardList } from 'lucide-react';
import { formatConfidence } from '../../utils/formatters';

/**
 * Intentionally asymmetric KPI ledger — avoids generic 4-identical-card rows.
 * All four metric sections are fully interactive navigation targets.
 */
export function TelemetryStrip({ stats }) {
  const total = stats?.total_incidents ?? 0;
  const active = stats?.active_incidents ?? 0;
  const criticalInc = stats?.critical_incidents ?? 0;
  const hotspots = stats?.identified_hotspots ?? 0;
  const criticalHs = stats?.critical_hotspots ?? 0;
  const pending = stats?.pending_interventions ?? 0;
  const inProgress = stats?.in_progress_interventions ?? 0;
  const resolved7d = stats?.resolved_last_7d ?? 0;
  const avgConf = stats?.avg_detection_confidence ?? null;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 animate-enter">
      {/* 1. Primary monumental metric — entire block opens Incidents page */}
      <Link
        to="/incidents"
        className="group relative flex flex-col justify-between overflow-hidden rounded-[2px] border border-[#18231F] bg-[#18231F] p-5 text-[#F5F5EF] transition-colors duration-200 hover:border-[#D97745] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97745] sm:p-6 lg:col-span-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#879B86]">
              01 · Cumulative Ledger
            </p>
            <h2 className="mt-1 text-[14px] font-medium text-[#E6EAE4]">Total Logged Incidents</h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#384A42] px-2 py-1 font-mono text-[10px] text-[#C6CFC5] transition-colors duration-200 group-hover:border-[#D97745] group-hover:text-[#F5F5EF]">
            Records
            <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>

        <div className="my-5 flex flex-wrap items-baseline gap-3 sm:gap-4">
          <span className="font-serif text-[64px] leading-none tracking-[-0.02em] tabular-nums text-[#F5F5EF] sm:text-[72px]">
            {total}
          </span>
          {stats?.total_incidents_delta && (
            <span className="rounded-[2px] border border-[#D97745]/45 bg-[#D97745]/15 px-2 py-0.5 font-mono text-[11px] text-[#F1B18F]">
              {stats.total_incidents_delta}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-[#2E4039] pt-4">
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#879B86]">
              Resolved (7 Days)
            </p>
            <p className="mt-1 font-mono text-[18px] font-semibold tabular-nums text-[#A8C6A7]">
              {resolved7d}
            </p>
          </div>
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#879B86]">
              Mean Model Conf.
            </p>
            <p className="mt-1 font-mono text-[18px] font-semibold tabular-nums text-[#F5F5EF]">
              {formatConfidence(avgConf)}
            </p>
          </div>
        </div>
      </Link>

      {/* Right asymmetric telemetry grid (7 cols) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
        {/* 2. Active Incidents — entire block opens active incidents filter */}
        <Link
          to="/incidents?status=active"
          className="group flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] border-l-[3px] border-l-[#D97745] bg-[#FCFCF8] p-5 transition-colors duration-200 hover:border-[#18231F] hover:border-l-[#D97745] hover:bg-[#F9F9F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18231F] sm:col-span-2"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] bg-[#D97745]/12 text-[#D97745] transition-colors duration-200 group-hover:bg-[#D97745]/20">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A85326]">
                  02 · Active Field Status
                </p>
                <p className="text-[14px] font-semibold text-[#18231F]">Active Incidents</p>
              </div>
            </div>
            <div className="text-right">
              <span className="font-mono text-[38px] font-semibold leading-none tabular-nums text-[#18231F]">
                {active}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E3D9] pt-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#963830]">
                <span className="h-2 w-2 rounded-full bg-[#B84D43]" />
                {criticalInc} Critical Priority
              </span>
              <span className="text-[#5B695F]">
                {Math.max(0, active - criticalInc)} Elevated / Monitoring
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#18231F] underline decoration-[#D97745] underline-offset-4 transition-colors duration-200 group-hover:text-[#A85326]">
              Inspect active queue
              <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </Link>

        {/* 3. Identified Hotspots — opens Hotspot Analysis */}
        <Link
          to="/hotspots"
          className="group flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-5 transition-colors duration-200 hover:border-[#18231F] hover:bg-[#F9F9F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18231F]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#B84D43]">
                03 · Spatial Clusters
              </p>
              <p className="mt-0.5 text-[14px] font-semibold text-[#18231F]">
                Identified Hotspots
              </p>
            </div>
            <MapPinned className="h-4 w-4 shrink-0 text-[#879B86] transition-colors duration-200 group-hover:text-[#B84D43]" />
          </div>

          <div className="mt-5 flex items-end justify-between gap-2">
            <span className="font-mono text-[38px] font-semibold leading-none tabular-nums text-[#18231F]">
              {hotspots}
            </span>
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B84D43]/35 bg-[#B84D43]/10 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#963830]">
              {criticalHs} critical
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E5E5DC] pt-2.5 font-mono text-[10.5px] text-[#5B695F] transition-colors duration-200 group-hover:text-[#18231F]">
            <span>Open hotspot map</span>
            <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </Link>

        {/* 4. Pending Interventions — opens Interventions filtered to Pending */}
        <Link
          to="/interventions?status=pending"
          className="group flex flex-col justify-between rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-5 transition-colors duration-200 hover:border-[#18231F] hover:bg-[#F9F9F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18231F]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#526B52]">
                04 · Response Queue
              </p>
              <p className="mt-0.5 text-[14px] font-semibold text-[#18231F]">
                Pending Interventions
              </p>
            </div>
            <ClipboardList className="h-4 w-4 shrink-0 text-[#879B86] transition-colors duration-200 group-hover:text-[#526B52]" />
          </div>

          <div className="mt-5 flex items-end justify-between gap-2">
            <span className="font-mono text-[38px] font-semibold leading-none tabular-nums text-[#18231F]">
              {pending}
            </span>
            <span className="rounded-[2px] border border-[#526B52]/35 bg-[#526B52]/10 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#344A34]">
              {inProgress} in progress
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E5E5DC] pt-2.5 font-mono text-[10.5px] text-[#5B695F] transition-colors duration-200 group-hover:text-[#18231F]">
            <span>Manage pending queue</span>
            <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </Link>
      </div>
    </section>
  );
}
