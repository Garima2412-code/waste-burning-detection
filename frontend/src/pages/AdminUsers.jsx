import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  RefreshCw,
  Pencil,
  Shield,
  X,
  Loader2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  adminCreateUser,
  adminListUsers,
  adminUpdateUser,
} from '../services/api';
import { ROLE_LABELS, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PanelSkeleton } from '../components/common/PageHeader';
import { ErrorStateBanner } from '../components/common/DataModeBanner';
import { formatDateTime } from '../utils/formatters';

const ROLE_OPTIONS = [
  { value: 'operator', label: 'Field Operator' },
  { value: 'officer', label: 'Municipal Officer' },
  { value: 'admin', label: 'Administrator' },
];

function RolePill({ role }) {
  const styles =
    role === 'admin'
      ? 'border-[#B84D43]/40 bg-[#B84D43]/10 text-[#963830]'
      : role === 'officer'
      ? 'border-[#D97745]/40 bg-[#D97745]/12 text-[#9F4E24]'
      : 'border-[#526B52]/35 bg-[#526B52]/10 text-[#344A34]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.04em] ${styles}`}
    >
      <Shield className="h-3 w-3" />
      {ROLE_LABELS[role] || role}
    </span>
  );
}

function UserFormModal({ mode, initialUser, onClose, onSaved }) {
  const { addToast } = useToast();
  const [name, setName] = useState(initialUser?.name || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [role, setRole] = useState(initialUser?.role || 'operator');
  const [isActive, setIsActive] = useState(
    initialUser ? Boolean(initialUser.is_active) : true
  );
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (mode === 'create' && password.length < 8) {
      setError('Initial password must be at least 8 characters with a letter and number.');
      return;
    }
    if (mode === 'edit' && password && password.length < 8) {
      setError('New password must be at least 8 characters with a letter and number.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        await adminCreateUser({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          is_active: isActive,
        });
        addToast({
          title: 'User created',
          message: `Provisioned ${email.trim()} as ${ROLE_LABELS[role]}.`,
          type: 'success',
        });
      } else {
        const payload = {
          name: name.trim(),
          email: email.trim(),
          role,
          is_active: isActive,
        };
        if (password.trim()) {
          payload.password = password;
        }
        await adminUpdateUser(initialUser.id, payload);
        addToast({
          title: 'User updated',
          message: `Saved changes for ${email.trim()}.`,
          type: 'success',
        });
      }
      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save user account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal backdrop"
        className="fixed inset-0 bg-[#18231F]/55"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] shadow-[0_16px_40px_rgba(24,35,31,0.2)]"
      >
        <div className="flex items-start justify-between border-b border-[#DADAD0] bg-[#18231F] px-5 py-4 text-[#F5F5EF]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D97745]">
              {mode === 'create' ? 'POST /admin/users' : `PATCH /admin/users/${initialUser?.id}`}
            </p>
            <h2 className="mt-0.5 font-serif text-[24px] leading-tight">
              {mode === 'create' ? 'Create User Account' : 'Edit User Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] border border-[#3C5047] p-1 text-[#C6CFC5] hover:border-[#D97745] hover:text-[#F5F5EF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-[2px] border border-[#B84D43]/40 bg-[#B84D43]/8 px-3 py-2 text-[12px] text-[#963830]">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Assigned Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
                Account Status
              </label>
              <select
                value={isActive ? 'active' : 'inactive'}
                onChange={(e) => setIsActive(e.target.value === 'active')}
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#5B695F]">
              {mode === 'create' ? 'Password' : 'Reset Password (optional)'}
            </label>
            <input
              type="password"
              required={mode === 'create'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'create' ? 'Min 8 chars, letter + number' : 'Leave blank to keep current'}
              className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E5DC] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3.5 py-2 text-[12px] font-medium text-[#18231F] hover:border-[#18231F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-4 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039] disabled:opacity-55"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D97745]" />}
              {mode === 'create' ? 'Create Account' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalState, setModalState] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListUsers({
        search,
        role: roleFilter,
        is_active:
          statusFilter === 'active'
            ? true
            : statusFilter === 'inactive'
            ? false
            : undefined,
      });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleActive = async (target) => {
    setTogglingId(target.id);
    try {
      const updated = await adminUpdateUser(target.id, {
        is_active: !target.is_active,
      });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      addToast({
        title: updated.is_active ? 'Account activated' : 'Account deactivated',
        message: `${updated.email} is now ${updated.is_active ? 'active' : 'inactive'}.`,
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Status update blocked',
        message: err.message,
        type: 'error',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const roleCounts = users.reduce(
    (acc, u) => {
      acc.total += 1;
      acc[u.role] = (acc[u.role] || 0) + 1;
      if (u.is_active) acc.active += 1;
      return acc;
    },
    { total: 0, active: 0, admin: 0, operator: 0, officer: 0 }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration · /admin/users"
        title="User Management &amp; Roles"
        description="Provision accounts, assign Field Operator, Municipal Officer, or Administrator privileges, and manage active account access."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadUsers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-3.5 py-2 text-[12px] font-medium text-[#18231F] hover:border-[#18231F] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#D97745]' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setModalState({ mode: 'create', user: null })}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#18231F] px-3.5 py-2 text-[12px] font-medium text-[#F5F5EF] hover:bg-[#2E4039]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#D97745]" />
              Create User
            </button>
          </div>
        }
      />

      {/* Summary strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 animate-enter">
        {[
          { label: 'Listed Accounts', value: roleCounts.total, accent: 'border-l-[#18231F]' },
          { label: 'Active Accounts', value: roleCounts.active, accent: 'border-l-[#526B52]' },
          { label: 'Operators', value: roleCounts.operator, accent: 'border-l-[#879B86]' },
          { label: 'Officers / Admins', value: roleCounts.officer + roleCounts.admin, accent: 'border-l-[#D97745]' },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-[2px] border border-[#C5C5B8] border-l-[3px] ${item.accent} bg-[#FCFCF8] px-4 py-3.5`}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5B695F]">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-[26px] font-semibold leading-none tabular-nums text-[#18231F]">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filter toolbar */}
      <section className="grid grid-cols-1 gap-3 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#879B86]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or user ID..."
            className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] py-2 pr-3 pl-9 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="admin">Administrator</option>
            <option value="operator">Field Operator</option>
            <option value="officer">Municipal Officer</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-2.5 py-2 text-[12.5px] text-[#18231F] focus:border-[#18231F] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </section>

      {error ? (
        <ErrorStateBanner error={error} onRetry={loadUsers} endpoint="GET /admin/users" />
      ) : loading && users.length === 0 ? (
        <PanelSkeleton height="h-72" />
      ) : (
        <section className="overflow-hidden rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead>
                <tr className="border-b border-[#DADAD0] bg-[#18231F] font-mono text-[10px] uppercase tracking-[0.08em] text-[#C6CFC5]">
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5DC]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center font-mono text-[12px] text-[#879B86]">
                      No user accounts match the current filters.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="transition-colors hover:bg-[#F5F5EF]">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-[#18231F]">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="rounded-[2px] border border-[#D97745]/40 bg-[#D97745]/10 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#A85326]">
                                You
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-[#5B695F]">{u.email}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <RolePill role={u.role} />
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] font-medium ${
                              u.is_active
                                ? 'border-[#526B52]/35 bg-[#526B52]/10 text-[#344A34]'
                                : 'border-[#B84D43]/40 bg-[#B84D43]/10 text-[#963830]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                u.is_active ? 'bg-[#526B52]' : 'bg-[#B84D43]'
                              }`}
                            />
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[#4E5B53]">
                          {formatDateTime(u.created_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setModalState({ mode: 'edit', user: u })}
                              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] px-2.5 py-1 font-mono text-[10.5px] text-[#18231F] hover:border-[#18231F]"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={togglingId === u.id || isSelf}
                              onClick={() => handleToggleActive(u)}
                              title={isSelf ? 'Cannot deactivate your own account' : undefined}
                              className={`inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                u.is_active
                                  ? 'border-[#B84D43]/40 bg-[#FCFCF8] text-[#963830] hover:bg-[#B84D43]/10'
                                  : 'border-[#526B52]/40 bg-[#FCFCF8] text-[#344A34] hover:bg-[#526B52]/10'
                              }`}
                            >
                              {u.is_active ? (
                                <>
                                  <UserX className="h-3 w-3" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" />
                                  Activate
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modalState && (
        <UserFormModal
          mode={modalState.mode}
          initialUser={modalState.user}
          onClose={() => setModalState(null)}
          onSaved={() => {
            setModalState(null);
            loadUsers();
          }}
        />
      )}
    </div>
  );
}
