import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DataModeProvider } from './context/DataModeContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import AdminUsers from './pages/AdminUsers';
import OperatorDashboard from './pages/OperatorDashboard';
import OfficerDashboard from './pages/OfficerDashboard';
import Detection from './pages/Detection';
import Incidents from './pages/Incidents';
import Hotspots from './pages/Hotspots';
import Interventions from './pages/Interventions';

function HomeRedirect() {
  const { isAuthenticated, loading, homePath } = useAuth();
  if (loading) return null;
  return <Navigate to={isAuthenticated ? homePath : '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <DataModeProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              {/* Public authentication routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Authenticated application shell */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                {/* Admin routes */}
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminUsers />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/detection"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'operator']}>
                      <Detection />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/incidents"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'operator', 'officer']}>
                      <Incidents />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/hotspots"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'operator', 'officer']}>
                      <Hotspots />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/interventions"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'officer']}>
                      <Interventions />
                    </ProtectedRoute>
                  }
                />

                {/* Operator routes */}
                <Route
                  path="/operator/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['operator', 'admin']}>
                      <OperatorDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/operator/upload"
                  element={
                    <ProtectedRoute allowedRoles={['operator', 'admin']}>
                      <Detection />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/operator/incidents"
                  element={
                    <ProtectedRoute allowedRoles={['operator', 'admin']}>
                      <Incidents />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/operator/hotspots"
                  element={
                    <ProtectedRoute allowedRoles={['operator', 'admin']}>
                      <Hotspots />
                    </ProtectedRoute>
                  }
                />

                {/* Municipal Officer routes */}
                <Route
                  path="/officer/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['officer', 'admin']}>
                      <OfficerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/officer/incidents"
                  element={
                    <ProtectedRoute allowedRoles={['officer', 'admin']}>
                      <Incidents />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/officer/hotspots"
                  element={
                    <ProtectedRoute allowedRoles={['officer', 'admin']}>
                      <Hotspots />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/officer/interventions"
                  element={
                    <ProtectedRoute allowedRoles={['officer', 'admin']}>
                      <Interventions />
                    </ProtectedRoute>
                  }
                />
              </Route>

              {/* Root and unknown routes redirect based on session state & role */}
              <Route path="/" element={<HomeRedirect />} />
              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </DataModeProvider>
    </AuthProvider>
  );
}
