import React, { useState, useEffect } from 'react';
import FlightMap from './components/FlightMap';
import AvTheoryLogo from './components/AvTheoryLogo';
import LoadingScreen from './components/LoadingScreen';
import Sidebar from './components/Sidebar';
import SettingsView from './components/SettingsView';
import StandbyScreen from './components/StandbyScreen';
import WindowControls from './components/WindowControls';
import FlightHistory from './components/FlightHistory';
import { useFlightSession } from '../hooks/useFlightSession';
import { useLocalFlightServer } from '../hooks/useLocalFlightServer';
import { RealtimeFlightData } from '../types/database';
import { useSettings } from '../contexts/SettingsContext';
import { useAutoConnect } from '../hooks/useAutoConnect';
import bgBlueDark from '../../bg_bluedark.png';
import './App.css';

interface FlightData {
  altitude: number;
  airspeed: number;
  heading: number;
  latitude: number;
  longitude: number;
  verticalSpeed: number;
  aircraft: string;
  groundSpeed: number;
}

interface SimConnectStatus {
  status: 'initialized' | 'connected' | 'disconnected' | 'error' | 'connecting';
  message: string;
}

function App() {
  console.log('[App] React App component starting...');

  // Connect to local flight data server
  const { flightData: serverFlightData, serverConnected } = useLocalFlightServer();

  const [connectionStatus, setConnectionStatus] = useState<string>('initializing');
  const [flightData, setFlightData] = useState<FlightData | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Initializing SimConnect...');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentView, setCurrentView] = useState('overview');
  const [showFlightHistory, setShowFlightHistory] = useState(false);

  // Settings context
  const { settings } = useSettings();
// Auto-connect preference
  const { autoConnectEnabled, toggleAutoConnect, isLoading: autoConnectLoading } = useAutoConnect();
  const [autoConnectAttempted, setAutoConnectAttempted] = useState(false);

  // Update flight data from local server when available
  useEffect(() => {
    if (serverFlightData) {
      setFlightData(serverFlightData);
      setLastUpdate(new Date(serverFlightData.timestamp));
    }
  }, [serverFlightData]);

  // Flight session management
  const {
    currentSession,
    sessionStatus,
    isRecording,
    dataPointCount,
    error: sessionError,
    isAutoRecording,
    startSession,
    endSession,
    addDataPoint,
    pauseRecording,
    resumeRecording,
    getSessionDuration,
    bufferedDataCount,
    evaluateAutoRecording,
  } = useFlightSession({
    saveInterval: 5000,
    batchSize: 10,
  });

  useEffect(() => {
    // Initialize renderer and set up IPC communication
    const initializeRenderer = async () => {
      try {
        console.log('[Renderer] Starting renderer initialization...');
        console.log('[Renderer] electronAPI available:', !!window.electronAPI);

        // Wait for DOM to be fully loaded
        await new Promise(resolve => setTimeout(resolve, 500));
        console.log('[Renderer] DOM wait complete');
        
        // Signal to main process that renderer is ready
        const handshakeResult = await window.electronAPI?.rendererReady?.();
        console.log('[Renderer] Handshake result:', handshakeResult);
        
        // Set up SimConnect status listener
        const statusCleanup = window.electronAPI?.onSimConnectStatus?.((status: SimConnectStatus) => {
          console.log('[Renderer] SimConnect status update:', status);
          setConnectionStatus(status.status);
          setStatusMessage(status.message);
          
          if (status.status === 'connected') {
            setConnecting(false);
          } else if (status.status === 'connecting') {
            setConnecting(true);
          } else {
            setConnecting(false);
          }
        });

        // Set up flight data listener
        console.log('[Renderer] Setting up flight data listener...');
        const dataCleanup = window.electronAPI?.onFlightDataUpdate?.((data: FlightData) => {
          console.log('[Renderer] Flight data update received:', data);
          setFlightData(data);
          setLastUpdate(new Date());
        });
        console.log('[Renderer] Flight data listener setup complete');

        setIsLoading(false);

        // Cleanup function
        return () => {
          statusCleanup?.();
          dataCleanup?.();
        };

      } catch (error) {
        console.error('[Renderer] Failed to initialize:', error);
        setConnectionStatus('error');
        setStatusMessage('Failed to initialize application');
        setIsLoading(false);
      }
    };

    initializeRenderer();
  }, []);

  // Handle flight data processing with proper dependencies
  useEffect(() => {
    console.log('[App] useEffect triggered, flightData:', flightData ? 'exists' : 'null');
    if (!flightData) return;

    const processFlightData = async () => {
      // Convert to realtime flight data format
      const realtimeData: RealtimeFlightData = {
        altitude: flightData.altitude,
        airspeed: flightData.airspeed,
        heading: flightData.heading,
        latitude: flightData.latitude,
        longitude: flightData.longitude,
        verticalSpeed: flightData.verticalSpeed,
        aircraft: flightData.aircraft,
        groundSpeed: flightData.groundSpeed,
        timestamp: new Date(),
      };

      // Evaluate auto-recording conditions
      console.log('[App] Processing flight data for recording evaluation:', {
        altitude: flightData.altitude,
        airspeed: flightData.airspeed,
        autoRecordingEnabled: settings.autoRecordingEnabled,
        useMinimumConditions: settings.useMinimumConditions,
        minAltitude: settings.minAltitudeForRecording,
        minAirspeed: settings.minAirspeedForRecording,
        currentSession: currentSession?.id || 'none',
        isRecording: isRecording,
        isAutoRecording: isAutoRecording
      });

      try {
        await evaluateAutoRecording(realtimeData, flightData.aircraft);
      } catch (error) {
        console.error('[App] Error in evaluateAutoRecording:', error);
      }
    };

    processFlightData();
  }, [flightData, settings, currentSession, isRecording, isAutoRecording, evaluateAutoRecording]);

  // Auto-connect effect
  useEffect(() => {
    if (!autoConnectLoading && autoConnectEnabled && !autoConnectAttempted && connectionStatus === "initializing" && !connecting) {
      console.log("[App] Auto-connecting to SimConnect...");
      setAutoConnectAttempted(true);
      handleConnect();
    }
  }, [autoConnectLoading, autoConnectEnabled, autoConnectAttempted, connectionStatus, connecting]);

  const handleConnect = async () => {
    try {
      console.log('[Renderer] User initiated connection...');
      const result = await window.electronAPI?.simConnectConnect?.();
      console.log('[Renderer] Connect result:', result);
      
      if (!result?.success) {
        throw new Error(result?.error || 'Connection failed');
      }
      
    } catch (error) {
      console.error('[Renderer] Connection error:', error);
      setConnectionStatus('error');
      setStatusMessage(`Connection failed: ${error instanceof Error ? error.message : String(error)}`);
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setStatusMessage('Disconnecting...');
      const result = await window.electronAPI?.simConnectDisconnect?.();
      console.log('Disconnect result:', result);
      
      setFlightData(null);
      setLastUpdate(null);
      
    } catch (error) {
      console.error('Disconnect error:', error);
      setStatusMessage(`Disconnect error: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return '#00ff88';
      case 'connecting': return '#ffaa00';
      case 'error': return '#ff4444';
      case 'initialized':
      case 'disconnected': return '#888888';
      default: return '#666666';
    }
  };

  const handleMinimize = () => {
    window.electronAPI?.windowControl?.('minimize');
  };

  const handleMaximize = () => {
    window.electronAPI?.windowControl?.('maximize');
  };

  const handleClose = () => {
    window.electronAPI?.windowControl?.('close');
  };

  const formatValue = (value: number | string, unit?: string): string => {
    if (typeof value === 'number') {
      return `${value}${unit || ''}`;
    }
    return value.toString();
  };

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  // Show loading screen during app initialization
  if (isLoading) {
    return (
      <LoadingScreen
        message="Initializing AvTheory Flight Simulator"
      />
    );
  }

  return (
    <div 
      className="app" 
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(13, 17, 23, 0.65) 0%, rgba(22, 27, 34, 0.65) 50%, rgba(33, 38, 45, 0.65) 100%), url(${bgBlueDark})`
      }}
    >
      {/* Header */}
      <header className="header">
        <div className="header-left">
          {/* Left side is now empty - auth moved to sidebar */}
        </div>

        <div className="header-center">
          <AvTheoryLogo size={40} showText={true} />
        </div>

        <div className="header-controls">
          {/* Custom Title Bar Controls */}
          <WindowControls
            onMinimize={handleMinimize}
            onMaximize={handleMaximize}
            onClose={handleClose}
          />
        </div>
      </header>

      {/* Main Layout with Sidebar */}
      <div className="app-layout">
        {/* Sidebar */}
        <Sidebar
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          currentView={currentView}
          onViewChange={setCurrentView}
          connectionStatus={statusMessage}
          getStatusColor={getStatusColor}
          isConnected={connectionStatus === 'connected'}
          hasFlightData={!!flightData}
          currentSession={currentSession}
          isRecording={isRecording}
          onStartRecording={() => {
            if (flightData) {
              startSession({
                type: 'General Aviation',
                title: flightData.aircraft
              });
            }
          }}
          onPauseRecording={pauseRecording}
          onResumeRecording={resumeRecording}
          onStopRecording={() => endSession(true)}
          onDisconnect={handleDisconnect}
          onShowFlightHistory={() => setShowFlightHistory(true)}
        />

        {/* Main Content Area */}
        <div className="main-content-with-sidebar">
          {currentView === 'overview' && (
            connectionStatus !== 'connected' || !flightData ? (
              // Show Standby Screen when not connected or no data
              <StandbyScreen
                connectionStatus={connectionStatus}
                connecting={connecting}
                statusMessage={statusMessage}
                onConnect={handleConnect}
                onDisconnect={handleDisconnect}
                autoConnectEnabled={autoConnectEnabled}
                onToggleAutoConnect={toggleAutoConnect}
                getStatusColor={getStatusColor}
              />
            ) : (
              // Show normal map and data when connected
              <main className="main-content">
                {/* Map Panel */}
                <section className="map-panel">
                  <FlightMap 
                    flightData={flightData} 
                    isConnected={connectionStatus === 'connected'} 
                  />
                </section>

                {/* Data Panel */}
                <section className="data-panel">
                {/* Flight Session Info */}
                {currentSession && (
                  <div className="session-info">
                    <div className="session-header">
                      <h3>Flight Session</h3>
                      <div className="session-status">
                        <span className={`status-badge ${sessionStatus} ${isAutoRecording ? 'auto-recording' : ''}`}>
                          {sessionStatus === 'active' && isRecording && isAutoRecording ? '🔴 Auto-Recording' : 
                           sessionStatus === 'active' && isRecording ? '🔴 Recording' : 
                           sessionStatus === 'active' && !isRecording ? '⏸️ Paused' :
                           sessionStatus}
                        </span>
                      </div>
                    </div>
                    <div className="session-stats">
                      <div className="stat-item">
                        <span className="stat-label">Duration</span>
                        <span className="stat-value">{formatDuration(getSessionDuration())}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Data Points</span>
                        <span className="stat-value">{dataPointCount}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Buffered</span>
                        <span className="stat-value">{bufferedDataCount}</span>
                      </div>
                      {isAutoRecording && (
                        <div className="stat-item">
                          <span className="stat-label">Mode</span>
                          <span className="stat-value auto-mode">🤖 Auto</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Flight Data Display */}
                <div className="data-section">
                  <div className="section-header">
                    <h2>Live Flight Data</h2>
                    {lastUpdate && (
                      <span className="last-update">
                        {lastUpdate.toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  
                  {flightData ? (
                    <div className="data-grid">
                      <div className="data-card">
                        <div className="data-label">Aircraft</div>
                        <div className="data-value aircraft">
                          {flightData.aircraft || 'No Aircraft Data'}
                        </div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Altitude</div>
                        <div className="data-value">{formatValue(flightData.altitude, ' ft')}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Airspeed</div>
                        <div className="data-value">{formatValue(flightData.airspeed, ' kts')}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Heading</div>
                        <div className="data-value">{formatValue(flightData.heading, '°')}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Latitude</div>
                        <div className="data-value">{flightData.latitude.toFixed(6)}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Longitude</div>
                        <div className="data-value">{flightData.longitude.toFixed(6)}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Ground Speed</div>
                        <div className="data-value">{formatValue(flightData.groundSpeed, ' kts')}</div>
                      </div>
                      <div className="data-card">
                        <div className="data-label">Vertical Speed</div>
                        <div className="data-value">{formatValue(flightData.verticalSpeed, ' ft/min')}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="no-data">
                      {connectionStatus === 'connected' ? 
                        'Waiting for flight data...' : 
                        'Connect to MSFS24 to see live flight data'
                      }
                    </div>
                  )}
                </div>

                {/* Debug Info */}
                <footer className="debug-info">
                  <div>Status: {connectionStatus}</div>
                  <div>Data Available: {flightData ? 'Yes' : 'No'}</div>
                  <div>Update Rate: {lastUpdate ? 'Real-time' : 'N/A'}</div>
                  <div>Auto-Recording: {isAutoRecording ? 'Active' : 'Standby'}</div>
                </footer>
                </section>
              </main>
            )
          )}

          {/* Flight History View */}
          {currentView === 'history' && (
            <div className="history-view">
              <div className="history-header">
                <h2>Flight History</h2>
                <p>View your saved flight sessions and data</p>
              </div>
              
              <div className="flight-sessions">
                {/* Current/Active Session */}
                {currentSession && (
                  <div className="session-card active-session">
                    <div className="session-info">
                      <h3>Current Flight Session</h3>
                      <div className="session-meta">
                        <span className="session-type">{currentSession.aircraft_type}</span>
                        <span className="session-time">Started: {new Date(currentSession.start_time).toLocaleString()}</span>
                        <span className={`session-status ${sessionStatus} ${isAutoRecording ? 'auto-recording' : ''}`}>
                          {sessionStatus === 'active' && isRecording && isAutoRecording ? '🔴 Auto-Recording' : 
                           sessionStatus === 'active' && isRecording ? '🔴 Recording' : 
                           sessionStatus === 'active' && !isRecording ? '⏸️ Paused' :
                           sessionStatus}
                        </span>
                      </div>
                      <div className="session-stats">
                        <div className="stat">
                          <span className="stat-label">Duration:</span>
                          <span className="stat-value">{formatDuration(getSessionDuration())}</span>
                        </div>
                        <div className="stat">
                          <span className="stat-label">Data Points:</span>
                          <span className="stat-value">{dataPointCount}</span>
                        </div>
                        <div className="stat">
                          <span className="stat-label">Recording Type:</span>
                          <span className="stat-value">
                            {isAutoRecording ? 'Automatic' : 'Manual'} 
                            {isRecording ? ' (Active)' : ' (Paused)'}
                          </span>
                        </div>
                        <div className="stat">
                          <span className="stat-label">Buffered:</span>
                          <span className="stat-value">{bufferedDataCount}</span>
                        </div>
                      </div>
                      {isAutoRecording && (
                        <div className="auto-recording-info">
                          <span className="auto-icon">🤖</span>
                          This session was automatically started based on your recording settings. 
                          It will automatically end when flight conditions are no longer met or when you disconnect from MSFS24.
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                {/* Historical Sessions Placeholder */}
                <div className="historical-sessions">
                  <h3>Previous Flight Sessions</h3>
                  {!currentSession && dataPointCount === 0 ? (
                    <div className="no-sessions">
                      <p>No flight sessions recorded yet.</p>
                      <p>Connect to MSFS24 and start flying to begin logging flight data.</p>
                    </div>
                  ) : (
                    <div className="session-list">
                      <p>Flight session database integration active.</p>
                      <p>Previous sessions will appear here once multiple flights are completed.</p>
                      {currentSession && (
                        <div className="current-session-summary">
                          <p><strong>Current session will be saved when you end the recording.</strong></p>
                          <p>Data points being collected: {dataPointCount} (Buffered: {bufferedDataCount})</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}


          {currentView === 'settings' && (
            <SettingsView />
          )}
        </div>
      </div>

      {/* Flight History Modal */}
      <FlightHistory
        isVisible={showFlightHistory}
        onClose={() => setShowFlightHistory(false)}
      />

    </div>
  );
}

export default App;