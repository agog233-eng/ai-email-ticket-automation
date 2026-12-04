import clsx from 'clsx';

// Placeholder block shown while data is loading.
export function Skeleton({ className }) {
  return (
    <div
      className={clsx('animate-pulse rounded-md bg-elevated/80', className)}
      aria-hidden="true"
    />
  );
}

// A few text-like lines, handy inside cards.
export function SkeletonLines({ lines = 3, className }) {
  return (
    <div className={clsx('space-y-2.5', className)} role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={clsx('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}
