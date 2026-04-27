import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Lock } from 'lucide-react';

export default function AdminLogin() {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/admin/login', { userId, password });
      login(data.token, data.user);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Admin login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-900 p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl pointer-events-none"></div>
      
      <div className="bg-dark-800 border border-dark-700 w-full max-w-md p-8 rounded-2xl animate-slide-up shadow-2xl z-10">
        <div className="text-center mb-8">
          <div className="mx-auto bg-dark-700 w-12 h-12 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck className="text-primary-400 h-6 w-6" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Admin Control</h1>
          <p className="text-slate-400">Restricted Access</p>
        </div>

        {error && <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-3 rounded-lg text-sm mb-4">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Admin ID</label>
            <input
              type="text"
              className="w-full px-4 py-2 bg-dark-900 border border-dark-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all placeholder-slate-600"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              placeholder="admin_id"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Passcode</label>
            <div className="relative">
              <input
                type="password"
                className="w-full px-4 py-2 bg-dark-900 border border-dark-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all placeholder-slate-600"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 bg-primary-600 hover:bg-primary-500 text-white font-medium py-2.5 rounded-lg transition-colors shadow-lg shadow-primary-500/20"
          >
            {loading ? 'Authenticating...' : 'Authorize Access'}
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
