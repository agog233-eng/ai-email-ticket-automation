import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import clsx from 'clsx';
import { Store, Info, X } from 'lucide-react';
import { Logo } from './Logo';
import { NAV_ITEMS, SETTINGS_ITEM } from '../../lib/routes';
import { APP_VERSION } from '../../lib/constants';
import { useHealth } from '../../hooks/health-context';
import { useCounts } from '../../hooks/counts-context';

function NavItem({ item, onNavigate, badge }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        clsx(
          'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-150',
          isActive
            ? 'bg-primary text-white shadow-[0_6px_20px_-8px_rgb(99_102_241/0.7)]'
            : 'text-text-muted hover:bg-elevated hover:text-text',
        )
      }
    >
      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
      <span className="flex-1 truncate">{item.label}</span>
      {badge > 0 && (
        <span
          className="rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold text-primary-soft group-aria-[current=page]:bg-white/20 group-aria-[current=page]:text-white"
          title={`${badge} new tickets`}
        >
          {badge}
          <span className="sr-only"> new tickets</span>
        </span>
      )}
    </NavLink>
  );
}

// Honest automation status, based on the real n8n workflow state from /api/health.
function useAutomationStatus() {
  const { backend, data, integration } = useHealth();
  if (backend === 'offline')
    return { tone: 'danger', title: 'Backend offline', text: 'Local backend is not reachable' };
  if (!data) return { tone: 'muted', title: 'Automation', text: 'Checking status…' };
  const n8n = integration('n8n');
  if (n8n?.active === false)
    return { tone: 'warning', title: 'Automation Paused', text: 'n8n workflow is inactive' };
  // "Active" in n8n is not enough: an expired Gmail credential stops the trigger silently.
  if (data.freshness?.stale) {
    return {
      tone: 'warning',
      title: 'No recent emails',
      text: `Nothing processed in ${data.freshness.thresholdHours} h · check n8n Gmail credential`,
      to: '/',
    };
  }
  if (!n8n || n8n.status === 'not_configured') {
    return { tone: 'muted', title: 'Automation', text: 'n8n status not configured' };
  }
  if (n8n.status === 'ok' && n8n.active) {
    return {
      tone: 'success',
      title: 'Automation Active',
      text: 'n8n workflow running · checks Gmail every minute',
    };
  }
  if (n8n.active === false)
    return { tone: 'warning', title: 'Automation Paused', text: 'n8n workflow is inactive' };
  return { tone: 'danger', title: 'Automation Unknown', text: n8n.message };
}

const DOT = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-text-muted/60',
};

function AutomationCard() {
  const s = useAutomationStatus();
  return (
    <div className="rounded-xl border border-border bg-card p-3.5" aria-live="polite">
      <div className="flex items-center gap-2">
        <span className={clsx('size-2.5 shrink-0 rounded-full', DOT[s.tone])} aria-hidden="true" />
        <p className="text-sm font-semibold text-text">{s.title}</p>
      </div>
      <p className="mt-1 text-xs leading-snug break-words text-text-muted">{s.text}</p>
    </div>
  );
}

export function Sidebar({ open, onClose }) {
  const { counts } = useCounts();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const closeRef = useRef(null);
  const openerRef = useRef(null);
  // Off-screen drawer on mobile: remove it from keyboard focus and screen readers.
  const hidden = !open && !isDesktop;

  // Mobile drawer: move focus into it when opened, give focus back when closed.
  useEffect(() => {
    if (isDesktop) return;
    if (open) {
      openerRef.current = document.activeElement;
      closeRef.current?.focus();
    } else if (openerRef.current) {
      openerRef.current.focus?.();
      openerRef.current = null;
    }
  }, [open, isDesktop]);

  return (
    <>
      {/* Mobile / tablet overlay */}
      <div
        className={clsx(
          'fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-[#0E121A] px-4 py-5',
          'transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Main navigation"
        inert={hidden}
        aria-hidden={hidden || undefined}
      >
        <div className="flex items-start justify-between px-1">
          <Logo />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-muted hover:bg-elevated hover:text-text lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-7 px-1">
          <p className="mb-2 text-xs font-medium text-text-muted">Workspace</p>
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5">
            <Store className="size-[18px] text-primary-soft" aria-hidden="true" />
            <span className="text-sm font-semibold text-text">NovaShop</span>
          </div>
        </div>

        <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.path}
              item={item}
              onNavigate={onClose}
              badge={item.path === '/inbox' ? counts?.newTickets : 0}
            />
          ))}
          <div className="my-3 border-t border-border" role="separator" />
          <NavItem item={SETTINGS_ITEM} onNavigate={onClose} />
        </nav>

        <div className="mt-4 space-y-4">
          <AutomationCard />
          <p className="flex items-center gap-1.5 px-1 text-xs text-text-muted">
            {APP_VERSION}
            <span title="Runs locally on this computer">
              <Info className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Runs locally on this computer</span>
            </span>
          </p>
        </div>
      </aside>
    </>
  );
}
