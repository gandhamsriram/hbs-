import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { formatINR } from '../../utils/pricing';
import { Users, BedDouble, CheckCircle, Activity, Banknote, DoorOpen, Sparkles, FileDown, BarChart3, Mail } from 'lucide-react';

const REPORT_TYPES = [
  { key: 'students', label: 'Student List' },
  { key: 'rooms', label: 'Room Details' },
  { key: 'bookings', label: 'Booking Reports' },
  { key: 'finance', label: 'Finance Reports' },
  { key: 'refunds', label: 'Refund Reports' },
  { key: 'laundry', label: 'Laundry Subscriptions' }
];

export default function AdminDashboard() {
  const [slot, setSlot] = useState({ isOpen: false });
  const [analytics, setAnalytics] = useState({
    totalStudents: 0,
    totalRooms: 0,
    availableRooms: 0,
    occupiedRooms: 0,
    bookedBeds: 0,
    totalBookings: 0,
    activeBookings: 0,
    cancelledBookings: 0,
    successfulPaymentsCount: 0,
    totalRevenue: 0,
    pendingRefunds: 0,
    laundryRevenue: 0,
    activeLaundrySubscribers: 0,
    monthlyRevenue: [],
    laundryAnalytics: {
      totalRequests: 0,
      pendingRequests: 0,
      currentlyWashing: 0,
      readyForCollection: 0,
      collectedRequests: 0,
      recentRequests: []
    },
    sharingOccupancy: []
  });
  const [logs, setLogs] = useState([]);
  const socket = useSocket();

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchData();
    socket.on('roomsChanged', refresh);
    socket.on('roomBooked', refresh);
    socket.on('bookingRevoked', refresh);
    socket.on('roomUpdated', refresh);
    socket.on('roomDeleted', refresh);
    socket.on('financeUpdated', refresh);
    socket.on('laundryUpdated', refresh);
    return () => {
      socket.off('roomsChanged', refresh);
      socket.off('roomBooked', refresh);
      socket.off('bookingRevoked', refresh);
      socket.off('roomUpdated', refresh);
      socket.off('roomDeleted', refresh);
      socket.off('financeUpdated', refresh);
      socket.off('laundryUpdated', refresh);
    };
  }, [socket]);

  const fetchData = async () => {
    try {
      const [{ data: s }, { data: a }, { data: l }] = await Promise.all([
        api.get('/admin/slot'),
        api.get('/admin/analytics'),
        api.get('/admin/finance-logs')
      ]);
      setSlot(s);
      setAnalytics(a);
      setLogs(l.slice(0, 5));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  const toggleSlot = async () => {
    const payload = { isOpen: !slot.isOpen, openTime: !slot.isOpen ? new Date() : null, closeTime: null };
    await api.put('/admin/slot', payload);
    fetchData();
  };

  const handleExport = async (type, format) => {
    try {
      const res = await api.get(`/admin/reports/${type}?format=${format}`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `HostelEase_${type}_report.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      alert('Failed to export report.');
    }
  };

  const maxMonthly = Math.max(1, ...analytics.monthlyRevenue.map((m) => m.revenue));

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Analytics &amp; Operational Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <Mail size={13} className="text-primary-600" />
            Official Support Email:{' '}
            <a href="mailto:admin.hostelease@gmail.com" className="text-primary-600 hover:underline font-semibold">
              admin.hostelease@gmail.com
            </a>
          </p>
        </div>
        
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <span className="text-sm font-medium text-slate-600 px-2">Booking Slot</span>
          <button 
            onClick={toggleSlot}
            className={`px-6 py-2 rounded-lg font-bold text-sm transition-colors ${
              slot.isOpen ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-emerald-500 hover:bg-emerald-600 text-white'
            }`}
          >
            {slot.isOpen ? 'CLOSE SYSTEM' : 'OPEN SYSTEM'}
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <StatCard title="Total Students" value={analytics.totalStudents} icon={<Users size={22} />} color="blue" />
        <StatCard title="Total Rooms" value={analytics.totalRooms} icon={<BedDouble size={22} />} color="blue" />
        <StatCard title="Available Rooms" value={analytics.availableRooms} icon={<DoorOpen size={22} />} color="emerald" />
        <StatCard title="Occupied Rooms" value={analytics.occupiedRooms} icon={<CheckCircle size={22} />} color="amber" />
        <StatCard title="Total Bookings" value={analytics.totalBookings} icon={<Activity size={22} />} color="blue" />
        <StatCard title="Active Bookings" value={analytics.activeBookings} icon={<CheckCircle size={22} />} color="emerald" />
        <StatCard title="Cancelled Bookings" value={analytics.cancelledBookings} icon={<Activity size={22} />} color="amber" />
        <StatCard title="Successful Payments" value={analytics.successfulPaymentsCount} icon={<Banknote size={22} />} color="emerald" />
        <StatCard title="Pending Refunds" value={analytics.pendingRefunds} icon={<Activity size={22} />} color="amber" />
        <StatCard title="Active Laundry Plans" value={analytics.activeLaundrySubscribers} icon={<Sparkles size={22} />} color="blue" />
      </div>

      {/* Revenue & Occupancy Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 className="text-primary-600" size={20} /> Sharing-Wise Occupancy
            </h2>
            <span className="text-xs font-mono text-slate-500">{analytics.bookedBeds} beds booked</span>
          </div>
          <div className="space-y-3">
            {analytics.sharingOccupancy.map((row) => (
              <div key={row.sharing} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>{row.sharing} Sharing ({row.rooms} rooms)</span>
                  <span>{row.bookedBeds}/{row.totalBeds} beds ({row.occupancyRate}%)</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-600 rounded-full transition-all" style={{ width: `${row.occupancyRate}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Banknote className="text-emerald-600" size={20} /> Monthly &amp; Laundry Revenue
            </h2>
            <div className="text-right text-xs">
              <div className="font-bold text-slate-800 font-mono">Total: {formatINR(analytics.totalRevenue)}</div>
              <div className="text-primary-600 font-mono">Laundry: {formatINR(analytics.laundryRevenue)}</div>
            </div>
          </div>
          {analytics.monthlyRevenue.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No revenue recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {analytics.monthlyRevenue.map((m) => (
                <div key={m.month} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span className="font-mono">{m.month}</span>
                    <span className="font-mono text-slate-800">{formatINR(m.revenue)}</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((m.revenue / maxMonthly) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Report Export */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-8">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <FileDown className="text-primary-600" size={20} /> Export Reports (Excel / PDF)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REPORT_TYPES.map((rep) => (
            <div key={rep.key} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <span className="font-semibold text-sm text-slate-700">{rep.label}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => handleExport(rep.key, 'csv')} className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                  Excel
                </button>
                <button type="button" onClick={() => handleExport(rep.key, 'pdf')} className="px-2.5 py-1 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold">
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Banknote className="text-primary-500" /> Recent Finance Logs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Transaction ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <tr key={log._id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs">{log._id}</td>
                  <td className="px-4 py-3 font-bold font-mono">{formatINR(log.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${log.status === 'Success' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {logs.length === 0 && (<tr><td colSpan="4" className="text-center py-8">No recent transactions</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>

      {/* Laundry Analytics */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mt-8">
        <h2 className="text-xl font-bold text-slate-800 mb-5 flex items-center gap-2">
          <Sparkles className="text-primary-500" /> Laundry Analytics
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
          <StatCard title="Total Laundry Requests" value={analytics.laundryAnalytics?.totalRequests ?? 0} icon={<Sparkles size={20} />} color="blue" />
          <StatCard title="Pending Requests" value={analytics.laundryAnalytics?.pendingRequests ?? 0} icon={<Activity size={20} />} color="amber" />
          <StatCard title="Currently Washing" value={analytics.laundryAnalytics?.currentlyWashing ?? 0} icon={<Activity size={20} />} color="blue" />
          <StatCard title="Ready for Collection" value={analytics.laundryAnalytics?.readyForCollection ?? 0} icon={<CheckCircle size={20} />} color="amber" />
          <StatCard title="Collected Requests" value={analytics.laundryAnalytics?.collectedRequests ?? 0} icon={<CheckCircle size={20} />} color="emerald" />
        </div>
        <h3 className="text-sm font-bold text-slate-700 mb-3">Recent Laundry Requests</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">Roll Number</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {(analytics.laundryAnalytics?.recentRequests || []).map((lr) => (
                <tr key={lr._id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-bold">{lr.requestId}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{lr.rollNumber}</td>
                  <td className="px-4 py-3 text-xs">{lr.roomNumber !== 'N/A' ? `${lr.block} - ${lr.roomNumber}` : 'N/A'}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">{lr.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">{new Date(lr.createdAt).toLocaleString('en-IN')}</td>
                </tr>
              ))}
              {(analytics.laundryAnalytics?.recentRequests || []).length === 0 && (
                <tr>
                  <td colSpan="5" className="text-center py-6 text-slate-500">No laundry requests yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100'
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
      <div className={`p-3.5 rounded-xl border ${colors[color]}`}>
        {icon}
      </div>
      <div>
        <p className="text-slate-500 text-xs font-medium mb-1">{title}</p>
        <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
      </div>
    </div>
  );
}
