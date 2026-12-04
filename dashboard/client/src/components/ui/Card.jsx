import clsx from 'clsx';

// Base surface used by every widget on every page.
export function Card({ as: Tag = 'section', interactive = false, className, children, ...rest }) {
  return (
    <Tag
      className={clsx(
        // min-w-0: lets cards shrink inside grids (wide tables scroll inside the card instead)
        'min-w-0 rounded-card border border-border bg-card shadow-[var(--shadow-card)]',
        interactive &&
          'transition duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-glow)]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// Header row: icon tile + title/subtitle on the left, optional action on the right.
export function CardHeader({ icon: Icon, title, subtitle, action, className }) {
  return (
    <div className={clsx('flex items-start justify-between gap-4 p-5 pb-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary-soft ring-1 ring-primary/20">
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-text">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-xs text-text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={clsx('px-5 pb-5', className)}>{children}</div>;
}
