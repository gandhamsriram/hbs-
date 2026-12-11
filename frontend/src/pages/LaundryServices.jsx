import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import {
  Sparkles,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  QrCode,
  Loader2,
  X,
  History
} from 'lucide-react';

const STATUS_STEPS = ['SUBMITTED', 'WASHING', 'WASH COMPLETED', 'READY FOR COLLECTION', 'COLLECTED'];

const STATUS_BADGE = {
  SUBMITTED: 'bg-slate-100 text-slate-700 border-slate-200',
  WASHING: 'bg-blue-100 text-blue-700 border-blue-200',
  'WASH COMPLETED': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  'READY FOR COLLECTION': 'bg-amber-100 text-amber-800 border-amber-200',
  COLLECTED: 'bg-emerald-100 text-emerald-700 border-emerald-200'
};

function QrCollectionCard({ request }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!request.collectionTokenRaw) return;
    const payload = JSON.stringify({ requestId: request.requestId, token: request.collectionTokenRaw });
    QRCode.toDataURL(payload, { width: 180, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [request.requestId, request.collectionTokenRaw]);

  return (
    <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-center gap-4">
      <div className="bg-white p-2 rounded-xl border border-amber-200 shrink-0">
        {qrUrl ? (
          <img src={qrUrl} alt={`Collection QR for ${request.requestId}`} className="w-36 h-36" />
        ) : (
          <div className="w-36 h-36 flex items-center justify-center text-slate-400">
            <QrCode size={40} />
          </div>
        )}
      </div>
      <div className="text-sm space-y-1.5 text-center sm:text-left">
        <div className="font-bold text-amber-900 flex items-center justify-center sm:justify-start gap-1.5">
          <QrCode size={16} /> Ready for Collection
        </div>
        <p className="text-xs text-amber-800">
          Show this QR code or Collection PIN to the laundry administrator to collect your clothes.
        </p>
        {request.collectionPin && (
          <div className="inline-block mt-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-mono text-base font-bold tracking-widest text-slate-800">
            PIN: {request.collectionPin}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LaundryServices() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const socket = useSocket();

  const fetchSummary = useCallback(async () => {
    try {
      const { data } = await api.get('/student/laundry/summary');
      setSummary(data);
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to load laundry details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    if (!socket) return;
    socket.on('laundryUpdated', fetchSummary);
    return () => socket.off('laundryUpdated', fetchSummary);
  }, [socket, fetchSummary]);

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await api.post('/student/laundry/requests');
      setMsg(data.message);
      setConfirmOpen(false);
      await fetchSummary();
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to submit laundry request.');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="animate-spin text-primary-600" size={22} /> Loading Laundry Services...
      </div>
    );
  }

  const sub = summary?.subscription;
  const isActivePaid = sub && sub.status === 'Active' && sub.paymentStatus === 'Success';
  const canSubmit = isActivePaid && sub.remainingWashes > 0;
  const requests = summary?.requests || [];
  const activeRequests = requests.filter((r) => r.status !== 'COLLECTED');
  const historyRequests = requests.filter((r) => r.status === 'COLLECTED');

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 mt-4 sm:mt-8 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
            <Sparkles size={26} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Laundry Services</h1>
            <p className="text-sm text-slate-500">Manage your laundry subscription, submit washes, and track collection</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setErr('');
            setMsg('');
            setConfirmOpen(true);
          }}
          disabled={!canSubmit}
          className="px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-lg shadow-primary-500/20 flex items-center gap-2 transition-colors"
        >
          <PlusCircle size={18} />
          Submit Laundry
        </button>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 size={17} /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle size={17} /> {err}
        </div>
      )}

      {summary?.lowBalanceWarning && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-center gap-2.5 font-medium">
          <AlertTriangle size={18} className="text-amber-600 shrink-0" />
          You have only {sub.remainingWashes} {sub.remainingWashes === 1 ? 'wash' : 'washes'} remaining.
        </div>
      )}

      {/* A. Laundry Subscription Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4">Laundry Subscription Summary</h2>
        {!sub ? (
          <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
            <p className="text-slate-700 font-semibold">No Active Laundry Subscription</p>
            <p className="text-xs text-slate-500">
              Only students with an active, paid laundry subscription can submit laundry requests. Select the optional laundry add-on when booking your room.
            </p>
            <Link to="/rooms" className="inline-block mt-2 text-xs font-bold text-primary-600 hover:underline">
              Browse Rooms &amp; Subscriptions &rarr;
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatBox label="Total Washes" value={sub.totalWashes} />
            <StatBox label="Used Washes" value={sub.usedWashes} />
            <StatBox label="Remaining Washes" value={sub.remainingWashes} highlight={sub.remainingWashes < 5} />
            <StatBox label="Purchase Date" value={new Date(sub.createdAt).toLocaleDateString('en-IN')} />
            <StatBox label="Expiry Date" value={new Date(sub.expiresAt).toLocaleDateString('en-IN')} />
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Status</div>
              <span
                className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  sub.status === 'Active'
                    ? 'bg-emerald-100 text-emerald-700'
                    : sub.status === 'Expired'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {sub.status}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Current Laundry Requests */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Clock size={19} className="text-primary-600" /> Current Laundry Requests
        </h2>
        {activeRequests.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">No active laundry requests right now.</p>
        ) : (
          <div className="space-y-4">
            {activeRequests.map((req) => {
              const currentIdx = STATUS_STEPS.indexOf(req.status);
              return (
                <div key={req._id} className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-slate-800 text-sm">{req.requestId}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Submitted: {new Date(req.createdAt).toLocaleString('en-IN')} &bull; Wash Count: {req.washCount} &bull; Updated: {new Date(req.updatedAt).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_BADGE[req.status] || 'bg-slate-100'}`}>
                      {req.status}
                    </span>
                  </div>

                  {/* Progress Tracker */}
                  <div className="grid grid-cols-5 gap-2 pt-1">
                    {STATUS_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      return (
                        <div key={step} className="text-center">
                          <div className={`h-2 rounded-full mb-1.5 ${done ? 'bg-primary-600' : 'bg-slate-200'}`} />
                          <span className={`text-[10px] font-semibold block leading-tight ${done ? 'text-primary-700' : 'text-slate-400'}`}>
                            {step}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {req.status === 'READY FOR COLLECTION' && <QrCollectionCard request={req} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Laundry History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-center gap-2">
          <History size={19} className="text-primary-600" />
          <h2 className="text-lg font-bold text-slate-800">Laundry History</h2>
        </div>
        {historyRequests.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 text-center">No completed laundry history yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="p-4">Request ID</th>
                  <th className="p-4">Submission Date</th>
                  <th className="p-4">Wash Completion</th>
                  <th className="p-4">Collection Date</th>
                  <th className="p-4">Wash Count</th>
                  <th className="p-4">Final Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyRequests.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="p-4 font-mono font-semibold text-slate-800">{r.requestId}</td>
                    <td className="p-4 text-xs">{new Date(r.createdAt).toLocaleString('en-IN')}</td>
                    <td className="p-4 text-xs">{r.washCompletedAt ? new Date(r.washCompletedAt).toLocaleString('en-IN') : '-'}</td>
                    <td className="p-4 text-xs">{r.collectedAt ? new Date(r.collectedAt).toLocaleString('en-IN') : '-'}</td>
                    <td className="p-4 font-semibold">{r.washCount}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_BADGE[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Popup */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Confirm Laundry Submission</h3>
              <button type="button" onClick={() => setConfirmOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to submit 1 laundry wash request? One wash will be deducted only after the laundry administrator marks washing as completed.
            </p>
            <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">Remaining Wash Balance</span>
              <span className="font-bold text-primary-700">{sub?.remainingWashes ?? 0} / {sub?.totalWashes ?? 40}</span>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-70"
              >
                {submitting && <Loader2 size={15} className="animate-spin" />}
                {submitting ? 'Submitting...' : 'Confirm Submission'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value, highlight = false }) {
  return (
    <div className={`p-3.5 rounded-xl border ${highlight ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">{label}</div>
      <div className={`text-lg font-bold mt-1 ${highlight ? 'text-amber-700' : 'text-slate-800'}`}>{value}</div>
    </div>
  );
}
