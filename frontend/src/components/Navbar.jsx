import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, User } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null; // Don't show navbar if not logged in

  const handleLogout = () => {
    logout();
    navigate(user.role === 'admin' ? '/admin/login' : '/login');
  };

  const isAdmin = user.role === 'admin';

  return (
    <nav className="sticky top-0 z-50 glass-panel shadow-sm px-6 py-4 flex justify-between items-center rounded-b-2xl mx-1 max-w-7xl lg:mx-auto">
      <div className="flex items-center space-x-2">
        <div className="bg-primary-600 text-white font-bold px-2 py-1 rounded text-xl shadow-md">
          HBS
        </div>
        <span className="font-semibold text-slate-700 hidden sm:inline">
          {isAdmin ? 'Admin Portal' : 'Student Portal'}
        </span>
      </div>

      <div className="flex items-center space-x-6">
        {isAdmin && (
          <div className="hidden md:flex space-x-4">
            <NavLink to="/admin/dashboard" active={location.pathname === '/admin/dashboard'}>Stats</NavLink>
            <NavLink to="/admin/rooms" active={location.pathname === '/admin/rooms'}>Rooms</NavLink>
            <NavLink to="/admin/slots" active={location.pathname === '/admin/slots'}>Slots</NavLink>
            <NavLink to="/admin/finance" active={location.pathname === '/admin/finance'}>Finance</NavLink>
            <NavLink to="/admin/bookings" active={location.pathname === '/admin/bookings'}>Bookings</NavLink>
          </div>
        )}
        
        {!isAdmin && (
          <div className="hidden md:flex space-x-4">
            <NavLink to="/" active={location.pathname === '/'}>Home</NavLink>
            <NavLink to="/rooms" active={location.pathname === '/rooms'}>Book Room</NavLink>
            <NavLink to="/bookings" active={location.pathname === '/bookings'}>My Bookings</NavLink>
          </div>
        )}

        <div className="flex items-center space-x-3 pl-4 border-l border-slate-200">
          <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-primary-600 text-sm font-bold">
            <User size={16} />
          </div>
          <button 
            onClick={handleLogout}
            className="text-slate-500 hover:text-red-500 transition-colors flex items-center"
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </nav>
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
