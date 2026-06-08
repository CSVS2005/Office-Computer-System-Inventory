import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';

const defaultForm = {
  surname: '',
  firstname: '',
  username: '',
  email: '',
  password: '',
  role_name: 'staff',
  status: 'active'
};

export default function Users() {
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);

  const loadUsers = async () => {
    const response = await api('/users');
    setRows(response.data || []);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openModal = (user = null) => {
    setEditing(user);

    if (user) {
      setForm({
        ...defaultForm,
        ...user,
        password: ''
      });
    } else {
      setForm(defaultForm);
    }

    setModalOpen(true);
  };

  const saveUser = async (e) => {
    e.preventDefault();

    const payload = {
      surname: form.surname,
      firstname: form.firstname,
      username: form.username,
      email: form.email || null,
      role_name: form.role_name,
      status: form.status
    };

    if (!editing) {
      payload.password = form.password;
    }

    await api(
      editing ? `/users/${editing.id}` : '/users',
      {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      }
    );

    setModalOpen(false);
    loadUsers();
  };

  const resetPassword = async (user) => {
    const password = prompt(`Enter new password for ${user.username}`);

    if (!password) return;

    await api(`/users/${user.id}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify({ password })
    });

    alert('Password updated successfully.');
  };

  const deactivateUser = async (user) => {
    if (!confirm(`Deactivate ${user.username}?`)) return;

    await api(`/users/${user.id}`, {
      method: 'DELETE'
    });

    loadUsers();
  };

  return (
    <>
      <PageHeader
        title="Agent Accounts"
        description="Create and manage Personnel and Staff accounts under your administration."
        actions={
          <button
            className="btn-primary"
            onClick={() => openModal()}
          >
            <Plus size={16} />
            Create Agent
          </button>
        }
      />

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
            key: 'status',
            label: 'Status'
          },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn-secondary"
                  onClick={() => openModal(row)}
                >
                  Edit
                </button>

                <button
                  className="btn-secondary"
                  onClick={() => resetPassword(row)}
                >
                  Reset Password
                </button>

                <button
                  className="btn-danger"
                  onClick={() => deactivateUser(row)}
                >
                  Deactivate
                </button>
              </div>
            )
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
              <div>
                <label>Temporary Password</label>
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
            )}

            <div>
              <label>Role</label>
              <select
                value={form.role_name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role_name: e.target.value
                  })
                }
              >
                <option value="staff">
                  Staff
                </option>

                <option value="personnel">
                  Personnel
                </option>
              </select>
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
                  Inactive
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
              >
                {editing
                  ? 'Update Account'
                  : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}