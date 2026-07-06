import { canPrintReceipt } from '../../utils/billingReceipt';

export default function ReceiptButton({ record, onClick, className = 'btn-outline btn-sm', label = 'Receipt' }) {
  if (!canPrintReceipt(record)) return null;

  return (
    <button type="button" className={className} onClick={() => onClick(record)}>
      {label}
    </button>
  );
}
