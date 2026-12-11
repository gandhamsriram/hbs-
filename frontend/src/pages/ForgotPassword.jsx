import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { KeyRound, User, Eye, EyeOff, Loader2, ShieldAlert, CheckCircle2, ArrowLeft } from 'lucide-react';

const STUDENT_ID_REGEX = /^AP\d{11}$/;
const MIN_PASSWORD_LENGTH = 8;

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: ID, 2: Questions, 3: New Password, 4: Success
  const [userId, setUserId] = useState('');
  const [questions, setQuestions] = useState([]);
  const [selectedQuestionKey, setSelectedQuestionKey] = useState('first_school');
  const [answer, setAnswer] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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
  };

  const handleFetchQuestions = async (e) => {
    e.preventDefault();
    setError('');
    if (!STUDENT_ID_REGEX.test(userId.trim())) {
      setError('Enter a valid Student ID (AP followed by 11 digits).');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password/questions', { userId: userId.trim() });
      const qs = data.questions || [];
      setQuestions(qs);
      if (qs.length > 0) setSelectedQuestionKey(qs[0].key);
      setAnswer('');
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to proceed with password recovery.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAnswers = async (e) => {
    e.preventDefault();
    setError('');
    if (!String(answer || '').trim()) {
      setError('Please enter your answer for the selected security question.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password/verify', {
        userId: userId.trim(),
        questionKey: selectedQuestionKey,
        answer
      });
      setResetToken(data.resetToken);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Incorrect security answer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError('Password must contain at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password/reset', {
        userId: userId.trim(),
        resetToken,
        newPassword,
        confirmPassword
      });
      setSuccessMsg(data.message || 'Your password has been reset successfully. Please log in using your new password.');
      setStep(4);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100 p-4 sm:p-6">
      <div className="glass-panel w-full max-w-md p-6 sm:p-8 rounded-2xl animate-fade-in">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-dark-900">HostelEase</h1>
          <p className="text-xs font-medium text-primary-600">Password Recovery</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm flex items-start gap-2">
            <ShieldAlert size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleFetchQuestions} className="space-y-4">
            <p className="text-sm text-slate-600">Enter your Student Roll Number to answer your security questions.</p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Student Roll Number</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="text"
                  maxLength={13}
                  className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-primary-500"
                  value={userId}
                  onChange={handleUserIdChange}
                  placeholder="AP23110010083"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Continue
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyAnswers} noValidate className="space-y-4">
            <p className="text-xs text-slate-500">
              Verifying account <span className="font-mono font-bold text-slate-700">{userId}</span>. Select any one security question below and enter your answer:
            </p>
            <div className="space-y-2.5">
              {questions.map((q, i) => {
                const isSelected = selectedQuestionKey === q.key;
                return (
                  <label
                    key={q.key}
                    className={`block p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-primary-600 bg-primary-50/70 ring-2 ring-primary-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="security-question"
                        value={q.key}
                        checked={isSelected}
                        onChange={() => {
                          setSelectedQuestionKey(q.key);
                          setAnswer('');
                          setError('');
                        }}
                        className="mt-0.5 text-primary-600 focus:ring-primary-500"
                      />
                      <span className={`text-xs font-semibold ${isSelected ? 'text-primary-900' : 'text-slate-700'}`}>
                        {i + 1}. {q.text}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Answer for Selected Question
              </label>
              <input
                type="text"
                autoComplete="off"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setError('');
                }}
                placeholder="Enter your answer"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Verify Answer
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-sm text-slate-600 font-medium">Create your new password</p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Create New Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <KeyRound className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  className="w-full pl-9 pr-10 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Confirm New Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <KeyRound className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  className="w-full pl-9 pr-10 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary-500"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Reset Password
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 size={26} />
            </div>
            <p className="text-sm text-slate-700 font-medium">{successMsg}</p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 rounded-lg"
            >
              Go to Student Login
            </button>
          </div>
        )}

        {step !== 4 && (
          <div className="mt-5 pt-4 border-t border-slate-200 text-center">
            <Link to="/login" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800">
              <ArrowLeft size={13} /> Back to Student Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
