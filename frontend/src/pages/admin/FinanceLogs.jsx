import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { History, Trash2, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { formatINR } from '../../utils/pricing';

const REFUND_BADGE_CLASSES = {
  'REFUND INITIATED': 'bg-yellow-100 text-yellow-800 border border-yellow-200',
  'REFUND PROCESSING': 'bg-orange-100 text-orange-800 border border-orange-200',
  'REFUND CREDITED': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  'REFUNDED': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  'REFUND FAILED': 'bg-red-100 text-red-800 border border-red-200'
};

export default function FinanceLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundStatusInput, setRefundStatusInput] = useState('REFUND PROCESSING');
  const [refundTxIdInput, setRefundTxIdInput] = useState('');
  const [updatingRefund, setUpdatingRefund] = useState(false);

  const socket = useSocket();

  useEffect(() => {
    fetchLogs();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchLogs();
    socket.on('financeUpdated', refresh);
    socket.on('roomBooked', refresh);
    socket.on('bookingRevoked', refresh);
    return () => {
      socket.off('financeUpdated', refresh);
      socket.off('roomBooked', refresh);
      socket.off('bookingRevoked', refresh);
    };
  }, [socket]);

  const fetchLogs = async () => {
    try {
      const { data } = await api.get('/admin/finance-logs');
      setLogs(data);
    } catch (err) {
      console.error('Failed to fetch finance logs', err);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/finance-logs/${deleteTarget._id}`);
      setLogs((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete transaction record.');
    } finally {
      setDeleting(false);
    }
  };

  const openRefundModal = (log) => {
    setRefundTarget(log);
    setRefundStatusInput(log.refundStatus === 'REFUND INITIATED' ? 'REFUND PROCESSING' : 'REFUND CREDITED');
    setRefundTxIdInput(log.refundTransactionId || '');
  };

  const handleUpdateRefundStatus = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setUpdatingRefund(true);
    try {
      const { data } = await api.put(`/admin/finance-logs/${refundTarget._id}/refund-status`, {
        refundStatus: refundStatusInput,
        refundTransactionId: refundTxIdInput.trim() || undefined
      });
      setLogs((prev) => prev.map((item) => (item._id === refundTarget._id ? { ...item, ...data.log } : item)));
      setRefundTarget(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update refund status.');
    } finally {
      setUpdatingRefund(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
          <History size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Finance &amp; Transaction Logs</h1>
          <p className="text-slate-500">Payment transactions, Take Back cancellations, and verified refund tracking</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Original Transaction ID</th>
                <th className="px-5 py-4">Student &amp; Room</th>
                <th className="px-5 py-4">Amount Paid</th>
                <th className="px-5 py-4">Payment / Booking</th>
                <th className="px-5 py-4">Refund Details</th>
                <th className="px-5 py-4">Timestamp</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="7" className="text-center py-12">Loading logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-12 text-slate-500">No transactions recorded yet.</td></tr>
              ) : logs.map(log => {
                const bookingStatus = log.bookingStatus || log.bookingId?.status || 'Confirmed';
                const hasRefund = log.refundStatus && log.refundStatus !== 'NONE';
                return (
                  <tr key={log._id} className="hover:bg-slate-50/50 transition-colors align-top">
                    <td className="px-5 py-4 font-mono text-xs text-slate-500">
                      <div>{log._id}</div>
                      {log.receiptNumber && (
                        <div className="text-[11px] text-slate-400 mt-0.5">{log.receiptNumber}</div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <div className="font-semibold text-slate-800">
                        {log.studentId?.userId || log.studentId?._id || log.studentId}
                      </div>
                      <div className="text-slate-500 font-mono mt-0.5">
                        Room {log.roomId?.roomNumber || log.roomId?._id || log.roomId}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-800 font-mono whitespace-nowrap">
                      {formatINR(log.amount)}
                    </td>
                    <td className="px-5 py-4 space-y-1.5">
                      <div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${log.status === 'Success' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-red-100 text-red-700 border border-red-200'}`}>
                          {log.status === 'Success' ? 'SUCCESS' : log.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Booking: <span className={`font-semibold ${bookingStatus === 'Cancelled' ? 'text-red-600' : 'text-slate-700'}`}>{bookingStatus}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs space-y-1.5 max-w-xs">
                      {hasRefund ? (
                        <>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${REFUND_BADGE_CLASSES[log.refundStatus] || 'bg-slate-100 text-slate-700'}`}>
                              {log.refundStatus}
                            </span>
                            {log.refundAmount != null && (
                              <span className="font-mono font-bold text-slate-800">{formatINR(log.refundAmount)}</span>
                            )}
                          </div>
                          {log.activityMessage && (
                            <p className="text-slate-600 leading-snug">{log.activityMessage}</p>
                          )}
                          {log.refundTransactionId && (
                            <p className="font-mono text-[11px] text-slate-500">Refund Ref: {log.refundTransactionId}</p>
                          )}
                          {log.refundDate && (
                            <p className="text-[11px] text-slate-400">Refunded: {new Date(log.refundDate).toLocaleString()}</p>
                          )}
                          {log.refundRequiresManual && log.refundStatus !== 'REFUND CREDITED' && log.refundStatus !== 'REFUNDED' && (
                            <p className="text-[11px] text-amber-700 font-medium">
                              Manual bank/gateway refund required
                            </p>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-500 whitespace-nowrap text-xs">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-right space-y-1.5">
                      {hasRefund && log.refundStatus !== 'REFUND CREDITED' && log.refundStatus !== 'REFUNDED' && (
                        <button
                          type="button"
                          onClick={() => openRefundModal(log)}
                          className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-800 hover:bg-primary-50 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-semibold mr-1"
                        >
                          <RefreshCw size={14} /> Update Refund
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(log)}
                        className="inline-flex items-center gap-1 text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-semibold"
                        title="Delete transaction"
                      >
                        <Trash2 size={15} /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Update Refund Status Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <h2 className="text-xl font-bold text-slate-800 mb-1">Update Refund Status</h2>
            <p className="text-xs text-slate-500 mb-4">
              No external payment gateway refund API is connected. Update status only after verifying the actual refund transfer.
            </p>

            <form onSubmit={handleUpdateRefundStatus} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Refund Status</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg bg-white text-sm"
                  value={refundStatusInput}
                  onChange={(e) => setRefundStatusInput(e.target.value)}
                >
                  <option value="REFUND PROCESSING">REFUND PROCESSING</option>
                  <option value="REFUND CREDITED">REFUND CREDITED (Verified)</option>
                  <option value="REFUND FAILED">REFUND FAILED</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Refund Transaction / Reference ID {refundStatusInput === 'REFUND CREDITED' && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="text"
                  required={refundStatusInput === 'REFUND CREDITED'}
                  className="w-full px-3 py-2 border rounded-lg text-sm font-mono"
                  value={refundTxIdInput}
                  onChange={(e) => setRefundTxIdInput(e.target.value)}
                  placeholder="e.g. RFD-987654321"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={updatingRefund}
                  onClick={() => setRefundTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingRefund}
                  className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-70 text-white font-semibold text-sm flex items-center gap-2"
                >
                  {updatingRefund ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : 'Save Refund Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="delete-tx-title">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h2 id="delete-tx-title" className="text-xl font-bold text-slate-800">Delete Transaction?</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete this transaction record? This action will remove it from the active Finance &amp; Transaction Logs view.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 mb-6 text-xs font-mono text-slate-600 border border-slate-200">
              <div>ID: {deleteTarget._id}</div>
              <div className="mt-1 font-bold text-slate-800">Amount: {formatINR(deleteTarget.amount)}</div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                {deleting ? <><Loader2 size={15} className="animate-spin" /> Deleting...</> : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
