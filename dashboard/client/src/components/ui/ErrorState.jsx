import clsx from 'clsx';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from './Button';

// Error view with a clear message and a Retry button.
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retrying,
  className,
}) {
  return (
    <div
      role="alert"
      className={clsx(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-danger/12 text-danger ring-1 ring-danger/25">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-sm font-semibold text-text">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-text-muted">{message}</p>}
      {onRetry && (
        <Button className="mt-5" icon={RotateCw} onClick={onRetry} loading={retrying}>
          Retry
        </Button>
      )}
    </div>
  );
}
