import { APP_NAME } from './constants';
import { formatDate, formatPrice } from './formatters';

const PAYMENT_METHOD_LABELS = {
  cash: 'Cash',
  gcash: 'GCash',
  other: 'Other',
};

export function formatPaymentMethodLabel(method) {
  if (!method) return '—';
  return PAYMENT_METHOD_LABELS[method] || method.toUpperCase();
}

export function canPrintReceipt(record) {
  if (!record) return false;
  return Number(record.amount_paid) > 0;
}

export function getReceiptPatientName(record, fallbackName = '') {
  return (
    record?.patient?.full_name
    || record?.patient?.email
    || fallbackName
    || 'Patient'
  );
}

export function getReceiptServiceDate(record) {
  if (record?.appointment_date) return formatDate(record.appointment_date);
  if (record?.created_at) return formatDate(record.created_at.slice(0, 10));
  return formatDate(new Date().toISOString().slice(0, 10));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReceiptPrintHtml(record, { patientName, clinicName = APP_NAME } = {}) {
  const name = patientName || getReceiptPatientName(record);
  const serviceDate = getReceiptServiceDate(record);
  const issuedAt = formatDate(new Date().toISOString().slice(0, 10));
  const method = formatPaymentMethodLabel(record.payment_method);
  const gcashRef = record.gcash_reference || '';
  const billRef = record.payment_reference || `BDC-${record.id}`;
  const balance = Number(record.balance);

  const rows = [
    ['Patient', name],
    ['Service date', serviceDate],
    ['Description', record.description || 'Dental services'],
    ['Payment method', method],
    ...(gcashRef ? [['Reference', gcashRef]] : []),
    ['Total amount', formatPrice(record.total_amount)],
    ['Amount paid', formatPrice(record.amount_paid)],
    ['Balance', formatPrice(record.balance)],
  ];

  const tableRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 0;color:#64748b;font-size:12px;letter-spacing:0.04em;width:42%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 0;font-size:13px;font-weight:500;color:#0f172a;text-align:right;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(billRef)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Inter, Arial, sans-serif; margin: 0; padding: 40px 24px; color: #0f172a; background: #fff; }
    .wrap { max-width: 420px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
    .head { padding: 24px 28px; text-align: center; background: #f8fafc; border-bottom: 1px solid #f1f5f9; }
    .eyebrow { margin: 0; font-size: 11px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: #64748b; }
    h1 { margin: 10px 0 0; font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
    .ref { margin: 6px 0 0; font-family: ui-monospace, monospace; font-size: 11px; color: #64748b; }
    .body { padding: 8px 28px 20px; }
    table { width: 100%; border-collapse: collapse; }
    .dash { border: 0; border-top: 1px dashed #e2e8f0; margin: 8px 0; }
    .rule { border: 0; border-top: 1px solid #e2e8f0; margin: 8px 0; }
    .total { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-top: 16px; padding-top: 16px; border-top: 2px solid #0f172a; }
    .total-label { margin: 0; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: #64748b; }
    .total-sub { margin: 4px 0 0; font-size: 11px; color: #64748b; }
    .total-amount { margin: 0; font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .foot { padding: 12px 28px 16px; text-align: center; font-size: 11px; color: #64748b; background: #f8fafc; border-top: 1px solid #f1f5f9; }
    @media print { body { padding: 0; } .wrap { border: none; max-width: none; } }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <p class="eyebrow">Official receipt</p>
      <h1>${escapeHtml(clinicName)}</h1>
      <p class="ref">${escapeHtml(billRef)}</p>
    </div>
    <div class="body">
      <table>
        <tr>
          <td style="padding:10px 0;color:#64748b;font-size:12px;">Issued</td>
          <td style="padding:10px 0;font-size:13px;font-weight:500;text-align:right;">${escapeHtml(issuedAt)}</td>
        </tr>
        ${tableRows}
      </table>
      <div class="total">
        <div>
          <p class="total-label">Amount received</p>
          ${balance <= 0 ? '<p class="total-sub">Paid in full</p>' : ''}
        </div>
        <p class="total-amount">${escapeHtml(formatPrice(record.amount_paid))}</p>
      </div>
    </div>
    <p class="foot">Thank you for choosing ${escapeHtml(clinicName)}.</p>
  </div>
</body>
</html>`;
}

function receiptFilename(record) {
  const billRef = record.payment_reference || `BDC-${record.id}`;
  return `receipt-${billRef.replace(/[^\w-]+/g, '-')}`;
}

function buildReceiptBlob(record, options = {}) {
  const html = buildReceiptPrintHtml(record, options);
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

function writeReceiptToFrame(iframe, html) {
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
}

export function downloadBillingReceipt(record, options = {}) {
  if (!canPrintReceipt(record)) return false;
  const blob = buildReceiptBlob(record, options);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${receiptFilename(record)}.html`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export function printBillingReceipt(record, options = {}) {
  if (!canPrintReceipt(record)) return false;

  const html = buildReceiptPrintHtml(record, options);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('title', 'Receipt print');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  });
  document.body.appendChild(iframe);

  const printWindow = iframe.contentWindow;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    iframe.remove();
  };

  writeReceiptToFrame(iframe, html);

  const runPrint = () => {
    try {
      printWindow.focus();
      printWindow.print();
    } catch {
      cleanup();
      return downloadBillingReceipt(record, options);
    }
  };

  printWindow.onafterprint = cleanup;
  setTimeout(cleanup, 120_000);

  if (printWindow.document.readyState === 'complete') {
    setTimeout(runPrint, 150);
  } else {
    printWindow.addEventListener('load', () => setTimeout(runPrint, 150), { once: true });
  }

  return true;
}
