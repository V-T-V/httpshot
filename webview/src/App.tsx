// ============================================================
// Main App Component
// ============================================================

import { useEffect } from 'react';
import { useAppStore } from './store/useAppStore';
import { onMessage } from './api';
import Layout from './components/Layout';

function App() {
  const loadData = useAppStore((state) => state.loadData);
  const selectedRequest = useAppStore((state) => state.selectedRequest);
  const isLoading = useAppStore((state) => state.isLoading);

  // Debug: Log when App renders
  console.log('[App] App component rendered', { selectedRequest, isLoading });

  useEffect(() => {
    console.log('[App] App useEffect - loading data');
    // Load initial data
    loadData();

    // Listen for messages from extension
    const unsubscribe = onMessage((message) => {
      console.log('[App] Received message from extension:', message);

      switch (message.command) {
        case 'init':
          console.log('[App] Init message received');
          // Initial data loaded
          break;
        case 'collections':
          // Collections updated
          break;
        case 'environments':
          // Environments updated
          break;
        case 'history':
          // History updated
          break;
        case 'response':
          // Request response received
          break;
        default:
          break;
      }
    });

    return unsubscribe;
  }, [loadData]);

  return (
    <>
      {/* Debug info */}
      {process.env.NODE_ENV === 'development' && (
        <div style={{
          position: 'fixed',
          top: 0,
          right: 0,
          background: 'rgba(255,0,0,0.8)',
          color: 'white',
          padding: '5px',
          fontSize: '10px',
          zIndex: 9999,
          pointerEvents: 'none'
        }}>
          React Running! {selectedRequest?.name || 'No request'}
        </div>
      )}
      <Layout />
    </>
  );
}

export default App;
