// JanSuno mark: an ear with sound waves inside a terracotta sun disc.
export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="23" fill="#c0462b" />
      <circle cx="24" cy="24" r="19" fill="none" stroke="#f2b233" strokeWidth="1.5" strokeDasharray="1.5 3.5" strokeLinecap="round" />
      <path
        d="M20 14c-4.2 0-7 3.2-7 7.2 0 3 1.6 4.4 2.8 5.6 1 1 1.4 1.8 1.4 3.4 0 2.4 1.8 4 4 4 2 0 3.4-1.2 3.8-3"
        fill="none" stroke="#fffaf0" strokeWidth="3" strokeLinecap="round"
      />
      <path d="M20 19.5c-1.4 0-2.4 1-2.4 2.4 0 1.2.8 1.8 1.6 2.4" fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M29 18q3 4 0 8M33 15q5 7 0 14" fill="none" stroke="#f2b233" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** JanSuno's chat avatar. */
export function Avatar() {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--ochre-soft)] ring-2 ring-[var(--ochre)]">
      <LogoMark className="h-7 w-7" />
    </span>
  );
}
