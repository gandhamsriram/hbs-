import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BedDouble, CalendarClock, CreditCard, IndianRupee, Sparkles, UtensilsCrossed, FileDown, Loader2, Hash, AlertTriangle, Bell, RotateCcw, Mail } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { formatINR, getRoomPrice } from '../utils/pricing';
import { downloadReceiptPdf, downloadRefundReceiptPdf } from '../utils/receipt';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadingRefundId, setDownloadingRefundId] = useState(null);
  const { user } = useAuth();

  const socket = useSocket();

  useEffect(() => {
    fetchBookings();
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    
    const handleRefresh = () => {
      fetchBookings();
      fetchNotifications();
    };

    socket.on('bookingRevoked', handleRefresh);
    socket.on('roomsChanged', handleRefresh);
    socket.on('financeUpdated', handleRefresh);
    socket.on('notificationCreated', handleRefresh);
    socket.on('laundryUpdated', handleRefresh);

    return () => {
      socket.off('bookingRevoked', handleRefresh);
      socket.off('roomsChanged', handleRefresh);
      socket.off('financeUpdated', handleRefresh);
      socket.off('notificationCreated', handleRefresh);
      socket.off('laundryUpdated', handleRefresh);
    };
  }, [socket]);

  const fetchBookings = async () => {
    try {
      const { data } = await api.get('/student/bookings/my');
      setBookings(data.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (error) {
      console.error("Error fetching bookings", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/student/notifications');
      setNotifications(data);
    } catch (error) {
      console.error("Error fetching notifications", error);
    }
  };

  const handleDownloadReceipt = async (bookingId) => {
    setDownloadingId(bookingId);
    try {
      await downloadReceiptPdf(bookingId, user?.userId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to download payment receipt.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadRefundReceipt = async (bookingId) => {
    setDownloadingRefundId(bookingId);
    try {
      await downloadRefundReceiptPdf(bookingId, user?.userId);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to download refund receipt.');
    } finally {
      setDownloadingRefundId(null);
    }
  };

  const getRefundMessage = (booking) => {
    const amountStr = formatINR(booking.refundAmount ?? booking.amountPaid ?? 0);
    switch (booking.refundStatus) {
      case 'REFUND INITIATED':
        return `Your booking has been cancelled by the administrator. Your refund of ${amountStr} has been initiated and will be credited to your original payment method.`;
      case 'REFUND PROCESSING':
        return 'Your refund is currently being processed. Please check again later.';
      case 'REFUND CREDITED':
      case 'REFUNDED':
        return `Your room booking has been cancelled successfully. Your refund of ${amountStr} has been credited to your original payment method.`;
      case 'REFUND FAILED':
        return 'Your refund could not be completed. Please contact the hostel administrator.';
      default:
        return null;
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-6">My Bookings</h1>

      {notifications.length > 0 && (
        <div className="mb-8 space-y-3">
          {notifications.slice(0, 3).map((n) => (
            <div
              key={n._id}
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                n.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <Bell size={18} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">{n.title}</p>
                <p className="text-sm mt-0.5">{n.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="text-slate-500">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-600 shadow-sm">
          You haven't booked any rooms yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {bookings.map(booking => {
            const isCancelled = booking.status === 'Cancelled';
            const refundMsg = getRefundMessage(booking);
            const paidAmount = booking.amountPaid ?? getRoomPrice(booking.roomId?.sharing, booking.roomId?.type, booking.roomId?.price);
            return (
            <div key={booking._id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
              <div className={`absolute top-0 left-0 w-full h-2 ${booking.status === 'Confirmed' ? 'bg-emerald-500' : isCancelled ? 'bg-red-500' : 'bg-slate-300'}`} />
              
              <div className="flex justify-between items-start mb-4 mt-2 gap-2">
                <div>
                  <h3 className="text-2xl font-bold text-slate-800">
                    Room {booking.roomId?.roomNumber || 'N/A'}
                  </h3>
                  <span className="text-sm font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md mt-1 inline-block">
                    Hostel Block {booking.roomId?.block || 'N/A'}
                  </span>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                  booking.status === 'Confirmed' ? 'bg-emerald-100 text-emerald-700' : 
                  isCancelled ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {isCancelled ? 'BOOKING CANCELLED' : booking.status}
                </div>
              </div>

              {isCancelled && (
                <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle size={14} className="shrink-0" />
                    Your hostel room booking has been cancelled by the administrator.
                  </div>
                  {refundMsg && <p className="text-slate-700 leading-relaxed">{refundMsg}</p>}
                </div>
              )}

              {/* Booking Progress Tracker */}
              <div className="mb-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                  Booking Progress Tracker
                </p>
                {!isCancelled ? (
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    {['Room Selected', 'Payment Completed', 'Booking Confirmed', 'Room Allocated', 'Booking Active'].map((stage, idx) => (
                      <div key={stage} className="flex-1 flex flex-col items-center text-center">
                        <div className="w-5 h-5 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center mb-1">
                          {idx + 1}
                        </div>
                        <span className="text-slate-700 font-semibold leading-tight">{stage}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    {[
                      { label: 'Booking Cancelled', done: true },
                      { label: 'Refund Initiated', done: booking.refundStatus !== 'NONE' },
                      { label: 'Refund Processing', done: ['REFUND PROCESSING', 'REFUND CREDITED', 'REFUNDED'].includes(booking.refundStatus) },
                      { label: 'Refund Credited', done: ['REFUND CREDITED', 'REFUNDED'].includes(booking.refundStatus) }
                    ].map((st, idx) => (
                      <div key={st.label} className="flex-1 flex flex-col items-center text-center">
                        <div className={`w-5 h-5 rounded-full font-bold flex items-center justify-center mb-1 ${st.done ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                          {idx + 1}
                        </div>
                        <span className={`font-semibold leading-tight ${st.done ? 'text-slate-800' : 'text-slate-400'}`}>{st.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <BedDouble size={20} className="text-primary-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Bed Number</p>
                    <p className="font-semibold text-slate-800">Bed {booking.bedNumber}</p>
                  </div>
                </div>

                <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <IndianRupee size={20} className="text-primary-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Original Amount Paid</p>
                    <p className="font-semibold text-slate-800 font-mono">
                      {formatINR(paidAmount)}
                    </p>
                  </div>
                </div>

                {booking.studentEmail && (
                  <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <Mail size={20} className="text-primary-500" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Registered Email</p>
                      <p className="font-mono text-xs font-semibold text-slate-700 truncate">{booking.studentEmail}</p>
                    </div>
                  </div>
                )}

                {booking.transactionId && (
                  <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <Hash size={20} className="text-slate-500" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Transaction ID</p>
                      <p className="font-mono text-xs font-semibold text-slate-700 truncate">{booking.transactionId}</p>
                    </div>
                  </div>
                )}

                {booking.refundStatus && booking.refundStatus !== 'NONE' && (
                  <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-600 flex items-center gap-1.5">
                        <RotateCcw size={14} className="text-amber-600" /> Refund Status
                      </span>
                      <span className={`px-2 py-0.5 rounded-full font-bold border ${
                        booking.refundStatus === 'REFUND CREDITED' || booking.refundStatus === 'REFUNDED'
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                          : booking.refundStatus === 'REFUND FAILED'
                            ? 'bg-red-100 text-red-700 border-red-200'
                            : booking.refundStatus === 'REFUND PROCESSING'
                              ? 'bg-orange-100 text-orange-800 border-orange-200'
                              : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                      }`}>
                        {booking.refundStatus === 'REFUNDED' ? 'REFUND CREDITED' : booking.refundStatus}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Refund Amount</span>
                      <span className="font-mono font-bold text-slate-800">{formatINR(booking.refundAmount ?? paidAmount)}</span>
                    </div>
                    {booking.refundTransactionId && (
                      <div className="flex justify-between text-slate-600">
                        <span>Refund Ref ID</span>
                        <span className="font-mono font-semibold text-slate-800">{booking.refundTransactionId}</span>
                      </div>
                    )}
                    {booking.refundDate && (
                      <div className="flex justify-between text-slate-500">
                        <span>Refund Date</span>
                        <span>{new Date(booking.refundDate).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center text-slate-600 gap-2 bg-blue-50/50 p-3 rounded-xl border border-blue-100">
                    <Sparkles size={16} className="text-blue-600 shrink-0" />
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Laundry</p>
                      <p className="text-xs font-semibold text-slate-800">
                        {booking.laundrySelected ? (booking.laundrySubscription?.status || 'Active') : 'Not Selected'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center text-slate-600 gap-2 bg-emerald-50/50 p-3 rounded-xl border border-emerald-100">
                    <UtensilsCrossed size={16} className="text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Mess</p>
                      <p className="text-xs font-semibold text-emerald-700">
                        {booking.messIncluded !== false ? 'Included' : 'Not Included'}
                      </p>
                    </div>
                  </div>
                </div>

                {booking.laundrySelected && booking.laundrySubscription && (
                  <div className="bg-blue-50/70 border border-blue-200 p-3.5 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between font-bold text-blue-900">
                      <span>Laundry Subscription ({booking.laundrySubscription.status})</span>
                      <span className="font-mono">{formatINR(booking.laundrySubscription.pricePaid)}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="bg-white rounded-lg p-1.5 border border-blue-100">
                        <div className="text-[10px] text-slate-400 uppercase">Total</div>
                        <div className="font-bold text-slate-800">{booking.laundrySubscription.totalWashes}</div>
                      </div>
                      <div className="bg-white rounded-lg p-1.5 border border-blue-100">
                        <div className="text-[10px] text-slate-400 uppercase">Used</div>
                        <div className="font-bold text-slate-800">{booking.laundrySubscription.usedWashes}</div>
                      </div>
                      <div className="bg-white rounded-lg p-1.5 border border-blue-100">
                        <div className="text-[10px] text-slate-400 uppercase">Remaining</div>
                        <div className="font-bold text-primary-700">{booking.laundrySubscription.remainingWashes}</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Expires: {new Date(booking.laundrySubscription.expiresAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                )}

                <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <CreditCard size={20} className="text-emerald-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Payment Status</p>
                    <p className="font-semibold text-slate-800">{booking.paymentStatus}</p>
                  </div>
                </div>

                <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <CalendarClock size={20} className="text-blue-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Booking Date</p>
                    <p className="font-semibold text-slate-800">{new Date(booking.createdAt).toLocaleString()}</p>
                    {booking.cancelledAt && (
                      <p className="text-xs text-red-600 mt-0.5">
                        Cancelled: {new Date(booking.cancelledAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                {booking.paymentStatus === 'Success' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadReceipt(booking._id)}
                    disabled={downloadingId === booking._id}
                    className="w-full mt-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-70 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md shadow-primary-500/20"
                  >
                    {downloadingId === booking._id ? (
                      <>
                        <Loader2 size={18} className="animate-spin" /> Downloading PDF...
                      </>
                    ) : (
                      <>
                        <FileDown size={18} /> Download Payment Receipt (PDF)
                      </>
                    )}
                  </button>
                )}

                {(booking.refundStatus === 'REFUND CREDITED' || booking.refundStatus === 'REFUNDED') && (
                  <button
                    type="button"
                    onClick={() => handleDownloadRefundReceipt(booking._id)}
                    disabled={downloadingRefundId === booking._id}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md shadow-emerald-500/20"
                  >
                    {downloadingRefundId === booking._id ? (
                      <>
                        <Loader2 size={18} className="animate-spin" /> Downloading Refund PDF...
                      </>
                    ) : (
                      <>
                        <FileDown size={18} /> Download Refund Receipt (PDF)
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
