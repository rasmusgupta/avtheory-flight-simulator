import React from 'react';
import { Plane, History, Settings, ChevronLeft, ChevronRight, Circle, Play, Pause, Square, PhoneOff } from 'lucide-react';

interface IconProps {
  size?: number;
  className?: string;
}

export const FlightOverviewIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <Plane size={size} className={className} strokeWidth={2} />
);

export const HistoryIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <History size={size} className={className} strokeWidth={2} />
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <Settings size={size} className={className} strokeWidth={2} />
);

export const CollapseIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <ChevronLeft size={size} className={className} strokeWidth={2.5} />
);

export const ExpandIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <ChevronRight size={size} className={className} strokeWidth={2.5} />
);

// Recording control icons
export const RecordIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <Circle size={size} className={className} strokeWidth={2} fill="currentColor" />
);

export const PlayIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <Play size={size} className={className} strokeWidth={2} fill="currentColor" />
);

export const PauseIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <Pause size={size} className={className} strokeWidth={2} fill="currentColor" />
);

export const StopIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <Square size={size} className={className} strokeWidth={2} fill="currentColor" />
);

export const DisconnectIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <PhoneOff size={size} className={className} strokeWidth={2} />
);

// Keeping aircraft icon for backward compatibility (not used currently)
export const AircraftIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <Plane size={size} className={className} strokeWidth={2} />
);