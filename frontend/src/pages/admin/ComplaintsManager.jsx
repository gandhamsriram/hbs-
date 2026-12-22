import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { LifeBuoy, CheckCircle2, Mail, KeyRound, XCircle } from 'lucide-react';

export default function ComplaintsManager() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [decidingId, setDecidingId] = useState(null);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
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

  const handleUnblockDecision = async (ticket, decision) => {
    if (decidingId) return;
    const label = decision === 'APPROVE' ? 'APPROVE & UNBLOCK' : 'REJECT';
    const note = window.prompt(
      `${label} collection code request for ${ticket.laundryRequestCode} (${ticket.studentRollNumber || ticket.studentId?.userId})?\nOptional admin note:`
    );
    if (note === null) return;

    setDecidingId(ticket._id);
    setActionMsg('');
    setActionErr('');
    try {
      const { data } = await api.post(`/admin/complaints/${ticket._id}/unblock-decision`, {
        decision,
        note: note.trim()
      });
      setActionMsg(data.message);
      await fetchComplaints(false);
    } catch (err) {
      setActionErr(err.response?.data?.message || 'Failed to process unblock request.');
    } finally {
      setDecidingId(null);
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

      {actionMsg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium">
          {actionMsg}
        </div>
      )}
      {actionErr && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {actionErr}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading complaints...</p>
      ) : complaints.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border text-center text-slate-500">No complaints submitted yet.</div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => {
            const isUnblock = c.requestType === 'LAUNDRY_CODE_UNBLOCK';
            return (
            <div key={c._id} className={`bg-white p-5 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between gap-4 ${isUnblock ? 'border-red-200' : 'border-slate-200'}`}>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${isUnblock ? 'bg-red-100 text-red-700' : 'bg-primary-50 text-primary-700'}`}>
                    {isUnblock ? 'CODE UNBLOCK REQUEST' : c.category}
                  </span>
                  <span className="text-xs font-mono text-slate-600 font-semibold">
                    {c.studentRollNumber || c.studentId?.userId}
                  </span>
                  {isUnblock && c.laundryRequestCode && (
                    <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-bold">
                      {c.laundryRequestCode}
                    </span>
                  )}
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    isUnblock
                      ? c.unblockStatus === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : c.unblockStatus === 'REJECTED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      : c.status === 'Resolved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                  }`}>
                    {isUnblock ? (c.unblockStatus || 'PENDING') : c.status}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-800">{c.subject}</h3>
                <p className="text-sm text-slate-600"><strong>Reason:</strong> {c.description}</p>
                <p className="text-xs text-slate-400">Requested: {new Date(c.createdAt).toLocaleString('en-IN')}</p>
                {c.resolutionRemarks && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                    <strong>Admin Decision:</strong> {c.resolutionRemarks}
                  </p>
                )}
              </div>

              <div className="shrink-0 flex items-start gap-2 flex-wrap">
                {isUnblock && c.unblockStatus === 'PENDING' ? (
                  <>
                    <button
                      type="button"
                      disabled={decidingId === c._id}
                      onClick={() => handleUnblockDecision(c, 'APPROVE')}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <KeyRound size={14} /> APPROVE &amp; UNBLOCK
                    </button>
                    <button
                      type="button"
                      disabled={decidingId === c._id}
                      onClick={() => handleUnblockDecision(c, 'REJECT')}
                      className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <XCircle size={14} /> REJECT
                    </button>
                  </>
                ) : !isUnblock ? (
                  <>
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
                  </>
                ) : null}
              </div>
            </div>
            );
          })}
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
