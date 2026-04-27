import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { BedDouble, CalendarClock, CreditCard } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const socket = useSocket();

  useEffect(() => {
    fetchBookings();
  }, []);

  useEffect(() => {
    if (!socket) return;
    
    const handleRevoked = (data) => {
      setBookings(prev => prev.map(b => 
        b._id === data.bookingId ? { ...b, status: 'Cancelled' } : b
      ));
    };

    socket.on('bookingRevoked', handleRevoked);

    return () => {
      socket.off('bookingRevoked', handleRevoked);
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

  return (
    <div className="max-w-5xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">My Previous Bookings</h1>

      {loading ? (
        <div className="text-slate-500">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-600 shadow-sm">
          You haven't booked any rooms yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {bookings.map(booking => (
            <div key={booking._id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
              <div className={`absolute top-0 left-0 w-full h-2 ${booking.status === 'Confirmed' ? 'bg-emerald-500' : booking.status === 'Cancelled' ? 'bg-red-500' : 'bg-slate-300'}`} />
              
              <div className="flex justify-between items-start mb-6 mt-2">
                <div>
                  <h3 className="text-2xl font-bold text-slate-800">
                    Room {booking.roomId?.roomNumber || 'N/A'}
                  </h3>
                  <span className="text-sm font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md mt-1 inline-block">
                    Block {booking.roomId?.block || 'N/A'}
                  </span>
                </div>
                <div className={`px-3 py-1 rounded-full text-sm font-bold ${
                  booking.status === 'Confirmed' ? 'bg-emerald-100 text-emerald-700' : 
                  booking.status === 'Cancelled' ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {booking.status}
                </div>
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
                  <CreditCard size={20} className="text-emerald-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Payment Status</p>
                    <p className="font-semibold text-slate-800">{booking.paymentStatus}</p>
                  </div>
                </div>

                <div className="flex items-center text-slate-600 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <CalendarClock size={20} className="text-blue-500" />
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Date</p>
                    <p className="font-semibold text-slate-800">{new Date(booking.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
