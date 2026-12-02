export function Logo({ className = "size-10" }: { className?: string }) {
  // Coffee bean + island wave mark
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#1b4d33" />
      <ellipse cx="24" cy="21" rx="9.5" ry="12" fill="#c4a184" transform="rotate(-28 24 21)" />
      <path d="M18.5 30.5c2.5-5 8.5-9 11-17" stroke="#1b4d33" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M8 36c4 0 4-2.5 8-2.5s4 2.5 8 2.5 4-2.5 8-2.5 4 2.5 8 2.5" stroke="#5fb3d9" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
