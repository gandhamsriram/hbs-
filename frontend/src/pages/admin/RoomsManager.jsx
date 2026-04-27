import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Plus, Trash2 } from 'lucide-react';

export default function RoomsManager() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // New Room Form
  const [form, setForm] = useState({ roomNumber: '', block: '', gender: 'Male', type: 'Non-AC', sharing: 2 });

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setLoading(true);
    const { data } = await api.get('/admin/rooms');
    setRooms(data);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/rooms', form);
      setForm({ roomNumber: '', block: '', gender: 'Male', type: 'Non-AC', sharing: 2 });
      fetchRooms();
    } catch (err) {
      alert('Error creating room: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this room forever?')) return;
    try {
      await api.delete(`/admin/rooms/${id}`);
      fetchRooms();
    } catch (err) {
      alert('Error deleting room');
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Room Management</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Create Form */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit sticky top-24">
          <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
            <Plus className="text-primary-500" /> Add New Room
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Room Number</label>
              <input required type="text" className="w-full px-3 py-2 border rounded-lg" value={form.roomNumber} onChange={e => setForm({...form, roomNumber: e.target.value})} placeholder="e.g. 101" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Block</label>
              <input required type="text" className="w-full px-3 py-2 border rounded-lg" value={form.block} onChange={e => setForm({...form, block: e.target.value})} placeholder="e.g. B" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Gender</label>
                <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}>
                  <option>Male</option><option>Female</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Type</label>
                <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
                  <option>AC</option><option>Non-AC</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Sharing Capacity</label>
              <select className="w-full px-3 py-2 border rounded-lg bg-white" value={form.sharing} onChange={e => setForm({...form, sharing: Number(e.target.value)})}>
                <option value={2}>2 Sharing</option><option value={4}>4 Sharing</option>
              </select>
            </div>
            <button type="submit" className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-2.5 rounded-lg mt-4 transition-colors">
              Create Room
            </button>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? <p>Loading rooms...</p> : rooms.map(room => (
            <div key={room._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-primary-200 transition-colors">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-xl font-bold text-slate-800">Room {room.roomNumber}</h3>
                  <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-xs font-bold font-mono">Block {room.block}</span>
                </div>
                <p className="text-sm text-slate-500">
                  {room.gender} • {room.sharing} Sharing {room.type} • {room.beds.filter(b=>b.status==='Available').length} beds available
                </p>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="flex -space-x-2">
                  {room.beds.map(b => (
                    <div key={b.bedNumber} title={`Bed ${b.bedNumber}: ${b.status}`} className={`w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-xs font-bold ${b.status === 'Booked' ? 'bg-emerald-100 text-emerald-700' : b.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                      {b.bedNumber}
                    </div>
                  ))}
                </div>
                <button onClick={() => handleDelete(room._id)} className="text-red-400 hover:text-red-600 p-2 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          ))}
          {!loading && rooms.length === 0 && <p className="text-slate-500 text-center py-12">No rooms created yet.</p>}
        </div>

      </div>
    </div>
  );
}
