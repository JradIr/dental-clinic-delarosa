import { formatPrice } from '../../utils/formatters';

export default function PaymentAmountMismatchAlert({ submission, className = '' }) {
  if (!submission?.amount_mismatch) return null;

  return (
    <div
      className={`rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 ${className}`}
      role="alert"
    >
      <p className="font-semibold">Amount mismatch</p>
      <p className="mt-0.5">
        Patient entered {formatPrice(submission.amount)}
        {submission.ocr_amount != null && (
          <>
            {' '}
            but the receipt shows {formatPrice(submission.ocr_amount)}
          </>
        )}
        . Verify the receipt image before approving.
      </p>
    </div>
  );
}
