export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="relative z-10 mb-6 flex scroll-mt-20 flex-col gap-4 border-b border-[#DADAD0] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#526B52]">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 font-serif text-[32px] leading-[1.08] tracking-[-0.01em] text-[#18231F] sm:text-[38px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-[#4E5B53]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function PanelSkeleton({ height = 'h-64' }) {
  return (
    <div
      className={`${height} w-full animate-pulse rounded-[2px] border border-[#DADAD0] bg-[#EFEFE7] p-5`}
    >
      <div className="h-3 w-32 bg-[#DCDCD2]" />
      <div className="mt-4 h-7 w-48 bg-[#DCDCD2]" />
      <div className="mt-6 h-3 w-full bg-[#E3E3D9]" />
      <div className="mt-3 h-3 w-4/5 bg-[#E3E3D9]" />
    </div>
  );
}
