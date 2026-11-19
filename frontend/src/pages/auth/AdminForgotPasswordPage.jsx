import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FaEnvelope } from 'react-icons/fa';
import AdminAuthButton from '../../components/auth/admin/AdminAuthButton';
import AdminAuthField from '../../components/auth/admin/AdminAuthField';
import AdminAuthShell from '../../components/auth/admin/AdminAuthShell';
import { authService } from '../../services';
import { parseApiError } from '../../utils/formatters';

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await authService.forgotAdminPassword(email);
      setMessage(
        res.data.detail
          || 'If an account exists with that email, a confirmation message has been sent. Open Gmail and check your inbox and spam folder.'
      );
    } catch (err) {
      setError(
        err.response?.data?.detail
          || parseApiError(err)
          || 'Could not send confirmation email. Try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminAuthShell>
      <p className="admin-auth-kicker">Restricted access</p>
      <h2 className="admin-auth-card-title">Reset credentials</h2>

      <form onSubmit={handleSubmit}>
        {error && (
          <div className="admin-auth-alert admin-auth-alert--error" role="alert">
            {error}
          </div>
        )}
        {message && (
          <div className="admin-auth-alert admin-auth-alert--success" role="status">
            {message}
          </div>
        )}

        <AdminAuthField
          icon={FaEnvelope}
          label="Email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          disabled={!!message}
        />

        <AdminAuthButton loading={loading} disabled={loading || !!message}>
          {loading ? 'Sending...' : message ? 'Email sent' : 'Send confirmation email'}
        </AdminAuthButton>
      </form>

      <Link to="/admin" className="admin-auth-back">
        Back to admin login
      </Link>
    </AdminAuthShell>
  );
}
