import { Link } from 'react-router-dom';

const VARIANTS = {
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
  info: 'border-clinic-200 bg-clinic-50/80 text-clinic-body',
};

export default function PatientNotice({
  variant = 'info',
  title,
  message,
  action,
  className = '',
}) {
  if (!message && !title) return null;

  return (
    <aside
      className={`rounded-xl border px-4 py-3.5 sm:px-5 ${VARIANTS[variant] || VARIANTS.info} ${className}`}
    >
      {title && (
        <p className="text-sm font-semibold text-clinic-heading">{title}</p>
      )}
      {message && (
        <p className={`text-sm leading-relaxed ${title ? 'mt-1' : ''}`}>{message}</p>
      )}
      {action && (
        <Link to={action.to} className="mt-2 inline-block text-sm font-medium text-clinic-600 hover:text-clinic-800">
          {action.label} →
        </Link>
      )}
    </aside>
  );
}
