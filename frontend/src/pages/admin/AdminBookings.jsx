import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { ShieldBan, BedDouble, User } from 'lucide-react';

export default function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    try {
      const { data } = await api.get('/admin/bookings');
      setBookings(data);
    } catch (error) {
      console.error('Error fetching admin bookings', error);
      alert('Failed to load student bookings.');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (id) => {
    if (!window.confirm('Are you sure you want to revoke this room? The bed will immediately become available again.')) return;
    
    try {
      await api.delete(`/admin/bookings/${id}/revoke`);
      setBookings(prev => prev.filter(b => b._id !== id));
      alert('Booking revoked successfully.');
    } catch (error) {
      alert(error.response?.data?.message || 'Error revoking booking');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading student bookings...</div>;

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Student Bookings</h1>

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
                      <button 
                        onClick={() => handleRevoke(row._id)}
                        className="bg-red-50 text-red-600 hover:bg-red-600 hover:text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ml-auto"
                      >
                        <ShieldBan size={16} /> Take Back
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
