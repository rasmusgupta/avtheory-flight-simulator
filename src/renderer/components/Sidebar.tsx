import React, { useState } from 'react';
import { FlightOverviewIcon, HistoryIcon, AircraftIcon, SettingsIcon, CollapseIcon, ExpandIcon, RecordIcon, PlayIcon, PauseIcon, StopIcon, DisconnectIcon } from './Icons';
import { User } from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  currentView: string;
  onViewChange: (view: string) => void;
  connectionStatus: string;
  getStatusColor: () => string;
  // Recording controls
  isConnected?: boolean;
  hasFlightData?: boolean;
  currentSession?: any;
  isRecording?: boolean;
  onStartRecording?: () => void;
  onPauseRecording?: () => void;
  onResumeRecording?: () => void;
  onStopRecording?: () => void;
  onDisconnect?: () => void;
  onShowFlightHistory?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  currentView,
  onViewChange,
  connectionStatus,
  getStatusColor,
  isConnected = false,
  hasFlightData = false,
  currentSession,
  isRecording = false,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onDisconnect,
  onShowFlightHistory,
}) => {
  const navigationItems = [
    {
      id: 'overview',
      label: 'Flight Overview',
      icon: FlightOverviewIcon,
      description: 'Real-time flight data and map',
    },
    {
      id: 'history',
      label: 'Flight History',
      icon: HistoryIcon,
      description: 'Past flight sessions and analytics',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: SettingsIcon,
      description: 'Application configuration',
    },
  ];

  return (
    <div className={`sidebar ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Sidebar Header */}
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="sidebar-spacer"></div>
        )}
        <button 
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ExpandIcon size={18} /> : <CollapseIcon size={18} />}
        </button>
      </div>

      {/* Navigation Items */}
      <nav className="sidebar-nav">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${currentView === item.id ? 'nav-item-active' : ''}`}
            onClick={() => {
              if (item.id === 'history') {
                onShowFlightHistory?.();
              } else {
                onViewChange(item.id);
              }
            }}
            title={isCollapsed ? item.label : item.description}
          >
            <span className="nav-icon">
              <item.icon size={20} />
            </span>
            {!isCollapsed && (
              <div className="nav-content">
                <span className="nav-label">{item.label}</span>
                <span className="nav-description">{item.description}</span>
              </div>
            )}
          </button>
        ))}

        {/* Recording Controls - Show when connected and not collapsed */}
        {isConnected && !isCollapsed && (
          <div className="recording-controls-section">
            <div className="controls-divider"></div>
            <div className="recording-controls-compact">
              {!currentSession ? (
                <button
                  onClick={onStartRecording}
                  className="control-btn record-btn"
                  disabled={!hasFlightData}
                  title="Start Recording"
                >
                  <RecordIcon size={14} />
                  <span>REC</span>
                </button>
              ) : (
                <>
                  {isRecording ? (
                    <button
                      onClick={onPauseRecording}
                      className="control-btn pause-btn"
                      title="Pause Recording"
                    >
                      <PauseIcon size={14} />
                      <span>PAUSE</span>
                    </button>
                  ) : (
                    <button
                      onClick={onResumeRecording}
                      className="control-btn play-btn"
                      title="Resume Recording"
                    >
                      <PlayIcon size={14} />
                      <span>PLAY</span>
                    </button>
                  )}
                  <button
                    onClick={onStopRecording}
                    className="control-btn stop-btn"
                    title="Stop Recording"
                  >
                    <StopIcon size={14} />
                    <span>STOP</span>
                  </button>
                </>
              )}
              <button
                onClick={onDisconnect}
                className="control-btn disconnect-btn"
                title="Disconnect"
              >
                <DisconnectIcon size={14} />
                <span>DISC</span>
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Sidebar Footer */}
      <div className="sidebar-footer">
        {/* Connection Status */}
        <div className="sidebar-connection-status">
          <div className="connection-indicator">
            <div
              className="status-dot"
              style={{ backgroundColor: getStatusColor() }}
            />
            {!isCollapsed && (
              <span className="status-text">{connectionStatus}</span>
            )}
          </div>
        </div>

        {!isCollapsed && (
          <div className="sidebar-info">
            <p className="info-text">AvTheory Flight Simulator v2.0</p>
            <p className="info-subtext">Real-time MSFS24 Integration</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Sidebar;