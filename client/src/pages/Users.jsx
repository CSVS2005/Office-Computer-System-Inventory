import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../state/AuthContext.jsx';

const defaultForm = {
  surname: '',
  firstname: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  role_name: 'staff',
  status: 'active'
};

const defaultResetForm = {
  password: '',
  confirmPassword: ''
};

function accountStatus(user) {
  return user?.status || (Number(user?.is_active) === 1 ? 'Active' : 'Deactivated');
}

export default function Users() {
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [notice, setNotice] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetForm, setResetForm] = useState(defaultResetForm);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await api('/users');
      setRows(response.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Unable to load accounts.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openModal = (user = null) => {
    setEditing(user);
    setNotice({ type: '', message: '' });

    if (user) {
      setForm({
        ...defaultForm,
        ...user,
        password: '',
        status: Number(user.is_active) === 1 ? 'active' : 'inactive'
      });
    } else {
      setForm(defaultForm);
    }

    setModalOpen(true);
  };

  const saveUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    setNotice({ type: '', message: '' });

    const payload = {
      full_name: [form.surname, form.firstname].filter(Boolean).join(' ').trim(),
      username: form.username,
      email: form.email || '',
      role_name: form.role_name,
      is_active: form.status === 'active' ? 1 : 0
    };

    if (!editing) {
      if (!form.password) {
        setNotice({ type: 'error', message: 'Enter password.' });
        setLoading(false);
        return;
      }

      if (form.password.length < 6) {
        setNotice({ type: 'error', message: 'Password must be at least 6 characters.' });
        setLoading(false);
        return;
      }

      if (form.password !== form.confirmPassword) {
        setNotice({ type: 'error', message: 'Passwords do not match.' });
        setLoading(false);
        return;
      }

      payload.password = form.password;
    }

    try {
      await api(editing ? `/users/${editing.id}` : '/users', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });

      setModalOpen(false);
      await loadUsers();
      setNotice({ type: 'success', message: editing ? 'Account updated successfully.' : 'Account created successfully.' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Unable to save account.' });
    } finally {
      setLoading(false);
    }
  };

  const openResetPassword = (user) => {
    setNotice({ type: '', message: '' });
    setResetTarget(user);
    setResetForm(defaultResetForm);
  };

  const resetPassword = async (e) => {
    e.preventDefault();

    if (!resetTarget) return;

    const password = resetForm.password.trim();
    const confirmPassword = resetForm.confirmPassword.trim();

    if (!password) {
      setNotice({ type: 'error', message: 'Enter new password.' });
      return;
    }

    if (password.length < 6) {
      setNotice({ type: 'error', message: 'Password must be at least 6 characters.' });
      return;
    }

    if (password !== confirmPassword) {
      setNotice({ type: 'error', message: 'Passwords do not match.' });
      return;
    }

    setNotice({ type: '', message: `Resetting password for ${resetTarget.username}...` });

    setLoading(true);
    try {
      await api(`/users/${resetTarget.id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ password })
      });
      setResetTarget(null);
      setResetForm(defaultResetForm);
      setNotice({ type: 'success', message: `Password updated successfully for ${resetTarget.username}.` });
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Unable to reset password.' });
    } finally {
      setLoading(false);
    }
  };

  const requestAction = (user, action) => {
    setNotice({ type: '', message: '' });
    setConfirmAction({ user, action });
  };

  const confirmActionHandler = async () => {
    if (!confirmAction?.user) return;
    setLoading(true);
    const userId = Number(confirmAction.user?.id ?? confirmAction.user?.user_id);

    if (!userId || Number.isNaN(userId)) {
      setNotice({ type: 'error', message: 'Unable to update account: invalid user ID.' });
      setLoading(false);
      return;
    }

    try {
      if (confirmAction.action === 'deactivate' || confirmAction.action === 'activate') {
        const response = await api(`/users/${userId}/toggle-status`, { method: 'PATCH' });
        if (response.data) {
          setRows((prevRows) => prevRows.map((row) => (Number(row.id) === userId ? { ...row, ...response.data } : row)));
        }
        setNotice({ type: 'success', message: response.message || `Account ${confirmAction.action}d successfully.` });
      } else {
        const path = `/users/${userId}`;
        const response = await api(path, { method: 'DELETE' });
        setRows((prevRows) => prevRows.filter((row) => Number(row.id) !== userId));
        setNotice({ type: 'success', message: response.message || 'Account deleted successfully.' });
      }
      setConfirmAction(null);
      await loadUsers();
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Unable to complete this action.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Agent Accounts"
        description="Create and manage Staff accounts under your administration."
        actions={isAdmin ? (
          <button
            className="btn-primary"
            onClick={() => openModal()}
          >
            <Plus size={16} />
            Create Agent
          </button>
        ) : null}
      />

      {notice.message ? <div className={`mb-4 rounded-md px-3 py-2 text-sm font-semibold ${notice.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{notice.message}</div> : null}
      {loading ? <div className="mb-4 text-sm text-slate-500">Working...</div> : null}

      <Table
        rows={rows}
        columns={[
          {
            key: 'fullname',
            label: 'Full Name',
            render: (row) =>
              `${row.firstname} ${row.surname}`
          },
          {
            key: 'username',
            label: 'Username'
          },
          {
            key: 'email',
            label: 'Email'
          },
          {
            key: 'role_name',
            label: 'Role'
          },
          {
            key: 'is_active',
            label: 'Status',
            render: (row) => <StatusBadge status={accountStatus(row)} />
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => {
              const isActive = accountStatus(row) === 'Active';
              return isAdmin ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn-secondary"
                    onClick={() => openModal(row)}
                  >
                    Edit
                  </button>

                  <button
                    className="btn-secondary"
                    onClick={() => openResetPassword(row)}
                    disabled={loading}
                  >
                    Reset Password
                  </button>

                  {!isActive && (
                    <button
                      className="btn-success"
                      onClick={() => requestAction(row, 'activate')}
                    >
                      Activate
                    </button>
                  )}

                  <button
                    className="btn-danger"
                    onClick={() => requestAction(row, 'delete')}
                  >
                    Delete
                  </button>
                </div>
              ) : <span className="text-slate-500">Admin only</span>;
            }
          }
        ]}
      />

      {modalOpen && (
        <Modal
          title={
            editing
              ? 'Edit Agent Account'
              : 'Create Agent Account'
          }
          onClose={() => setModalOpen(false)}
          width="max-w-xl"
        >
          <form
            className="grid gap-4"
            onSubmit={saveUser}
          >
            <div>
              <label>Surname</label>
              <input
                required
                value={form.surname}
                onChange={(e) =>
                  setForm({
                    ...form,
                    surname: e.target.value
                  })
                }
              />
            </div>

            <div>
              <label>First Name</label>
              <input
                required
                value={form.firstname}
                onChange={(e) =>
                  setForm({
                    ...form,
                    firstname: e.target.value
                  })
                }
              />
            </div>

            <div>
              <label>Username</label>
              <input
                required
                value={form.username}
                onChange={(e) =>
                  setForm({
                    ...form,
                    username: e.target.value
                  })
                }
              />
            </div>

            <div>
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm({
                    ...form,
                    email: e.target.value
                  })
                }
              />
            </div>

            {!editing && (
              <>
                <div>
                  <label>Enter Password</label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={form.password}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        password: e.target.value
                      })
                    }
                  />
                </div>

                <div>
                  <label>Confirm Password</label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={form.confirmPassword}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        confirmPassword: e.target.value
                      })
                    }
                  />
                </div>
              </>
            )}

            <div>
              <label>Role</label>
              <input value="Staff" readOnly />
            </div>

            <div>
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value
                  })
                }
              >
                <option value="active">
                  Active
                </option>

                <option value="inactive">
                  Deactivated
                </option>
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
              >
                {editing
                  ? 'Update Account'
                  : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirmAction && (
        <Modal
          title={
            confirmAction.action === 'activate'
              ? 'Activate Account'
              : confirmAction.action === 'deactivate'
                ? 'Deactivate Account'
                : 'Delete Account'
          }
          onClose={() => setConfirmAction(null)}
          width="max-w-md"
        >
          <div className="space-y-4">
            <div className="text-sm text-slate-600">
              {confirmAction.action === 'activate'
                ? 'Activate this account?'
                : confirmAction.action === 'deactivate'
                  ? 'Are you sure you want to deactivate this account?'
                  : `Delete ${confirmAction.user.username}? This action cannot be undone.`}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setConfirmAction(null)}>Cancel</button>
              <button
                type="button"
                className={confirmAction.action === 'activate' ? 'btn-success' : 'btn-danger'}
                onClick={confirmActionHandler}
                disabled={loading}
              >
                {loading ? 'Working...' : confirmAction.action === 'activate' ? 'Activate' : confirmAction.action === 'deactivate' ? 'Deactivate' : 'Delete'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {resetTarget && (
        <Modal title="Enter New Password" onClose={() => setResetTarget(null)} width="max-w-md">
          <form className="space-y-4" onSubmit={resetPassword}>
            <div className="text-sm text-slate-600">
              Update password for <span className="font-semibold text-ink">{resetTarget.username}</span>.
            </div>

            <div>
              <label>New Password</label>
              <input
                autoFocus
                type="password"
                minLength={6}
                required
                value={resetForm.password}
                onChange={(e) =>
                  setResetForm({
                    ...resetForm,
                    password: e.target.value
                  })
                }
                placeholder="Enter new password"
              />
            </div>

            <div>
              <label>Confirm Password</label>
              <input
                type="password"
                minLength={6}
                required
                value={resetForm.confirmPassword}
                onChange={(e) =>
                  setResetForm({
                    ...resetForm,
                    confirmPassword: e.target.value
                  })
                }
                placeholder="Confirm new password"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setResetTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
