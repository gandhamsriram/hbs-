import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { LifeBuoy, Send, CheckCircle2, Clock, AlertCircle, ImagePlus, Mail } from 'lucide-react';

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
  const { user } = useAuth();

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
  const socket = useSocket();

  const fetchComplaints = async () => {
    try {
      const { data } = await api.get('/student/complaints');
      setComplaints(data);
    } catch (err) {
      console.error('Failed to load complaints', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
    if (!socket) return;
    socket.on('complaintsChanged', fetchComplaints);
    return () => socket.off('complaintsChanged', fetchComplaints);
  }, [socket]);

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
                  <div className="flex items-center gap-2">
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
                  </div>
                </div>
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
