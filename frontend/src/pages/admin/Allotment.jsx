import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { UserCog } from 'lucide-react';

export default function Allotment() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectRoom, setSelectRoom] = useState('');
  const [selectBed, setSelectBed] = useState('');
  const [studentId, setStudentId] = useState('');

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    const { data } = await api.get('/admin/rooms');
    setRooms(data);
    setLoading(false);
  };

  const handleAllot = async (e) => {
    e.preventDefault();
    if (!selectRoom || !selectBed || !studentId) return alert('Fill all fields');
    try {
      await api.put(`/admin/bookings/${selectRoom}/override`, {
        studentId,
        bedNumber: Number(selectBed)
      });
      alert('Manual allotment successful!');
      setSelectRoom('');
      setSelectBed('');
      setStudentId('');
      fetchRooms();
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || err.message));
    }
  };

  const selectedRoomObj = rooms.find(r => r._id === selectRoom);

  return (
    <div className="max-w-4xl mx-auto p-6 mt-8 animate-fade-in">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-red-100 text-red-600 rounded-xl">
          <UserCog size={28} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Manual Room Allotment</h1>
          <p className="text-slate-500">Override system rules and manually assign a student to any bed.</p>
        </div>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-red-100 shadow-xl max-w-lg">
        <form onSubmit={handleAllot} className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Student DB ID (ObjectId)</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none" 
              value={studentId} 
              onChange={e => setStudentId(e.target.value)} 
              placeholder="e.g. 64b3c..." 
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Target Room</label>
            <select 
              className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 bg-white outline-none" 
              value={selectRoom} 
              onChange={e => { setSelectRoom(e.target.value); setSelectBed(''); }}
            >
              <option value="">-- Select Room --</option>
              {rooms.map(r => (
                <option key={r._id} value={r._id}>Room {r.roomNumber} (Block {r.block})</option>
              ))}
            </select>
          </div>

          {selectedRoomObj && (
            <div className="animate-fade-in">
              <label className="block text-sm font-bold text-slate-700 mb-2">Target Bed</label>
              <select 
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 bg-white outline-none" 
                value={selectBed} 
                onChange={e => setSelectBed(e.target.value)}
              >
                <option value="">-- Select Bed --</option>
                {selectedRoomObj.beds.map(b => (
                  <option key={b.bedNumber} value={b.bedNumber}>
                    Bed {b.bedNumber} - {b.status} {b.studentId ? `(Occupied)` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button 
            type="submit" 
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3.5 rounded-xl transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2"
          >
            Force Assign Student
          </button>
        </form>
      </div>
    </div>
  );
}
