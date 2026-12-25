import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className="min-h-screen bg-[#F5F5EF] text-[#18231F]">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-h-screen flex-col lg:pl-[256px]">
        <TopHeader onOpenMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8 lg:pt-7">
          <Outlet />
        </main>
        <footer className="border-t border-[#DADAD0] bg-[#EFEFE7]/60 px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1 text-[11px] text-[#5B695F] sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono">
              WasteWatch AI · Frontend Interface (Member 1 — Garima Rana)
            </p>
            <p className="font-mono text-[10.5px]">
              Integrates with external YOLO, FastAPI/SQLite &amp; Hotspot modules
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
