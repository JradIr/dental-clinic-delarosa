const SIZE_CLASS = {
  xs: 'h-3.5 w-3.5 border-[1.5px]',
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-[3px]',
  lg: 'h-11 w-11 border-4',
};

const TONE_CLASS = {
  /** Default clinic teal ring (page / card loading). */
  brand: 'border-clinic-100 border-t-clinic-500',
  /** Softer ring for inline / secondary surfaces. */
  soft: 'border-clinic-200/70 border-t-clinic-600',
  /** On primary / filled teal buttons. */
  inverse: 'border-white/35 border-t-white',
  /** On danger buttons. */
  danger: 'border-red-200/50 border-t-white',
  /** On outline / ghost buttons. */
  outline: 'border-clinic-200 border-t-clinic-500',
};

/**
 * Circular spinner matched to Barnabas clinic teal.
 * Use inside buttons (sm + inverse) or as a page loader (md/lg + brand).
 */
export function Spinner({ size = 'md', tone = 'brand', className = '', label = 'Loading' }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={[
        'inline-block shrink-0 animate-spin rounded-full',
        SIZE_CLASS[size] || SIZE_CLASS.md,
        TONE_CLASS[tone] || TONE_CLASS.brand,
        className,
      ].join(' ')}
    />
  );
}

/**
 * Inline label + spinner for submit / mutation buttons.
 * @example
 * <button disabled={pending}>
 *   <ButtonPending pending={pending} pendingLabel="Saving…">Save</ButtonPending>
 * </button>
 */
export function ButtonPending({
  pending = false,
  pendingLabel,
  tone = 'inverse',
  children,
}) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      {pending ? <Spinner size="sm" tone={tone} /> : null}
      <span>{pending && pendingLabel != null ? pendingLabel : children}</span>
    </span>
  );
}

/** Full-block / page loading state with clinic-colored ring. */
export default function LoadingSpinner({
  label = 'Loading…',
  fullPage = false,
  size = 'md',
  className = '',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex flex-col items-center justify-center gap-3',
        fullPage ? 'min-h-screen' : 'py-16',
        className,
      ].join(' ')}
    >
      <div className="relative flex items-center justify-center">
        {/* Soft outer track so the arc reads clearly on light + dark */}
        <span
          aria-hidden
          className={[
            'absolute rounded-full border border-clinic-100/80',
            SIZE_CLASS[size] || SIZE_CLASS.md,
          ].join(' ')}
        />
        <Spinner size={size} tone="brand" label={label || 'Loading'} />
      </div>
      {label ? <p className="text-sm text-clinic-subtle">{label}</p> : null}
    </div>
  );
}
