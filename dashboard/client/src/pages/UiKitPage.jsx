import { useState } from 'react';
import { Palette, Ticket, Copy, ExternalLink, SearchX } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardBody,
  Badge,
  PriorityBadge,
  StatusBadge,
  CategoryBadge,
  Button,
  Table,
  THead,
  TBody,
  TR,
  TH,
  TD,
  Skeleton,
  SkeletonLines,
  EmptyState,
  ErrorState,
  useToast,
} from '../components/ui';
import { CATEGORIES, PRIORITIES, TICKET_LISTS, NO_TICKET } from '../lib/constants';

// Development preview of the design system. Sample values below are UI examples, not data.
const TOKENS = [
  ['background', '#0B0E14'],
  ['card', '#131823'],
  ['elevated', '#1C2636'],
  ['border', '#252C3A'],
  ['primary', '#6366F1'],
  ['primary-soft', '#818CF8'],
  ['text', '#F8FAFC'],
  ['text-muted', '#94A3B8'],
  ['success', '#34D399'],
  ['warning', '#FBBF24'],
  ['danger', '#FB7185'],
];

export default function UiKitPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          icon={Palette}
          title="Color tokens"
          subtitle="Tailwind theme from MASTER_PROMPT §5"
        />
        <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {TOKENS.map(([name, hex]) => (
            <div key={name} className="rounded-xl border border-border p-2">
              <div className="h-10 rounded-lg ring-1 ring-white/5" style={{ background: hex }} />
              <p className="mt-2 text-xs font-medium text-text">{name}</p>
              <p className="text-[11px] text-text-muted">{hex}</p>
            </div>
          ))}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card interactive>
          <CardHeader icon={Ticket} title="Badges" subtitle="Priority, status and category" />
          <CardBody className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((p) => (
                <PriorityBadge key={p} priority={p} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[...TICKET_LISTS, NO_TICKET].map((s) => (
                <StatusBadge key={s} status={s} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.keys(CATEGORIES).map((c) => (
                <CategoryBadge key={c} category={c} />
              ))}
              <Badge variant="warning">Estimate</Badge>
            </div>
          </CardBody>
        </Card>

        <Card interactive>
          <CardHeader title="Buttons & toasts" subtitle="Variants, sizes, loading state" />
          <CardBody className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => toast.success('Ticket moved to In Progress')}>
              Success toast
            </Button>
            <Button onClick={() => toast.error('Trello returned 429. Try again in a minute.')}>
              Error toast
            </Button>
            <Button variant="ghost" onClick={() => toast.info('Data refreshed')}>
              Info toast
            </Button>
            <Button variant="danger">Danger</Button>
            <Button icon={Copy} size="sm">
              Copy response
            </Button>
            <Button icon={ExternalLink} size="sm">
              Open in Gmail
            </Button>
            <Button
              loading={loading}
              onClick={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 1200);
              }}
            >
              Loading
            </Button>
            <Button size="icon" icon={Copy} aria-label="Copy" />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Table" subtitle="Sample rows (UI example only)" />
        <CardBody>
          <Table>
            <THead>
              <TR>
                <TH>Ticket</TH>
                <TH>Subject</TH>
                <TH>Category</TH>
                <TH>Priority</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              <TR onClick={() => {}}>
                <TD className="font-medium">TCK-EXAMPLE-1</TD>
                <TD className="text-text-muted">Example subject</TD>
                <TD>
                  <CategoryBadge category="CUSTOMER_SUPPORT" />
                </TD>
                <TD>
                  <PriorityBadge priority="HIGH" />
                </TD>
                <TD>
                  <StatusBadge status="In Progress" />
                </TD>
              </TR>
              <TR onClick={() => {}}>
                <TD className="font-medium">—</TD>
                <TD className="text-text-muted">Example without ticket</TD>
                <TD>
                  <CategoryBadge category="SALES" />
                </TD>
                <TD>
                  <PriorityBadge priority="MEDIUM" />
                </TD>
                <TD>
                  <StatusBadge status={NO_TICKET} />
                </TD>
              </TR>
            </TBody>
          </Table>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Loading skeleton" />
          <CardBody className="space-y-4">
            <Skeleton className="h-8 w-24" />
            <SkeletonLines lines={4} />
          </CardBody>
        </Card>
        <Card>
          <EmptyState
            icon={SearchX}
            title="No emails match your filters"
            description="Try clearing the search or choosing a wider date range."
          />
        </Card>
        <Card>
          <ErrorState
            title="Could not load tickets"
            message="Trello is not reachable right now."
            onRetry={() => toast.info('Retry clicked')}
          />
        </Card>
      </div>
    </div>
  );
}
