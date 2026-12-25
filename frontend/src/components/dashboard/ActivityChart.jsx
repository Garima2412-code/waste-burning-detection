import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Cell,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { X } from 'lucide-react';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  const detected = payload.find((p) => p.dataKey === 'incidents')?.value ?? 0;
  const resolved = payload.find((p) => p.dataKey === 'resolved')?.value ?? 0;
  const resolutionRate = detected > 0 ? Math.round((resolved / detected) * 100) : 0;

  return (
    <div className="rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3 py-2.5 shadow-[0_6px_18px_rgba(24,35,31,0.12)]">
      <p className="border-b border-[#E3E3D9] pb-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#526B52]">
        {label}
      </p>
      <div className="mt-1.5 space-y-1 font-mono text-[11px]">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-5">
            <span className="inline-flex items-center gap-1.5 text-[#3A4740]">
              <span
                className="h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-[#18231F]">{entry.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-[#E5E5DC] pt-1.5 font-mono text-[10px] text-[#5B695F]">
        <span>Resolution ratio</span>
        <span className="font-semibold text-[#526B52]">{resolutionRate}%</span>
      </div>
      <p className="mt-1 font-mono text-[9.5px] text-[#879B86]">Click bar to pin details</p>
    </div>
  );
}

export function ActivityChart({ series = {} }) {
  const [range, setRange] = useState('7d');
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [focusMetric, setFocusMetric] = useState('all');

  const chartData = useMemo(() => {
    if (Array.isArray(series)) return series;
    return series?.[range] || series?.['7d'] || [];
  }, [series, range]);

  const activePoint = useMemo(() => {
    if (!selectedPeriod) return null;
    return chartData.find((d) => d.date === selectedPeriod) || null;
  }, [chartData, selectedPeriod]);

  const rangeTotals = useMemo(() => {
    return chartData.reduce(
      (acc, d) => {
        acc.incidents += Number(d.incidents) || 0;
        acc.critical += Number(d.critical) || 0;
        acc.resolved += Number(d.resolved) || 0;
        return acc;
      },
      { incidents: 0, critical: 0, resolved: 0 }
    );
  }, [chartData]);

  const ranges = [
    { id: '7d', label: '7D' },
    { id: '14d', label: '14D' },
    { id: '30d', label: '30D' },
  ];

  const handleRangeChange = (nextRange) => {
    setRange(nextRange);
    setSelectedPeriod(null);
  };

  return (
    <div className="flex h-full flex-col rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8]">
      <div className="flex items-start justify-between gap-3 border-b border-[#DADAD0] px-5 py-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#526B52]">
            Temporal Signal ·{' '}
            {range === '7d'
              ? '7-Day Daily'
              : range === '14d'
              ? '14-Day Daily'
              : '30-Day Weekly'}
          </p>
          <h2 className="mt-0.5 text-[16px] font-semibold tracking-[-0.01em] text-[#18231F]">
            Incident Activity
          </h2>
        </div>

        {!Array.isArray(series) && (
          <div
            role="group"
            aria-label="Chart date range"
            className="flex items-center border border-[#C5C5B8] bg-[#F5F5EF] p-0.5"
          >
            {ranges.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRangeChange(r.id)}
                className={`px-2 py-1 font-mono text-[10.5px] font-medium transition-colors duration-200 ${
                  range === r.id
                    ? 'bg-[#18231F] text-[#F5F5EF]'
                    : 'text-[#526B52] hover:text-[#18231F]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact summary strip — shows pinned period or active range totals */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E5E5DC] bg-[#F5F5EF]/60 px-5 py-2.5 font-mono text-[10.5px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-[#5B695F]">
            {activePoint ? activePoint.date : `Window (${range.toUpperCase()})`}:
          </span>
          <span className="font-semibold text-[#18231F]">
            {activePoint ? activePoint.incidents : rangeTotals.incidents} detected
          </span>
          <span className="text-[#963830]">
            {activePoint ? activePoint.critical : rangeTotals.critical} critical
          </span>
          <span className="text-[#526B52]">
            {activePoint ? activePoint.resolved : rangeTotals.resolved} resolved
          </span>
        </div>
        {activePoint && (
          <button
            type="button"
            onClick={() => setSelectedPeriod(null)}
            className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[#5B695F] hover:text-[#18231F]"
            aria-label="Clear selected date"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 px-3 pt-4 pb-2">
        {chartData.length === 0 ? (
          <div className="flex h-[250px] items-center justify-center font-mono text-[12px] text-[#879B86]">
            No activity series returned by backend.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={265}>
            <ComposedChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -18, bottom: 2 }}
              onClick={(state) => {
                if (state?.activeLabel) {
                  setSelectedPeriod((prev) =>
                    prev === state.activeLabel ? null : state.activeLabel
                  );
                }
              }}
            >
              <CartesianGrid stroke="#E5E5DC" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: '#5B695F', fontFamily: 'IBM Plex Mono' }}
                axisLine={{ stroke: '#C5C5B8' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: '#5B695F', fontFamily: 'IBM Plex Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(24,35,31,0.05)' }} />

              {(focusMetric === 'all' || focusMetric === 'incidents') && (
                <Bar
                  dataKey="incidents"
                  name="Detected"
                  barSize={range === '14d' ? 12 : 22}
                  radius={[1, 1, 0, 0]}
                  className="cursor-pointer"
                >
                  {chartData.map((entry) => {
                    const isPinned = selectedPeriod === entry.date;
                    const isDimmed = selectedPeriod && !isPinned;
                    return (
                      <Cell
                        key={`cell-${entry.date}`}
                        fill={isPinned ? '#D97745' : isDimmed ? '#A7B1A7' : '#18231F'}
                      />
                    );
                  })}
                </Bar>
              )}

              {(focusMetric === 'all' || focusMetric === 'critical') && (
                <Line
                  type="monotone"
                  dataKey="critical"
                  name="Critical"
                  stroke="#B84D43"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#B84D43', strokeWidth: 0, cursor: 'pointer' }}
                  activeDot={{ r: 5.5, fill: '#B84D43', stroke: '#FCFCF8', strokeWidth: 1.5 }}
                />
              )}

              {(focusMetric === 'all' || focusMetric === 'resolved') && (
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#526B52"
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                  dot={{ r: 3, fill: '#526B52', strokeWidth: 0, cursor: 'pointer' }}
                  activeDot={{ r: 5, fill: '#526B52', stroke: '#FCFCF8', strokeWidth: 1.5 }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Interactive series toggles */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-[#DADAD0] bg-[#F5F5EF]/60 px-4 py-2.5 font-mono text-[10px] text-[#4E5B53]">
        {[
          { id: 'all', label: 'All Series', swatch: null },
          { id: 'incidents', label: 'Detected', swatch: 'bg-[#18231F]' },
          { id: 'critical', label: 'Critical Alerts', swatch: 'bg-[#B84D43]' },
          { id: 'resolved', label: 'Resolved', swatch: 'bg-[#526B52]' },
        ].map((item) => {
          const active = focusMetric === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFocusMetric(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 transition-colors duration-200 ${
                active
                  ? 'border-[#18231F] bg-[#18231F] text-[#F5F5EF]'
                  : 'border-transparent hover:border-[#C5C5B8] hover:text-[#18231F]'
              }`}
            >
              {item.swatch && <span className={`h-2 w-2 rounded-[1px] ${item.swatch}`} />}
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
