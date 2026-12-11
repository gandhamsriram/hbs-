import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { ShieldBan, BedDouble, User, Loader2, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';

export default function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [takeBackTarget, setTakeBackTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const socket = useSocket();

  useEffect(() => {
    fetchBookings();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchBookings();
    socket.on('roomsChanged', refresh);
    socket.on('roomBooked', refresh);
    socket.on('bookingRevoked', refresh);
    return () => {
      socket.off('roomsChanged', refresh);
      socket.off('roomBooked', refresh);
      socket.off('bookingRevoked', refresh);
    };
  }, [socket]);

  const fetchBookings = async () => {
    try {
      const { data } = await api.get('/admin/bookings');
      setBookings(data);
    } catch (error) {
      console.error('Error fetching admin bookings', error);
      setErrorMessage('Failed to load student bookings.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmTakeBack = async () => {
    if (!takeBackTarget) return;
    setProcessing(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.delete(`/admin/bookings/${takeBackTarget._id}/revoke`);
      setBookings(prev => prev.filter(b => b._id !== takeBackTarget._id));
      setStatusMessage(data.message || 'Room taken back, booking cancelled, and refund initiated.');
      setTakeBackTarget(null);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Error taking back room.');
      setTakeBackTarget(null);
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmDeleteBooking = async () => {
    if (!deleteTarget) return;
    setProcessing(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.delete(`/admin/bookings/${deleteTarget._id}`);
      setBookings(prev => prev.filter(b => b._id !== deleteTarget._id));
      setStatusMessage(data.message || 'Booking deleted from active list.');
      setDeleteTarget(null);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Error deleting booking.');
      setDeleteTarget(null);
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading student bookings...</div>;

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-6">Student Bookings</h1>

      {statusMessage && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-600 shadow-sm">
          No confirmed student bookings found.
        </div>
      ) : (
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="p-4 font-bold text-slate-700">Room Details</th>
                  <th className="p-4 font-bold text-slate-700">Student Info</th>
                  <th className="p-4 font-bold text-slate-700">Payment</th>
                  <th className="p-4 font-bold text-slate-700">Booked At</th>
                  <th className="p-4 font-bold text-right text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map(row => (
                  <tr key={row._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 align-top">
                      <div className="flex items-center gap-2">
                        <BedDouble className="text-primary-500" size={18} />
                        <span className="font-bold text-slate-800">
                          Block {row.roomId?.block} - Room {row.roomId?.roomNumber}
                        </span>
                      </div>
                      <div className="text-sm text-slate-500 mt-1 pl-6">
                        Bed {row.bedNumber} ({row.roomId?.sharing} Sharing {row.roomId?.type})
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="flex items-center gap-2">
                        <User className="text-blue-500" size={18} />
                        <span className="font-semibold text-slate-800">
                          {row.studentId?.name || 'Unknown Student'}
                        </span>
                      </div>
                      <div className="text-sm text-slate-500 mt-1 pl-6 font-mono">
                        {row.studentId?.userId || 'N/A'}
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-bold font-mono">
                        {row.paymentStatus}
                      </span>
                    </td>
                    <td className="p-4 align-top text-sm text-slate-600">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-4 align-top text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setTakeBackTarget(row)}
                          className="bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white px-3 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                        >
                          <ShieldBan size={15} /> Take Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="bg-red-50 text-red-600 hover:bg-red-600 hover:text-white px-3 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                        >
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Take Back Room Confirmation Modal */}
      {takeBackTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="takeback-modal-title">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                <ShieldBan size={22} />
              </div>
              <div>
                <h2 id="takeback-modal-title" className="text-xl font-bold text-slate-800">Take Back Room?</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to take back this room? The student&apos;s booking will be cancelled, the room allocation will be released, and the refund process will be initiated.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 mb-6 text-xs text-slate-700 border border-slate-200 space-y-1">
              <div className="font-semibold">
                Student: {takeBackTarget.studentId?.name || 'Unknown'} ({takeBackTarget.studentId?.userId || 'N/A'})
              </div>
              <div className="font-mono text-slate-600">
                Block {takeBackTarget.roomId?.block} • Room {takeBackTarget.roomId?.roomNumber} • Bed {takeBackTarget.bedNumber}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => setTakeBackTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={handleConfirmTakeBack}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                {processing ? <><Loader2 size={15} className="animate-spin" /> Processing...</> : 'Confirm Take Back'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Booking Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                <Trash2 size={22} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">Delete Booking?</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to remove this booking from the active list? The room bed will be released while payment and booking history remain preserved.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={processing}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={handleConfirmDeleteBooking}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-semibold text-sm flex items-center gap-2"
              >
                {processing ? <><Loader2 size={15} className="animate-spin" /> Deleting...</> : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
