import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AlertBanner from '../../components/common/AlertBanner';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import UserTable from '../../components/users/UserTable';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { useDeleteUser, useUsers } from '../../hooks/useUsers';
import { parseApiError } from '../../utils/formatters';
import { parsePaginated } from '../../utils/pagination';
import { canManageStaffAccount } from '../../utils/staffAccounts';

export default function UserListPage() {
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const { user: actor } = useAuth();
  const { can } = usePermission();
  const { path } = useStaffPaths();
  const users = useUsers({ page });
  const deleteMutation = useDeleteUser();
  const { results, totalPages } = parsePaginated(users.data);

  const handleDeactivate = async (user) => {
    const label = user.full_name || user.email;
    if (!window.confirm(`Deactivate ${label}? They will no longer be able to log in.`)) return;
    setError('');
    setMessage('');
    try {
      await deleteMutation.mutateAsync(user.id);
      setMessage(`${label} has been deactivated.`);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        subtitle="Create, view, and deactivate dentist and receptionist accounts"
        actions={
          can('users.create') || can('patients.create') ? (
            <div className="flex flex-wrap gap-2">
              {can('patients.create') ? (
                <Link to={path('/patients?register=1')} className="btn-outline">
                  + Register patient
                </Link>
              ) : null}
              {can('users.create') ? (
                <>
                  <Link to={path('/users/create-staff?role=dentist')} className="btn-outline">
                    + Create Dentist
                  </Link>
                  <Link to={path('/users/create-staff?role=receptionist')} className="btn-primary">
                    + Create Receptionist
                  </Link>
                </>
              ) : null}
            </div>
          ) : null
        }
      />
      <AlertBanner message={message} onDismiss={() => setMessage('')} />
      <ErrorMessage message={error} />
      <QueryState
        isLoading={users.isLoading}
        isError={users.isError}
        error={users.error}
        onRetry={() => users.refetch()}
      >
        <UserTable
          users={results}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          canDeactivate={(user) => can('users.delete') && user.is_active && canManageStaffAccount(actor, user)}
          onDeactivate={handleDeactivate}
          deactivatingId={deleteMutation.isPending ? deleteMutation.variables : null}
        />
      </QueryState>
    </div>
  );
}
