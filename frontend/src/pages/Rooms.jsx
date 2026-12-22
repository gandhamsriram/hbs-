import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft, Search } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { formatINR, getRoomPrice } from '../utils/pricing';

export default function Rooms() {
  const [step, setStep] = useState(1);
  const [filters, setFilters] = useState({ gender: '', sharing: '', typeDesc: '' });
  const [availability, setAvailability] = useState([]);
  const [availLoading, setAvailLoading] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [blockFilter, setBlockFilter] = useState('');
  const [sortBy, setSortBy] = useState('price_asc');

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

  const fetchSharingAvailability = async (gender) => {
    if (!gender) return;
    setAvailLoading(true);
    setError('');
    try {
      const { data } = await api.get('/student/rooms/availability', {
        params: { gender }
      });
      setAvailability(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load room availability');
    } finally {
      setAvailLoading(false);
    }
  };

  const fetchRooms = async (gender, sharing, overrides = {}) => {
    if (!gender || !sharing) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/student/rooms/available', {
        params: {
          gender,
          sharing,
          type: overrides.type ?? typeFilter,
          block: overrides.block ?? blockFilter,
          search: overrides.search ?? searchQuery,
          sort: overrides.sort ?? sortBy
        }
      });
      setRooms(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch rooms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!socket) return;

    const handleRevoked = () => {
      if (filters.gender) fetchSharingAvailability(filters.gender);
      if (step === 3 && filters.gender && filters.sharing) {
        fetchRooms(filters.gender, filters.sharing);
      }
    };

    const handleBooked = (data) => {
      if (selectedBed && selectedBed.roomId === data.roomId && selectedBed.bedNumber === data.bedNumber) {
        setSelectedBed(null);
        alert('The bed you selected was just booked by someone else!');
      }
      if (filters.gender) fetchSharingAvailability(filters.gender);
      if (step === 3 && filters.gender && filters.sharing) {
        fetchRooms(filters.gender, filters.sharing);
      }
    };

    const handleRoomUpdated = (updatedRoom) => {
      if (!updatedRoom?._id) return;
      setRooms(prevRooms => prevRooms.map(room =>
        room._id === updatedRoom._id ? { ...room, ...updatedRoom } : room
      ));
      if (filters.gender) fetchSharingAvailability(filters.gender);
    };

    const handleRoomsChanged = () => {
      if (filters.gender) fetchSharingAvailability(filters.gender);
      if (step === 3 && filters.gender && filters.sharing) {
        fetchRooms(filters.gender, filters.sharing);
      }
    };

    socket.on('bookingRevoked', handleRevoked);
    socket.on('roomBooked', handleBooked);
    socket.on('roomUpdated', handleRoomUpdated);
    socket.on('roomsChanged', handleRoomsChanged);
    socket.on('roomDeleted', handleRoomsChanged);

    return () => {
      socket.off('bookingRevoked', handleRevoked);
      socket.off('roomBooked', handleBooked);
      socket.off('roomUpdated', handleRoomUpdated);
      socket.off('roomsChanged', handleRoomsChanged);
      socket.off('roomDeleted', handleRoomsChanged);
    };
  }, [socket, selectedBed, filters.gender, filters.sharing, step]);

  useRealtimeSync(
    [],
    () => {
      if (filters.gender) {
        api.get('/student/rooms/availability', { params: { gender: filters.gender } })
          .then(({ data }) => setAvailability(data))
          .catch(() => {});
      }
      if (step === 3 && filters.gender && filters.sharing) {
        api.get('/student/rooms/available', {
          params: {
            gender: filters.gender,
            sharing: filters.sharing,
            type: typeFilter,
            block: blockFilter,
            search: searchQuery,
            sort: sortBy
          }
        })
          .then(({ data }) => setRooms(data))
          .catch(() => {});
      }
    },
    { intervalMs: 4000, enabled: Boolean(filters.gender) }
  );

  const handleGenderSelect = (gender) => {
    setFilters({ gender, sharing: '', typeDesc: '' });
    setSelectedBed(null);
    setStep(2);
    fetchSharingAvailability(gender);
  };

  const handleSharingSelect = (sharing) => {
    setFilters(prev => ({ ...prev, sharing, typeDesc: `${sharing} Sharing` }));
    setSelectedBed(null);
    setStep(3);
    fetchRooms(filters.gender, sharing);
  };

  const confirmSelection = async () => {
    if (!selectedBed) return;
    setLoading(true);
    try {
      await api.post('/student/bookings/select', {
        roomId: selectedBed.roomId,
        bedNumber: selectedBed.bedNumber
      });
      navigate('/checkout', {
        state: {
          selectedBed,
          typeDesc: `${selectedBed.sharing} Sharing ${selectedBed.type}`,
          roomNum: selectedBed.roomNumber,
          type: selectedBed.type,
          sharing: selectedBed.sharing
        }
      });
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
          <div className="animate-fade-in relative pt-6">
            <button onClick={() => setStep(1)} className="text-slate-400 hover:text-slate-800 flex items-center gap-1 mb-4">
              <ArrowLeft size={18}/> Back
            </button>
            <h2 className="text-3xl font-bold text-slate-800 mb-2 text-center">Select Sharing Type</h2>
            <p className="text-slate-500 text-center mb-8">Live room availability for {filters.gender} students</p>

            {availLoading ? (
              <p className="text-center text-slate-500 py-12">Loading sharing availability...</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-4xl mx-auto">
                {availability.map(item => {
                  const isSoldOut = item.availableRooms === 0;
                  const priceLabel =
                    item.minPrice === null
                      ? '—'
                      : item.minPrice === item.maxPrice
                        ? formatINR(item.minPrice)
                        : `${formatINR(item.minPrice)} – ${formatINR(item.maxPrice)}`;

                  return (
                    <button
                      key={item.sharing}
                      disabled={isSoldOut}
                      onClick={() => handleSharingSelect(item.sharing)}
                      className={`text-left p-6 rounded-2xl border-2 transition-all flex flex-col justify-between gap-4 ${
                        isSoldOut
                          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                          : 'bg-white border-slate-200 hover:border-primary-500 hover:shadow-xl text-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xl font-bold">{item.sharing} Sharing</h3>
                          <p className={`text-sm font-semibold mt-1 ${isSoldOut ? 'text-red-500' : 'text-emerald-600'}`}>
                            {isSoldOut
                              ? 'Sold Out (0 Available)'
                              : `${item.availableRooms} Available ${item.availableRooms === 1 ? 'Room' : 'Rooms'}`}
                          </p>
                        </div>
                        {!isSoldOut && <ChevronRight size={20} className="text-primary-500 shrink-0 mt-1" />}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
                        <span className="text-slate-500">Room Rate</span>
                        <span className="font-mono font-bold text-primary-700">{priceLabel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="animate-slide-up">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <button onClick={() => setStep(2)} className="text-slate-400 hover:text-slate-800 flex items-center gap-1">
                <ArrowLeft size={18}/> Back
              </button>
              <h2 className="text-2xl font-bold text-slate-800">
                {filters.gender} • {filters.typeDesc}
              </h2>
            </div>

            {/* Advanced Search & Filters Bar */}
            <div className="bg-white/80 border border-slate-200 rounded-2xl p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative lg:col-span-2">
                <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search room no. or block..."
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    fetchRooms(filters.gender, filters.sharing, { search: e.target.value });
                  }}
                />
              </div>
              <select
                className="px-3 py-2 border rounded-lg text-sm bg-white"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  fetchRooms(filters.gender, filters.sharing, { type: e.target.value });
                }}
              >
                <option value="ALL">All Types (AC/Non-AC)</option>
                <option value="AC">AC Only</option>
                <option value="Non-AC">Non-AC Only</option>
              </select>
              <select
                className="px-3 py-2 border rounded-lg text-sm bg-white"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  fetchRooms(filters.gender, filters.sharing, { sort: e.target.value });
                }}
              >
                <option value="price_asc">Lowest Price</option>
                <option value="price_desc">Highest Price</option>
                <option value="available_desc">Most Available Beds</option>
              </select>
            </div>
            
            {loading && <p className="text-center text-slate-500 py-12">Loading availability...</p>}
            
            {!loading && rooms.length === 0 && (
               <div className="text-center py-12 text-slate-500">No rooms available matching these criteria in your assigned block.</div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map(room => {
                const availableBedsCount = room.beds.filter(b => b.status === 'Available').length;
                const roomPrice = getRoomPrice(room.sharing, room.type, room.price);
                return (
                <div key={room._id} className="bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800">Room {room.roomNumber}</h3>
                      <p className="text-sm text-slate-500">
                        Block {room.block} • <span className="font-medium text-slate-700">{room.type}</span>
                      </p>
                    </div>
                    <span className="bg-primary-50 text-primary-700 border border-primary-100 px-3 py-1 rounded-lg text-sm font-bold font-mono shrink-0">
                      {formatINR(roomPrice)}
                    </span>
                  </div>

                  <div className="mb-3">
                    <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 inline-block px-2.5 py-1 rounded-full">
                      {availableBedsCount} of {room.sharing} beds available
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    {room.beds.map(bed => {
                      const isAvailable = bed.status === 'Available';
                      const isSelected = selectedBed?.roomId === room._id && selectedBed?.bedNumber === bed.bedNumber;
                      
                      return (
                        <button
                          key={bed.bedNumber}
                          disabled={!isAvailable}
                          onClick={() => setSelectedBed({
                            roomId: room._id,
                            bedNumber: bed.bedNumber,
                            roomNumber: room.roomNumber,
                            price: roomPrice,
                            type: room.type,
                            sharing: room.sharing
                          })}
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
                );
              })}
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
