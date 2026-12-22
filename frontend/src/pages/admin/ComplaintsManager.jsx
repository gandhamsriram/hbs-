import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { LifeBuoy, CheckCircle2, Mail } from 'lucide-react';

export default function ComplaintsManager() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ priority: 'Medium', status: 'Under Review', resolutionRemarks: '' });

  const fetchComplaints = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const { data } = await api.get('/admin/complaints');
      setComplaints(data);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints(true);
  }, []);

  useRealtimeSync(['complaintsChanged', 'adminNotificationCreated'], () => fetchComplaints(false), { intervalMs: 4000 });

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/admin/complaints/${editing._id}`, form);
      setEditing(null);
      fetchComplaints();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update complaint.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
          <LifeBuoy size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Help &amp; Support Tickets</h1>
          <p className="text-slate-500">
            Review student complaints or respond via official support email ({' '}
            <a href="mailto:admin.hostelease@gmail.com" className="text-primary-600 hover:underline font-medium">
              admin.hostelease@gmail.com
            </a>
            )
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-slate-500">Loading complaints...</p>
      ) : complaints.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border text-center text-slate-500">No complaints submitted yet.</div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => (
            <div key={c._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold bg-primary-50 text-primary-700 px-2.5 py-0.5 rounded-full">{c.category}</span>
                  <span className="text-xs font-mono text-slate-500">{c.studentId?.userId} ({c.studentId?.name})</span>
                  <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">Priority: {c.priority}</span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${c.status === 'Resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{c.status}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-800">{c.subject}</h3>
                <p className="text-sm text-slate-600">{c.description}</p>
                {c.resolutionRemarks && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                    <strong>Resolution:</strong> {c.resolutionRemarks}
                  </p>
                )}
              </div>

              <div className="shrink-0 flex items-start gap-2">
                {c.studentId?.email && (
                  <a
                    href={`mailto:${c.studentId.email}?subject=${encodeURIComponent(`Re: ${c.subject} (HostelEase Support)`)}`}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
                  >
                    <Mail size={14} /> Reply
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditing(c);
                    setForm({ priority: c.priority, status: c.status, resolutionRemarks: c.resolutionRemarks || '' });
                  }}
                  className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <CheckCircle2 size={15} /> Update Ticket
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <h2 className="text-xl font-bold text-slate-800 mb-4">Update Support Ticket</h2>
            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Priority</label>
                <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  <option>Low</option><option>Medium</option><option>High</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Status</label>
                <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option>Submitted</option><option>Under Review</option><option>In Progress</option><option>Resolved</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Resolution Remarks</label>
                <textarea rows={3} className="w-full px-3 py-2 border rounded-lg" value={form.resolutionRemarks} onChange={(e) => setForm({ ...form, resolutionRemarks: e.target.value })} placeholder="Add resolution notes..." />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border text-slate-600">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-primary-600 text-white font-bold">Save Update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
