import { Camera, Save, UserCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../state/AuthContext.jsx';

const emptyForm = {
  first_name: '',
  last_name: '',
  email: '',
  username: ''
};

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      first_name: user.first_name || user.firstname || '',
      last_name: user.last_name || user.surname || '',
      email: user.email || '',
      username: user.username || ''
    });
    setPreview(user.profile_picture_url || '');
  }, [user]);

  const fullName = useMemo(
    () => [form.first_name, form.last_name].filter(Boolean).join(' ').trim() || user?.full_name || 'User Profile',
    [form.first_name, form.last_name, user?.full_name]
  );

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function selectImage(event) {
    const selected = event.target.files?.[0];
    setError('');
    setMessage('');

    if (!selected) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(selected.type)) {
      setError('Use a JPG, PNG, or WEBP image.');
      event.target.value = '';
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setError('Profile picture must be 2MB or smaller.');
      event.target.value = '';
      return;
    }

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const payload = new FormData();
      payload.append('first_name', form.first_name);
      payload.append('last_name', form.last_name);
      payload.append('email', form.email);
      payload.append('username', form.username);
      if (file) payload.append('profile_picture', file);

      const response = await api('/profile', {
        method: 'PUT',
        body: payload
      });
      const nextUser = response.user || response.data;
      updateUser(nextUser);
      setFile(null);
      setPreview(nextUser.profile_picture_url || '');
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Profile" description="View and update your account information." />

      <form onSubmit={saveProfile} className="max-w-3xl space-y-6">
        <section className="rounded-md border border-line bg-white p-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-full border border-line bg-slate-100">
              {preview ? (
                <img src={preview} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-500">
                  <UserCircle size={56} />
                </div>
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-ink">{fullName}</h3>
              <p className="text-sm capitalize text-slate-500">{user?.role_name}</p>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm font-semibold normal-case text-ink hover:bg-slate-50">
                <Camera size={16} />
                Upload picture
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={selectImage} />
              </label>
              <p className="mt-2 text-xs text-slate-500">JPG, PNG, or WEBP. Maximum 2MB.</p>
            </div>
          </div>
        </section>

        <section className="rounded-md border border-line bg-white p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="first_name">First name</label>
              <input id="first_name" name="first_name" value={form.first_name} onChange={updateField} required />
            </div>
            <div>
              <label htmlFor="last_name">Last name</label>
              <input id="last_name" name="last_name" value={form.last_name} onChange={updateField} required />
            </div>
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" value={form.email} onChange={updateField} required />
            </div>
            <div>
              <label htmlFor="username">Username</label>
              <input id="username" name="username" value={form.username} onChange={updateField} />
            </div>
          </div>

          {error && <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          {message && <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</div>}

          <div className="mt-5 flex justify-end">
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
