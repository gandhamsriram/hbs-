import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/pricing';
import { downloadReceiptPdf } from '../utils/receipt';
import { Loader2, CheckCircle2, XCircle, FileDown, Sparkles, UtensilsCrossed, ArrowRight } from 'lucide-react';

export default function Payment() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [status, setStatus] = useState('idle'); // idle, processing, success, failed
  const [errorMsg, setErrorMsg] = useState('');
  const [receiptData, setReceiptData] = useState(null);
  const [downloading, setDownloading] = useState(false);

  if (!location.state || !location.state.roomId) return <div className="p-8">Invalid Payment Session</div>;

  const { roomId, bedNumber, amount, includeLaundry } = location.state;

  const handlePayment = async () => {
    setStatus('processing');
    try {
      const { data } = await api.post('/student/bookings/pay', { roomId, bedNumber, amount, includeLaundry });
      setReceiptData(data);
      setStatus('success');
    } catch (err) {
      setStatus('failed');
      setErrorMsg(err.response?.data?.message || 'Payment failed.');
    }
  };

  const handleDownloadReceipt = async () => {
    if (!receiptData?.bookingId) return;
    setDownloading(true);
    try {
      await downloadReceiptPdf(receiptData.bookingId, user?.userId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to download payment receipt.');
    } finally {
      setDownloading(false);
    }
  };

  if (status === 'success' && receiptData) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center animate-fade-in p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-lg w-full border border-emerald-100">
          <div className="text-center mb-6">
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-3" />
            <h2 className="text-2xl font-bold text-slate-800">Booking Confirmed!</h2>
            <p className="text-sm text-slate-500 mt-1">
              Receipt No: <span className="font-mono font-semibold text-slate-700">{receiptData.receiptNumber}</span>
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 space-y-2.5 text-sm border border-slate-200 mb-6">
            <div className="flex justify-between">
              <span className="text-slate-500">Room &amp; Bed</span>
              <span className="font-semibold text-slate-800">
                Room {receiptData.roomNumber} (Block {receiptData.block}) • Bed {receiptData.bedNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction ID</span>
              <span className="font-mono text-xs text-slate-700">{receiptData.transactionId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Room Price</span>
              <span className="font-mono font-semibold text-slate-800">{formatINR(receiptData.roomPrice ?? receiptData.amount)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 flex items-center gap-1.5">
                <UtensilsCrossed size={14} className="text-emerald-600" /> Mess Service
              </span>
              <span className="font-semibold text-emerald-700">Included</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Sparkles size={14} className="text-blue-600" /> Laundry Subscription
              </span>
              <span className={`font-semibold ${receiptData.laundryIncluded ? 'text-primary-700 font-mono' : 'text-slate-500'}`}>
                {receiptData.laundryIncluded ? `${formatINR(receiptData.laundryPrice)} (Active)` : 'Not Selected (₹0)'}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-base">
              <span className="text-slate-800">Total Amount Paid</span>
              <span className="font-mono text-primary-700">{formatINR(receiptData.amount)}</span>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleDownloadReceipt}
              disabled={downloading}
              className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-70 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-primary-500/20"
            >
              {downloading ? (
                <>
                  <Loader2 className="animate-spin" size={20} /> Generating PDF...
                </>
              ) : (
                <>
                  <FileDown size={20} /> Download Payment Receipt (PDF)
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/bookings')}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              View My Bookings <ArrowRight size={18} />
            </button>
          </div>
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
