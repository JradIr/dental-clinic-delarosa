import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiX } from 'react-icons/fi';
import { dismissWelcomeTip, isWelcomeTipDismissed } from '../../utils/storage';

const STEPS = [
  { n: 1, text: 'Book a service and pick a time slot' },
  { n: 2, text: 'Pay via GCash and upload your receipt' },
  { n: 3, text: 'We verify payment — your visit is confirmed' },
];

export default function PatientWelcomeTip() {
  const [visible, setVisible] = useState(() => !isWelcomeTipDismissed());

  if (!visible) return null;

  const handleDismiss = () => {
    dismissWelcomeTip();
    setVisible(false);
  };

  return (
    <aside
      className="rounded-xl border border-clinic-200 bg-white px-4 py-4 shadow-sm sm:px-5"
      aria-label="Getting started"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-clinic-500">
            New here?
          </p>
          <h2 className="mt-1 text-base font-semibold text-clinic-heading sm:text-lg">
            How online booking works
          </h2>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm shrink-0 p-2"
          onClick={handleDismiss}
          aria-label="Dismiss getting started tip"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>

      <ol className="mt-3 space-y-2">
        {STEPS.map(({ n, text }) => (
          <li key={n} className="flex items-start gap-2.5 text-sm text-clinic-body">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-clinic-500 text-xs font-bold text-white">
              {n}
            </span>
            <span className="pt-0.5 leading-snug">{text}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/patient/book" className="btn-primary btn-sm min-h-10">
          Book appointment
        </Link>
        <button type="button" className="btn-ghost btn-sm min-h-10" onClick={handleDismiss}>
          Got it
        </button>
      </div>
    </aside>
  );
}
