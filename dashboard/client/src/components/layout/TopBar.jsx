import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bell, Menu } from 'lucide-react';
import { useCounts } from '../../hooks/counts-context';

export function TopBar({ title, subtitle, onMenuClick }) {
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { counts } = useCounts();
  const review = counts?.reviewQueue ?? 0;
  const [query, setQuery] = useState('');

  // Ctrl+K / Cmd+K focuses the global search
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/inbox?q=${encodeURIComponent(q)}` : '/inbox');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="flex items-center gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-text-muted hover:bg-elevated hover:text-text lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight text-text sm:text-2xl">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden truncate text-sm text-text-muted sm:block">{subtitle}</p>
          )}
        </div>

        <form onSubmit={onSubmit} role="search" className="hidden md:block">
          <label className="group flex h-10 w-72 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm transition focus-within:border-primary/60 xl:w-96">
            <Search className="size-4 text-text-muted" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tickets, emails, or customers..."
              aria-label="Search tickets, emails, or customers"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-text placeholder:text-text-muted focus:outline-none"
            />
            <kbd className="hidden rounded-md border border-border bg-elevated px-1.5 py-0.5 text-[11px] text-text-muted lg:inline">
              Ctrl + K
            </kbd>
          </label>
        </form>

        {/* Bell = real human review queue (flagged and not resolved, plus invalid emails). */}
        <button
          type="button"
          className="relative rounded-xl p-2.5 text-text-muted transition hover:bg-elevated hover:text-text"
          aria-label={review ? `${review} items need human review` : 'No items need human review'}
          title={review ? `${review} items need human review` : 'Nothing needs review'}
          onClick={() => navigate('/inbox?status=human_review')}
        >
          <Bell className="size-5" aria-hidden="true" />
          {review > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-background ring-2 ring-background">
              {review > 99 ? '99+' : review}
            </span>
          )}
        </button>

        <div className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />

        <div className="hidden items-center gap-2.5 sm:flex">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-semibold text-white">
            NS
          </span>
          <div className="hidden leading-tight xl:block">
            <p className="text-sm font-semibold text-text">NovaShop Team</p>
            <p className="text-xs text-text-muted">Admin</p>
          </div>
        </div>
      </div>
    </header>
  );
}
