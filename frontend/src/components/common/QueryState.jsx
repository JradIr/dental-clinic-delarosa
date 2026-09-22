import LoadingSpinner, { Spinner } from './LoadingSpinner';
import ErrorMessage from './ErrorMessage';
import EmptyState from './EmptyState';
import { parseApiError } from '../../utils/formatters';

export default function QueryState({
  isLoading,
  isFetching = false,
  isError,
  error,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
  skeleton,
  onRetry,
}) {
  if (isLoading) return skeleton || <LoadingSpinner />;

  if (isError) {
    return (
      <div className="space-y-3">
        <ErrorMessage message={parseApiError(error) || 'Something went wrong.'} />
        {onRetry && (
          <button type="button" className="btn-outline btn-sm" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
    );
  }

  const refreshing = Boolean(isFetching) && !isLoading;

  return (
    <div className="relative">
      {refreshing ? (
        <div
          className="pointer-events-none absolute right-2 top-2 z-10 flex items-center gap-2 rounded-full bg-clinic-50/95 px-2.5 py-1 shadow-sm ring-1 ring-clinic-100 backdrop-blur-sm"
          aria-live="polite"
        >
          <Spinner size="xs" tone="brand" label="Updating" />
          <span className="text-xs font-medium text-clinic-600">Updating…</span>
        </div>
      ) : null}
      {children}
    </div>
  );
}
