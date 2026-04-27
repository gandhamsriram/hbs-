import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { History } from 'lucide-react';

export default function FinanceLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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
    fetchLogs();
  }, []);

  return (
    <div className="max-w-6xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
          <History size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Finance & Transaction Logs</h1>
          <p className="text-slate-500">Immutable, read-only view of all payment attempts</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Transaction ID</th>
                <th className="px-6 py-4">Student ID (DB Ref)</th>
                <th className="px-6 py-4">Room ID (DB Ref)</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="6" className="text-center py-12">Loading logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-12 text-slate-500">No transactions recorded yet.</td></tr>
              ) : logs.map(log => (
                <tr key={log._id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-slate-400">{log._id}</td>
                  <td className="px-6 py-4 font-mono text-xs">{log.studentId?._id || log.studentId}</td>
                  <td className="px-6 py-4 font-mono text-xs">{log.roomId?._id || log.roomId}</td>
                  <td className="px-6 py-4 font-bold text-slate-700">₹{log.amount.toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${log.status === 'Success' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-red-100 text-red-700 border border-red-200'}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
