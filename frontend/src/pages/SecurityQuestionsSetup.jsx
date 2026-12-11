import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Loader2, CheckCircle2, AlertCircle, Lock } from 'lucide-react';

const DEFAULT_QUESTIONS = [
  { key: 'first_school', text: 'What was the name of your first school?' },
  { key: 'favourite_sport_player', text: 'Who was your favourite sports player?' },
  { key: 'favourite_movie', text: 'What is your favourite movie?' },
  { key: 'childhood_nickname', text: 'What was your childhood nickname?' }
];

export default function SecurityQuestionsSetup() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState(DEFAULT_QUESTIONS);
  const [isUpdate, setIsUpdate] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [answers, setAnswers] = useState({
    first_school: '',
    favourite_sport_player: '',
    favourite_movie: '',
    childhood_nickname: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const loadStatus = async () => {
      try {
        const { data } = await api.get('/student/security-questions/status');
        if (Array.isArray(data.questions) && data.questions.length === 4) {
          setQuestions(data.questions);
        }
        setIsUpdate(Boolean(data.configured && !data.mustResetSecurityQuestions));
      } catch (err) {
        setError('Unable to load security question configuration.');
      } finally {
        setLoading(false);
      }
    };
    loadStatus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    for (const q of questions) {
      if (!String(answers[q.key] || '').trim()) {
        setError('All four security question answers are mandatory.');
        return;
      }
    }

    if (isUpdate && !currentPassword) {
      setError('Please enter your current password to update security questions.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post('/student/security-questions/setup', {
        answers,
        currentPassword: isUpdate ? currentPassword : undefined
      });
      updateUser({
        securityQuestionsConfigured: true,
        mustResetSecurityQuestions: false
      });
      setSuccess(data.message || 'Your security questions have been saved successfully.');
      setCurrentPassword('');
      setAnswers({
        first_school: '',
        favourite_sport_player: '',
        favourite_movie: '',
        childhood_nickname: ''
      });
      setTimeout(() => {
        navigate('/', { replace: true });
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save security questions.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="animate-spin text-primary-600" size={22} /> Loading Account Security...
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white w-full max-w-xl p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-lg animate-fade-in">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
            <ShieldCheck size={26} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
              {isUpdate ? 'Update Security Questions' : 'Security Questions Setup'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {user?.mustResetSecurityQuestions
                ? 'Your password was reset. Please configure all four security questions to secure your account.'
                : 'Configure all four security questions to protect your account and enable password recovery.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 size={16} /> {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isUpdate && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Lock size={13} className="text-primary-600" /> Current Password (Required to update)
              </label>
              <input
                type="password"
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
              />
            </div>
          )}

          {questions.map((q, idx) => (
            <div key={q.key}>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {idx + 1}. {q.text}
              </label>
              <input
                type="text"
                required
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary-500"
                value={answers[q.key] || ''}
                onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}
                placeholder="Enter your answer"
                autoComplete="off"
              />
            </div>
          ))}

          <div className="pt-2 flex flex-wrap justify-end gap-3">
            {isUpdate && (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-primary-500/20 disabled:opacity-70"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? 'Saving...' : 'Save Security Questions'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
