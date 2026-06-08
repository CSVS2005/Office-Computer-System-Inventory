import { Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext.jsx';
import { api } from '../lib/api.js';

export default function ForgotPassword() {
  const { user } = useAuth();
  const [step, setStep] = useState('request');
  const [form, setForm] = useState({ email: '', code: '', password: '', confirmPassword: '' });
  const [message, setMessage] = useState('');
  const [debugCode, setDebugCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function sendCode(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!form.email.trim()) {
      setError('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('Please enter a valid email address');
      return;
    }
    setLoading(true);
    try {
      const data = await api('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: form.email })
      });
      setMessage(data.message);
      setDebugCode(data.debugCode || '');
      setStep('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!form.code.trim()) {
      setError('Verification code is required');
      return;
    }
    if (!form.password) {
      setError('New password is required');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const data = await api('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: form.email, code: form.code, password: form.password })
      });
      setMessage(data.message);
      setError('');
      setStep('done');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <form onSubmit={step === 'request' ? sendCode : resetPassword} className="w-full max-w-md rounded-lg border border-line bg-white p-6 shadow-soft">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-md bg-brand/10 p-3 text-brand">
            <Mail size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">Forgot Password</h1>
            <p className="text-sm text-slate-500">Enter your email to receive a password reset code.</p>
          </div>
        </div>

        {message && (
          <div className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}
        {debugCode && (
          <div className="mb-4 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
            Demo code: <span className="font-semibold">{debugCode}</span>
          </div>
        )}

        {step === 'request' && (
          <div className="space-y-4">
            <div>
              <label>Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="your.email@example.com"
              />
            </div>
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'Sending code...' : 'Send reset code'}
            </button>
          </div>
        )}

        {step === 'reset' && (
          <div className="space-y-4">
            <div>
              <label>Email Address</label>
              <input type="email" value={form.email} disabled />
            </div>
            <div>
              <label>Verification Code</label>
              <input
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                placeholder="Enter the code from your email"
              />
            </div>
            <div>
              <label>New Password</label>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="Minimum 6 characters"
              />
            </div>
            <div>
              <label>Confirm Password</label>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
                placeholder="Confirm your new password"
              />
            </div>
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'Resetting password...' : 'Reset password'}
            </button>
          </div>
        )}

        {step === 'done' && (
          <div className="space-y-4">
            <div className="rounded-md border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
              Your password has been updated. You can now sign in with your new password.
            </div>
            <Link to="/login" className="btn-primary w-full text-center">
              Return to Sign in
            </Link>
          </div>
        )}

        {step !== 'done' && (
          <div className="mt-4 text-center text-sm">
            Remember your password?{' '}
            <Link to="/login" className="font-semibold text-brand hover:underline">
              Sign in
            </Link>
          </div>
        )}
      </form>
    </div>
  );
}
