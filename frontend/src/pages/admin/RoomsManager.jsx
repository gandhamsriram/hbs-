import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { Plus, Trash2, Pencil, Check, X, AlertCircle, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { formatINR, getRoomPrice } from '../../utils/pricing';

const SHARING_OPTIONS = [2, 3, 4, 5, 6];

export default function RoomsManager() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [editPriceValue, setEditPriceValue] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const socket = useSocket();

  // Room Form (supports single or bulk creation)
  const [form, setForm] = useState({
    roomNumber: '',
    numberOfRooms: 1,
    block: '',
    gender: 'Male',
    type: 'Non-AC',
    sharing: 2,
    price: ''
  });

  useEffect(() => {
    fetchRooms();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchRooms();
    socket.on('roomsChanged', refresh);
    socket.on('roomBooked', refresh);
    socket.on('bookingRevoked', refresh);
    return () => {
      socket.off('roomsChanged', refresh);
      socket.off('roomBooked', refresh);
      socket.off('bookingRevoked', refresh);
    };
  }, [socket]);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/rooms');
      setRooms(data);
    } finally {
      setLoading(false);
    }
  };

  const previewRooms = useMemo(() => {
    const count = Number(form.numberOfRooms) || 0;
    const cleanBlock = form.block.trim();
    const rawStart = form.roomNumber.trim();
    if (!cleanBlock || !rawStart || count < 1) return [];

    const prefixRegex = new RegExp(`^${cleanBlock.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-`, 'i');
    const withoutPrefix = rawStart.replace(prefixRegex, '');

    if (/^\d+$/.test(withoutPrefix)) {
      const startNum = parseInt(withoutPrefix, 10);
      const safeCount = Math.min(count, 200);
      return Array.from({ length: safeCount }, (_, i) => `${cleanBlock}-${startNum + i}`);
    }

    if (count === 1) {
      return [rawStart];
    }
    return [];
  }, [form.block, form.roomNumber, form.numberOfRooms]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    const count = Number(form.numberOfRooms);
    if (!Number.isInteger(count) || count < 1 || count > 200) {
      setErrorMessage('Number of Rooms must be between 1 and 200.');
      return;
    }

    if (count > 1 && previewRooms.length !== count) {
      setErrorMessage('Starting Room Number must be numeric (e.g. 101) when creating multiple rooms.');
      return;
    }

    setSubmitting(true);
    try {
      if (count === 1) {
        const singleRoomNumber = previewRooms[0] || form.roomNumber.trim();
        const { data } = await api.post('/admin/rooms', {
          roomNumber: singleRoomNumber,
          block: form.block.trim(),
          gender: form.gender,
          type: form.type,
          sharing: Number(form.sharing),
          price: Number(form.price)
        });
        setStatusMessage(data.message || 'Successfully created 1 room.');
      } else {
        const { data } = await api.post('/admin/rooms/bulk', {
          startingRoomNumber: form.roomNumber.trim(),
          numberOfRooms: count,
          block: form.block.trim(),
          gender: form.gender,
          type: form.type,
          sharing: Number(form.sharing),
          price: Number(form.price)
        });
        setStatusMessage(data.message || `Successfully created ${count} rooms.`);
      }

      setForm({
        roomNumber: '',
        numberOfRooms: 1,
        block: '',
        gender: 'Male',
        type: 'Non-AC',
        sharing: 2,
        price: ''
      });
      fetchRooms();
    } catch (err) {
      setErrorMessage(err.response?.data?.message || err.message || 'Error creating rooms.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEditPrice = (room) => {
    setEditingPriceId(room._id);
    setEditPriceValue(String(getRoomPrice(room.sharing, room.type, room.price)));
  };

  const handleSavePrice = async (roomId) => {
    const numericPrice = Number(editPriceValue);
    if (editPriceValue === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      alert('Please enter a valid room price (₹).');
      return;
    }
    try {
      await api.put(`/admin/rooms/${roomId}`, { price: numericPrice });
      setEditingPriceId(null);
      fetchRooms();
    } catch (err) {
      alert('Error updating room price: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setStatusMessage('');
    setErrorMessage('');
    try {
      const { data } = await api.delete(`/admin/rooms/${deleteTarget._id}`);
      setStatusMessage(data.message || 'Room deleted successfully.');
      setDeleteTarget(null);
      fetchRooms();
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Error deleting room.');
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const count = Number(form.numberOfRooms) || 1;

  return (
    <div className="max-w-7xl mx-auto p-6 mt-8 animate-fade-in">
      <h1 className="text-3xl font-bold text-slate-800 mb-8">Room Management</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Create Form */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit sticky top-24">
          <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
            <Plus className="text-primary-500" /> Add New Room
          </h2>

          {statusMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-start gap-2">
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Block</label>
                <input required type="text" className="w-full px-3 py-2 border rounded-lg" value={form.block} onChange={e => setForm({...form, block: e.target.value})} placeholder="e.g. B" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Number of Rooms</label>
                <input
                  required
                  type="number"
                  min="1"
                  max="200"
                  className="w-full px-3 py-2 border rounded-lg"
                  value={form.numberOfRooms}
                  onChange={e => setForm({...form, numberOfRooms: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {count > 1 ? 'Starting Room Number' : 'Room Number'}
              </label>
              <input
                required
                type="text"
                className="w-full px-3 py-2 border rounded-lg"
                value={form.roomNumber}
                onChange={e => setForm({...form, roomNumber: e.target.value})}
                placeholder="e.g. 101"
              />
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
                {SHARING_OPTIONS.map(opt => (
                  <option key={opt} value={opt}>{opt} Sharing</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Room Price / Rate (₹)</label>
              <input required type="number" min="0" step="1" className="w-full px-3 py-2 border rounded-lg" value={form.price} onChange={e => setForm({...form, price: e.target.value})} placeholder="e.g. 5000" />
            </div>

            {previewRooms.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Preview ({previewRooms.length} {previewRooms.length === 1 ? 'Room' : 'Rooms'})
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {previewRooms.slice(0, 10).map(rm => (
                    <span key={rm} className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-xs font-mono font-semibold">
                      {rm}
                    </span>
                  ))}
                  {previewRooms.length > 10 && (
                    <span className="text-xs text-slate-500 font-mono self-center">
                      ... {previewRooms[previewRooms.length - 1]}
                    </span>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-lg mt-4 transition-colors"
            >
              {submitting ? 'Creating...' : count > 1 ? `Create ${count} Rooms` : 'Create Room'}
            </button>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? <p>Loading rooms...</p> : rooms.map(room => (
            <div key={room._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-primary-200 transition-colors">
              <div>
                <div className="flex items-center gap-3 mb-1 flex-wrap">
                  <h3 className="text-xl font-bold text-slate-800">Room {room.roomNumber}</h3>
                  <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-xs font-bold font-mono">Block {room.block}</span>
                  {editingPriceId === room._id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        className="w-28 px-2 py-1 text-xs border rounded-md font-mono"
                        value={editPriceValue}
                        onChange={(e) => setEditPriceValue(e.target.value)}
                      />
                      <button type="button" onClick={() => handleSavePrice(room._id)} className="text-emerald-600 hover:text-emerald-700 p-1" title="Save price">
                        <Check size={16} />
                      </button>
                      <button type="button" onClick={() => setEditingPriceId(null)} className="text-slate-400 hover:text-slate-600 p-1" title="Cancel">
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 bg-primary-50 text-primary-700 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono">
                      {formatINR(getRoomPrice(room.sharing, room.type, room.price))}
                      <button type="button" onClick={() => handleStartEditPrice(room)} className="text-primary-500 hover:text-primary-700" title="Edit room rate">
                        <Pencil size={12} />
                      </button>
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500">
                  {room.gender} • {room.sharing} Sharing {room.type} • {room.beds.filter(b=>b.status==='Available').length} beds available
                </p>
              </div>
              
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex flex-wrap gap-1">
                  {room.beds.map(b => (
                    <div key={b.bedNumber} title={`Bed ${b.bedNumber}: ${b.status}`} className={`w-7 h-7 rounded-full border border-white flex items-center justify-center text-xs font-bold ${b.status === 'Booked' ? 'bg-emerald-100 text-emerald-700' : b.status === 'Pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                      {b.bedNumber}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(room)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                  title="Delete room"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
          {!loading && rooms.length === 0 && <p className="text-slate-500 text-center py-12">No rooms created yet.</p>}
        </div>

      </div>

      {/* Delete Room Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-labelledby="delete-room-title">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-fade-in">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h2 id="delete-room-title" className="text-xl font-bold text-slate-800">Delete Room?</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Are you sure you want to delete this room? This room will be removed from the active hostel room inventory and will no longer be available for booking.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 mb-6 text-xs font-mono text-slate-700 border border-slate-200">
              Room {deleteTarget.roomNumber} • Block {deleteTarget.block} ({deleteTarget.sharing} Sharing {deleteTarget.type})
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                {actionLoading ? <><Loader2 size={15} className="animate-spin" /> Deleting...</> : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
