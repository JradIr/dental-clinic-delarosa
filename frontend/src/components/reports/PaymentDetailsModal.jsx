import { useEffect, useState } from 'react';
import QueryState from '../common/QueryState';
import { usePaymentDetails } from '../../hooks/useReports';
import { formatDate, formatPrice } from '../../utils/formatters';

const TABS = [
  { id: 'cash', label: 'Cash' },
  { id: 'gcash', label: 'GCash' },
  { id: 'other', label: 'Other' },
];

function PaymentTable({ rows, showVerification }) {
  if (!rows.length) {
    return (
      <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-clinic-subtle">
        No payments recorded for this source in the selected period.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-clinic-subtle">
            <th className="px-3 py-2 font-medium">Date</th>
            <th className="px-3 py-2 font-medium">Patient</th>
            <th className="px-3 py-2 font-medium">Amount</th>
            <th className="px-3 py-2 font-medium">Description</th>
            {showVerification && (
              <>
                <th className="px-3 py-2 font-medium">Reference</th>
                <th className="px-3 py-2 font-medium">Verified by</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-slate-100 last:border-0">
              <td className="px-3 py-2.5 whitespace-nowrap text-clinic-body">
                {formatDate(row.date)}
              </td>
              <td className="px-3 py-2.5">
                <p className="font-medium text-clinic-heading">{row.patient_name}</p>
                <p className="text-xs text-clinic-subtle">{row.patient_email}</p>
              </td>
              <td className="px-3 py-2.5 font-semibold text-clinic-heading">
                {formatPrice(row.amount)}
              </td>
              <td className="px-3 py-2.5 text-clinic-body">{row.description || '—'}</td>
              {showVerification && (
                <>
                  <td className="px-3 py-2.5 font-mono text-xs text-clinic-body">
                    {row.reference_number || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-clinic-body">
                    {row.reviewed_by || '—'}
                    {row.reviewed_at && (
                      <span className="mt-0.5 block text-xs text-clinic-subtle">
                        {formatDate(row.reviewed_at)}
                      </span>
                    )}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PaymentDetailsModal({ open, onClose, period, fromDate, toDate }) {
  const [activeTab, setActiveTab] = useState('cash');
  const details = usePaymentDetails({ period, from: fromDate, to: toDate }, open);

  useEffect(() => {
    if (!open) return;
    setActiveTab('cash');
  }, [open, period, fromDate, toDate]);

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

  if (!open) return null;

  const data = details.data;
  const rows = data?.[activeTab] || [];
  const tabCount = data?.[activeTab]?.length ?? 0;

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
        aria-labelledby="payment-details-title"
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 id="payment-details-title" className="text-xl font-bold text-clinic-heading">
            Payment details
          </h2>
          {data && (
            <p className="mt-1 text-sm text-clinic-subtle">
              {formatDate(data.from)} — {formatDate(data.to)}
            </p>
          )}
        </div>

        <div className="flex gap-2 border-b border-slate-200 px-6 pt-4">
          {TABS.map((tab) => {
            const count = data?.[tab.id]?.length ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                className={`rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'border border-b-0 border-slate-200 bg-white text-clinic-600'
                    : 'text-clinic-body hover:text-clinic-heading'
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                {data && (
                  <span className="ml-1.5 text-xs text-clinic-subtle">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <QueryState
            isLoading={details.isLoading}
            isError={details.isError}
            error={details.error}
            onRetry={() => details.refetch()}
          >
            <PaymentTable rows={rows} showVerification={activeTab === 'gcash'} />
          </QueryState>
        </div>

        <div className="border-t border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-clinic-subtle">
              {tabCount} {activeTab} payment{tabCount === 1 ? '' : 's'} in this period
            </p>
            <button type="button" className="btn-primary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
