import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { BrandLogo } from '../../components/ui';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResult(data);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8">
        <div className="flex justify-center mb-6"><BrandLogo /></div>
        <h1 className="font-display text-xl font-extrabold text-center text-slate-900 dark:text-white">Forgot Password</h1>
        <p className="text-xs text-slate-500 text-center mt-1 mb-6">Enter your email to generate a password reset token.</p>

        {error && <p className="mb-4 text-xs text-rose-600 font-semibold">{error}</p>}
        {result ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200">
              <p className="font-semibold">{result.message}</p>
              {result.devResetToken && (
                <p className="mt-2 break-all">
                  Dev Reset Token: <code className="font-mono font-bold">{result.devResetToken}</code>
                </p>
              )}
            </div>
            <Link
              to="/reset-password"
              className="block w-full text-center py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              Proceed to Reset Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full px-4 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold">
              Send Reset Instructions
            </button>
          </form>
        )}
        <p className="text-center text-xs text-slate-500 mt-5">
          <Link to="/login" className="text-indigo-600 font-semibold hover:underline">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
};
