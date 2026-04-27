import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

export default function Payment() {
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState('idle'); // idle, processing, success, failed
  const [errorMsg, setErrorMsg] = useState('');

  if (!location.state || !location.state.roomId) return <div className="p-8">Invalid Payment Session</div>;

  const { roomId, bedNumber, amount } = location.state;

  const handlePayment = async () => {
    setStatus('processing');
    try {
      await api.post('/student/bookings/pay', { roomId, bedNumber, amount });
      setStatus('success');
      alert('Booking confirmed');
      navigate('/bookings');
    } catch (err) {
      setStatus('failed');
      setErrorMsg(err.response?.data?.message || 'Payment failed.');
    }
  };

  if (status === 'success') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center animate-fade-in p-4">
        <div className="text-center bg-white p-10 rounded-3xl shadow-xl max-w-sm w-full border border-emerald-100 flex flex-col items-center">
          <Loader2 className="w-16 h-16 text-emerald-500 animate-spin mb-4" />
          <h2 className="text-2xl font-bold text-slate-800">Redirecting...</h2>
        </div>
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center animate-fade-in p-4">
        <div className="text-center bg-white p-10 rounded-3xl shadow-xl max-w-sm w-full border border-red-100">
          <XCircle className="w-24 h-24 text-red-500 mx-auto mb-6" />
          <h2 className="text-3xl font-bold text-slate-800 mb-2">Payment Failed</h2>
          <p className="text-slate-600 mb-4">{errorMsg}</p>
          <div className="bg-amber-50 text-amber-700 text-sm p-3 rounded-lg mb-8">
            Note: Another student may have claimed this bed before you.
          </div>
          <button 
            onClick={() => navigate('/rooms')}
            className="bg-dark-900 hover:bg-black text-white w-full py-3 rounded-xl font-bold transition-colors shadow-lg"
          >
            Re-select Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto p-6 mt-16 text-center animate-slide-up">
      <div className="glass-panel p-8 rounded-3xl shadow-2xl border border-slate-200">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Process Payment</h2>
          <p className="text-slate-500 text-sm">Please finalize your transaction.</p>
        </div>

        <div className="text-5xl font-mono font-bold text-primary-600 mb-8">
          ₹{amount.toLocaleString()}
        </div>

        <button 
          disabled={status === 'processing'}
          onClick={handlePayment}
          className="w-full bg-primary-600 hover:bg-primary-700 text-white py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all shadow-xl shadow-primary-500/20 disabled:opacity-70 disabled:cursor-wait"
        >
          {status === 'processing' ? (
            <><Loader2 className="animate-spin" size={24} /> Processing...</>
          ) : (
            'Pay Now'
          )}
        </button>
      </div>
    </div>
  );
}
