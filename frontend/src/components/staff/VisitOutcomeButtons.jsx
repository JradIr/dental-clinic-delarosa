export default function VisitOutcomeButtons({
  onComplete,
  onNoShow,
  noShowFee = '300',
  disabled,
  compact = false,
  showComplete = true,
  showNoShow = true,
  lockedHint = '',
}) {
  const btnClass = compact ? 'btn-sm' : '';

  if (!showComplete && !showNoShow) return null;

  const handleNoShow = () => {
    const msg = `Mark this patient as no-show? A fee of ₱${noShowFee} may be added to their billing per clinic policy.`;
    if (window.confirm(msg)) onNoShow();
  };

  return (
    <div className="space-y-1.5">
      <p className="text-caption font-semibold uppercase tracking-wide text-clinic-muted">
        Close visit
      </p>
      <div className={`flex gap-2 ${compact ? 'flex-wrap' : 'flex-col sm:flex-row'}`}>
        {showComplete && (
          <button
            type="button"
            className={`btn-primary flex-1 ${btnClass}`}
            onClick={onComplete}
            disabled={disabled}
          >
            Complete visit
          </button>
        )}
        {showNoShow && (
          <button
            type="button"
            className={`btn-outline flex-1 border-red-300 text-red-700 hover:bg-red-50 ${btnClass}`}
            onClick={handleNoShow}
            disabled={disabled}
          >
            No show
          </button>
        )}
      </div>
      {lockedHint ? (
        <p className="text-xs text-clinic-subtle">{lockedHint}</p>
      ) : null}
    </div>
  );
}
