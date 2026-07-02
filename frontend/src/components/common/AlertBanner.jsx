import { FiCheckCircle, FiInfo, FiX } from 'react-icons/fi';

const VARIANTS = {
  success: 'alert-banner--success',
  info: 'alert-banner--info',
  warning: 'alert-banner--warning',
};

const ICONS = {
  success: FiCheckCircle,
  info: FiInfo,
  warning: FiInfo,
};

export default function AlertBanner({ message, variant = 'success', onDismiss }) {
  if (!message) return null;
  const Icon = ICONS[variant] || FiInfo;

  return (
    <div
      className={`alert-banner ${VARIANTS[variant] || VARIANTS.info}`}
      role="status"
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
          aria-label="Dismiss"
        >
          <FiX className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
