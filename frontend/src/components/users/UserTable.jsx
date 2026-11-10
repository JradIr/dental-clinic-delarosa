import { useNavigate } from 'react-router-dom';
import DataTable from '../common/DataTable';
import Pagination from '../common/Pagination';
import { UserListMobileCard } from '../staff/ListMobileCards';
import { useStaffPaths } from '../../hooks/useStaffPaths';

export default function UserTable({
  users,
  page,
  totalPages,
  onPageChange,
  canDeactivate,
  onDeactivate,
  deactivatingId,
}) {
  const { path } = useStaffPaths();
  const navigate = useNavigate();
  const openUser = (row) => navigate(path(`/users/${row.id}`));

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (row) => (
        <span className="font-medium text-clinic-heading">
          {row.full_name || `${row.first_name} ${row.last_name}`}
        </span>
      ),
    },
    { key: 'email', label: 'Email' },
    {
      key: 'roles',
      label: 'Roles',
      render: (row) => row.role_slugs?.join(', ') || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className={`badge ${row.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        canDeactivate?.(row) ? (
          <button
            type="button"
            className="btn-danger btn-sm"
            onClick={(event) => {
              event.stopPropagation();
              onDeactivate(row);
            }}
            disabled={deactivatingId === row.id}
          >
            {deactivatingId === row.id ? 'Deactivating…' : 'Deactivate'}
          </button>
        ) : null
      ),
    },
  ];

  return (
    <div>
      <DataTable
        columns={columns}
        rows={users}
        emptyMessage="No users found."
        onRowClick={openUser}
        renderMobileCard={(row) => (
          <UserListMobileCard
            user={row}
            onOpen={openUser}
            canDeactivate={canDeactivate?.(row)}
            deactivating={deactivatingId === row.id}
            onDeactivate={() => onDeactivate(row)}
          />
        )}
      />
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </div>
  );
}
