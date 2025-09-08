import React, { createContext, useContext, useState, useEffect } from 'react';

export interface RecordingSettings {
  minAltitudeForRecording: number;
  minAirspeedForRecording: number;
  autoRecordingEnabled: boolean;
  useMinimumConditions: boolean;
  recordingSessionNamePrefix: string;
  autoSaveInterval: number;
  maxDataPointsInMemory: number;
  
  // Local storage settings
  saveToLocalFirst: boolean;
  syncAfterSession: boolean;
  localStoragePath: string;
  autoSyncEnabled: boolean;
  syncBatchSize: number;
  keepLocalFilesAfterSync: boolean;
  maxLocalStorageSizeMB: number;
}

interface SettingsContextType {
  settings: RecordingSettings;
  updateSettings: (newSettings: Partial<RecordingSettings>) => void;
  resetToDefaults: () => void;
}

const DEFAULT_SETTINGS: RecordingSettings = {
  minAltitudeForRecording: 105,
  minAirspeedForRecording: 10,
  autoRecordingEnabled: true,
  useMinimumConditions: true,
  recordingSessionNamePrefix: 'Flight Session',
  autoSaveInterval: 5000,
  maxDataPointsInMemory: 1000,
  
  // Local storage defaults
  saveToLocalFirst: true, // Default to local-first storage
  syncAfterSession: true, // Auto-sync after session ends
  localStoragePath: 'flight-logs', // Default directory name
  autoSyncEnabled: false, // Manual sync by default
  syncBatchSize: 50, // Reasonable batch size for database operations
  keepLocalFilesAfterSync: true, // Keep local files as backup
  maxLocalStorageSizeMB: 500, // 500MB storage limit
};

const STORAGE_KEY = 'avtheory-flight-settings';

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

interface SettingsProviderProps {
  children: React.ReactNode;
}

export const SettingsProvider: React.FC<SettingsProviderProps> = ({ children }) => {
  const [settings, setSettings] = useState<RecordingSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const storedSettings = localStorage.getItem(STORAGE_KEY);
      if (storedSettings) {
        const parsedSettings = JSON.parse(storedSettings);
        setSettings({ ...DEFAULT_SETTINGS, ...parsedSettings });
      }
    } catch (error) {
      console.error('Failed to load settings from localStorage:', error);
    }
  }, []);

  const updateSettings = (newSettings: Partial<RecordingSettings>) => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);
    
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSettings));
    } catch (error) {
      console.error('Failed to save settings to localStorage:', error);
    }
  };

  const resetToDefaults = () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch (error) {
      console.error('Failed to save default settings to localStorage:', error);
    }
  };

  const contextValue: SettingsContextType = {
    settings,
    updateSettings,
    resetToDefaults,
  };

  return (
    <SettingsContext.Provider value={contextValue}>
      {children}
    </SettingsContext.Provider>
  );
};