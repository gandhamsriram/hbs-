import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import { LogOut, User, Mail, Phone, GraduationCap, Building2, DoorOpen, Loader2, X, Bell, Menu, Pencil, Check, ShieldCheck } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState({ mobileNumber: '', email: '', emergencyContact: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const socket = useSocket();

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!user) return;
    const endpoint = isAdmin ? '/admin/notifications' : '/student/notifications';
    const loadNotifications = async () => {
      try {
        const { data } = await api.get(endpoint);
        setNotifications(data);
      } catch (err) {
        console.error('Failed to fetch notifications', err);
      }
    };
    loadNotifications();

    if (!socket) return;
    if (isAdmin) {
      socket.on('adminNotificationCreated', loadNotifications);
      socket.on('laundryUpdated', loadNotifications);
      socket.on('supportUpdated', loadNotifications);
      return () => {
        socket.off('adminNotificationCreated', loadNotifications);
        socket.off('laundryUpdated', loadNotifications);
        socket.off('supportUpdated', loadNotifications);
      };
    }
    socket.on('notificationCreated', loadNotifications);
    socket.on('bookingRevoked', loadNotifications);
    socket.on('financeUpdated', loadNotifications);
    socket.on('laundryUpdated', loadNotifications);
    socket.on('supportUpdated', loadNotifications);
    return () => {
      socket.off('notificationCreated', loadNotifications);
      socket.off('bookingRevoked', loadNotifications);
      socket.off('financeUpdated', loadNotifications);
      socket.off('laundryUpdated', loadNotifications);
      socket.off('supportUpdated', loadNotifications);
    };
  }, [user, isAdmin, socket]);

  useEffect(() => {
    if (isProfileOpen) {
      setIsRendered(true);
    } else {
      const timer = setTimeout(() => setIsRendered(false), 200);
      return () => clearTimeout(timer);
    }
  }, [isProfileOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
        setNotifOpen(false);
      }
    };

    if (isProfileOpen || notifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileOpen, notifOpen]);

  useEffect(() => {
    setIsProfileOpen(false);
    setNotifOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (!user) return null; // Don't show navbar if not logged in

  const handleLogout = () => {
    setIsProfileOpen(false);
    logout();
    navigate(user.role === 'admin' ? '/admin/login' : '/login');
  };

  const handleToggleProfile = async () => {
    const nextOpen = !isProfileOpen;
    setIsProfileOpen(nextOpen);
    setNotifOpen(false);

    if (isAdmin) {
      if (nextOpen) {
        setProfile({
          name: user.name || 'System Admin',
          rollNumber: user.userId || 'hosteleaseadmin',
          email: 'admin.hostelease@gmail.com',
          roleLabel: 'Administrator'
        });
      }
      return;
    }

    if (nextOpen) {
      setProfileLoading(true);
      setProfileError('');
      try {
        const { data } = await api.get('/student/profile');
        setProfile(data);
        setEditForm({
          mobileNumber: data.mobileNumber || '',
          email: data.email || '',
          emergencyContact: data.emergencyContact || ''
        });
        setEditingProfile(false);
      } catch (err) {
        setProfileError(err.response?.data?.message || 'Unable to load profile details.');
      } finally {
        setProfileLoading(false);
      }
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put('/student/profile', editForm);
      const { data } = await api.get('/student/profile');
      setProfile(data);
      setEditingProfile(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const hasPersonalInfo = profile && (profile.email || profile.mobileNumber || profile.gender || profile.emergencyContact);
  const hasAcademicInfo = profile && (profile.course || profile.branch || profile.yearOfStudy);
  const hasHostelInfo = profile && (profile.roomNumber || profile.hostelName || profile.bookingStatus);

  return (
    <nav className="sticky top-0 z-50 glass-panel shadow-sm px-4 sm:px-6 py-4 flex justify-between items-center rounded-b-2xl mx-1 max-w-7xl lg:mx-auto">
      <div className="flex items-center space-x-2">
        <div className="bg-primary-600 text-white font-bold px-2.5 py-1 rounded text-lg shadow-md">
          HostelEase
        </div>
        <span className="font-semibold text-slate-700 hidden sm:inline">
          {isAdmin ? 'Admin Portal' : 'Student Portal'}
        </span>
      </div>

      <div className="flex items-center space-x-4">
        {isAdmin && (
          <div className="hidden lg:flex space-x-3">
            <NavLink to="/admin/dashboard" active={location.pathname === '/admin/dashboard'}>Dashboard</NavLink>
            <NavLink to="/admin/rooms" active={location.pathname === '/admin/rooms'}>Rooms</NavLink>
            <NavLink to="/admin/bookings" active={location.pathname === '/admin/bookings'}>Bookings</NavLink>
            <NavLink to="/admin/students" active={location.pathname === '/admin/students'}>Students</NavLink>
            <NavLink to="/admin/laundry" active={location.pathname === '/admin/laundry'}>Laundry</NavLink>
            <NavLink to="/admin/finance" active={location.pathname === '/admin/finance'}>Finance</NavLink>
            <NavLink to="/admin/complaints" active={location.pathname === '/admin/complaints'}>Complaints</NavLink>
            <NavLink to="/admin/announcements" active={location.pathname === '/admin/announcements'}>Notices</NavLink>
          </div>
        )}
        
        {!isAdmin && (
          <div className="hidden lg:flex space-x-4">
            <NavLink to="/" active={location.pathname === '/'}>Home</NavLink>
            <NavLink to="/rooms" active={location.pathname === '/rooms'}>Book Room</NavLink>
            <NavLink to="/bookings" active={location.pathname === '/bookings'}>My Bookings</NavLink>
            <NavLink to="/laundry" active={location.pathname === '/laundry'}>Laundry Services</NavLink>
            <NavLink to="/support" active={location.pathname === '/support'}>Help &amp; Support</NavLink>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((p) => !p)}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="relative flex items-center space-x-3 pl-4 border-l border-slate-200" ref={profileRef}>
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={async () => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  setIsProfileOpen(false);
                  if (next && notifications.some((n) => !n.isRead)) {
                    try {
                      await api.put(isAdmin ? '/admin/notifications/read' : '/student/notifications/read');
                      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                    } catch (err) {
                      console.error('Failed to mark notifications read', err);
                    }
                  }
                }}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 text-slate-600 hover:bg-primary-50 hover:text-primary-600 transition-colors"
                title="Notifications"
              >
                <Bell size={17} />
                {notifications.filter((n) => !n.isRead).length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                    {notifications.filter((n) => !n.isRead).length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-4 top-20 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-3 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800">Notifications</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-600">
                      <X size={15} />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            if (n.link) {
                              setNotifOpen(false);
                              navigate(n.link);
                            }
                          }}
                          className={`p-3.5 text-xs space-y-1 hover:bg-slate-50 ${n.link ? 'cursor-pointer' : ''}`}
                        >
                          <div className="font-bold text-slate-800">{n.title}</div>
                          <div className="text-slate-600 leading-snug">{n.message}</div>
                          <div className="text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

          <button
            type="button"
            onClick={handleToggleProfile}
            aria-label={isAdmin ? 'View admin profile' : 'View student profile'}
            aria-expanded={isProfileOpen}
            title={isAdmin ? 'Admin Profile' : 'Student Profile'}
            className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
              isProfileOpen
                ? 'bg-primary-600 text-white ring-4 ring-primary-100'
                : 'bg-slate-100 text-primary-600 hover:bg-primary-50 hover:ring-2 hover:ring-primary-200'
            }`}
          >
            <User size={17} />
          </button>

          {isRendered && (
            <div
              className={`fixed inset-x-4 top-20 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-3 sm:w-96 bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden z-50 origin-top-right transition-all duration-200 ${
                isProfileOpen
                  ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
              }`}
              role="dialog"
              aria-label="Student Profile"
            >
              {profileLoading ? (
                <div className="p-8 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
                  <span className="text-sm">Loading profile...</span>
                </div>
              ) : profileError ? (
                <div className="p-6 text-center">
                  <p className="text-sm text-red-600 mb-3">{profileError}</p>
                  <button
                    type="button"
                    onClick={handleToggleProfile}
                    className="text-xs font-medium text-primary-600 hover:underline"
                  >
                    Close
                  </button>
                </div>
              ) : profile ? (
                <div>
                  {/* Profile Header */}
                  <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-5 py-4 text-white flex items-center justify-between">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-lg shrink-0">
                        {profile.name ? profile.name.charAt(0).toUpperCase() : <User size={20} />}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-base truncate">{profile.name}</h3>
                        <p className="text-xs text-primary-100 font-mono tracking-wide">{profile.rollNumber}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingProfile((p) => !p)}
                          aria-label="Edit profile"
                          className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                          title="Edit Profile"
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsProfileOpen(false)}
                        aria-label="Close profile"
                        className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Profile Sections */}
                  <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                    {editingProfile ? (
                      <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">Email Address</label>
                          <input type="email" required className="w-full px-3 py-2 border rounded-lg" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">Mobile Number</label>
                          <input type="text" className="w-full px-3 py-2 border rounded-lg" value={editForm.mobileNumber} onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value })} placeholder="10-digit mobile number" />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">Emergency Contact</label>
                          <input type="text" className="w-full px-3 py-2 border rounded-lg" value={editForm.emergencyContact} onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })} placeholder="Parent/Guardian contact" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button type="button" onClick={() => setEditingProfile(false)} className="px-3 py-1.5 rounded-lg border text-slate-600">Cancel</button>
                          <button type="submit" disabled={savingProfile} className="px-3 py-1.5 rounded-lg bg-primary-600 text-white font-semibold flex items-center gap-1">
                            <Check size={14} /> {savingProfile ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                    {hasPersonalInfo && (
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          Personal Information
                        </h4>
                        <div className="bg-slate-50 rounded-xl p-3 space-y-2 text-sm">
                          {profile.email && (
                            <ProfileRow icon={<Mail size={14} />} label="Email" value={profile.email} />
                          )}
                          {profile.mobileNumber && (
                            <ProfileRow icon={<Phone size={14} />} label="Mobile" value={profile.mobileNumber} />
                          )}
                          {profile.emergencyContact && (
                            <ProfileRow icon={<Phone size={14} />} label="Emergency" value={profile.emergencyContact} />
                          )}
                          {profile.gender && (
                            <ProfileRow icon={<User size={14} />} label="Gender" value={profile.gender} />
                          )}
                        </div>
                      </div>
                    )}

                    {hasAcademicInfo && (
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          Academic Information
                        </h4>
                        <div className="bg-slate-50 rounded-xl p-3 space-y-2 text-sm">
                          {profile.course && (
                            <ProfileRow icon={<GraduationCap size={14} />} label="Course" value={profile.course} />
                          )}
                          {profile.branch && (
                            <ProfileRow icon={<GraduationCap size={14} />} label="Branch" value={profile.branch} />
                          )}
                          {profile.yearOfStudy && (
                            <ProfileRow icon={<GraduationCap size={14} />} label="Year" value={profile.yearOfStudy} />
                          )}
                        </div>
                      </div>
                    )}

                    {hasHostelInfo && (
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          Hostel &amp; Subscriptions
                        </h4>
                        <div className="bg-primary-50/60 border border-primary-100 rounded-xl p-3 space-y-2 text-sm">
                          {profile.hostelName && (
                            <ProfileRow icon={<Building2 size={14} />} label="Hostel" value={profile.hostelName} />
                          )}
                          {profile.roomNumber && (
                            <ProfileRow icon={<DoorOpen size={14} />} label="Room No." value={profile.roomNumber} />
                          )}
                          {profile.bookingStatus && (
                            <ProfileRow icon={<DoorOpen size={14} />} label="Booking" value={profile.bookingStatus} />
                          )}
                          <ProfileRow
                            icon={<Building2 size={14} />}
                            label="Laundry"
                            value={
                              profile.laundrySubscription
                                ? `${profile.laundrySubscription.status} (${profile.laundrySubscription.remainingWashes}/${profile.laundrySubscription.totalWashes})`
                                : 'Not Selected'
                            }
                          />
                        </div>
                      </div>
                    )}
                    {!isAdmin && (
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          Account Security
                        </h4>
                        <div className="bg-slate-50 rounded-xl p-3 space-y-2 text-sm">
                          <ProfileRow
                            icon={<ShieldCheck size={14} />}
                            label="Security Questions"
                            value={user?.securityQuestionsConfigured && !user?.mustResetSecurityQuestions ? 'Configured ✓' : 'Setup Required'}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsProfileOpen(false);
                              navigate('/security-questions-setup');
                            }}
                            className="w-full mt-1 py-1.5 px-3 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors"
                          >
                            Update Security Questions
                          </button>
                        </div>
                      </div>
                    )}
                      </>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          <button 
            onClick={handleLogout}
            className="text-slate-500 hover:text-red-500 transition-colors flex items-center"
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-4 top-20 bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 z-50 flex flex-col gap-2">
          {isAdmin ? (
            <>
              <NavLink to="/admin/dashboard" active={location.pathname === '/admin/dashboard'}>Dashboard</NavLink>
              <NavLink to="/admin/rooms" active={location.pathname === '/admin/rooms'}>Rooms</NavLink>
              <NavLink to="/admin/bookings" active={location.pathname === '/admin/bookings'}>Bookings</NavLink>
              <NavLink to="/admin/students" active={location.pathname === '/admin/students'}>Students</NavLink>
              <NavLink to="/admin/laundry" active={location.pathname === '/admin/laundry'}>Laundry</NavLink>
              <NavLink to="/admin/finance" active={location.pathname === '/admin/finance'}>Finance</NavLink>
              <NavLink to="/admin/complaints" active={location.pathname === '/admin/complaints'}>Complaints</NavLink>
              <NavLink to="/admin/announcements" active={location.pathname === '/admin/announcements'}>Notices</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" active={location.pathname === '/'}>Home</NavLink>
              <NavLink to="/rooms" active={location.pathname === '/rooms'}>Book Room</NavLink>
              <NavLink to="/bookings" active={location.pathname === '/bookings'}>My Bookings</NavLink>
              <NavLink to="/laundry" active={location.pathname === '/laundry'}>Laundry Services</NavLink>
              <NavLink to="/support" active={location.pathname === '/support'}>Help &amp; Support</NavLink>
            </>
          )}
        </div>
      )}
    </nav>
  );
}

function ProfileRow({ icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
        <span className="text-primary-600">{icon}</span>
        <span>{label}</span>
      </span>
      <span className="font-medium text-slate-800 text-right truncate">{value}</span>
    </div>
  );
}

function NavLink({ to, children, active }) {
  return (
    <Link 
      to={to} 
      className={`text-sm font-medium transition-colors ${active ? 'text-primary-600' : 'text-slate-500 hover:text-slate-900'}`}
    >
      {children}
    </Link>
  );
}
