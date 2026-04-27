import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

export default function Rooms() {
  const [step, setStep] = useState(1);
  const [filters, setFilters] = useState({ gender: '', type: '', sharing: '' });
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedBed, setSelectedBed] = useState(null); // { roomId, bedNumber }
  
  const navigate = useNavigate();
  const socket = useSocket();

  useEffect(() => {
    const checkExistingBooking = async () => {
      try {
        const { data } = await api.get('/student/bookings/my');
        const hasConfirmed = data.some(b => b.status === 'Confirmed');
        if (hasConfirmed) {
          alert('You already booked your room');
          navigate('/bookings');
        }
      } catch (err) {
        console.error("Failed to check existing bookings", err);
      }
    };
    checkExistingBooking();
  }, [navigate]);

  useEffect(() => {
    if (!socket) return;

    const handleRevoked = (data) => {
      setRooms(prevRooms => prevRooms.map(room => {
        if (room._id === data.roomId) {
          return {
            ...room,
            beds: room.beds.map(b => b.bedNumber === data.bedNumber ? { ...b, status: 'Available' } : b)
          };
        }
        return room;
      }));
    };

    const handleBooked = (data) => {
      setRooms(prevRooms => prevRooms.map(room => {
        if (room._id === data.roomId) {
          return {
            ...room,
            beds: room.beds.map(b => b.bedNumber === data.bedNumber ? { ...b, status: 'Booked' } : b)
          };
        }
        return room;
      }));
      if (selectedBed && selectedBed.roomId === data.roomId && selectedBed.bedNumber === data.bedNumber) {
        setSelectedBed(null);
        alert('The bed you selected was just booked by someone else!');
      }
    };

    socket.on('bookingRevoked', handleRevoked);
    socket.on('roomBooked', handleBooked);

    return () => {
      socket.off('bookingRevoked', handleRevoked);
      socket.off('roomBooked', handleBooked);
    };
  }, [socket, selectedBed]);

  const handleGenderSelect = (gender) => {
    setFilters(prev => ({ ...prev, gender }));
    setStep(2);
  };

  const handleTypeSelect = (typeDesc, type, sharing) => {
    setFilters(prev => ({ ...prev, type, sharing, typeDesc }));
    setStep(3);
    fetchRooms(filters.gender, type, sharing);
  };

  const fetchRooms = async (gender, type, sharing) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/student/rooms/available', {
        params: { gender, type, sharing }
      });
      setRooms(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch rooms');
    } finally {
      setLoading(false);
    }
  };

  const confirmSelection = async () => {
    if (!selectedBed) return;
    setLoading(true);
    try {
      const { data } = await api.post('/student/bookings/select', {
        roomId: selectedBed.roomId,
        bedNumber: selectedBed.bedNumber
      });
      // Pass data to checkout
      navigate('/checkout', { state: { selectedBed, typeDesc: filters.typeDesc, roomNum: selectedBed.roomNumber, type: filters.type, sharing: filters.sharing } });
    } catch (err) {
      if (err.response?.data?.message === 'You already have a confirmed booking.') {
        alert('You already booked your room');
        navigate('/bookings');
      } else {
        setError(err.response?.data?.message || 'Failed to select bed');
      }
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 mt-8">
      {/* Breadcrumbs */}
      <div className="flex items-center text-sm font-medium text-slate-500 mb-8 space-x-2">
        <span className={step >= 1 ? 'text-primary-600' : ''}>Gender</span>
        <ChevronRight size={16} />
        <span className={step >= 2 ? 'text-primary-600' : ''}>Room Type</span>
        <ChevronRight size={16} />
        <span className={step >= 3 ? 'text-primary-600' : ''}>Bed Selection</span>
      </div>

      <div className="glass-panel rounded-3xl p-8 min-h-[500px]">
        {error && <div className="bg-red-50 text-red-500 p-4 rounded-xl mb-6">{error}</div>}

        {step === 1 && (
          <div className="animate-fade-in text-center mt-12">
            <h2 className="text-3xl font-bold text-slate-800 mb-8">Select Gender</h2>
            <div className="flex flex-col sm:flex-row justify-center gap-6">
              <button 
                onClick={() => handleGenderSelect('Male')}
                className="bg-white border-2 border-slate-200 hover:border-primary-500 hover:shadow-xl px-12 py-8 rounded-2xl transition-all font-bold text-slate-700 text-xl"
              >
                👨 Male
              </button>
              <button 
                onClick={() => handleGenderSelect('Female')}
                className="bg-white border-2 border-slate-200 hover:border-pink-400 hover:shadow-xl px-12 py-8 rounded-2xl transition-all font-bold text-slate-700 text-xl"
              >
                👩 Female
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in text-center mt-8">
            <button onClick={() => setStep(1)} className="absolute top-8 left-8 text-slate-400 hover:text-slate-800 flex items-center gap-1">
              <ArrowLeft size={18}/> Back
            </button>
            <h2 className="text-3xl font-bold text-slate-800 mb-8">Select Room Type</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
               {[
                 { desc: '4 Sharing AC', type: 'AC', sharing: 4 },
                 { desc: '4 Sharing Non-AC', type: 'Non-AC', sharing: 4 },
                 { desc: '2 Sharing AC', type: 'AC', sharing: 2 },
                 { desc: '2 Sharing Non-AC', type: 'Non-AC', sharing: 2 },
               ].map(opt => (
                 <button 
                  key={opt.desc}
                  onClick={() => handleTypeSelect(opt.desc, opt.type, opt.sharing)}
                  className="bg-white border-2 border-slate-200 hover:border-primary-500 hover:shadow-xl p-6 rounded-2xl transition-all font-bold text-slate-700 text-lg flex items-center justify-between"
                >
                  {opt.desc} <ChevronRight size={20} className="text-primary-400"/>
                </button>
               ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-slide-up">
            <div className="flex justify-between items-center mb-6">
              <button onClick={() => setStep(2)} className="text-slate-400 hover:text-slate-800 flex items-center gap-1">
                <ArrowLeft size={18}/> Back
              </button>
              <h2 className="text-2xl font-bold text-slate-800">
                {filters.gender} • {filters.typeDesc}
              </h2>
            </div>
            
            {loading && <p className="text-center text-slate-500 py-12">Loading availability...</p>}
            
            {!loading && rooms.length === 0 && (
               <div className="text-center py-12 text-slate-500">No rooms available matching these criteria in your assigned block.</div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map(room => (
                <div key={room._id} className="bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800">Room {room.roomNumber}</h3>
                      <p className="text-sm text-slate-500">Block {room.block}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    {room.beds.map(bed => {
                      const isAvailable = bed.status !== 'Booked';
                      const isSelected = selectedBed?.roomId === room._id && selectedBed?.bedNumber === bed.bedNumber;
                      
                      return (
                        <button
                          key={bed.bedNumber}
                          disabled={!isAvailable}
                          onClick={() => setSelectedBed({ roomId: room._id, bedNumber: bed.bedNumber, roomNumber: room.roomNumber })}
                          className={`py-3 px-2 rounded-xl border-2 font-medium text-sm transition-all flex flex-col items-center justify-center ${
                            !isAvailable 
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-60' 
                              : isSelected
                                ? 'bg-primary-50 border-primary-500 text-primary-700 shadow-sm'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-primary-300'
                          }`}
                        >
                          <span className="block mb-1">Bed {bed.bedNumber}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${!isAvailable ? 'bg-slate-200' : isSelected ? 'bg-primary-200 text-primary-800' : 'bg-emerald-100 text-emerald-700'}`}>
                            {isAvailable ? 'Available' : 'Booked'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {selectedBed && (
              <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-200 shadow-2xl flex justify-center z-50">
                <div className="max-w-6xl w-full flex justify-between items-center px-4">
                  <div className="text-slate-700 font-medium">
                    Selected: <span className="font-bold text-primary-700">Room {selectedBed.roomNumber}, Bed {selectedBed.bedNumber}</span>
                  </div>
                  <button
                    onClick={confirmSelection}
                    disabled={loading}
                    className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg transition-colors"
                  >
                    {loading ? 'Processing...' : 'Proceed to Checkout'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
