import React, { useState, useEffect, useCallback } from 'react';
import { syncService, SyncProgress, BatchSyncResult } from '../../lib/syncService';
import { LocalFlightSession } from '../../lib/localFileStorage';

interface SyncPanelProps {
  className?: string;
}

interface SyncStats {
  totalSessions: number;
  pendingSessions: number;
  syncedSessions: number;
  failedSessions: number;
  lastSyncTime?: string;
}

export const SyncPanel: React.FC<SyncPanelProps> = ({ className }) => {
  const [syncStats, setSyncStats] = useState<SyncStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [syncResults, setSyncResults] = useState<BatchSyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [databaseConnected, setDatabaseConnected] = useState<boolean | null>(null);

  // Load sync statistics
  const loadSyncStats = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const stats = await syncService.getSyncStats();
      setSyncStats(stats);
    } catch (err) {
      console.error('Failed to load sync stats:', err);
      setError(err instanceof Error ? err.message : 'Failed to load sync statistics');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Test database connection
  const testDatabaseConnection = useCallback(async () => {
    try {
      const connected = await syncService.testDatabaseConnection();
      setDatabaseConnected(connected);
      return connected;
    } catch (err) {
      console.error('Database connection test failed:', err);
      setDatabaseConnected(false);
      return false;
    }
  }, []);

  // Start sync operation
  const handleSyncAll = useCallback(async () => {
    if (isSyncing) return;

    try {
      setIsSyncing(true);
      setError(null);
      setSyncResults(null);
      setSyncProgress(null);

      // Test connection first
      const connected = await testDatabaseConnection();
      if (!connected) {
        throw new Error('Database connection failed. Please check your connection and try again.');
      }

      const results = await syncService.syncAllPendingSessions();
      setSyncResults(results);
      
      // Refresh stats after sync
      await loadSyncStats();
    } catch (err) {
      console.error('Sync operation failed:', err);
      setError(err instanceof Error ? err.message : 'Sync operation failed');
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  }, [isSyncing, testDatabaseConnection, loadSyncStats]);

  // Load initial data
  useEffect(() => {
    loadSyncStats();
    testDatabaseConnection();
  }, [loadSyncStats, testDatabaseConnection]);

  // Subscribe to sync progress
  useEffect(() => {
    const unsubscribe = syncService.onProgress((progress: SyncProgress) => {
      setSyncProgress(progress);
    });

    return unsubscribe;
  }, []);

  // Format date for display
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className={`sync-panel ${className || ''}`}>
      <div className="sync-panel-header">
        <h3>Flight Data Synchronization</h3>
        <button 
          onClick={loadSyncStats} 
          className="refresh-button"
          disabled={isLoading}
        >
          {isLoading ? '⟳' : '↻'} Refresh
        </button>
      </div>

      {/* Connection Status */}
      <div className="connection-status">
        <div className={`status-indicator ${databaseConnected === null ? 'unknown' : databaseConnected ? 'connected' : 'disconnected'}`}>
          <span className="status-dot"></span>
          <span className="status-text">
            Database: {
              databaseConnected === null ? 'Testing...' :
              databaseConnected ? 'Connected' : 'Disconnected'
            }
          </span>
        </div>
        <button 
          onClick={testDatabaseConnection}
          className="test-connection-button"
          disabled={isLoading}
        >
          Test Connection
        </button>
      </div>

      {/* Sync Statistics */}
      {syncStats && (
        <div className="sync-stats">
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{syncStats.totalSessions}</div>
              <div className="stat-label">Total Sessions</div>
            </div>
            <div className="stat-item pending">
              <div className="stat-value">{syncStats.pendingSessions}</div>
              <div className="stat-label">Pending Sync</div>
            </div>
            <div className="stat-item synced">
              <div className="stat-value">{syncStats.syncedSessions}</div>
              <div className="stat-label">Synced</div>
            </div>
            <div className="stat-item failed">
              <div className="stat-value">{syncStats.failedSessions}</div>
              <div className="stat-label">Failed</div>
            </div>
          </div>
          {syncStats.lastSyncTime && (
            <div className="last-sync">
              Last sync: {formatDate(syncStats.lastSyncTime)}
            </div>
          )}
        </div>
      )}

      {/* Sync Controls */}
      <div className="sync-controls">
        <button 
          onClick={handleSyncAll}
          className="sync-button primary"
          disabled={isSyncing || !databaseConnected || (syncStats?.pendingSessions === 0)}
        >
          {isSyncing ? 'Syncing...' : `Sync ${syncStats?.pendingSessions || 0} Sessions`}
        </button>
      </div>

      {/* Sync Progress */}
      {syncProgress && (
        <div className="sync-progress">
          <div className="progress-header">
            <span>Syncing session {syncProgress.currentSession} of {syncProgress.totalSessions}</span>
            <span className={`progress-status ${syncProgress.status}`}>
              {syncProgress.status}
            </span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${(syncProgress.currentSession / syncProgress.totalSessions) * 100}%` }}
            />
          </div>
          <div className="progress-message">{syncProgress.message}</div>
        </div>
      )}

      {/* Sync Results */}
      {syncResults && (
        <div className="sync-results">
          <h4>Sync Results</h4>
          <div className="results-summary">
            <span className="success">{syncResults.successfulSyncs} successful</span>
            {syncResults.failedSyncs > 0 && (
              <span className="error">{syncResults.failedSyncs} failed</span>
            )}
          </div>
          {syncResults.errors.length > 0 && (
            <div className="error-details">
              <details>
                <summary>Error Details ({syncResults.errors.length})</summary>
                <ul>
                  {syncResults.errors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="error-message">
          <span className="error-icon">⚠</span>
          <span className="error-text">{error}</span>
          <button 
            onClick={() => setError(null)}
            className="dismiss-error"
          >
            ×
          </button>
        </div>
      )}

      {/* Help Text */}
      <div className="help-text">
        <p>
          Local flight sessions are automatically saved to your device. 
          Use sync to backup your flights to the cloud database.
        </p>
      </div>
    </div>
  );
};

export default SyncPanel;