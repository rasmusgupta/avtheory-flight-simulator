import React from 'react';
import AvTheoryLogo from './AvTheoryLogo';

interface StandbyScreenProps {
  connectionStatus: string;
  connecting: boolean;
  statusMessage: string;
  onConnect: () => void;
  onDisconnect: () => void;
  getStatusColor: () => string;
  autoConnectEnabled: boolean;
  onToggleAutoConnect: (enabled: boolean) => void;
}

const StandbyScreen: React.FC<StandbyScreenProps> = ({
  connectionStatus,
  connecting,
  statusMessage,
  onConnect,
  onDisconnect,
  getStatusColor,
  autoConnectEnabled,
  onToggleAutoConnect
}) => {
  return (
    <div className="standby-screen">
      <div className="standby-content">
        <div className="standby-header">
          <AvTheoryLogo size={80} showText={false} />
        </div>

        <div className="standby-instructions">
          <h2>Getting Started</h2>
          <div className="instruction-steps">
            <div className="instruction-step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h3>Launch Microsoft Flight Simulator 2024</h3>
                <p>Make sure MSFS24 is running and you're in a flight session</p>
              </div>
            </div>
            
            <div className="instruction-step">
              <div className="step-number">2</div>
              <div className="step-content">
                <h3>Connect to SimConnect</h3>
                <p>Click the Connect button below to establish connection</p>
              </div>
            </div>
            
            <div className="instruction-step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h3>Start Flying</h3>
                <p>Once connected, your flight data will be displayed in real-time</p>
              </div>
            </div>
          </div>
        </div>

        <div className="standby-connection">
          <div className="connection-buttons">
            <button
              onClick={onConnect}
              disabled={connecting || connectionStatus === 'connected'}
              className="nav-item nav-button connect-button"
            >
              {connecting ? 'Connecting...' : 'Connect to MSFS24'}
            </button>
            
            {connectionStatus === 'connected' && (
              <button
                onClick={onDisconnect}
                className="nav-item nav-button disconnect-button"
              >
                Disconnect
              </button>
            )}
          </div>

          {/* Auto-Connect Toggle */}
          <div className="auto-connect-toggle">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={autoConnectEnabled}
                onChange={(e) => onToggleAutoConnect(e.target.checked)}
                className="toggle-checkbox"
              />
              <span className="toggle-slider"></span>
              <span className="toggle-text">Auto-Connect</span>
            </label>
          </div>
        </div>

      </div>
    </div>
  );
};

export default StandbyScreen;
