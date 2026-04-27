import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

import Navbar from './components/Navbar';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import Home from './pages/Home';
import Rooms from './pages/Rooms';
import Checkout from './pages/Checkout';
import Payment from './pages/Payment';
import MyBookings from './pages/MyBookings';

import AdminDashboard from './pages/admin/Dashboard';
import RoomsManager from './pages/admin/RoomsManager';
import FinanceLogs from './pages/admin/FinanceLogs';
import Allotment from './pages/admin/Allotment';
import AuditLogs from './pages/admin/AuditLogs';
import AdminBookings from './pages/admin/AdminBookings';

const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to={allowedRole === 'admin' ? '/admin/login' : '/login'} replace />;
  if (allowedRole && user.role !== allowedRole && (allowedRole === 'admin' && user.role !== 'admin')) {
     return <Navigate to="/" replace />; // or to unauthorized
  }
  return children;
};

function AppRoutes() {
  return (
    <Router>
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        
        {/* Student Routes */}
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/rooms" element={<ProtectedRoute><Rooms /></ProtectedRoute>} />
        <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
        <Route path="/payment" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
        <Route path="/bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />

        {/* Admin Routes */}
        <Route path="/admin/*" element={
          <ProtectedRoute allowedRole="admin">
            <Routes>
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="rooms" element={<RoomsManager />} />
              <Route path="allot" element={<Allotment />} />
              <Route path="slots" element={<AdminDashboard />} /> {/* Combined in Dashboard */}
              <Route path="finance" element={<FinanceLogs />} />
              <Route path="audit" element={<AuditLogs />} />
              <Route path="bookings" element={<AdminBookings />} />
            </Routes>
          </ProtectedRoute>
        } />
      </Routes>
      </div>
    </Router>
  );
}

import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return <div style={{padding: '50px', color: 'red', fontSize: '24px'}}>CRASH: {this.state.error?.toString()}<br/>{this.state.error?.stack}</div>;
    }
    return this.props.children;
  }
}

import { SocketProvider } from './context/SocketContext';

function App() {
  return (
    <ErrorBoundary>
      <SocketProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </SocketProvider>
    </ErrorBoundary>
  );
}

export default App;
