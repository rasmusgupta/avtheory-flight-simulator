import React, { useState, useEffect } from 'react';
import { Download, MapPin, Clock, Plane } from 'lucide-react';
import { DatabaseSyncService } from '../../lib/syncService';
import { LocalFlightSession } from '../../lib/localFileStorage';

interface FlightHistoryProps {
  isVisible: boolean;
  onClose: () => void;
}

export const FlightHistory: React.FC<FlightHistoryProps> = ({ isVisible, onClose }) => {
  const [sessions, setSessions] = useState<LocalFlightSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<LocalFlightSession | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  const [syncService] = useState(() => new DatabaseSyncService());

  useEffect(() => {
    if (isVisible) {
      loadFlightSessions();
    }
  }, [isVisible]);

  const loadFlightSessions = async () => {
    setLoading(true);
    try {
      const result = await window.electronAPI?.listFlightSessions?.();
      if (result?.success && result.sessions) {
        // Sort by start time, newest first
        const sortedSessions = result.sessions.sort((a: LocalFlightSession, b: LocalFlightSession) =>
          new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
        );
        setSessions(sortedSessions);

        // Check and auto-sync sessions that aren't in database
        checkAndAutoSyncSessions(sortedSessions);
      }
    } catch (error) {
      console.error('Error loading flight sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  // Check sessions and auto-sync those not in database
  const checkAndAutoSyncSessions = async (sessions: LocalFlightSession[]) => {
    // Only check sessions that are marked as 'pending' (not yet synced)
    const pendingSessions = sessions.filter(session => session.syncStatus === 'pending');

    if (pendingSessions.length === 0) {
      console.log('[FlightHistory] No pending sessions to sync');
      return;
    }

    console.log(`[FlightHistory] Checking ${pendingSessions.length} pending sessions for auto-sync`);

    // Process sessions one by one to avoid overwhelming the database
    let syncedCount = 0;
    for (const session of pendingSessions) {
      try {
        const result = await syncService.checkAndAutoSync(session);
        if (result) {
          console.log(`[FlightHistory] Auto-sync result for ${session.id}:`, result.success ? 'success' : result.error);
          if (result.success) {
            syncedCount++;
          }
        }
      } catch (error) {
        console.warn(`[FlightHistory] Auto-sync failed for session ${session.id}:`, error);
      }

      // Small delay between syncs to be gentle on the database
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Only reload if we actually synced something
    if (syncedCount > 0) {
      console.log(`[FlightHistory] Auto-synced ${syncedCount} sessions, reloading...`);
      setTimeout(() => {
        const result = window.electronAPI?.listFlightSessions?.();
        result?.then(res => {
          if (res?.success && res.sessions) {
            const sortedSessions = res.sessions.sort((a: LocalFlightSession, b: LocalFlightSession) =>
              new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
            );
            setSessions(sortedSessions);
          }
        });
      }, 1000);
    }
  };

  const exportSession = async (session: LocalFlightSession, format: 'json' | 'csv' | 'gpx') => {
    try {
      const result = await window.electronAPI?.exportFlightSession?.(session.id, format);
      if (result?.success) {
        console.log(`Flight session exported as ${format.toUpperCase()}: ${result.filePath}`);
      }
    } catch (error) {
      console.error(`Error exporting session as ${format}:`, error);
    }
  };

  const recalculateAllMetadata = async () => {
    setRecalculating(true);
    try {
      const result = await window.electronAPI?.recalculateAllMetadata?.();
      if (result?.success) {
        console.log(`Metadata recalculated for ${result.recalculated} sessions, ${result.failed} failed`);
        // Reload sessions to show updated data
        await loadFlightSessions();
      } else {
        console.error('Failed to recalculate metadata:', result?.error);
      }
    } catch (error) {
      console.error('Error recalculating metadata:', error);
    } finally {
      setRecalculating(false);
    }
  };

  const formatDuration = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getSyncStatusColor = (status: string): string => {
    switch (status) {
      case 'synced': return '#00ff88';
      case 'syncing': return '#ffaa00';
      case 'failed': return '#ff4444';
      default: return '#666';
    }
  };

  if (!isVisible) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.8)',
      zIndex: 2000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <div style={{
        backgroundColor: '#1a1a1a',
        border: '1px solid #333',
        borderRadius: '8px',
        width: '90%',
        maxWidth: '1000px',
        height: '80%',
        maxHeight: '600px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding: '20px',
          borderBottom: '1px solid #333',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <h2 style={{
            margin: 0,
            color: '#fff',
            fontSize: '20px',
            fontFamily: 'Inter, system-ui, sans-serif',
            fontWeight: '600'
          }}>
            Flight History
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#999',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '4px 8px',
            }}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px' }}>
          {loading ? (
            <div style={{
              textAlign: 'center',
              color: '#999',
              padding: '40px',
              fontFamily: 'Inter, system-ui, sans-serif'
            }}>
              Loading flight sessions...
            </div>
          ) : sessions.length === 0 ? (
            <div style={{
              textAlign: 'center',
              color: '#999',
              padding: '40px',
              fontFamily: 'Inter, system-ui, sans-serif'
            }}>
              <Plane size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
              <div>No flight sessions recorded yet</div>
              <div style={{ fontSize: '14px', marginTop: '8px' }}>
                Start flying to begin recording flight data
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {sessions.map((session) => (
                <div
                  key={session.id}
                  style={{
                    backgroundColor: '#2a2a2a',
                    border: '1px solid #333',
                    borderRadius: '6px',
                    padding: '16px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#333';
                    e.currentTarget.style.borderColor = '#3b82f6';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#2a2a2a';
                    e.currentTarget.style.borderColor = '#333';
                  }}
                  onClick={() => setSelectedSession(session)}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                  }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}>
                      <Plane size={16} style={{ color: '#3b82f6' }} />
                      <span style={{
                        color: '#fff',
                        fontFamily: 'Inter, system-ui, sans-serif',
                        fontWeight: '500',
                        fontSize: '14px',
                      }}>
                        {session.aircraft_title}
                      </span>
                    </div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}>
                      <span
                        style={{
                          color: getSyncStatusColor(session.syncStatus),
                          fontSize: '12px',
                          fontFamily: 'Inter, system-ui, sans-serif',
                          textTransform: 'capitalize',
                        }}
                      >
                        {session.syncStatus}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          exportSession(session, 'json');
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#999',
                          cursor: 'pointer',
                          padding: '4px',
                        }}
                        title="Export as JSON"
                      >
                        <Download size={14} />
                      </button>
                    </div>
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: '12px',
                    fontSize: '12px',
                    color: '#999',
                    fontFamily: 'Inter, system-ui, sans-serif',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} />
                      {formatDate(session.start_time)}
                    </div>

                    <div>
                      Duration: {formatDuration(session.total_duration)}
                    </div>

                    <div>
                      Max Alt: {session.max_altitude} ft
                    </div>

                    <div>
                      Points: {session.flight_path_points}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '16px 20px',
          borderTop: '1px solid #333',
          backgroundColor: '#1a1a1a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: '#666',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}>
          <div>
            {sessions.length} flight session{sessions.length !== 1 ? 's' : ''} recorded
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={recalculateAllMetadata}
              disabled={recalculating}
              style={{
                background: 'none',
                border: '1px solid #3b82f6',
                color: recalculating ? '#666' : '#3b82f6',
                padding: '4px 8px',
                borderRadius: '4px',
                cursor: recalculating ? 'not-allowed' : 'pointer',
                fontSize: '12px',
                fontFamily: 'Inter, system-ui, sans-serif',
              }}
            >
              {recalculating ? 'Recalculating...' : 'Fix Metadata'}
            </button>
            <button
              onClick={loadFlightSessions}
              style={{
                background: 'none',
                border: '1px solid #333',
                color: '#999',
                padding: '4px 8px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
                fontFamily: 'Inter, system-ui, sans-serif',
              }}
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlightHistory;