import {
  PenLine,
  Copy,
  ExternalLink,
  UserRound,
  ShieldCheck,
  AlertTriangle,
  FileX,
} from 'lucide-react';
import { Card, Badge, Button, useToast } from '../ui';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without clipboard permission
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** AI reply draft. View, copy, or open Gmail Drafts. There is deliberately NO send button. */
export function DraftPanel({ draft, requiresReview, draftsUrl }) {
  const toast = useToast();

  let content;
  if (draft.state === 'found') {
    content = (
      <div className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background/50 p-4 text-sm leading-relaxed text-text">
        {draft.body || '(empty draft)'}
      </div>
    );
  } else {
    const info = {
      not_created: {
        icon: FileX,
        title: 'No draft for this email',
        text: 'The routing rules do not create a draft for this case (e.g. spam, unclear emails or possible prompt injection).',
      },
      failed: {
        icon: AlertTriangle,
        title: 'Draft generation failed',
        text: `${draft.reason} Please write the reply manually.`,
      },
      missing: {
        icon: FileX,
        title: 'Draft no longer in Gmail',
        text: 'The log says a draft was created, but it is not in Gmail Drafts anymore. It was probably sent or deleted by a person.',
      },
      error: { icon: AlertTriangle, title: 'Could not load the draft', text: draft.message },
    }[draft.state] || { icon: FileX, title: 'Draft unavailable', text: '' };
    const Icon = info.icon;
    content = (
      <div className="flex items-start gap-3 rounded-xl border border-border bg-background/50 p-4 text-sm">
        <Icon
          className={`mt-0.5 size-5 shrink-0 ${draft.state === 'failed' || draft.state === 'error' ? 'text-danger' : 'text-text-muted'}`}
          aria-hidden="true"
        />
        <div>
          <p className="font-medium text-text">{info.title}</p>
          <p className="mt-0.5 text-text-muted">{info.text}</p>
        </div>
      </div>
    );
  }

  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <PenLine className="size-[18px] text-primary-soft" aria-hidden="true" />
        <h3 className="flex-1 text-[15px] font-semibold text-text">AI-generated response draft</h3>
        {requiresReview && (
          <Badge variant="review" icon={UserRound}>
            Human review required
          </Badge>
        )}
      </div>

      {content}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto flex items-center gap-1.5 text-xs text-text-muted">
          <ShieldCheck className="size-4 text-success" aria-hidden="true" />
          Drafts are never sent automatically. Review and send manually in Gmail.
        </p>
        {draft.state === 'found' && (
          <Button
            icon={Copy}
            onClick={async () => {
              const ok = await copyText(draft.body || '');
              if (ok) toast.success('Response copied to clipboard.');
              else toast.error('Could not copy. Select the text and copy it manually.');
            }}
          >
            Copy response
          </Button>
        )}
        <Button
          as="a"
          href={draftsUrl}
          target="_blank"
          rel="noopener noreferrer"
          icon={ExternalLink}
          variant="primary"
        >
          Open drafts in Gmail
        </Button>
      </div>
    </Card>
  );
}
