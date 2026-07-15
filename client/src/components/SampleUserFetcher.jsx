import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function SampleUserFetcher() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUsers() {
      try {
        const data = await api('/users');
        setUsers(data.data || []);
      } catch (err) {
        setError(err.message || 'Unable to fetch users');
      } finally {
        setLoading(false);
      }
    }

    loadUsers();
  }, []);

  if (loading) {
    return <div className="rounded-lg border border-line bg-white p-4 shadow-soft">Loading sample user data...</div>;
  }

  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
      <h3 className="mb-3 font-semibold text-ink">Sample Users API</h3>
      {error ? (
        <div className="text-sm text-red-600">{error}</div>
      ) : (
        <ul className="space-y-2 text-sm text-slate-700">
          {users.length ? (
            users.map((user) => (
              <li key={user.id}>
                <strong>{user.firstname} {user.surname}</strong> — {user.username} ({user.email})
              </li>
            ))
          ) : (
            <li>No user records available yet.</li>
          )}
        </ul>
      )}
    </div>
  );
}
