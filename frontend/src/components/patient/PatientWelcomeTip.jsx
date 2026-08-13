import { useState } from 'react';
import { FiX } from 'react-icons/fi';
import { dismissWelcomeTip, isWelcomeTipDismissed } from '../../utils/storage';

const STEPS = [
  'Choose a service and time',
  'Pay via GCash and upload your receipt',
  'We confirm your visit after verification',
];

export default function PatientWelcomeTip({ enabled = true }) {
  const [visible, setVisible] = useState(() => !isWelcomeTipDismissed());

  if (!enabled || !visible) return null;

  const handleDismiss = () => {
    dismissWelcomeTip();
    setVisible(false);
  };

  return (
    <aside
      className="rounded-xl border border-clinic-100 bg-white px-4 py-3.5 sm:px-5"
      aria-label="Getting started"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-clinic-heading">How booking works</p>
          <ol className="mt-2 space-y-1.5">
            {STEPS.map((text, index) => (
              <li key={text} className="flex gap-2 text-sm text-clinic-body">
                <span className="font-semibold tabular-nums text-clinic-500">{index + 1}.</span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm shrink-0 p-2"
          onClick={handleDismiss}
          aria-label="Dismiss"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
