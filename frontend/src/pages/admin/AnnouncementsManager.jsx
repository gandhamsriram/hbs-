import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { Megaphone, Plus, Trash2, Pencil } from 'lucide-react';

export default function AnnouncementsManager() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: '', message: '', category: 'General Notice', priority: 'Normal', publishDate: '' });

  const fetchAnnouncements = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const { data } = await api.get('/admin/announcements');
      setList(data);
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements(true);
  }, []);

  useRealtimeSync(['announcementsChanged'], () => fetchAnnouncements(false), { intervalMs: 4000 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/admin/announcements/${editingId}`, form);
        setEditingId(null);
      } else {
        await api.post('/admin/announcements', form);
      }
      setForm({ title: '', message: '', category: 'General Notice', priority: 'Normal', publishDate: '' });
      fetchAnnouncements();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save announcement.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    await api.delete(`/admin/announcements/${id}`);
    fetchAnnouncements();
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-primary-100 text-primary-600 rounded-xl">
          <Megaphone size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Hostel Announcements</h1>
          <p className="text-slate-500">Publish important notices to all students</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Plus className="text-primary-500" /> {editingId ? 'Edit Announcement' : 'New Announcement'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Title</label>
              <input type="text" required className="w-full px-3 py-2 border rounded-lg" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mess Holiday Notice" />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Message</label>
              <textarea rows={3} required className="w-full px-3 py-2 border rounded-lg" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Announcement details..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Priority</label>
                <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  <option>Normal</option><option>Important</option><option>Urgent</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Publish Date</label>
                <input type="date" className="w-full px-3 py-2 border rounded-lg" value={form.publishDate} onChange={(e) => setForm({ ...form, publishDate: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-bold py-2.5 rounded-xl">
                {editingId ? 'Update Notice' : 'Publish Notice'}
              </button>
              {editingId && (
                <button type="button" onClick={() => { setEditingId(null); setForm({ title: '', message: '', category: 'General Notice', priority: 'Normal', publishDate: '' }); }} className="px-4 py-2.5 rounded-xl border text-slate-600">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading ? <p>Loading announcements...</p> : list.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border text-center text-slate-500">No announcements published yet.</div>
          ) : list.map((a) => (
            <div key={a._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex justify-between items-start gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-bold text-slate-800">{a.title}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${a.priority === 'Urgent' ? 'bg-red-100 text-red-700' : a.priority === 'Important' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                    {a.priority}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{a.message}</p>
                <p className="text-xs text-slate-400 mt-2">Published: {new Date(a.publishDate || a.createdAt).toLocaleDateString('en-IN')}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(a._id);
                    setForm({
                      title: a.title,
                      message: a.message,
                      category: a.category || 'General Notice',
                      priority: a.priority,
                      publishDate: a.publishDate ? new Date(a.publishDate).toISOString().slice(0, 10) : ''
                    });
                  }}
                  className="p-2 text-primary-600 hover:bg-primary-50 rounded-lg"
                >
                  <Pencil size={16} />
                </button>
                <button type="button" onClick={() => handleDelete(a._id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
