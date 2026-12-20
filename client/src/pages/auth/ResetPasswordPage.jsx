import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { BrandLogo } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const ResetPasswordPage = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      showToast('Password reset successful!');
      navigate('/login');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8">
        <div className="flex justify-center mb-6"><BrandLogo /></div>
        <h1 className="font-display text-xl font-extrabold text-center text-slate-900 dark:text-white">Reset Password</h1>
        <p className="text-xs text-slate-500 text-center mt-1 mb-6">Enter your reset token and new password.</p>
        {error && <p className="mb-4 text-xs text-rose-600 font-semibold">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
            className="w-full px-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="w-full px-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold">
            Reset Password
          </button>
        </form>
        <p className="text-center text-xs text-slate-500 mt-5">
          <Link to="/login" className="text-indigo-600 font-semibold hover:underline">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
};
