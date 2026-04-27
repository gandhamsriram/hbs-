import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Users, BedDouble, CheckCircle, Activity, Banknote } from 'lucide-react';

export default function AdminDashboard() {
  const [slot, setSlot] = useState({ isOpen: false });
  const [stats, setStats] = useState({ totalRooms: 0, pending: 0, booked: 0 });
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [{ data: s }, { data: r }, { data: p }, { data: l }] = await Promise.all([
      api.get('/admin/slot'),
      api.get('/admin/rooms'),
      api.get('/admin/pending-bookings'),
      api.get('/admin/finance-logs')
    ]);
    
    setSlot(s);
    setLogs(l.slice(0, 5)); // recent 5

    let bookedCount = 0;
    r.forEach(room => room.beds.forEach(b => { if (b.status === 'Booked') bookedCount++; }));
    
    setStats({
      totalRooms: r.length,
      pending: p.length,
      booked: bookedCount
    });
  };

  const toggleSlot = async () => {
    const payload = { isOpen: !slot.isOpen, openTime: !slot.isOpen ? new Date() : null, closeTime: null };
    await api.put('/admin/slot', payload);
    fetchData();
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-800">Operational Dashboard</h1>
        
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard title="Total Rooms" value={stats.totalRooms} icon={<BedDouble size={24} />} color="blue" />
        <StatCard title="Booked Beds" value={stats.booked} icon={<CheckCircle size={24} />} color="emerald" />
        <StatCard title="Pending Transactions" value={stats.pending} icon={<Activity size={24} />} color="amber" />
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
                  <td className="px-4 py-3 font-bold">₹{log.amount}</td>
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
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-6">
      <div className={`p-4 rounded-xl border ${colors[color]}`}>
        {icon}
      </div>
      <div>
        <p className="text-slate-500 text-sm font-medium mb-1">{title}</p>
        <h3 className="text-3xl font-bold text-slate-800">{value}</h3>
      </div>
    </div>
  );
}
