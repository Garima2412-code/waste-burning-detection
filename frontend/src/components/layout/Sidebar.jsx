import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanSearch,
  AlertOctagon,
  MapPinned,
  ClipboardCheck,
  X,
  Database,
  Radio,
} from 'lucide-react';
import { useDataMode } from '../../context/DataModeContext';

const NAV_ITEMS = [
  {
    index: '01',
    label: 'Overview',
    subtitle: 'Operational Ledger',
    to: '/',
    icon: LayoutDashboard,
    end: true,
  },
  {
    index: '02',
    label: 'AI Detection',
    subtitle: 'POST /detect',
    to: '/detection',
    icon: ScanSearch,
  },
  {
    index: '03',
    label: 'Incidents',
    subtitle: 'GET /incidents',
    to: '/incidents',
    icon: AlertOctagon,
  },
  {
    index: '04',
    label: 'Hotspots',
    subtitle: 'GET /hotspots',
    to: '/hotspots',
    icon: MapPinned,
  },
  {
    index: '05',
    label: 'Interventions',
    subtitle: 'PATCH /interventions',
    to: '/interventions',
    icon: ClipboardCheck,
  },
];

export function Sidebar({ mobileOpen, onClose }) {
  const { useMockData, toggleDataMode, apiBaseUrl } = useDataMode();

  const content = (
    <aside className="flex h-full w-[256px] flex-col bg-[#18231F] text-[#F5F5EF] border-r border-[#2E4039]">
      {/* Brand mark */}
      <div className="flex h-[68px] items-center justify-between border-b border-[#2A3A33] px-5">
        <div className="flex items-center gap-3">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#526B52] bg-[#22302B]">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
              <path
                d="M12 3.5C12 3.5 7 9.1 7 13.4C7 16.5 9.2 19 12 19C14.8 19 17 16.5 17 13.4C17 11.4 16 9.5 14.8 8.2C14.6 9.8 13.5 10.6 13.5 10.6C13.9 8.1 12 3.5 12 3.5Z"
                stroke="#D97745"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path d="M5 20.5H19" stroke="#879B86" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5F5EF]">
              WasteWatch <span className="font-mono text-[11px] font-medium text-[#D97745]">AI</span>
            </p>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#879B86]">
              Air Intelligence
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#879B86] hover:text-[#F5F5EF] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Section label */}
      <div className="px-5 pt-6 pb-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#879B86]">
          Monitoring Console
        </p>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-1 px-3 py-1" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-[2px] px-3 py-2.5 transition-colors ${
                  isActive
                    ? 'bg-[#24342E] text-[#F5F5EF]'
                    : 'text-[#C6CFC5] hover:bg-[#1F2D27] hover:text-[#F5F5EF]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`absolute top-1.5 bottom-1.5 left-0 w-[2px] transition-opacity ${
                      isActive ? 'bg-[#D97745] opacity-100' : 'opacity-0'
                    }`}
                  />
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isActive ? 'text-[#D97745]' : 'text-[#6A7F6E]'
                    }`}
                  >
                    {item.index}
                  </span>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#F5F5EF]' : 'text-[#879B86] group-hover:text-[#D5DCD4]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium leading-tight">{item.label}</p>
                    <p className="truncate font-mono text-[9.5px] text-[#7E9281]">
                      {item.subtitle}
                    </p>
                  </div>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Data source control */}
      <div className="border-t border-[#2A3A33] p-4">
        <div className="rounded-[2px] border border-[#30423A] bg-[#1F2D27] p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#879B86]">
              Data Source
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase ${
                useMockData ? 'text-[#D97745]' : 'text-[#8EC08E]'
              }`}
            >
              {useMockData ? (
                <Database className="h-3 w-3" />
              ) : (
                <Radio className="h-3 w-3" />
              )}
              {useMockData ? 'Demo' : 'Live API'}
            </span>
          </div>
          <p className="mt-1.5 truncate font-mono text-[10px] text-[#9EB09E]" title={apiBaseUrl}>
            {apiBaseUrl}
          </p>
          <button
            type="button"
            onClick={toggleDataMode}
            className="mt-2.5 w-full rounded-[2px] border border-[#42574C] bg-[#18231F] px-2.5 py-1.5 font-mono text-[10.5px] font-medium text-[#E5EAE4] transition-colors hover:border-[#D97745] hover:text-[#F5F5EF]"
          >
            {useMockData ? 'Switch to Live FastAPI' : 'Switch to Demo Dataset'}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between px-1">
          <div>
            <p className="text-[11px] font-medium text-[#DCE3DB]">Frontend Module</p>
            <p className="font-mono text-[9.5px] text-[#7E9281]">Member 1 · Garima Rana</p>
          </div>
          <span className="font-mono text-[9.5px] text-[#6A7F6E]">v1.0</span>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-[256px]">
        {content}
      </div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            className="fixed inset-0 bg-[#18231F]/60"
            onClick={onClose}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
