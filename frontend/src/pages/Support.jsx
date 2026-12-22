import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { LifeBuoy, Send, CheckCircle2, Clock, AlertCircle, ImagePlus, Mail, KeyRound } from 'lucide-react';

const CATEGORIES = [
  'Room Maintenance',
  'Electrical Problems',
  'Water Problems',
  'Mess Services',
  'Laundry Services',
  'Other Hostel Issues'
];

export default function Support() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [blockedLaundry, setBlockedLaundry] = useState([]);
  const [selectedUnblockId, setSelectedUnblockId] = useState('');
  const [unblockReason, setUnblockReason] = useState('');
  const [unblockSubmitting, setUnblockSubmitting] = useState(false);
  const [unblockMsg, setUnblockMsg] = useState('');
  const [unblockErr, setUnblockErr] = useState('');
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setStudentEmail(user?.email || '');
    api.get('/student/profile')
      .then(({ data }) => {
        if (data?.email) setStudentEmail(data.email);
      })
      .catch(() => {});
  }, [user]);
  const [form, setForm] = useState({
    category: CATEGORIES[0],
    subject: '',
    description: '',
    imageAttachment: ''
  });

  const fetchComplaints = useCallback(async () => {
    try {
      const [{ data: complaintsData }, { data: laundryData }] = await Promise.all([
        api.get('/student/complaints'),
        api.get('/student/laundry/summary').catch(() => ({ data: { requests: [] } }))
      ]);
      setComplaints(complaintsData);
      const locked = (laundryData?.requests || []).filter(
        (r) => r.status === 'READY FOR COLLECTION' && r.collectionCodeLocked
      );
      setBlockedLaundry(locked);
      const params = new URLSearchParams(location.search);
      const queryId = params.get('unblockRequestId');
      if (queryId && locked.some((r) => r._id === queryId)) {
        setSelectedUnblockId(queryId);
      } else if (locked.length > 0) {
        setSelectedUnblockId((prev) => (locked.some((r) => r._id === prev) ? prev : locked[0]._id));
      } else {
        setSelectedUnblockId('');
      }
    } catch (err) {
      console.error('Failed to load complaints', err);
    } finally {
      setLoading(false);
    }
  }, [location.search]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  useRealtimeSync(['complaintsChanged', 'laundryUpdated', 'notificationCreated'], fetchComplaints, { intervalMs: 4000 });

  const handleUnblockSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUnblockId || unblockSubmitting) return;
    setUnblockMsg('');
    setUnblockErr('');
    setUnblockSubmitting(true);
    try {
      const { data } = await api.post('/student/complaints/unblock-request', {
        laundryRequestId: selectedUnblockId,
        reason: unblockReason.trim()
      });
      setUnblockMsg(data.message || 'Unblock request submitted.');
      setUnblockReason('');
      await fetchComplaints();
    } catch (err) {
      setUnblockErr(err.response?.data?.message || 'Failed to submit unblock request.');
    } finally {
      setUnblockSubmitting(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      alert('Image must be under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, imageAttachment: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/student/complaints', form);
      setStatusMsg(data.message || 'Complaint submitted successfully.');
      setForm({ category: CATEGORIES[0], subject: '', description: '', imageAttachment: '' });
      fetchComplaints();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
          <LifeBuoy size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Help &amp; Support</h1>
          <p className="text-slate-500">Raise hostel maintenance or service complaints and track their progress</p>
        </div>
      </div>

      {/* Email Support Card */}
      <div className="mb-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-primary-50 text-primary-600 rounded-xl shrink-0">
            <Mail size={20} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">Email Support – Contact HostelEase Administration</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Need direct assistance with room booking, payments, refunds, laundry, mess, or maintenance? Email{' '}
              <a
                href="mailto:admin.hostelease@gmail.com?subject=HostelEase%20Student%20Support%20Request"
                className="text-primary-600 hover:underline font-semibold"
              >
                admin.hostelease@gmail.com
              </a>
            </p>
            {studentEmail && (
              <p className="text-xs text-slate-500 mt-1">
                Your Registered Email: <span className="font-mono font-semibold text-slate-700">{studentEmail}</span>
              </p>
            )}
          </div>
        </div>
        <a
          href="mailto:admin.hostelease@gmail.com?subject=HostelEase%20Student%20Support%20Request"
          className="inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shrink-0 transition-colors"
        >
          <Mail size={16} /> Contact Admin
        </a>
      </div>

      {/* Laundry Collection Code Unblock Request Card */}
      {blockedLaundry.length > 0 && (() => {
        const selectedReq = blockedLaundry.find((r) => r._id === selectedUnblockId) || blockedLaundry[0];
        const pendingForSelected = complaints.some(
          (c) =>
            c.requestType === 'LAUNDRY_CODE_UNBLOCK' &&
            String(c.laundryRequestId) === String(selectedReq?._id) &&
            c.unblockStatus === 'PENDING'
        );
        return (
          <div className="mb-8 bg-red-50/70 p-6 rounded-2xl border border-red-200 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-red-100 text-red-700 rounded-xl shrink-0">
                <KeyRound size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-red-900">Request Code Unblock</h2>
                <p className="text-xs text-red-700 mt-0.5">
                  Your 4-digit laundry collection code is blocked after 3 incorrect attempts. Submit an unblock request for admin review.
                </p>
              </div>
            </div>

            {unblockMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                <CheckCircle2 size={16} /> {unblockMsg}
              </div>
            )}
            {unblockErr && (
              <div className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle size={16} /> {unblockErr}
              </div>
            )}

            <form onSubmit={handleUnblockSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-red-900 mb-1">Blocked Laundry Request</label>
                <select
                  className="w-full px-3 py-2 border border-red-200 rounded-lg bg-white text-sm font-mono"
                  value={selectedReq?._id || ''}
                  onChange={(e) => setSelectedUnblockId(e.target.value)}
                >
                  {blockedLaundry.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.requestId} ({user?.userId || r.rollNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-900 mb-1">Short Reason</label>
                <input
                  type="text"
                  required
                  disabled={pendingForSelected}
                  className="w-full px-3 py-2 border border-red-200 rounded-lg bg-white text-sm disabled:bg-slate-100"
                  placeholder="e.g. Wrong code entered by mistake"
                  value={unblockReason}
                  onChange={(e) => setUnblockReason(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={unblockSubmitting || pendingForSelected}
                className="bg-red-600 hover:bg-red-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold px-4 py-2 rounded-xl text-sm flex items-center justify-center gap-2"
              >
                <KeyRound size={15} />
                {pendingForSelected
                  ? 'Pending Admin Review'
                  : unblockSubmitting
                    ? 'Submitting...'
                    : 'Request Code Unblock'}
              </button>
            </form>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Submit a Complaint</h2>
          {statusMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 size={16} /> {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} /> {errorMsg}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Complaint Category</label>
              <select
                className="w-full px-3 py-2 border rounded-lg bg-white text-sm"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="Brief summary of the issue"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Description</label>
              <textarea
                rows={4}
                required
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="Describe the issue in detail..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Optional Image Attachment</label>
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed rounded-lg text-xs text-slate-500 cursor-pointer hover:border-primary-400">
                <ImagePlus size={16} className="text-primary-600" />
                <span>{form.imageAttachment ? 'Image attached' : 'Upload image (max 1 MB)'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-70 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm"
            >
              <Send size={16} /> {submitting ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <p className="text-slate-500">Loading complaints...</p>
          ) : complaints.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
              You have not submitted any complaints yet.
            </div>
          ) : (
            complaints.map((c) => (
              <div key={c._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <span className="text-xs font-semibold text-primary-600 bg-primary-50 px-2.5 py-0.5 rounded-full">
                      {c.category}
                    </span>
                    <h3 className="text-lg font-bold text-slate-800 mt-1">{c.subject}</h3>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {c.requestType === 'LAUNDRY_CODE_UNBLOCK' ? (
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        c.unblockStatus === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : c.unblockStatus === 'REJECTED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {c.unblockStatus || 'PENDING'}
                      </span>
                    ) : (
                      <>
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                          Priority: {c.priority}
                        </span>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          c.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : c.status === 'In Progress'
                              ? 'bg-blue-100 text-blue-700'
                              : c.status === 'Under Review'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}>
                          {c.status}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {c.requestType === 'LAUNDRY_CODE_UNBLOCK' && (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex flex-wrap gap-4">
                    <span><strong>Laundry Request ID:</strong> <span className="font-mono">{c.laundryRequestCode}</span></span>
                    <span><strong>Roll Number:</strong> <span className="font-mono">{c.studentRollNumber || user?.userId}</span></span>
                  </div>
                )}
                <p className="text-sm text-slate-600">{c.description}</p>
                {c.imageAttachment && (
                  <img src={c.imageAttachment} alt="Attachment" className="max-h-40 rounded-xl border border-slate-200 mt-2" />
                )}
                {c.resolutionRemarks && (
                  <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-xs text-emerald-800">
                    <strong>Admin Remarks:</strong> {c.resolutionRemarks}
                  </div>
                )}
                <div className="text-xs text-slate-400 flex items-center gap-1 pt-1">
                  <Clock size={12} /> Submitted: {new Date(c.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
