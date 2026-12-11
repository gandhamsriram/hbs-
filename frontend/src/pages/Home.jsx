import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Clock, CheckCircle, AlertTriangle, Megaphone, Mail } from 'lucide-react';

const SUPPORT_TOPICS = [
  'Room Booking',
  'Payment Issues',
  'Refund Issues',
  'Laundry Services',
  'Mess Services',
  'Room Maintenance',
  'Other Hostel Queries'
];

export default function Home() {
  const [slotInfo, setSlotInfo] = useState({ isOpen: false });
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [supportTopic, setSupportTopic] = useState(SUPPORT_TOPICS[0]);
  const [studentEmail, setStudentEmail] = useState('');
  const { user } = useAuth();
  const navigate = useNavigate();
  const socket = useSocket();

  useEffect(() => {
    setStudentEmail(user?.email || '');
    api.get('/student/profile')
      .then(({ data }) => {
        if (data?.email) setStudentEmail(data.email);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const fetchSlot = async () => {
      try {
        const { data } = await api.get('/admin/slot');
        setSlotInfo(data);
      } catch (err) {
        console.error('Failed to fetch slot', err);
      }
    };
    const fetchAnnouncements = async () => {
      try {
        const { data } = await api.get('/student/announcements');
        setAnnouncements(data.slice(0, 5));
      } catch (err) {
        console.error('Failed to fetch announcements', err);
      }
    };
    
    fetchSlot();
    fetchAnnouncements();
    const interval = setInterval(fetchSlot, 10000); // Poll every 10s
    if (socket) {
      socket.on('announcementsChanged', fetchAnnouncements);
    }
    return () => {
      clearInterval(interval);
      if (socket) socket.off('announcementsChanged', fetchAnnouncements);
    };
  }, [socket]);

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
          
          <p className="text-lg text-slate-600 mb-4 max-w-2xl mx-auto">
            Welcome to HostelEase – Room Booking &amp; Management Platform. Fair and transparent room booking awaits.
          </p>
          {studentEmail && (
            <p className="text-xs text-slate-500 mb-8 inline-flex items-center gap-1.5 bg-white/80 px-3.5 py-1.5 rounded-full border border-slate-200">
              <Mail size={13} className="text-primary-600" />
              Registered Email: <span className="font-mono font-semibold text-slate-700">{studentEmail}</span>
            </p>
          )}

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

      {/* Hostel Announcements */}
      <div className="mt-8 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="p-2 bg-primary-50 text-primary-600 rounded-xl">
            <Megaphone size={20} />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Hostel Announcements</h2>
        </div>

        {announcements.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No hostel announcements at this time.</p>
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a._id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-800 text-sm">{a.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      a.priority === 'Urgent'
                        ? 'bg-red-100 text-red-700'
                        : a.priority === 'Important'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                    }`}>
                      {a.priority}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{a.message}</p>
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {new Date(a.publishDate || a.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Contact HostelEase Administration */}
      <div className="mt-8 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-primary-50 text-primary-600 rounded-xl">
                <Mail size={20} />
              </div>
              <h2 className="text-xl font-bold text-slate-800">Contact HostelEase Administration</h2>
            </div>
            <p className="text-sm text-slate-600">
              <span className="font-semibold">Support:</span> Contact Admin for assistance with hostel-related issues.
            </p>
            <p className="text-sm text-slate-700">
              <span className="font-semibold">Email:</span>{' '}
              <a
                href={`mailto:admin.hostelease@gmail.com?subject=${encodeURIComponent(`HostelEase Student Support Request - ${supportTopic}`)}`}
                className="text-primary-600 hover:underline font-medium"
              >
                admin.hostelease@gmail.com
              </a>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <select
              value={supportTopic}
              onChange={(e) => setSupportTopic(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
              aria-label="Support topic"
            >
              {SUPPORT_TOPICS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <a
              href={`mailto:admin.hostelease@gmail.com?subject=${encodeURIComponent(`HostelEase Student Support Request - ${supportTopic}`)}`}
              className="inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2 rounded-xl text-sm transition-colors shadow-sm"
            >
              <Mail size={16} /> Contact Admin
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
