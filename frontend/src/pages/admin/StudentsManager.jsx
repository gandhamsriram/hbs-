import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { Users, Search, Eye, Power, X } from 'lucide-react';
import { formatINR } from '../../utils/pricing';

export default function StudentsManager() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  const fetchStudents = async (q = search, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const { data } = await api.get('/admin/students', { params: { search: q } });
      setStudents(data);
    } catch (err) {
      console.error('Failed to load students', err);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents('', true);
  }, []);

  useRealtimeSync(['studentsChanged', 'roomBooked', 'bookingRevoked', 'laundryUpdated'], () => fetchStudents(search, false), { intervalMs: 4000 });

  const handleToggleStatus = async (st) => {
    if (!window.confirm(`${st.isActive ? 'Deactivate' : 'Activate'} student ${st.userId}?`)) return;
    try {
      await api.put(`/admin/students/${st._id}/status`, { isActive: !st.isActive });
      fetchStudents(search);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const openDetails = async (id) => {
    try {
      const { data } = await api.get(`/admin/students/${id}`);
      setDetail(data);
    } catch (err) {
      alert('Failed to load student details.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
            <Users size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Student Management</h1>
            <p className="text-slate-500">Search registered students, inspect allocations, and manage account status</p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by roll number or name..."
            className="w-full pl-9 pr-3 py-2 border rounded-xl text-sm bg-white"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              fetchStudents(e.target.value);
            }}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
              <tr>
                <th className="p-4">Roll Number</th>
                <th className="p-4">Name &amp; Email</th>
                <th className="p-4">Room Allocation</th>
                <th className="p-4">Laundry</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="6" className="p-8 text-center">Loading students...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan="6" className="p-8 text-center text-slate-500">No students found.</td></tr>
              ) : students.map((st) => (
                <tr key={st._id} className="hover:bg-slate-50">
                  <td className="p-4 font-mono font-bold text-slate-800">{st.userId}</td>
                  <td className="p-4">
                    <div className="font-semibold text-slate-800">{st.name}</div>
                    <div className="text-xs text-slate-500">{st.email}</div>
                  </td>
                  <td className="p-4 text-xs font-mono">{st.activeRoom || 'Not Allocated'}</td>
                  <td className="p-4 text-xs">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${st.laundryStatus === 'Active' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                      {st.laundryStatus}{st.remainingWashes != null ? ` (${st.remainingWashes} left)` : ''}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${st.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {st.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button type="button" onClick={() => openDetails(st._id)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700">
                      <Eye size={14} /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(st)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${st.isActive ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                    >
                      <Power size={14} /> {st.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 max-h-[85vh] overflow-y-auto animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{detail.student.name}</h2>
                <p className="text-xs font-mono text-slate-500">{detail.student.userId} • {detail.student.email}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="p-1 text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 grid grid-cols-2 gap-2 text-xs">
                <div><span className="text-slate-400">Mobile:</span> {detail.student.mobileNumber || '-'}</div>
                <div><span className="text-slate-400">Emergency:</span> {detail.student.emergencyContact || '-'}</div>
                <div><span className="text-slate-400">Course/Branch:</span> {detail.student.course || '-'} {detail.student.branch || ''}</div>
                <div><span className="text-slate-400">Assigned Block:</span> {detail.student.assignedBlock || '-'}</div>
              </div>

              <div>
                <h3 className="font-bold text-slate-700 mb-2">Booking History ({detail.bookings.length})</h3>
                {detail.bookings.length === 0 ? <p className="text-xs text-slate-500">No bookings.</p> : (
                  <div className="space-y-2">
                    {detail.bookings.map((b) => (
                      <div key={b._id} className="p-2.5 bg-slate-50 rounded-xl border text-xs flex justify-between">
                        <span>Block {b.roomId?.block} Room {b.roomId?.roomNumber} • Bed {b.bedNumber}</span>
                        <span className="font-bold">{b.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-700 mb-2">Payment History ({detail.payments.length})</h3>
                {detail.payments.length === 0 ? <p className="text-xs text-slate-500">No payments.</p> : (
                  <div className="space-y-2">
                    {detail.payments.map((p) => (
                      <div key={p._id} className="p-2.5 bg-slate-50 rounded-xl border text-xs flex justify-between">
                        <span className="font-mono">{p._id}</span>
                        <span className="font-mono font-bold">{formatINR(p.amount)} ({p.status})</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
