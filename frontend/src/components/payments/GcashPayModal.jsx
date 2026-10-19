import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import ErrorMessage from '../common/ErrorMessage';
import { useBilling } from '../../hooks/useBilling';
import { useOcrPaymentProof, usePaymentInfo, useSubmitPayment } from '../../hooks/usePayments';
import { QUERY_KEYS } from '../../utils/constants';
import { formatPrice, parsePaymentSubmitError } from '../../utils/formatters';
import {
  decimalInputProps,
  integerInputProps,
  sanitizeDecimalInput,
  sanitizeDigits,
} from '../../utils/numericInput';
import { ButtonPending, Spinner } from '../common/LoadingSpinner';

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
  const queryClient = useQueryClient();
  const billingQuery = useBilling();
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
  const [ocrConfidence, setOcrConfidence] = useState('');
  const [ocrDetectedAmount, setOcrDetectedAmount] = useState(null);

  const liveRecord =
    open && billingRecord
      ? (billingQuery.data || []).find((b) => b.id === billingRecord.id) || billingRecord
      : billingRecord;
  const balance = liveRecord ? Number(liveRecord.balance) : 0;
  const reference = liveRecord?.payment_reference || '';
  const cannotPay = balance <= 0;

  useEffect(() => {
    if (!open || !billingRecord) return;
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
  }, [open, billingRecord, queryClient]);

  useEffect(() => {
    if (!open || !billingRecord) return;
    setAmount(String(balance > 0 ? balance : ''));
    setReferenceNumber('');
    setProofFile(null);
    setPreviewUrl('');
    setError('');
    setReferenceError(false);
    setSuccess(false);
    setOcrHint('');
    setOcrConfidence('');
    setOcrDetectedAmount(null);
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

  const confidenceHint = (level) => {
    if (level === 'high') return 'Receipt read clearly.';
    if (level === 'medium') return 'Receipt partially read — please double-check the details.';
    if (level === 'low') return 'Receipt was hard to read — verify the reference and amount.';
    return '';
  };

  const applyOcrResult = (data) => {
    if (!data) return;
    setOcrConfidence(data.confidence || '');
    setOcrDetectedAmount(data.amount != null && data.amount !== '' ? data.amount : null);
    if (data.reference_number) {
      setReferenceNumber(sanitizeDigits(data.reference_number));
      setReferenceError(false);
    } else {
      setReferenceNumber('');
    }
    if (data.amount != null && data.amount !== '') {
      const ocrAmount = Number(data.amount);
      if (Number.isFinite(ocrAmount) && ocrAmount > 0) {
        setAmount(sanitizeDecimalInput(String(Math.min(ocrAmount, balance))));
      }
    }
    if (data.reference_number) {
      const hint = confidenceHint(data.confidence);
      setOcrHint(hint ? `${hint} You can submit this for verification.` : 'Receipt read. You can submit this for verification.');
    } else {
      setOcrHint('Could not read this receipt. Enter the reference number from your GCash receipt.');
    }
  };

  const handleProofChange = async (e) => {
    const file = e.target.files?.[0] || null;
    setProofFile(file);
    setReferenceNumber('');
    setOcrHint('');
    setOcrConfidence('');
    setOcrDetectedAmount(null);
    setError('');
    setReferenceError(false);
    if (!file) return;

    try {
      const { data } = await ocr.mutateAsync(file);
      applyOcrResult(data);
    } catch (err) {
      setReferenceNumber('');
      setOcrConfidence('');
      setOcrDetectedAmount(null);
      const statusCode = err?.response?.status;
      if (statusCode === 503) {
        setOcrHint('Receipt scanning is unavailable. Enter the reference number from your GCash receipt.');
      } else {
        setOcrHint('Could not read this receipt. Enter the reference number from your GCash receipt.');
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
    if (cannotPay) {
      setError(
        'This bill no longer has a balance to pay. Refresh the page — your appointment may have been cancelled.',
      );
      return;
    }
    if (!referenceNumber.trim()) {
      setError('Upload a clearer receipt, or enter the GCash reference number.');
      return;
    }
    const formData = new FormData();
    formData.append('billing_record_id', String(liveRecord.id));
    formData.append('amount', amount);
    formData.append('reference_number', referenceNumber.trim());
    formData.append('proof_image', proofFile);
    if (ocrDetectedAmount != null && ocrDetectedAmount !== '') {
      formData.append('ocr_amount', String(ocrDetectedAmount));
    }
    if (ocrConfidence) {
      formData.append('ocr_confidence', ocrConfidence);
    }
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
    <div className="fixed inset-0 z-[70] flex items-end justify-center px-3 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:px-4 lg:items-center lg:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl max-h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom)-1.5rem)] lg:max-h-[90vh]"
      >
        <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
        <h2 className="text-xl font-bold text-clinic-heading">Pay with GCash</h2>
        <p className="mt-1 text-sm text-clinic-subtle">
          Send payment to the clinic, then upload your GCash receipt. The reference number is read
          automatically.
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
        ) : liveRecord?.has_pending_payment ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-semibold">Payment proof pending review</p>
              <p className="mt-1 text-amber-800">
                The clinic is verifying your GCash receipt. You will be notified once it is
                approved. Your slot stays on hold until staff approve or reject the proof.
              </p>
            </div>
            <div className="rounded-xl border border-clinic-100 bg-clinic-50/60 p-4">
              <p className="text-caption font-medium uppercase text-clinic-muted">Amount due</p>
              <p className="text-2xl font-bold text-clinic-heading">{formatPrice(balance)}</p>
              {reference && (
                <div className="mt-3">
                  <CopyValueRow label="Bill number" value={reference} mono />
                </div>
              )}
            </div>
            <button type="button" className="btn-primary w-full" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form id="gcash-pay-form" onSubmit={handleSubmit} className="mt-5 space-y-4">
            <ErrorMessage message={error} />

            {cannotPay && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                This bill has no remaining balance. Your appointment may have been cancelled or
                already paid. Close this dialog and refresh the page.
              </p>
            )}

            <div className="rounded-xl border border-clinic-100 bg-clinic-50/60 p-4">
              <p className="text-caption font-medium uppercase text-clinic-muted">Amount due</p>
              <p className="text-2xl font-bold text-clinic-heading">{formatPrice(balance)}</p>
              {reference && (
                <div className="mt-3">
                  <CopyValueRow label="Bill number" value={reference} mono />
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
              <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 sm:p-4">
                <p className="text-sm font-semibold text-clinic-heading">Send payment to</p>

                <CopyValueRow label="GCash account name" value={info.gcash_account_name} />
                <CopyValueRow label="GCash mobile number" value={info.gcash_number} mono />

                {info.gcash_qr_url && (
                  <div className="space-y-2 pt-1">
                    <p className="text-caption font-medium uppercase text-clinic-muted">
                      Or scan QR code
                    </p>
                    <div className="rounded-lg border border-clinic-100 bg-white p-3">
                      <img
                        src={info.gcash_qr_url}
                        alt="Clinic GCash QR code with account name and number"
                        className="mx-auto block h-auto max-h-72 w-full object-contain sm:max-h-[32rem]"
                      />
                    </div>
                    <p className="text-center text-xs text-clinic-muted">
                      If it will not scan, use Send Money with the name and number above.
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
              <div className="flex items-center gap-2 text-sm text-clinic-muted">
                <Spinner size="sm" tone="brand" label="Reading receipt" />
                Reading receipt…
              </div>
            )}
            {ocrHint && !ocr.isPending && (
              <p className="text-sm text-clinic-muted">{ocrHint}</p>
            )}
            {ocrConfidence && ocrConfidence !== 'none' && !ocr.isPending && (
              <p className="text-caption text-clinic-muted">
                Scan confidence:{' '}
                <span className="font-medium capitalize text-clinic-body">{ocrConfidence}</span>
              </p>
            )}
            {referenceError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                This GCash receipt was already used for another payment. Upload a different
                receipt with a new reference number, or pay again and screenshot that transaction.
              </p>
            )}

            <label className="label">
              Amount paid (₱)
              <input
                className="input"
                {...decimalInputProps()}
                value={amount}
                onChange={(e) => setAmount(sanitizeDecimalInput(e.target.value))}
                required
                disabled={!configured}
              />
            </label>

            <label className="label">
              Reference number
              <input
                className={`input font-mono ${referenceError ? 'border-red-400 ring-1 ring-red-300' : ''}`}
                {...integerInputProps()}
                placeholder="GCash Ref No."
                value={referenceNumber}
                onChange={(e) => {
                  setReferenceNumber(sanitizeDigits(e.target.value));
                  if (referenceError) {
                    setReferenceError(false);
                    setError('');
                  }
                }}
                disabled={!configured}
                autoComplete="off"
              />
              <p className="mt-1 text-xs text-clinic-muted">
                Filled automatically from your receipt when possible. If scanning failed, copy
                the Ref No. from your GCash receipt.
              </p>
            </label>

          </form>
        )}
        </div>
        {!success && !liveRecord?.has_pending_payment && (
          <div className="flex shrink-0 gap-2 border-t border-clinic-100 bg-white px-4 py-3 sm:px-6">
            <button type="button" className="btn-cancel min-h-11 flex-1" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              form="gcash-pay-form"
              className="btn-primary min-h-11 flex-1"
              disabled={
                !configured ||
                submit.isPending ||
                ocr.isPending ||
                !referenceNumber.trim() ||
                cannotPay
              }
            >
              {submit.isPending ? (
                <ButtonPending pending pendingLabel="Submitting…">
                  Submit proof
                </ButtonPending>
              ) : (
                'Submit proof'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
