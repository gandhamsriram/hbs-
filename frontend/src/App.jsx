import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

import Navbar from './components/Navbar';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import ForgotPassword from './pages/ForgotPassword';
import SecurityQuestionsSetup from './pages/SecurityQuestionsSetup';
import Home from './pages/Home';
import Rooms from './pages/Rooms';
import Checkout from './pages/Checkout';
import Payment from './pages/Payment';
import MyBookings from './pages/MyBookings';
import LaundryServices from './pages/LaundryServices';
import Support from './pages/Support';

import AdminDashboard from './pages/admin/Dashboard';
import RoomsManager from './pages/admin/RoomsManager';
import FinanceLogs from './pages/admin/FinanceLogs';
import Allotment from './pages/admin/Allotment';
import AuditLogs from './pages/admin/AuditLogs';
import AdminBookings from './pages/admin/AdminBookings';
import LaundryManager from './pages/admin/LaundryManager';
import StudentsManager from './pages/admin/StudentsManager';
import ComplaintsManager from './pages/admin/ComplaintsManager';
import AnnouncementsManager from './pages/admin/AnnouncementsManager';

const ProtectedRoute = ({ children, allowedRole, allowWithoutSecurityQuestions = false }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading...</div>;
  if (!user) return <Navigate to={allowedRole === 'admin' ? '/admin/login' : '/login'} replace />;
  if (allowedRole && user.role !== allowedRole) {
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'student') return <Navigate to="/" replace />;
    return <Navigate to="/login" replace />;
  }
  if (
    allowedRole === 'student' &&
    !allowWithoutSecurityQuestions &&
    (!user.securityQuestionsConfigured || user.mustResetSecurityQuestions)
  ) {
    return <Navigate to="/security-questions-setup" replace />;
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
        <Route path="/forgot-password" element={<ForgotPassword />} />
        
        {/* Student Routes */}
        <Route path="/security-questions-setup" element={<ProtectedRoute allowedRole="student" allowWithoutSecurityQuestions><SecurityQuestionsSetup /></ProtectedRoute>} />
        <Route path="/" element={<ProtectedRoute allowedRole="student"><Home /></ProtectedRoute>} />
        <Route path="/rooms" element={<ProtectedRoute allowedRole="student"><Rooms /></ProtectedRoute>} />
        <Route path="/checkout" element={<ProtectedRoute allowedRole="student"><Checkout /></ProtectedRoute>} />
        <Route path="/payment" element={<ProtectedRoute allowedRole="student"><Payment /></ProtectedRoute>} />
        <Route path="/bookings" element={<ProtectedRoute allowedRole="student"><MyBookings /></ProtectedRoute>} />
        <Route path="/laundry" element={<ProtectedRoute allowedRole="student"><LaundryServices /></ProtectedRoute>} />
        <Route path="/support" element={<ProtectedRoute allowedRole="student"><Support /></ProtectedRoute>} />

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
              <Route path="laundry" element={<LaundryManager />} />
              <Route path="students" element={<StudentsManager />} />
              <Route path="complaints" element={<ComplaintsManager />} />
              <Route path="announcements" element={<AnnouncementsManager />} />
              <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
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
