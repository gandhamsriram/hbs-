import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Activity } from 'lucide-react';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const { data } = await api.get('/admin/audit-log');
        setLogs(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  return (
    <div className="max-w-6xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-purple-100 text-purple-600 rounded-xl">
          <Activity size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">System Audit Logs</h1>
          <p className="text-slate-500">Track all administrative mutations inside the system.</p>
        </div>
      </div>

      <div className="space-y-4">
        {loading ? <p className="text-center py-12 text-slate-500">Loading audit trail...</p> : 
          logs.length === 0 ? <p className="text-center py-12 text-slate-500">No admin actions performed yet.</p> :
          logs.map(log => (
          <div key={log._id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-6 hover:shadow-md transition-shadow">
            <div className="md:w-1/4">
              <span className="inline-block px-3 py-1 bg-purple-50 text-purple-700 font-bold text-xs rounded-full mb-2">
                {log.action}
              </span>
              <p className="text-sm font-medium text-slate-800">Admin: {log.adminId ? log.adminId.userId : 'Unknown'}</p>
              <p className="text-xs text-slate-400 mt-1">{new Date(log.createdAt).toLocaleString()}</p>
            </div>
            
            <div className="md:w-3/4 bg-slate-50 p-4 rounded-xl font-mono text-xs text-slate-600 overflow-x-auto border border-slate-100">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="font-bold text-slate-400 mb-1 border-b border-slate-200 pb-1">Previous State</p>
                  <pre>{log.previousState ? JSON.stringify(log.previousState, null, 2) : 'null'}</pre>
                </div>
                <div>
                  <p className="font-bold text-slate-400 mb-1 border-b border-slate-200 pb-1">Target / Result</p>
                  <pre>{log.targetRecord ? JSON.stringify(log.targetRecord, null, 2) : 'Not tracked directly'}</pre>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
