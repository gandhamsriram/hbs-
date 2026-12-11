import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react';

const MIN_PASSWORD_LENGTH = 8;

export default function AdminLogin() {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [idError, setIdError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/', { replace: true });
    }
  }, [user, navigate]);

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    setError('');
    if (val.length > 0 && val.length < MIN_PASSWORD_LENGTH) {
      setPasswordError('Password must contain at least 8 characters.');
    } else {
      setPasswordError('');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedId = userId.trim();
    let hasValidationError = false;

    if (!trimmedId) {
      setIdError('Admin ID is required.');
      hasValidationError = true;
    } else {
      setIdError('');
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError('Password must contain at least 8 characters.');
      hasValidationError = true;
    } else {
      setPasswordError('');
    }

    if (hasValidationError) return;

    setLoading(true);
    try {
      const { data } = await api.post('/auth/admin/login', { userId: trimmedId, password });
      login(data.token, data.user);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-900 p-4 sm:p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl pointer-events-none"></div>
      
      <div className="bg-dark-800 border border-dark-700 w-full max-w-md p-6 sm:p-8 rounded-2xl animate-slide-up shadow-2xl z-10">
        <div className="text-center mb-8">
          <div className="mx-auto bg-dark-700 w-12 h-12 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck className="text-primary-400 h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">HostelEase Admin</h1>
          <p className="text-xs font-medium text-primary-400 mb-1">Room Booking &amp; Management Platform</p>
          <p className="text-slate-400 text-sm">Restricted Access</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-4" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <div>
            <label htmlFor="admin-id" className="block text-sm font-medium text-slate-300 mb-1">Admin ID</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-slate-500" />
              </div>
              <input
                id="admin-id"
                type="text"
                autoComplete="username"
                className={`w-full pl-10 pr-4 py-2 bg-dark-900 border text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all placeholder-slate-600 ${
                  idError ? 'border-red-500/70' : 'border-dark-700'
                }`}
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  setIdError('');
                  setError('');
                }}
                required
                placeholder="Enter Admin ID"
              />
            </div>
            {idError && <p className="mt-1 text-xs text-red-400">{idError}</p>}
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-slate-300 mb-1">Passcode</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-slate-500" />
              </div>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className={`w-full pl-10 pr-10 py-2 bg-dark-900 border text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all placeholder-slate-600 ${
                  passwordError ? 'border-red-500/70' : 'border-dark-700'
                }`}
                value={password}
                onChange={handlePasswordChange}
                required
                placeholder="Enter passcode"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {passwordError && <p className="mt-1 text-xs text-red-400">{passwordError}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 bg-primary-600 hover:bg-primary-500 disabled:opacity-70 disabled:cursor-not-allowed text-white font-medium py-2.5 rounded-lg transition-colors shadow-lg shadow-primary-500/20 flex justify-center items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              'Authorize Access'
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <Link to="/login" className="text-slate-400 hover:text-white transition-colors">
            &larr; Back to Student Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
