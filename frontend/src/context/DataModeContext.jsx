import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { API_BASE_URL } from '../services/api';
import {
  MOCK_INCIDENTS,
  MOCK_INTERVENTIONS,
  buildMockDashboardStats,
  buildMockHotspots,
} from '../data/mockData';

const DataModeContext = createContext(null);

const initialMockFlag =
  String(import.meta.env.VITE_USE_MOCK_DATA ?? 'true').toLowerCase() !== 'false';

/**
 * Manages Demo vs Live API mode and holds shared Demo Mode state so updates
 * (e.g. changing an intervention status on /interventions) immediately propagate
 * to Overview Dashboard metrics and hotspot summaries while in Demo Mode.
 *
 * In Live API Mode, all pages fetch and mutate directly via src/services/api.js.
 */
export function DataModeProvider({ children }) {
  const [useMockData, setUseMockData] = useState(initialMockFlag);
  const [demoInterventions, setDemoInterventions] = useState(MOCK_INTERVENTIONS);

  const toggleDataMode = useCallback(() => setUseMockData((prev) => !prev), []);

  const updateDemoInterventionStatus = useCallback((id, nextStatus) => {
    setDemoInterventions((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: nextStatus, updated_at: new Date().toISOString() }
          : item
      )
    );
  }, []);

  const demoHotspots = useMemo(
    () => buildMockHotspots(MOCK_INCIDENTS, demoInterventions),
    [demoInterventions]
  );

  const demoDashboardStats = useMemo(
    () => buildMockDashboardStats(MOCK_INCIDENTS, demoHotspots, demoInterventions),
    [demoHotspots, demoInterventions]
  );

  return (
    <DataModeContext.Provider
      value={{
        useMockData,
        setUseMockData,
        toggleDataMode,
        apiBaseUrl: API_BASE_URL,
        demoIncidents: MOCK_INCIDENTS,
        demoHotspots,
        demoInterventions,
        demoDashboardStats,
        updateDemoInterventionStatus,
      }}
    >
      {children}
    </DataModeContext.Provider>
  );
}

export function useDataMode() {
  const ctx = useContext(DataModeContext);
  if (!ctx) {
    throw new Error('useDataMode must be used within DataModeProvider');
  }
  return ctx;
}
