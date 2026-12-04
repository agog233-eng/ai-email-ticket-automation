import { lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';

// Pages are loaded on demand (code splitting): charts (Recharts) are only downloaded
// for pages that need them, which keeps the first load small.
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const SmartInboxPage = lazy(() => import('./pages/SmartInboxPage'));
const TicketsPage = lazy(() => import('./pages/TicketsPage'));
const DraftsPage = lazy(() => import('./pages/DraftsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const LogsPage = lazy(() => import('./pages/LogsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
// Development-only design preview; never part of the production bundle.
const UiKitPage = import.meta.env.DEV ? lazy(() => import('./pages/UiKitPage')) : null;

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="inbox" element={<SmartInboxPage />} />
        <Route path="inbox/:messageId" element={<SmartInboxPage />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="drafts" element={<DraftsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        {UiKitPage && <Route path="ui" element={<UiKitPage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
