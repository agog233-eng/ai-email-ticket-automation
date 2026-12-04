import { House, Mail, Ticket, WandSparkles, ChartColumn, Layers, Settings } from 'lucide-react';

// Single source of truth for navigation + page titles shown in the top bar.
export const NAV_ITEMS = [
  {
    path: '/',
    label: 'Overview',
    icon: House,
    title: 'Overview',
    subtitle: 'AI-powered customer support for NovaShop',
  },
  {
    path: '/inbox',
    label: 'Smart Inbox',
    icon: Mail,
    title: 'Smart Inbox',
    subtitle: 'AI-processed customer emails with intelligent classification and draft responses',
  },
  {
    path: '/tickets',
    label: 'Tickets',
    icon: Ticket,
    title: 'Tickets',
    subtitle: 'Trello tickets created by the automation',
  },
  {
    path: '/drafts',
    label: 'AI Drafts',
    icon: WandSparkles,
    title: 'AI Drafts',
    subtitle: 'AI-generated reply drafts waiting for a human in Gmail',
  },
  {
    path: '/analytics',
    label: 'Analytics',
    icon: ChartColumn,
    title: 'Analytics',
    subtitle: 'Processing volume, AI usage and quality metrics from the log',
  },
  {
    path: '/logs',
    label: 'Automation Logs',
    icon: Layers,
    title: 'Automation Logs',
    subtitle: 'Errors, stuck runs and n8n executions',
  },
];

export const SETTINGS_ITEM = {
  path: '/settings',
  label: 'Settings',
  icon: Settings,
  title: 'Settings',
  subtitle: 'Integrations, assumptions and app information',
};

const ALL = [...NAV_ITEMS, SETTINGS_ITEM];

export function getPageMeta(pathname) {
  if (pathname === '/') return NAV_ITEMS[0];
  const match = ALL.find((item) => item.path !== '/' && pathname.startsWith(item.path));
  if (match) return match;
  if (pathname.startsWith('/ui')) {
    return { title: 'UI Kit', subtitle: 'Design system primitives (development preview)' };
  }
  return { title: 'Page not found', subtitle: '' };
}
