import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import {
  Sparkles,
  CheckCircle2,
  PlusCircle,
  AlertCircle,
  QrCode,
  Search,
  Loader2,
  X,
  RotateCcw,
  History
} from 'lucide-react';
import { formatINR } from '../../utils/pricing';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All Requests' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'WASHING', label: 'Washing' },
  { key: 'WASH COMPLETED', label: 'Wash Completed' },
  { key: 'READY FOR COLLECTION', label: 'Ready for Collection' },
  { key: 'COLLECTED', label: 'Collected' }
];

const STATUS_BADGE = {
  SUBMITTED: 'bg-slate-100 text-slate-700',
  WASHING: 'bg-blue-100 text-blue-700',
  'WASH COMPLETED': 'bg-indigo-100 text-indigo-700',
  'READY FOR COLLECTION': 'bg-amber-100 text-amber-800',
  COLLECTED: 'bg-emerald-100 text-emerald-700'
};

export default function LaundryManager() {
  const [settings, setSettings] = useState({
    enabled: true,
    price: 4800,
    totalWashes: 40,
    validityLabel: 'One Academic Year',
    validityDays: 365
  });
  const [subscriptions, setSubscriptions] = useState([]);
  const [nonSubscribers, setNonSubscribers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [reqAnalytics, setReqAnalytics] = useState({
    totalRequests: 0,
    pendingRequests: 0,
    currentlyWashing: 0,
    readyForCollection: 0,
    collectedRequests: 0
  });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('requests');

  // QR / PIN Collection Verification modal
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyReqId, setVerifyReqId] = useState('');
  const [verifyPin, setVerifyPin] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Record Wash, Undo Wash & Wash History modals
  const [recordTarget, setRecordTarget] = useState(null);
  const [undoTarget, setUndoTarget] = useState(null);
  const [undoReason, setUndoReason] = useState('Wash recorded by mistake');
  const [washBusy, setWashBusy] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const socket = useSocket();

  const fetchData = useCallback(async () => {
    try {
      const [{ data: subsData }, { data: reqData }] = await Promise.all([
        api.get('/admin/laundry/subscribers'),
        api.get('/admin/laundry/requests', {
          params: { status: statusFilter, search: searchQuery }
        })
      ]);
      setSettings(subsData.settings);
      setSubscriptions(subsData.subscriptions);
      setNonSubscribers(subsData.nonSubscribers);
      setRequests(reqData.requests || []);
      if (reqData.analytics) setReqAnalytics(reqData.analytics);
    } catch (e) {
      setErr('Failed to load laundry data.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!socket) return;
    socket.on('laundryUpdated', fetchData);
    return () => socket.off('laundryUpdated', fetchData);
  }, [socket, fetchData]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await api.put('/admin/laundry/settings', {
        enabled: settings.enabled,
        price: Number(settings.price),
        totalWashes: Number(settings.totalWashes),
        validityLabel: settings.validityLabel,
        validityDays: Number(settings.validityDays)
      });
      setSettings(data.settings);
      setMsg(data.message);
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRecordWash = async () => {
    if (!recordTarget || washBusy) return;
    setWashBusy(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await api.post(`/admin/laundry/subscriptions/${recordTarget._id}/record-wash`, {
        notes: 'Wash completed & recorded by admin'
      });
      setMsg(data.message);
      setRecordTarget(null);
      fetchData();
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to record wash.');
      setRecordTarget(null);
    } finally {
      setWashBusy(false);
    }
  };

  const handleConfirmUndoWash = async (e) => {
    e.preventDefault();
    if (!undoTarget || washBusy) return;
    setWashBusy(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await api.post(`/admin/laundry/subscriptions/${undoTarget._id}/undo-wash`, {
        reason: undoReason
      });
      setMsg(data.message);
      setUndoTarget(null);
      fetchData();
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Failed to undo wash.');
      setUndoTarget(null);
    } finally {
      setWashBusy(false);
    }
  };

  const handleOpenHistory = async (subId) => {
    setHistoryLoading(true);
    setHistoryData({ history: [], rollNumber: '', totalWashes: 0, usedWashes: 0, remainingWashes: 0 });
    try {
      const { data } = await api.get(`/admin/laundry/subscriptions/${subId}/history`);
      setHistoryData(data);
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to load wash history.');
      setHistoryData(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleAdvanceStatus = async (reqId, nextStatus) => {
    setMsg('');
    setErr('');
    setActionId(reqId);
    try {
      const { data } = await api.put(`/admin/laundry/requests/${reqId}/status`, { nextStatus });
      setMsg(data.message);
      await fetchData();
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to update status.');
    } finally {
      setActionId(null);
    }
  };

  const openVerifyModal = (reqObj = null) => {
    setVerifyReqId(reqObj?.requestId || '');
    setVerifyPin('');
    setVerifyToken('');
    setVerifyModalOpen(true);
  };

  const handleVerifyCollection = async (e) => {
    e.preventDefault();
    setVerifying(true);
    setMsg('');
    setErr('');
    try {
      const { data } = await api.post('/admin/laundry/verify-collection', {
        requestId: verifyReqId.trim() || undefined,
        pin: verifyPin.trim() || undefined,
        token: verifyToken.trim() || undefined
      });
      setMsg(data.message);
      setVerifyModalOpen(false);
      await fetchData();
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 mt-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
            <Sparkles size={28} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Laundry Management</h1>
            <p className="text-sm text-slate-500">
              Manage student laundry requests, QR/PIN collection verification, and subscription settings
            </p>
          </div>
        </div>
      </div>

      {/* Quick Analytics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        <MiniStat label="Total Requests" value={reqAnalytics.totalRequests} />
        <MiniStat label="Submitted" value={reqAnalytics.pendingRequests} />
        <MiniStat label="Washing" value={reqAnalytics.currentlyWashing} />
        <MiniStat label="Ready for Collection" value={reqAnalytics.readyForCollection} highlight />
        <MiniStat label="Collected" value={reqAnalytics.collectedRequests} />
      </div>

      {msg && (
        <div className="mb-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 size={16} /> {msg}
        </div>
      )}
      {err && (
        <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle size={16} /> {err}
        </div>
      )}

      {/* Main Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'requests' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Laundry Requests ({reqAnalytics.totalRequests})
            </button>
            <button
              type="button"
              onClick={() => setTab('subscribers')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'subscribers' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Subscribers ({subscriptions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('non')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'non' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Without Laundry ({nonSubscribers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${tab === 'settings' ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Plan Settings
            </button>
          </div>
        </div>

        {tab === 'requests' && (
          <div>
            <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      statusFilter === f.key
                        ? 'bg-slate-800 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Request ID, Roll No, Room..."
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-slate-500 flex items-center justify-center gap-2">
                <Loader2 size={18} className="animate-spin" /> Loading requests...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                    <tr>
                      <th className="p-4">Request ID</th>
                      <th className="p-4">Roll Number</th>
                      <th className="p-4">Room Number</th>
                      <th className="p-4">Block</th>
                      <th className="p-4">Submission Date</th>
                      <th className="p-4">Wash Count</th>
                      <th className="p-4">Current Status</th>
                      <th className="p-4">Collection Date</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {requests.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="p-8 text-center text-slate-500">
                          No laundry requests found for this filter.
                        </td>
                      </tr>
                    ) : (
                      requests.map((r) => (
                        <tr key={r._id} className="hover:bg-slate-50">
                          <td className="p-4 font-mono font-bold text-slate-800 text-xs">{r.requestId}</td>
                          <td className="p-4 font-mono font-semibold text-slate-800 text-xs">{r.rollNumber}</td>
                          <td className="p-4 text-xs font-medium">{r.roomNumber || 'N/A'}</td>
                          <td className="p-4 text-xs">{r.block || 'N/A'}</td>
                          <td className="p-4 text-xs">{new Date(r.createdAt).toLocaleString('en-IN')}</td>
                          <td className="p-4 font-semibold">{r.washCount}</td>
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_BADGE[r.status] || 'bg-slate-100'}`}>
                              {r.status}
                            </span>
                          </td>
                          <td className="p-4 text-xs">
                            {r.collectedAt ? new Date(r.collectedAt).toLocaleString('en-IN') : '—'}
                          </td>
                          <td className="p-4 text-right">
                            {r.status === 'SUBMITTED' && (
                              <button
                                type="button"
                                disabled={actionId === r._id}
                                onClick={() => handleAdvanceStatus(r._id, 'WASHING')}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-60"
                              >
                                Start Washing
                              </button>
                            )}
                            {r.status === 'WASHING' && (
                              <button
                                type="button"
                                disabled={actionId === r._id}
                                onClick={() => handleAdvanceStatus(r._id, 'WASH COMPLETED')}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
                              >
                                Mark Wash Completed
                              </button>
                            )}
                            {r.status === 'WASH COMPLETED' && (
                              <button
                                type="button"
                                disabled={actionId === r._id}
                                onClick={() => handleAdvanceStatus(r._id, 'READY FOR COLLECTION')}
                                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold disabled:opacity-60"
                              >
                                Ready for Collection
                              </button>
                            )}
                            {r.status === 'READY FOR COLLECTION' && (
                              <button
                                type="button"
                                onClick={() => openVerifyModal(r)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                              >
                                <QrCode size={13} /> Mark as Collected
                              </button>
                            )}
                            {r.status === 'COLLECTED' && (
                              <span className="text-xs text-slate-400">
                                Collected {r.collectedAt ? new Date(r.collectedAt).toLocaleDateString('en-IN') : ''}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'subscribers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="p-4">Roll Number</th>
                  <th className="p-4">Purchase Date</th>
                  <th className="p-4">Total Washes</th>
                  <th className="p-4">Used Washes</th>
                  <th className="p-4">Remaining Washes</th>
                  <th className="p-4">Expiry Date</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="p-8 text-center text-slate-500">
                      No laundry subscriptions yet.
                    </td>
                  </tr>
                ) : (
                  subscriptions.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50">
                      <td className="p-4 font-mono font-bold text-slate-800 text-xs">
                        {s.studentId?.userId || 'N/A'}
                      </td>
                      <td className="p-4 text-xs">{new Date(s.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="p-4 font-semibold">{s.totalWashes}</td>
                      <td className="p-4">{s.usedWashes}</td>
                      <td className="p-4 font-bold text-primary-700">{s.remainingWashes}</td>
                      <td className="p-4 text-xs">{new Date(s.expiresAt).toLocaleDateString('en-IN')}</td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            s.effectiveStatus === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.effectiveStatus}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={s.effectiveStatus !== 'Active' || s.remainingWashes <= 0}
                            onClick={() => setRecordTarget(s)}
                            className="inline-flex items-center gap-1 bg-primary-50 text-primary-700 hover:bg-primary-100 disabled:opacity-40 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          >
                            <PlusCircle size={14} /> Record Wash
                          </button>
                          <button
                            type="button"
                            disabled={!s.canUndoWash}
                            onClick={() => {
                              setUndoReason('Wash recorded by mistake');
                              setUndoTarget(s);
                            }}
                            className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 hover:bg-amber-100 disabled:opacity-40 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          >
                            <RotateCcw size={14} /> Undo Wash
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenHistory(s._id)}
                            className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                          >
                            <History size={14} /> View Wash History
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'non' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="p-4">Roll Number</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Laundry Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nonSubscribers.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="p-8 text-center text-slate-500">
                      All students have subscriptions.
                    </td>
                  </tr>
                ) : (
                  nonSubscribers.map((st) => (
                    <tr key={st._id}>
                      <td className="p-4 font-mono font-bold">{st.userId}</td>
                      <td className="p-4">{st.email}</td>
                      <td className="p-4">
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-xs font-semibold">
                          Not Selected
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'settings' && (
          <div className="p-6 max-w-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Subscription Settings</h2>
            <form onSubmit={handleSaveSettings} className="space-y-4 text-sm">
              <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-semibold text-slate-700">Enable Laundry Add-on</span>
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                  className="w-4 h-4 text-primary-600 rounded"
                />
              </label>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Annual Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={settings.price}
                  onChange={(e) => setSettings({ ...settings, price: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Total Washes Included</label>
                <input
                  type="number"
                  min="1"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={settings.totalWashes}
                  onChange={(e) => setSettings({ ...settings, totalWashes: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Validity Label</label>
                <input
                  type="text"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={settings.validityLabel}
                  onChange={(e) => setSettings({ ...settings, validityLabel: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Validity Days</label>
                <input
                  type="number"
                  min="1"
                  required
                  className="w-full px-3 py-2 border rounded-lg"
                  value={settings.validityDays}
                  onChange={(e) => setSettings({ ...settings, validityDays: e.target.value })}
                />
              </div>
              <button type="submit" disabled={saving} className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-2.5 rounded-xl">
                {saving ? 'Saving...' : 'Save Future Plan Settings'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Collection QR / PIN Verification Modal */}
      {verifyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <QrCode size={20} className="text-primary-600" /> Verify Laundry Collection
              </h3>
              <button type="button" onClick={() => setVerifyModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Enter the Request ID and 6-digit Collection PIN shown by the student, or paste the scanned QR code payload.
            </p>
            <form onSubmit={handleVerifyCollection} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Request ID</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  value={verifyReqId}
                  onChange={(e) => setVerifyReqId(e.target.value)}
                  placeholder="LND-2026-XXXXXX"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">6-Digit Collection PIN</label>
                <input
                  type="text"
                  maxLength={6}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono tracking-widest"
                  value={verifyPin}
                  onChange={(e) => setVerifyPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Or Scanned QR Token / Payload</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-xs"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder='{"requestId":"LND-...","token":"..."}'
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVerifyModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifying}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {verifying && <Loader2 size={14} className="animate-spin" />}
                  Confirm Physical Collection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Wash Confirmation Modal */}
      {recordTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Confirm Record Wash</h3>
              <button type="button" onClick={() => setRecordTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Confirm that 1 wash was completed for <span className="font-mono font-bold text-slate-800">{recordTarget.studentId?.userId}</span>. This will deduct 1 from Remaining Washes ({recordTarget.remainingWashes}) and increase Used Washes ({recordTarget.usedWashes}) by 1.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRecordTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold text-slate-600">
                Cancel
              </button>
              <button type="button" disabled={washBusy} onClick={handleConfirmRecordWash} className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold flex items-center gap-1.5">
                {washBusy && <Loader2 size={14} className="animate-spin" />}
                Confirm Wash Completed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undo Wash Confirmation Modal */}
      {undoTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Undo Recorded Wash?</h3>
              <button type="button" onClick={() => setUndoTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              This will reverse the last recorded wash for <span className="font-mono font-bold text-slate-800">{undoTarget.studentId?.userId}</span>, increasing Remaining Washes by 1 and decreasing Used Washes by 1.
            </p>
            {undoTarget.lastWashAt && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <span className="font-semibold">Last Recorded Wash:</span>{' '}
                {new Date(undoTarget.lastWashAt).toLocaleString('en-IN')}
              </div>
            )}
            <form onSubmit={handleConfirmUndoWash} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Reversal</label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  value={undoReason}
                  onChange={(e) => setUndoReason(e.target.value)}
                  required
                >
                  <option value="Wash not completed">Wash not completed</option>
                  <option value="Student collected laundry without washing">Student collected laundry without washing</option>
                  <option value="Wash recorded by mistake">Wash recorded by mistake</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUndoTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button type="submit" disabled={washBusy} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5">
                  {washBusy && <Loader2 size={14} className="animate-spin" />}
                  Confirm Undo Wash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wash History Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <History size={19} className="text-primary-600" /> Wash History &mdash;{' '}
                  <span className="font-mono">{historyData.rollNumber}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Used: {historyData.usedWashes} &bull; Remaining: {historyData.remainingWashes} / {historyData.totalWashes}
                </p>
              </div>
              <button type="button" onClick={() => setHistoryData(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            {historyLoading ? (
              <div className="p-8 text-center text-slate-500 flex items-center justify-center gap-2">
                <Loader2 size={18} className="animate-spin" /> Loading wash history...
              </div>
            ) : historyData.history.length === 0 ? (
              <p className="p-8 text-center text-slate-500 text-sm">No wash records yet for this subscription.</p>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 uppercase text-slate-500 border-b">
                    <tr>
                      <th className="p-3">Wash ID</th>
                      <th className="p-3">Date &amp; Time</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Admin ID</th>
                      <th className="p-3">Reversal Reason</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historyData.history.map((h, i) => (
                      <tr key={`${h.washId}-${i}`} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-slate-800">{h.washId}</td>
                        <td className="p-3">{new Date(h.dateTime).toLocaleString('en-IN')}</td>
                        <td className="p-3 font-semibold">{h.action}</td>
                        <td className="p-3 font-mono">{h.adminId}</td>
                        <td className="p-3">{h.reversalReason || '—'}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              h.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {h.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, highlight = false }) {
  return (
    <div className={`p-3.5 rounded-xl border ${highlight ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'} shadow-sm`}>
      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">{label}</div>
      <div className={`text-xl font-bold mt-1 ${highlight ? 'text-amber-700' : 'text-slate-800'}`}>{value}</div>
    </div>
  );
}
