import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import ErrorMessage from '../../components/common/ErrorMessage';
import Toast from '../../components/common/Toast';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import {
  useAssignPermission,
  usePermissions,
  useRemovePermission,
  useRestoreRolePermissions,
  useRole,
  useRolePermissions,
} from '../../hooks/useRoles';
import { QUERY_KEYS, ROLES } from '../../utils/constants';
import { parseApiError } from '../../utils/formatters';

const LOCKED_ADMIN_PERMISSION = 'permissions.view';

function isLockedAdminPermission(role, permission) {
  return role?.slug === ROLES.ADMIN && permission?.codename === LOCKED_ADMIN_PERMISSION;
}

function rowRoleId(row) {
  if (row?.role && typeof row.role === 'object') return row.role.id;
  return row?.role;
}

function rowsForRole(rows, roleId) {
  return (rows || []).filter((row) => String(rowRoleId(row)) === String(roleId));
}

export default function RolePermissionsPage() {
  const { id } = useParams();
  const { path } = useStaffPaths();
  const queryClient = useQueryClient();
  const roleQuery = useRole(id);
  const permissionsQuery = usePermissions();
  const rolePermissionsQuery = useRolePermissions({ role: id });
  const listKey = QUERY_KEYS.rolePermissions({ role: id });

  const [toast, setToast] = useState(null);
  const assignMutation = useAssignPermission();
  const removeMutation = useRemovePermission();
  const restoreMutation = useRestoreRolePermissions();

  const role = roleQuery.data;
  const allPermissions = permissionsQuery.data || [];
  const rolePermissions = rowsForRole(rolePermissionsQuery.data, id);

  const assignedIds = new Set(
    rolePermissions.map((rp) => String(rp.permission?.id ?? rp.permission_id)),
  );
  const available = allPermissions.filter((p) => !assignedIds.has(String(p.id)));

  const grouped = allPermissions.reduce((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {});

  const isLoading = roleQuery.isLoading || permissionsQuery.isLoading || rolePermissionsQuery.isLoading;
  const isError = roleQuery.isError || permissionsQuery.isError || rolePermissionsQuery.isError;
  const error = roleQuery.error || permissionsQuery.error || rolePermissionsQuery.error;

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleRetry = () => {
    roleQuery.refetch();
    permissionsQuery.refetch();
    rolePermissionsQuery.refetch();
  };

  const refreshPermissionLists = () => Promise.all([
    rolePermissionsQuery.refetch(),
    permissionsQuery.refetch(),
  ]);

  const handleAssign = async (permissionId) => {
    const permission = allPermissions.find((item) => String(item.id) === String(permissionId));
    const previous = queryClient.getQueryData(listKey);
    queryClient.setQueryData(listKey, (current) => [
      ...rowsForRole(current, id),
      {
        id: `pending-${permissionId}`,
        role: Number(id),
        permission,
      },
    ]);
    try {
      await assignMutation.mutateAsync({ role: Number(id), permission_id: permissionId });
      await refreshPermissionLists();
    } catch {
      queryClient.setQueryData(listKey, previous);
    }
  };

  const handleRemove = async (rpId) => {
    const previous = queryClient.getQueryData(listKey);
    queryClient.setQueryData(listKey, (current) =>
      rowsForRole(current, id).filter((row) => row.id !== rpId),
    );
    try {
      await removeMutation.mutateAsync(rpId);
      await refreshPermissionLists();
    } catch {
      queryClient.setQueryData(listKey, previous);
    }
  };

  const handleRestore = async () => {
    if (!role || restoreMutation.isPending) return;
    const confirmed = window.confirm(
      `Restore ${role.name} permissions to the original defaults? This replaces the current assignments for this role only.`,
    );
    if (!confirmed) return;
    try {
      await restoreMutation.mutateAsync(Number(id));
      await refreshPermissionLists();
      setToast({
        variant: 'success',
        title: 'Defaults restored',
        message: `${role.name} permissions were reset to the original defaults.`,
      });
    } catch {
      // Shown through mutationError.
    }
  };

  const mutationError = assignMutation.error || removeMutation.error || restoreMutation.error;

  return (
    <div>
      {toast && createPortal(
        <Toast
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onDismiss={() => setToast(null)}
          position="center"
        />,
        document.body,
      )}
      <PageHeader
        title={role ? `${role.name} — Permissions` : 'Role permissions'}
        subtitle={role?.description}
        actions={<Link to={path('/roles')} className="btn-ghost">← Back to roles</Link>}
      />

      <QueryState
        isLoading={isLoading}
        isError={isError}
        error={error}
        onRetry={handleRetry}
        isEmpty={!role && !isLoading}
        emptyTitle="Role not found."
      >
        {role && (
          <>
            <ErrorMessage message={mutationError ? parseApiError(mutationError) : ''} />

            <div className="mb-4 flex justify-end">
              <button
                type="button"
                className="btn-outline"
                onClick={handleRestore}
                disabled={restoreMutation.isPending}
              >
                {restoreMutation.isPending ? 'Restoring…' : 'Restore defaults'}
              </button>
            </div>

            <section className="card mb-6">
              <h3 className="mb-4 font-semibold text-clinic-heading">Assigned permissions ({rolePermissions.length})</h3>
              {rolePermissions.length === 0 ? (
                <p className="text-sm text-clinic-subtle">No permissions assigned.</p>
              ) : (
                <ul className="space-y-2">
                  {rolePermissions.map((rp) => (
                    <li
                      key={rp.id}
                      className="flex flex-col gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0 break-words">
                        {rp.permission?.codename || rp.permission?.name}
                      </span>
                      {isLockedAdminPermission(role, rp.permission) ? (
                        <span className="shrink-0 text-xs text-clinic-subtle">Required for Admin</span>
                      ) : (
                        <button
                          type="button"
                          className="btn-ghost btn-sm shrink-0 self-start text-red-600 sm:self-auto"
                          onClick={() => handleRemove(rp.id)}
                          disabled={removeMutation.isPending}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <h3 className="mb-4 font-semibold text-clinic-heading">Add permission</h3>
              {available.length === 0 ? (
                <p className="text-sm text-clinic-subtle">All permissions are already assigned.</p>
              ) : (
                Object.entries(grouped).map(([module, perms]) => {
                  const open = perms.filter((p) => !assignedIds.has(String(p.id)));
                  if (open.length === 0) return null;
                  return (
                  <div key={module} className="mb-4">
                    <h4 className="mb-2 text-sm font-medium uppercase text-clinic-subtle">{module}</h4>
                    <ul className="space-y-1">
                      {open.map((p) => (
                        <li
                          key={p.id}
                          className="flex flex-col gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="min-w-0 break-words">
                            {p.codename} — {p.name}
                          </span>
                          <button
                            type="button"
                            className="btn-outline btn-sm shrink-0 self-start sm:self-auto"
                            onClick={() => handleAssign(p.id)}
                            disabled={assignMutation.isPending}
                          >
                            Assign
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  );
                })
              )}
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
