import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ErrorMessage from '../../components/common/ErrorMessage';
import PasswordInput from '../../components/common/PasswordInput';
import { authService } from '../../services';
import { APP_NAME } from '../../utils/constants';
import { parseApiError } from '../../utils/formatters';

function parseResetPasswordError(error) {
  const data = error?.response?.data;
  const chunks = [];
  const take = (value) => {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach(take);
      return;
    }
    if (typeof value === 'object') {
      Object.values(value).forEach(take);
      return;
    }
    const text = String(value).trim();
    if (text) chunks.push(text);
  };
  take(data);
  return chunks.join(' ') || parseApiError(error) || 'Password reset failed.';
}

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ new_password: '', new_password_confirm: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!uid || !token) {
      setError('Invalid reset link. Request a new one.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.resetPassword({ uid, token, ...form });
      setMessage(res.data.detail);
      const next = res.data.login_path === '/admin' ? '/admin' : '/';
      setTimeout(() => navigate(next), 2000);
    } catch (err) {
      setError(parseResetPasswordError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 to-clinic-100 p-4">
      <form className="card w-full max-w-md" onSubmit={handleSubmit}>
        <h1 className="text-2xl font-bold text-clinic-heading">{APP_NAME}</h1>
        <p className="mt-2 text-clinic-body">Reset your password</p>
        <div className="mt-6 space-y-4">
          <ErrorMessage message={error} />
          {message && <div className="alert-success">{message}</div>}
          <label className="label">
            New password
            <PasswordInput
              name="new_password"
              autoComplete="new-password"
              value={form.new_password}
              onChange={handleChange}
              required
            />
          </label>
          <label className="label">
            Confirm new password
            <PasswordInput
              name="new_password_confirm"
              autoComplete="new-password"
              value={form.new_password_confirm}
              onChange={handleChange}
              required
            />
          </label>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Resetting...' : 'Reset password'}
          </button>
          <p className="text-center text-sm">
            <Link to="/login" className="text-clinic-500">← Back to patient login</Link>
          </p>
        </div>
      </form>
    </div>
  );
}
