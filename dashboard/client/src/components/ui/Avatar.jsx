import clsx from 'clsx';
import { initials } from '../../lib/format';

export function Avatar({ name, email, size = 'md', className }) {
  return (
    <span
      className={clsx(
        'grid shrink-0 place-items-center rounded-full bg-primary/25 font-semibold text-primary-soft ring-1 ring-primary/30',
        size === 'lg' ? 'size-11 text-sm' : 'size-9 text-xs',
        className,
      )}
      aria-hidden="true"
    >
      {initials(name, email)}
    </span>
  );
}
