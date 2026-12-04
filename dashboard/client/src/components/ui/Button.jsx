import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-primary text-white hover:bg-primary-soft border-transparent shadow-sm',
  secondary: 'bg-card text-text border-border hover:bg-elevated hover:border-primary/40',
  ghost: 'bg-transparent text-text-muted border-transparent hover:bg-elevated hover:text-text',
  danger: 'bg-danger/12 text-danger border-danger/30 hover:bg-danger/20',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  icon: 'size-9 justify-center',
};

/**
 * Polymorphic button. Use `as="a"` with href for links.
 * Icon-only buttons (size="icon") MUST receive an aria-label.
 */
export function Button({
  as: Tag = 'button',
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  ...rest
}) {
  const isButton = Tag === 'button';
  return (
    <Tag
      className={clsx(
        'inline-flex shrink-0 items-center rounded-lg border font-medium transition duration-150',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...(isButton ? { type: rest.type || 'button', disabled: disabled || loading } : {})}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-4" aria-hidden="true" />
      )}
      {children}
    </Tag>
  );
}
