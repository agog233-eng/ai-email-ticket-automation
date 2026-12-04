// Original MailFlow AI mark: an envelope fold that turns into a flowing "M".
export function LogoMark({ className = 'size-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mf-logo-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#818CF8" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#mf-logo-g)" />
      <path
        d="M9 28V13.5c0-.9 1-1.4 1.7-.9L20 19.5l9.3-6.9c.7-.5 1.7 0 1.7.9V28"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="9.5" r="2.5" fill="#C7D2FE" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="leading-tight">
        <p className="text-[17px] font-bold tracking-tight text-text">MailFlow AI</p>
        <p className="text-[11px] text-text-muted">AI Customer Support Automation</p>
      </div>
    </div>
  );
}
