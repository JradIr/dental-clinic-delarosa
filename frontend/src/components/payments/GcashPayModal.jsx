import { useEffect, useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import { useOcrPaymentProof, usePaymentInfo, useSubmitPayment } from '../../hooks/usePayments';
import { formatPrice, parsePaymentSubmitError } from '../../utils/formatters';

function CopyValueRow({ label, value, mono = false }) {
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-clinic-100 bg-white px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-caption font-medium uppercase text-clinic-muted">{label}</p>
        <p className={`mt-0.5 break-all text-sm font-semibold text-clinic-heading ${mono ? 'font-mono' : ''}`}>
          {value}
        </p>
      </div>
      <button
        type="button"
        className="btn-outline btn-sm shrink-0"
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export default function GcashPayModal({ open, onClose, billingRecord }) {
  const paymentInfo = usePaymentInfo();
  const submit = useSubmitPayment();
  const ocr = useOcrPaymentProof();

  const [amount, setAmount] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [referenceError, setReferenceError] = useState(false);
  const [success, setSuccess] = useState(false);
  const [ocrHint, setOcrHint] = useState('');

  const balance = billingRecord ? Number(billingRecord.balance) : 0;
  const reference = billingRecord?.payment_reference || '';

  useEffect(() => {
    if (!open || !billingRecord) return;
    setAmount(String(balance));
    setReferenceNumber('');
    setProofFile(null);
    setPreviewUrl('');
    setError('');
    setReferenceError(false);
    setSuccess(false);
    setOcrHint('');
    ocr.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset form when modal opens for a bill
  }, [open, billingRecord, balance]);

  useEffect(() => {
    if (!proofFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(proofFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [proofFile]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || !billingRecord) return null;

  const info = paymentInfo.data;
  const configured = info?.is_configured;

  const applyOcrResult = (data) => {
    if (!data) return;
    const filled = [];
    if (data.reference_number) {
      setReferenceNumber(data.reference_number);
      setReferenceError(false);
      filled.push('reference number');
    }
    if (data.amount != null && data.amount !== '') {
      const ocrAmount = Number(data.amount);
      if (Number.isFinite(ocrAmount) && ocrAmount > 0) {
        const capped = Math.min(ocrAmount, balance);
        setAmount(String(capped));
        filled.push('amount');
      }
    }
    if (filled.length) {
      setOcrHint(
        `Filled from receipt: ${filled.join(' and ')}. Check that the GCash Ref No. matches your screenshot.`
      );
    } else {
      setOcrHint(
        'Could not read the GCash Ref No. from this image. Type the Ref No. shown on your receipt.'
      );
    }
  };

  const handleProofChange = async (e) => {
    const file = e.target.files?.[0] || null;
    setProofFile(file);
    setOcrHint('');
    setError('');
    if (!file) return;

    try {
      const { data } = await ocr.mutateAsync(file);
      applyOcrResult(data);
    } catch (err) {
      const statusCode = err?.response?.status;
      const detail = err?.response?.data?.detail;
      if (statusCode === 503) {
        setOcrHint(
          detail ||
            'Receipt scanning is unavailable right now. Enter the reference number manually.'
        );
      } else {
        setOcrHint(
          'Could not scan this image. Enter the amount and reference number from your receipt.'
        );
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setReferenceError(false);
    if (!proofFile) {
      setError('Please upload your GCash receipt screenshot.');
      return;
    }
    const formData = new FormData();
    formData.append('billing_record_id', String(billingRecord.id));
    formData.append('amount', amount);
    formData.append('reference_number', referenceNumber.trim());
    formData.append('proof_image', proofFile);
    try {
      await submit.mutateAsync(formData);
      setSuccess(true);
    } catch (err) {
      const { message, isDuplicateReference } = parsePaymentSubmitError(err);
      setError(message);
      setReferenceError(isDuplicateReference);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-xl font-bold text-clinic-heading">Pay with GCash</h2>
        <p className="mt-1 text-sm text-clinic-subtle">
          Send payment to the clinic, then upload your proof for verification.
        </p>

        {success ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Payment proof submitted. The clinic will verify your GCash payment shortly. You will
              receive a notification once it is approved.
            </div>
            <button type="button" className="btn-primary w-full" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <ErrorMessage message={error} />

            <div className="rounded-xl border border-clinic-100 bg-clinic-50/60 p-4">
              <p className="text-caption font-medium uppercase text-clinic-muted">Amount due</p>
              <p className="text-2xl font-bold text-clinic-heading">{formatPrice(balance)}</p>
              {reference && (
                <div className="mt-3">
                  <CopyValueRow label="Clinic bill no. (optional note in GCash)" value={reference} mono />
                </div>
              )}
            </div>

            {paymentInfo.isLoading ? (
              <p className="text-sm text-clinic-muted">Loading payment details…</p>
            ) : !configured ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Clinic GCash details are not configured yet. Please contact the clinic or pay at the
                front desk.
              </p>
            ) : (
              <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                <p className="text-sm font-semibold text-clinic-heading">Send payment to</p>

                <CopyValueRow label="GCash account name" value={info.gcash_account_name} />
                <CopyValueRow label="GCash mobile number" value={info.gcash_number} mono />

                {info.gcash_qr_url && (
                  <div className="space-y-2 pt-1">
                    <p className="text-caption font-medium uppercase text-clinic-muted">
                      Or scan QR code
                    </p>
                    <div className="flex justify-center">
                      <img
                        src={info.gcash_qr_url}
                        alt="Clinic GCash QR code"
                        className="h-44 w-44 rounded-lg border border-clinic-100 bg-white object-contain"
                      />
                    </div>
                    <p className="text-center text-xs text-clinic-muted">
                      QR blurry or not scanning? Use Send Money with the account name and number
                      above.
                    </p>
                  </div>
                )}

                {!info.gcash_qr_url && (
                  <p className="text-sm text-clinic-body">
                    In GCash, choose <strong>Send Money</strong> and enter the account name and number
                    above.
                  </p>
                )}

                <p className="text-caption text-clinic-muted">{info.instructions}</p>
              </div>
            )}

            <label className="label">
              Upload receipt screenshot
              <input
                type="file"
                className="input"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleProofChange}
                required
                disabled={!configured || ocr.isPending}
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="max-h-40 rounded-lg border border-clinic-100 object-contain"
              />
            )}
            {ocr.isPending && (
              <p className="text-sm text-clinic-muted">Reading reference number from receipt…</p>
            )}
            {ocrHint && !ocr.isPending && (
              <p className="rounded-lg border border-clinic-100 bg-clinic-50 px-3 py-2 text-sm text-clinic-body">
                {ocrHint}
              </p>
            )}

            <label className="label">
              Amount paid (₱)
              <input
                type="number"
                className="input"
                min="0.01"
                step="0.01"
                max={balance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                disabled={!configured}
              />
            </label>

            <label className="label">
              GCash Ref No. (from your receipt)
              <input
                type="text"
                className={`input font-mono text-lg tracking-wide ${
                  referenceError
                    ? 'border-red-400 ring-1 ring-red-300'
                    : referenceNumber
                      ? 'border-emerald-300 bg-emerald-50/60'
                      : ''
                }`}
                placeholder="e.g. 1234 567 890123"
                value={referenceNumber}
                onChange={(e) => {
                  setReferenceNumber(e.target.value);
                  if (referenceError) {
                    setReferenceError(false);
                    setError('');
                  }
                }}
                required
                disabled={!configured}
                aria-invalid={referenceError}
                autoComplete="off"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-clinic-muted">
                Copy the <strong>Ref No.</strong> on your GCash receipt screenshot. This is not the
                clinic bill number{reference ? ` (${reference})` : ''}.
              </p>
              {referenceError && (
                <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  Duplicate reference — this number cannot be used. Check your GCash receipt for the
                  correct Ref No.
                </p>
              )}
            </label>

            {billingRecord.has_pending_payment && (
              <p className="text-sm text-amber-700">
                You already have a payment proof pending review for this bill.
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <button type="button" className="btn-ghost flex-1" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary flex-1"
                disabled={
                  !configured ||
                  submit.isPending ||
                  ocr.isPending ||
                  billingRecord.has_pending_payment
                }
              >
                {submit.isPending ? 'Submitting…' : 'Submit proof'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
