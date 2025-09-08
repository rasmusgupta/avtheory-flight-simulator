import React, { useState } from 'react';
import { FlightOverviewIcon, HistoryIcon, AircraftIcon, SettingsIcon, CollapseIcon, ExpandIcon } from './Icons';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  currentView: string;
  onViewChange: (view: string) => void;
  connectionStatus: string;
  getStatusColor: () => string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  currentView,
  onViewChange,
  connectionStatus,
  getStatusColor,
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
            onClick={() => onViewChange(item.id)}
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