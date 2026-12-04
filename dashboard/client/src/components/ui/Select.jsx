import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';

/**
 * Styled native <select> (keyboard + screen-reader friendly by default).
 * options: [{ value, label }]
 */
export function Select({
  label,
  value,
  onChange,
  options,
  icon: Icon,
  className,
  disabled,
  ...rest
}) {
  return (
    <label
      className={clsx(
        'relative flex h-9 items-center gap-2 rounded-lg border border-border bg-card pl-3 text-sm transition',
        'focus-within:border-primary/60 hover:border-primary/40',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      {Icon && <Icon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent pr-8 text-text focus:outline-none"
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-card text-text">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 size-4 text-text-muted"
        aria-hidden="true"
      />
    </label>
  );
}
