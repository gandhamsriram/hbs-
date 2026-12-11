import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNavigate, Link } from 'react-router-dom';
import { KeyRound, User, Eye, EyeOff, Loader2 } from 'lucide-react';

const STUDENT_ID_REGEX = /^AP\d{11}$/;
const MIN_PASSWORD_LENGTH = 8;

export default function Login() {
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

  const handleUserIdChange = (e) => {
    let val = e.target.value;
    if (/^ap/i.test(val)) {
      val = 'AP' + val.slice(2).replace(/\D/g, '').slice(0, 11);
    } else if (val.length <= 2) {
      val = val.toUpperCase();
    } else {
      val = val.slice(0, 13);
    }
    setUserId(val);
    setError('');
    if (val && !STUDENT_ID_REGEX.test(val)) {
      setIdError('Enter a valid Student ID (AP followed by 11 digits).');
    } else {
      setIdError('');
    }
  };

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    setError('');
    if (val && val.length < MIN_PASSWORD_LENGTH) {
      setPasswordError('Password must contain at least 8 characters.');
    } else {
      setPasswordError('');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const normalizedId = userId.trim();
    let hasValidationError = false;

    if (!STUDENT_ID_REGEX.test(normalizedId)) {
      setIdError('Enter a valid Student ID (AP followed by 11 digits).');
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
      const { data } = await api.post('/auth/login', { userId: normalizedId, password });
      login(data.token, data.user);
      if (!data.user.securityQuestionsConfigured || data.user.mustResetSecurityQuestions) {
        navigate('/security-questions-setup');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100 p-4 sm:p-6">
      <div className="glass-panel w-full max-w-md p-6 sm:p-8 rounded-2xl animate-fade-in">
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-dark-900 mb-1">HostelEase</h1>
          <p className="text-xs font-medium text-primary-600 mb-1">Room Booking &amp; Management Platform</p>
          <p className="text-slate-500 text-sm">Student Portal</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-lg text-sm mb-4" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <div>
            <label htmlFor="student-id" className="block text-sm font-medium text-slate-700 mb-1">Student ID</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-slate-400" />
              </div>
              <input
                id="student-id"
                type="text"
                maxLength={13}
                autoComplete="username"
                className={`w-full pl-10 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all ${
                  idError ? 'border-red-400 bg-red-50/30' : 'border-slate-200'
                }`}
                value={userId}
                onChange={handleUserIdChange}
                required
                placeholder="AP23110010083"
              />
            </div>
            {idError && <p className="mt-1 text-xs text-red-600">{idError}</p>}
          </div>

          <div>
            <label htmlFor="student-password" className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <KeyRound className="h-5 w-5 text-slate-400" />
              </div>
              <input
                id="student-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className={`w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all ${
                  passwordError ? 'border-red-400 bg-red-50/30' : 'border-slate-200'
                }`}
                value={password}
                onChange={handlePasswordChange}
                required
                placeholder="Enter password (min. 8 characters)"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {passwordError && <p className="mt-1 text-xs text-red-600">{passwordError}</p>}
            <div className="mt-1.5 text-right">
              <Link to="/forgot-password" className="text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline">
                Forgot Password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-70 disabled:cursor-not-allowed text-white font-medium py-2.5 rounded-lg transition-colors shadow-lg shadow-primary-500/30 flex justify-center items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Logging in...</span>
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <Link to="/admin/login" className="text-primary-600 hover:text-primary-700 font-medium transition-colors">
            Admin Login &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
