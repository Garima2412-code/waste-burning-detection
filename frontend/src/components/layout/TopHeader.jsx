import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, ScanSearch, ClipboardCheck, Users } from 'lucide-react';
import { ROLE_LABELS, useAuth } from '../../context/AuthContext';

export function TopHeader({ onOpenMenu }) {
  const { user } = useAuth();
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(clock);

  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(clock);

  const role = user?.role;
  const quickAction =
    role === 'officer'
      ? { to: '/officer/interventions', label: 'Interventions', short: 'Actions', icon: ClipboardCheck }
      : role === 'operator'
      ? { to: '/operator/upload', label: 'Run Detection', short: 'Detect', icon: ScanSearch }
      : { to: '/admin/users', label: 'Manage Users', short: 'Users', icon: Users };

  const ActionIcon = quickAction.icon;

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#DADAD0] bg-[#FCFCF8] px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-[2px] border border-[#DADAD0] p-2 text-[#18231F] hover:bg-[#EFEFE7] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <p className="text-[13px] font-semibold tracking-[-0.01em] text-[#18231F]">
              WasteWatch AI
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#68766D]">
              Open Waste Burning Detection &amp; Hotspot Intervention
            </p>
          </div>
          <p className="text-[14px] font-semibold text-[#18231F] sm:hidden">
            WasteWatch AI
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <div className="hidden items-center gap-2 border-r border-[#DADAD0] pr-5 md:flex">
          <span className="relative h-2 w-2 rounded-full bg-[#526B52] text-[#526B52] beacon-ring" />
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#2E3A34]">
            {ROLE_LABELS[role] || 'Live Session'}
          </span>
        </div>

        <div className="hidden text-right sm:block">
          <p className="font-mono text-[11px] font-medium tabular-nums text-[#18231F]">
            {timeLabel} IST
          </p>
          <p className="font-mono text-[10px] text-[#6E7C72]">{dateLabel}</p>
        </div>

        <Link
          to={quickAction.to}
          className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3 py-2 text-[12px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2C3D36]"
        >
          <ActionIcon className="h-3.5 w-3.5 text-[#D97745]" />
          <span className="hidden sm:inline">{quickAction.label}</span>
          <span className="sm:hidden">{quickAction.short}</span>
        </Link>
      </div>
    </header>
  );
}
