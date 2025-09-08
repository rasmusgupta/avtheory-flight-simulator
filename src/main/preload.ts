import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Renderer ready handshake
  rendererReady: () => ipcRenderer.invoke('renderer-ready'),

  // SimConnect operations
  simConnectConnect: () => ipcRenderer.invoke('simconnect-connect'),
  simConnectDisconnect: () => ipcRenderer.invoke('simconnect-disconnect'),
  simConnectGetStatus: () => ipcRenderer.invoke('simconnect-status'),

  // Event listeners for SimConnect updates
  onSimConnectStatus: (callback: (status: any) => void) => {
    ipcRenderer.on('simconnect-status', (event, status) => callback(status));
    return () => ipcRenderer.removeAllListeners('simconnect-status');
  },

  onFlightDataUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on('flight-data-update', (event, data) => callback(data));
    return () => ipcRenderer.removeAllListeners('flight-data-update');
  },

  // Window controls
  windowControl: (action: string) => ipcRenderer.invoke('window-control', action),

  // File system operations
  fileSystem: {
    saveFlightSession: (session: any, dataPoints: any[]) => ipcRenderer.invoke('fs-save-flight-session', session, dataPoints),
    loadFlightSession: (filePath: string) => ipcRenderer.invoke('fs-load-flight-session', filePath),
    updateFlightSession: (filePath: string, session: any) => ipcRenderer.invoke('fs-update-flight-session', filePath, session),
    appendDataPoints: (filePath: string, dataPoints: any[]) => ipcRenderer.invoke('fs-append-data-points', filePath, dataPoints),
    listFlightSessions: () => ipcRenderer.invoke('fs-list-flight-sessions'),
    deleteFlightSession: (filePath: string) => ipcRenderer.invoke('fs-delete-flight-session', filePath),
    getStorageStats: () => ipcRenderer.invoke('fs-get-storage-stats'),
    exportSessionToCsv: (filePath: string) => ipcRenderer.invoke('fs-export-session-csv', filePath),
    exportSessionToGpx: (filePath: string) => ipcRenderer.invoke('fs-export-session-gpx', filePath),
    ensureDirectory: (dirPath: string) => ipcRenderer.invoke('fs-ensure-directory', dirPath),
  },
});

// Type definitions for the exposed API
declare global {
  interface Window {
    electronAPI: {
      // Renderer ready handshake
      rendererReady: () => Promise<{ success: boolean }>;
      
      // SimConnect operations
      simConnectConnect: () => Promise<{ success: boolean; connected?: boolean; error?: string }>;
      simConnectDisconnect: () => Promise<{ success: boolean; connected?: boolean; error?: string }>;
      simConnectGetStatus: () => Promise<{ connected: boolean; connecting?: boolean; initialized: boolean; data: any }>;
      
      // Event listeners
      onSimConnectStatus: (callback: (status: any) => void) => () => void;
      onFlightDataUpdate: (callback: (data: any) => void) => () => void;
      
      // Window controls
      windowControl: (action: string) => Promise<{ success: boolean; error?: string }>;
      
      // File system operations
      fileSystem: {
        saveFlightSession: (session: any, dataPoints: any[]) => Promise<{ success: boolean; filePath?: string; error?: string }>;
        loadFlightSession: (filePath: string) => Promise<{ success: boolean; flightFile?: any; error?: string }>;
        updateFlightSession: (filePath: string, session: any) => Promise<{ success: boolean; error?: string }>;
        appendDataPoints: (filePath: string, dataPoints: any[]) => Promise<{ success: boolean; error?: string }>;
        listFlightSessions: () => Promise<{ success: boolean; sessions?: any[]; error?: string }>;
        deleteFlightSession: (filePath: string) => Promise<{ success: boolean; error?: string }>;
        getStorageStats: () => Promise<{ success: boolean; stats?: any; error?: string }>;
        exportSessionToCsv: (filePath: string) => Promise<{ success: boolean; csvPath?: string; error?: string }>;
        exportSessionToGpx: (filePath: string) => Promise<{ success: boolean; gpxPath?: string; error?: string }>;
        ensureDirectory: (dirPath: string) => Promise<{ success: boolean; error?: string }>;
      };
    };
  }
}