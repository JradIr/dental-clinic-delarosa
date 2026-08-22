import { formatPrice } from '../../utils/formatters';

export default function BillingBalanceSummary({ totalBalance }) {
  const hasDue = totalBalance > 0;

  return (
    <section
      className={`dash-balance ${hasDue ? 'dash-balance--due' : ''}`}
      aria-live="polite"
    >
      <p className="dash-balance__label">Total balance</p>
      <p className="dash-balance__value">{formatPrice(totalBalance)}</p>
      <p className="dash-balance__meta">
        {hasDue ? 'Outstanding amount due' : 'All payments up to date'}
      </p>
      {hasDue && (
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-clinic-body">
          Please settle your balance at the clinic reception or contact us if you have questions.
        </p>
      )}
    </section>
  );
}
