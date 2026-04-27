import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { Clock, CheckCircle, AlertTriangle } from 'lucide-react';

export default function Home() {
  const [slotInfo, setSlotInfo] = useState({ isOpen: false });
  const [timeRemaining, setTimeRemaining] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSlot = async () => {
      try {
        const { data } = await api.get('/admin/slot');
        setSlotInfo(data);
      } catch (err) {
        console.error('Failed to fetch slot', err);
      }
    };
    
    fetchSlot();
    const interval = setInterval(fetchSlot, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!slotInfo.isOpen && slotInfo.openTime) {
      const interval = setInterval(() => {
        const now = new Date();
        const openTime = new Date(slotInfo.openTime);
        const diff = openTime - now;

        if (diff <= 0) {
          // Time reached!
          setSlotInfo(prev => ({ ...prev, isOpen: true }));
          clearInterval(interval);
        } else {
          setTimeRemaining(diff);
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [slotInfo]);

  const formatTime = (ms) => {
    if (!ms || ms < 0) return '00:00:00';
    const totalSeconds = Math.floor(ms / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  };

  return (
    <div className="max-w-4xl mx-auto p-6 mt-12 animate-fade-in">
      <div className="glass-panel rounded-3xl p-10 text-center shadow-2xl relative overflow-hidden">
        {/* Background blobs */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-primary-100/50 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-teal-50 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10">
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-800 mb-6">
            Hostel Room Selection
          </h1>
          
          <p className="text-lg text-slate-600 mb-10 max-w-2xl mx-auto">
            Welcome to the HBS Portal. Fair and transparent room booking awaits.
          </p>

          {!slotInfo.isOpen ? (
            <div className="bg-white/60 p-8 rounded-2xl inline-block shadow-sm border border-slate-100 min-w-[300px]">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-slate-700 mb-2">Booking Window Closed</h2>
              
              {slotInfo.openTime && timeRemaining > 0 ? (
                <>
                  <p className="text-sm text-slate-500 mb-4">Opening in</p>
                  <div className="text-5xl font-mono font-bold text-primary-600 tracking-wider">
                    {formatTime(timeRemaining)}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  Stay tuned for further announcements.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-8 animate-slide-up">
              <div className="inline-flex items-center justify-center p-4 bg-emerald-50 rounded-full mb-2">
                <CheckCircle className="w-16 h-16 text-emerald-500" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">The Booking Window is Open!</h2>
                <p className="text-slate-600">Secure your preferred room directly according to your assigned block.</p>
              </div>
              
              <button 
                onClick={() => navigate('/rooms')}
                className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-4 rounded-xl font-bold text-lg shadow-xl shadow-primary-500/30 transition-transform transform hover:scale-105 active:scale-95"
              >
                Start Room Selection &rarr;
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
