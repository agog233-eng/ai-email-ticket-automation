import clsx from 'clsx';

// Minimal, consistent table building blocks.
export function Table({ className, children }) {
  return (
    // `relative` keeps absolutely positioned children (e.g. sr-only labels) inside the
    // scroll area; without it they widen the whole page on mobile.
    <div className="relative overflow-x-auto">
      <table className={clsx('w-full border-collapse text-left text-sm', className)}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }) {
  return <thead className="text-xs font-medium text-text-muted">{children}</thead>;
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-border/70">{children}</tbody>;
}

export function TR({ onClick, className, children }) {
  return (
    <tr
      onClick={onClick}
      className={clsx(
        'transition-colors duration-150',
        onClick && 'cursor-pointer hover:bg-elevated/60',
        className,
      )}
    >
      {children}
    </tr>
  );
}

export function TH({ className, children }) {
  return (
    <th scope="col" className={clsx('border-b border-border px-3 py-2.5 font-medium', className)}>
      {children}
    </th>
  );
}

export function TD({ className, children }) {
  return <td className={clsx('px-3 py-2.5 align-middle', className)}>{children}</td>;
}
