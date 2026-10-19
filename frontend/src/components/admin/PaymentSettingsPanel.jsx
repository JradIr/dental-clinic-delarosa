import { useEffect, useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import {
  useDeletePaymentQr,
  usePaymentConfig,
  useUpdatePaymentConfig,
  useUploadPaymentQr,
} from '../../hooks/usePayments';
import { parseApiError } from '../../utils/formatters';
import { normalizePhMobile, PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import LoadingSpinner, { ButtonPending } from '../common/LoadingSpinner';

export default function PaymentSettingsPanel({ canManage }) {
  const config = usePaymentConfig();
  const update = useUpdatePaymentConfig();
  const uploadQr = useUploadPaymentQr();
  const deleteQr = useDeletePaymentQr();

  const [number, setNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (config.data) {
      setNumber(config.data.gcash_number || '');
      setAccountName(config.data.gcash_account_name || '');
    }
  }, [config.data]);

  const handleSave = async () => {
    setError('');
    setMessage('');
    const trimmedName = accountName.trim();
    const trimmedNumber = number.trim();
    if (!trimmedName || !trimmedNumber) {
      setError('GCash account name and mobile number are both required for patient payments.');
      return;
    }
    const phoneErr = phMobileError(trimmedNumber, { required: true });
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    try {
      await update.mutateAsync({
        gcash_number: normalizePhMobile(trimmedNumber),
        gcash_account_name: trimmedName,
      });
      setMessage('Payment settings saved.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      await uploadQr.mutateAsync(file);
      setMessage('GCash QR uploaded.');
    } catch (err) {
      setError(parseApiError(err));
    }
    e.target.value = '';
  };

  const handleRemoveQr = async () => {
    if (!window.confirm('Remove the clinic GCash QR image?')) return;
    setError('');
    try {
      await deleteQr.mutateAsync();
      setMessage('GCash QR removed.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  if (config.isLoading) {
    return <LoadingSpinner label="Loading payment settings…" className="!py-8" />;
  }

  if (config.isError) {
    const detail = String(config.error?.response?.data?.detail || '');
    const staffDenied =
      config.error?.response?.status === 403 &&
      detail.toLowerCase().includes('staff');
    const permissionDenied =
      config.error?.response?.status === 403 && !staffDenied;
    return (
      <div className="card max-w-lg space-y-3">
        <ErrorMessage
          message={
            staffDenied
              ? 'Your session is not signed in as clinic staff. Log out, then sign in again at the Admin portal (/admin).'
              : permissionDenied
                ? 'Your account cannot view payment settings. Sign in as Admin at /admin with the Administrator role, or ask an admin to assign settings.view.'
                : parseApiError(config.error)
          }
        />
      </div>
    );
  }

  return (
    <div className="card space-y-5 max-w-lg">
      <div>
        <h3 className="text-section-title">GCash payment details</h3>
        <p className="mt-1 text-sm text-clinic-subtle">
          Account name and mobile number are required — patients always see these even if the QR is
          blurry. QR is optional. Verify payments in Payment Verifications.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </div>
      )}
      <ErrorMessage message={error} />

      <label className="label">
        GCash account name <span className="text-red-600">*</span>
        <input
          className="input"
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
          placeholder="Barnabas Dental Clinic"
          disabled={!canManage}
          required
        />
      </label>

      <label className="label">
        GCash mobile number <span className="text-red-600">*</span>
        <input
          className="input font-mono"
          {...phoneInputProps()}
          value={number}
          onChange={(e) => setNumber(sanitizePhoneInput(e.target.value))}
          placeholder={PH_MOBILE_PLACEHOLDER}
          disabled={!canManage}
          required
        />
        <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
      </label>

      <div>
        <p className="label mb-2">GCash QR code image (optional)</p>
        {config.data?.gcash_qr_url ? (
          <div className="space-y-3">
            <img
              src={config.data.gcash_qr_url}
              alt="Clinic GCash QR"
              className="max-h-80 w-full max-w-sm rounded-lg border border-clinic-100 bg-white object-contain p-2"
            />
            {canManage && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={handleRemoveQr}
                disabled={deleteQr.isPending}
              >
                Remove QR
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-clinic-muted">No QR uploaded yet.</p>
        )}
        {canManage && (
          <label className="mt-3 block">
            <span className="btn-outline btn-sm inline-flex cursor-pointer">
              {uploadQr.isPending ? (
                <ButtonPending pending pendingLabel="Uploading…">Upload QR image</ButtonPending>
              ) : (
                'Upload QR image'
              )}
            </span>
            <input
              type="file"
              className="hidden"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleQrUpload}
              disabled={uploadQr.isPending}
            />
          </label>
        )}
      </div>

      {canManage && (
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={handleSave}
          disabled={update.isPending}
        >
          <ButtonPending pending={update.isPending} pendingLabel="Saving…">
            Save payment settings
          </ButtonPending>
        </button>
      )}
    </div>
  );
}
