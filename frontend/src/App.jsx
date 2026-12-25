import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { DataModeProvider } from './context/DataModeContext';
import { AppLayout } from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import Detection from './pages/Detection';
import Incidents from './pages/Incidents';
import Hotspots from './pages/Hotspots';
import Interventions from './pages/Interventions';

export default function App() {
  return (
    <DataModeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/detection" element={<Detection />} />
              <Route path="/incidents" element={<Incidents />} />
              <Route path="/hotspots" element={<Hotspots />} />
              <Route path="/interventions" element={<Interventions />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </DataModeProvider>
  );
}
