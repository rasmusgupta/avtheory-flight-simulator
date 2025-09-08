import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';

// Import node-simconnect
const { open, Protocol, SimConnectPeriod, SimConnectDataType, SimConnectConstants } = require('node-simconnect');

// Import local storage types
import { 
  LocalFlightSession, 
  LocalFlightFile, 
  LocalStorageStats,
  LocalFileStorageUtils,
  FlightDataExporter,
  GpxExporter
} from '../lib/localFileStorage';

// Flight data state
let simConnect: any = null;
let flightData: any = {};
let aircraftTitle: string = 'MSFS2024 - Live Data';
let isConnected = false;
let isConnecting = false;
let rendererReady = false;

// SimConnect constants
const REQUEST_ID = 1;
const DEFINITION_ID = 1;
const AIRCRAFT_REQUEST_ID = 2;
const AIRCRAFT_DEFINITION_ID = 2;

// Flight data interface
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

// File system utilities for main process
class FileSystemManager {
  private static readonly USER_DATA_PATH = app.getPath('userData');
  private static readonly FLIGHT_LOGS_PATH = path.join(FileSystemManager.USER_DATA_PATH, 'flight-logs');

  // Ensure directory exists
  static async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  // Get full path for flight logs
  static getFlightLogsPath(subPath?: string): string {
    return subPath ? path.join(this.FLIGHT_LOGS_PATH, subPath) : this.FLIGHT_LOGS_PATH;
  }

  // Save flight session to local file
  static async saveFlightSession(session: LocalFlightSession, dataPoints: import('../types/database').FlightDataPoint[]): Promise<string> {
    const filePath = this.getFlightLogsPath(session.localFilePath);
    const dirPath = path.dirname(filePath);
    
    // Ensure directory exists
    await this.ensureDirectoryExists(dirPath);

    const flightFile: LocalFlightFile = {
      session,
      dataPoints,
      metadata: {
        fileVersion: LocalFileStorageUtils.FILE_VERSION,
        createdAt: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        dataPointCount: dataPoints.length,
        fileSizeBytes: 0 // Will be calculated after write
      }
    };

    const content = JSON.stringify(flightFile, null, 2);
    await fs.writeFile(filePath, content, 'utf8');

    // Update file size
    const stats = await fs.stat(filePath);
    flightFile.metadata.fileSizeBytes = stats.size;
    await fs.writeFile(filePath, JSON.stringify(flightFile, null, 2), 'utf8');

    return filePath;
  }

  // Load flight session from local file
  static async loadFlightSession(filePath: string): Promise<LocalFlightFile> {
    const fullPath = filePath.startsWith(this.FLIGHT_LOGS_PATH) ? filePath : this.getFlightLogsPath(filePath);
    const content = await fs.readFile(fullPath, 'utf8');
    return JSON.parse(content) as LocalFlightFile;
  }

  // Update flight session
  static async updateFlightSession(filePath: string, session: LocalFlightSession): Promise<void> {
    const fullPath = filePath.startsWith(this.FLIGHT_LOGS_PATH) ? filePath : this.getFlightLogsPath(filePath);
    const flightFile = await this.loadFlightSession(fullPath);
    
    flightFile.session = session;
    flightFile.metadata.lastModified = new Date().toISOString();
    
    await fs.writeFile(fullPath, JSON.stringify(flightFile, null, 2), 'utf8');
  }

  // Append data points to existing session
  static async appendDataPoints(filePath: string, dataPoints: import('../types/database').FlightDataPoint[]): Promise<void> {
    const fullPath = filePath.startsWith(this.FLIGHT_LOGS_PATH) ? filePath : this.getFlightLogsPath(filePath);
    const flightFile = await this.loadFlightSession(fullPath);
    
    flightFile.dataPoints.push(...dataPoints);
    flightFile.metadata.lastModified = new Date().toISOString();
    flightFile.metadata.dataPointCount = flightFile.dataPoints.length;
    
    const content = JSON.stringify(flightFile, null, 2);
    await fs.writeFile(fullPath, content, 'utf8');
    
    // Update file size
    const stats = await fs.stat(fullPath);
    flightFile.metadata.fileSizeBytes = stats.size;
    await fs.writeFile(fullPath, JSON.stringify(flightFile, null, 2), 'utf8');
  }

  // List all flight sessions
  static async listFlightSessions(): Promise<LocalFlightSession[]> {
    const sessions: LocalFlightSession[] = [];
    
    try {
      await this.ensureDirectoryExists(this.FLIGHT_LOGS_PATH);
      const dailyDirs = await fs.readdir(this.FLIGHT_LOGS_PATH);
      
      for (const dailyDir of dailyDirs) {
        const dailyPath = path.join(this.FLIGHT_LOGS_PATH, dailyDir);
        const stat = await fs.stat(dailyPath);
        
        if (stat.isDirectory()) {
          const sessionFiles = await fs.readdir(dailyPath);
          
          for (const sessionFile of sessionFiles) {
            if (sessionFile.endsWith('.json')) {
              try {
                const sessionPath = path.join(dailyPath, sessionFile);
                const flightFile = await this.loadFlightSession(sessionPath);
                sessions.push(flightFile.session);
              } catch (error) {
                console.warn(`Failed to load session from ${sessionFile}:`, error);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to list flight sessions:', error);
    }
    
    // Sort by start time (newest first)
    return sessions.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
  }

  // Delete flight session
  static async deleteFlightSession(filePath: string): Promise<void> {
    const fullPath = filePath.startsWith(this.FLIGHT_LOGS_PATH) ? filePath : this.getFlightLogsPath(filePath);
    await fs.unlink(fullPath);
  }

  // Get storage statistics
  static async getStorageStats(): Promise<LocalStorageStats> {
    const sessions = await this.listFlightSessions();
    let totalDataPoints = 0;
    let totalStorageSize = 0;
    let syncedSessions = 0;
    let pendingSessions = 0;
    let failedSessions = 0;

    for (const session of sessions) {
      try {
        const flightFile = await this.loadFlightSession(session.localFilePath);
        totalDataPoints += flightFile.metadata.dataPointCount;
        totalStorageSize += flightFile.metadata.fileSizeBytes;
        
        switch (session.syncStatus) {
          case 'synced': syncedSessions++; break;
          case 'pending': pendingSessions++; break;
          case 'failed': failedSessions++; break;
        }
      } catch (error) {
        console.warn(`Failed to get stats for session ${session.id}:`, error);
      }
    }

    return {
      totalSessions: sessions.length,
      totalDataPoints,
      syncedSessions,
      pendingSessions,
      failedSessions,
      totalStorageSize,
      oldestSession: sessions.length > 0 ? sessions[sessions.length - 1].start_time : '',
      newestSession: sessions.length > 0 ? sessions[0].start_time : ''
    };
  }

  // Export session to CSV
  static async exportSessionToCsv(filePath: string): Promise<string> {
    const flightFile = await this.loadFlightSession(filePath);
    const csv = FlightDataExporter.generateSessionCsv(flightFile.session, flightFile.dataPoints);
    
    const csvPath = filePath.replace('.json', '.csv');
    await fs.writeFile(csvPath, csv, 'utf8');
    
    return csvPath;
  }

  // Export session to GPX
  static async exportSessionToGpx(filePath: string): Promise<string> {
    const flightFile = await this.loadFlightSession(filePath);
    const gpx = GpxExporter.generateSessionGpx(flightFile.session, flightFile.dataPoints);
    
    const gpxPath = filePath.replace('.json', '.gpx');
    await fs.writeFile(gpxPath, gpx, 'utf8');
    
    return gpxPath;
  }
}

class MainWindow {
  private window: BrowserWindow | null = null;

  constructor() {
    this.initializeApp();
  }

  private initializeApp() {
    app.whenReady().then(() => {
      this.createWindow();
      this.setupIpcHandlers();

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          this.createWindow();
        }
      });
    });

    app.on('window-all-closed', () => {
      this.cleanup();
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });
  }

  private createWindow() {
    this.window = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1000,
      minHeight: 700,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, '../main/preload.js'),
      },
      show: false,
      backgroundColor: '#0d1117',
      frame: false,
      titleBarStyle: 'hidden',
      title: 'AvTheory Flight Simulator - MSFS24',
      resizable: true,
      maximizable: true,
    });

    // In development, use webpack dev server  
    const isDev = process.env.NODE_ENV === 'development';
    const htmlPath = isDev 
      ? 'http://localhost:8080' 
      : `file://${path.join(__dirname, '../renderer/index.html')}`;

    this.window.loadURL(htmlPath);

    this.window.once('ready-to-show', () => {
      this.window?.show();
      this.window?.focus();
    });

    // Force show window for debugging
    setTimeout(() => {
      if (this.window && !this.window.isVisible()) {
        console.log('[Main] Force showing window...');
        this.window.show();
        this.window.focus();
      }
    }, 3000);

    // Open DevTools only in development
    if (isDev) {
      this.window.webContents.openDevTools();
    }

    // Hide console window in production (handled by electron-builder automatically)

    this.window.on('closed', () => {
      this.cleanup();
      this.window = null;
    });
  }

  private async connectToSimulator() {
    try {
      console.log('[Main] Attempting to connect to MSFS24...');
      
      // Connect to SimConnect using correct node-simconnect API
      const connection = await open('AvTheory Flight Sim', Protocol.FSX_SP2);
      
      console.log('[Main] SimConnect connection established:', connection.recvOpen.applicationName);
      
      simConnect = connection.handle;
      isConnected = true;
      isConnecting = false;
      
      this.sendToRenderer('simconnect-status', {
        status: 'connected',
        message: `Connected to: ${connection.recvOpen.applicationName}`
      });
      
      // Set up data definitions
      this.setupDataDefinitions();
      
      // Set up data event listener
      this.setupDataListener();
      
      // Request data
      this.requestFlightData();
      
      // Request aircraft title separately
      this.requestAircraftTitle();
      
      return true;
      
    } catch (error) {
      console.error('[Main] SimConnect connection failed:', error);
      isConnected = false;
      
      this.sendToRenderer('simconnect-status', {
        status: 'error',
        message: `Connection failed: ${error instanceof Error ? error.message : String(error)}`
      });
      
      throw error;
    }
  }

  private async disconnectFromSimulator() {
    try {
      if (simConnect && isConnected) {
        console.log('[Main] Disconnecting from MSFS24...');
        
        try {
          simConnect.close();
        } catch (closeError) {
          console.log('[Main] SimConnect close error (may be normal):', closeError);
        }
        
        isConnected = false;
        simConnect = null;
      }

      this.sendToRenderer('simconnect-status', {
        status: 'disconnected',
        message: 'Disconnected from simulator'
      });

      console.log('[Main] Disconnected from MSFS24');
      
    } catch (error) {
      console.error('[Main] Disconnect error:', error);
    }
  }

  private setupDataDefinitions() {
    if (!simConnect) return;

    console.log('[Main] Setting up data definitions...');
    
    try {
      // Define flight data variables (numeric only for stability)
      simConnect.addToDataDefinition(DEFINITION_ID, 'Indicated Altitude', 'feet', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Airspeed Indicated', 'knots', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Plane Heading Degrees Magnetic', 'degrees', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Plane Latitude', 'degrees', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Plane Longitude', 'degrees', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Vertical Speed', 'feet per minute', SimConnectDataType.FLOAT64);
      simConnect.addToDataDefinition(DEFINITION_ID, 'Ground Velocity', 'knots', SimConnectDataType.FLOAT64);
      
      console.log('[Main] Data definitions set up successfully (7 numeric fields)');
      
      // Set up multiple aircraft info requests for better compatibility
      simConnect.addToDataDefinition(AIRCRAFT_DEFINITION_ID, 'ATC Model', 'string256', SimConnectDataType.STRING256);
      console.log('[Main] Aircraft ATC Model definition added');
      
      // Try ATC Type as backup
      simConnect.addToDataDefinition(AIRCRAFT_DEFINITION_ID + 1, 'ATC Type', 'string256', SimConnectDataType.STRING256);
      console.log('[Main] Aircraft ATC Type definition added');
      
      // Try Title with STRINGV for variable length
      simConnect.addToDataDefinition(AIRCRAFT_DEFINITION_ID + 2, 'Title', null, SimConnectDataType.STRINGV);
      console.log('[Main] Aircraft Title (STRINGV) definition added');
      
    } catch (error) {
      console.error('[Main] Error setting up data definitions:', error);
    }
  }

  private setupDataListener() {
    if (!simConnect) return;

    console.log('[Main] Setting up data listener...');
    
    try {
      simConnect.on('simObjectData', (recvSimObjectData: any) => {
        if (recvSimObjectData.requestID === REQUEST_ID) {
          try {
            // Read numeric data only (stable approach)
            const processedData: FlightData = {
              altitude: Math.round(recvSimObjectData.data.readFloat64() || 0),
              airspeed: Math.round(recvSimObjectData.data.readFloat64() || 0),
              heading: Math.round(recvSimObjectData.data.readFloat64() || 0),
              latitude: parseFloat((recvSimObjectData.data.readFloat64() || 0).toFixed(6)),
              longitude: parseFloat((recvSimObjectData.data.readFloat64() || 0).toFixed(6)),
              verticalSpeed: Math.round(recvSimObjectData.data.readFloat64() || 0),
              groundSpeed: Math.round(recvSimObjectData.data.readFloat64() || 0),
              aircraft: aircraftTitle // Use real aircraft title from separate request
            };

            flightData = processedData;
            this.sendToRenderer('flight-data-update', processedData);
            console.log('[Main] Real flight data received:', processedData);
            
          } catch (dataError) {
            console.error('[Main] Error processing flight data:', dataError);
          }
        } else if (recvSimObjectData.requestID === AIRCRAFT_REQUEST_ID) {
          try {
            console.log('[Main] Aircraft ATC Model data received...');
            const atcModel = recvSimObjectData.data.readString256();
            console.log('[Main] Raw ATC Model received:', atcModel);
            if (atcModel && atcModel.trim().length > 0) {
              // Clean up the aircraft name - remove variant/configuration info
              let cleanTitle = atcModel.trim();
              cleanTitle = cleanTitle.replace(/\s*\[.*?\]/g, '');
              cleanTitle = cleanTitle.replace(/\s+(Passengers?|Cargo|VIP|Executive|Standard|Basic|Advanced|Pro|Rescue|Ambulance|Police|Medical|Fire|Military|Training|Sport|Touring|Aerobatic|Freight|Express|Regional|Classic|Modern|Vintage|Deluxe|Premium|Elite|Special|Custom|Limited|Sightseeing|Charter|Commercial|Private|Corporate|Business|Utility|Agricultural|Survey|Patrol|Emergency|Medevac)$/i, '');
              cleanTitle = cleanTitle.replace(/\s+[A-Z]?\d+[A-Z]*$/g, '');
              cleanTitle = cleanTitle.replace(/\s+(Plus|Max|Pro|Lite|Ultra|Super|Turbo|Twin|Single|Multi|Hybrid|Electric|Diesel|Jet|Prop|Turboprop)$/i, '');
              cleanTitle = cleanTitle.trim();
              
              if (cleanTitle !== aircraftTitle && cleanTitle.length > 0) {
                aircraftTitle = cleanTitle;
                console.log('[Main] Aircraft title updated from ATC Model:', aircraftTitle);
              }
            }
          } catch (dataError) {
            console.error('[Main] Error reading ATC Model:', dataError);
          }
        } else if (recvSimObjectData.requestID === AIRCRAFT_REQUEST_ID + 1) {
          try {
            console.log('[Main] Aircraft ATC Type data received...');
            const atcType = recvSimObjectData.data.readString256();
            console.log('[Main] Raw ATC Type received:', atcType);
            if (atcType && atcType.trim().length > 0) {
              // Clean up the aircraft name - remove variant/configuration info
              let cleanTitle = atcType.trim();
              cleanTitle = cleanTitle.replace(/\s*\[.*?\]/g, '');
              cleanTitle = cleanTitle.replace(/\s+(Passengers?|Cargo|VIP|Executive|Standard|Basic|Advanced|Pro|Rescue|Ambulance|Police|Medical|Fire|Military|Training|Sport|Touring|Aerobatic|Freight|Express|Regional|Classic|Modern|Vintage|Deluxe|Premium|Elite|Special|Custom|Limited|Sightseeing|Charter|Commercial|Private|Corporate|Business|Utility|Agricultural|Survey|Patrol|Emergency|Medevac)$/i, '');
              cleanTitle = cleanTitle.replace(/\s+[A-Z]?\d+[A-Z]*$/g, '');
              cleanTitle = cleanTitle.replace(/\s+(Plus|Max|Pro|Lite|Ultra|Super|Turbo|Twin|Single|Multi|Hybrid|Electric|Diesel|Jet|Prop|Turboprop)$/i, '');
              cleanTitle = cleanTitle.trim();
              
              if (cleanTitle !== aircraftTitle && cleanTitle.length > 0) {
                aircraftTitle = cleanTitle;
                console.log('[Main] Aircraft title updated from ATC Type:', aircraftTitle);
              }
            }
          } catch (dataError) {
            console.error('[Main] Error reading ATC Type:', dataError);
          }
        } else if (recvSimObjectData.requestID === AIRCRAFT_REQUEST_ID + 2) {
          try {
            console.log('[Main] Aircraft Title (STRINGV) data received...');
            const title = recvSimObjectData.data.readStringV();
            console.log('[Main] Raw Title (STRINGV) received:', title);
            if (title && title.trim().length > 0) {
              // Clean up the aircraft name - remove variant/configuration info
              let cleanTitle = title.trim();
              
              // Remove text in brackets like "[Preset Default]", "[Passengers]", etc.
              cleanTitle = cleanTitle.replace(/\s*\[.*?\]/g, '');
              
              // Remove common variant suffixes and configurations
              cleanTitle = cleanTitle.replace(/\s+(Passengers?|Cargo|VIP|Executive|Standard|Basic|Advanced|Pro|Rescue|Ambulance|Police|Medical|Fire|Military|Training|Sport|Touring|Aerobatic|Freight|Express|Regional|Classic|Modern|Vintage|Deluxe|Premium|Elite|Special|Custom|Limited|Sightseeing|Charter|Commercial|Private|Corporate|Business|Utility|Agricultural|Survey|Patrol|Emergency|Medevac)$/i, '');
              
              // Remove version numbers like "G2C", "G2", "172S", etc.
              cleanTitle = cleanTitle.replace(/\s+[A-Z]?\d+[A-Z]*$/g, '');
              
              // Remove single word suffixes that are often variants
              cleanTitle = cleanTitle.replace(/\s+(Plus|Max|Pro|Lite|Ultra|Super|Turbo|Twin|Single|Multi|Hybrid|Electric|Diesel|Jet|Prop|Turboprop)$/i, '');
              
              // Clean up any extra spaces
              cleanTitle = cleanTitle.trim();
              
              console.log('[Main] Cleaned aircraft title:', cleanTitle);
              
              if (cleanTitle !== aircraftTitle && cleanTitle.length > 0) {
                aircraftTitle = cleanTitle;
                console.log('[Main] Aircraft title updated from Title (STRINGV):', aircraftTitle);
              }
            }
          } catch (dataError) {
            console.error('[Main] Error reading Title (STRINGV):', dataError);
          }
        } else {
          console.log('[Main] Unknown request ID received:', recvSimObjectData.requestID, 'Expected flight data or aircraft info');
        }
      });
      
      console.log('[Main] Data listener set up successfully');
    } catch (error) {
      console.error('[Main] Error setting up data listener:', error);
    }
  }


  private requestFlightData() {
    if (!simConnect) return;

    console.log('[Main] Requesting flight data...');
    
    try {
      // Request periodic data updates every simulation frame
      simConnect.requestDataOnSimObject(
        REQUEST_ID,
        DEFINITION_ID,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.SIM_FRAME
      );
      
      console.log('[Main] Flight data request sent successfully');
    } catch (error) {
      console.error('[Main] Error requesting flight data:', error);
    }
  }

  private requestAircraftTitle() {
    if (!simConnect) return;

    console.log('[Main] Requesting aircraft information using multiple methods...');
    
    try {
      // Request ATC Model 
      simConnect.requestDataOnSimObject(
        AIRCRAFT_REQUEST_ID,
        AIRCRAFT_DEFINITION_ID,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.ONCE
      );
      
      // Request ATC Type
      simConnect.requestDataOnSimObject(
        AIRCRAFT_REQUEST_ID + 1,
        AIRCRAFT_DEFINITION_ID + 1,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.ONCE
      );
      
      // Request Title (STRINGV)
      simConnect.requestDataOnSimObject(
        AIRCRAFT_REQUEST_ID + 2,
        AIRCRAFT_DEFINITION_ID + 2,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.ONCE
      );
      
      console.log('[Main] All aircraft information requests sent successfully');
      
      // Set up interval to request aircraft info every 10 seconds
      setInterval(() => {
        if (simConnect && isConnected) {
          try {
            // Request all three types periodically
            simConnect.requestDataOnSimObject(
              AIRCRAFT_REQUEST_ID,
              AIRCRAFT_DEFINITION_ID,
              SimConnectConstants.OBJECT_ID_USER,
              SimConnectPeriod.ONCE
            );
            simConnect.requestDataOnSimObject(
              AIRCRAFT_REQUEST_ID + 1,
              AIRCRAFT_DEFINITION_ID + 1,
              SimConnectConstants.OBJECT_ID_USER,
              SimConnectPeriod.ONCE
            );
            simConnect.requestDataOnSimObject(
              AIRCRAFT_REQUEST_ID + 2,
              AIRCRAFT_DEFINITION_ID + 2,
              SimConnectConstants.OBJECT_ID_USER,
              SimConnectPeriod.ONCE
            );
            console.log('[Main] Periodic aircraft information requests sent');
          } catch (error) {
            console.warn('[Main] Failed to send periodic aircraft information requests:', error);
          }
        }
      }, 10000);
      
    } catch (error) {
      console.error('[Main] Error requesting aircraft information:', error);
    }
  }

  private sendToRenderer(channel: string, data: any) {
    if (this.window && this.window.webContents && !this.window.webContents.isDestroyed()) {
      try {
        // Check if renderer is ready and webFrame is not disposed
        if (rendererReady && this.window.webContents.getURL() !== '') {
          this.window.webContents.send(channel, data);
          // Only log flight data occasionally to avoid spam
          if (channel !== 'flight-data-update' || Math.random() < 0.01) {
            console.log(`[Main] Sent to renderer: ${channel}`);
          }
        } else {
          if (channel === 'flight-data-update') {
            // Skip queuing flight data updates to avoid memory issues
            return;
          }
          console.log(`[Main] Renderer not ready for ${channel}, rendererReady: ${rendererReady}, URL: ${this.window.webContents.getURL()}`);
        }
      } catch (error) {
        // Only log non-flight-data errors to avoid spam
        if (channel !== 'flight-data-update') {
          console.warn('[Main] Failed to send to renderer:', error instanceof Error ? error.message : String(error));
        }
      }
    } else {
      if (channel !== 'flight-data-update') {
        console.log(`[Main] Window not available for ${channel}`);
      }
    }
  }

  private setupIpcHandlers() {
    // Renderer ready handshake
    ipcMain.handle('renderer-ready', () => {
      console.log('[Main] Renderer is ready for communication');
      rendererReady = true;
      
      // Give the renderer a moment to fully initialize before sending data
      setTimeout(() => {
        console.log('[Main] Sending initial status after delay...');
        this.sendToRenderer('simconnect-status', {
          status: isConnected ? 'connected' : 'disconnected',
          message: isConnected ? 'Connected to simulator' : 'Ready to connect to MSFS24'
        });
        
        // If already connected, send current flight data
        if (isConnected && flightData && Object.keys(flightData).length > 0) {
          console.log('[Main] Sending current flight data to newly ready renderer...');
          this.sendToRenderer('flight-data-update', flightData);
        }
      }, 1000); // 1 second delay
      
      return { success: true };
    });

    // SimConnect connection handlers
    ipcMain.handle('simconnect-connect', async () => {
      if (isConnecting || isConnected) {
        return { success: false, error: 'Already connecting or connected' };
      }
      
      try {
        isConnecting = true;
        this.sendToRenderer('simconnect-status', {
          status: 'connecting',
          message: 'Connecting to Microsoft Flight Simulator 2024...'
        });
        
        await this.connectToSimulator();
        return { success: true, connected: true };
      } catch (error) {
        console.error('[Main] Connect request failed:', error);
        isConnecting = false;
        this.sendToRenderer('simconnect-status', {
          status: 'error',
          message: `Connection failed: ${error instanceof Error ? error.message : String(error)}`
        });
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('simconnect-disconnect', async () => {
      try {
        await this.disconnectFromSimulator();
        return { success: true, connected: false };
      } catch (error) {
        console.error('[Main] Disconnect request failed:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('simconnect-status', () => {
      return {
        connected: isConnected,
        connecting: isConnecting,
        initialized: true,
        data: flightData
      };
    });

    // Window control handlers
    ipcMain.handle('window-control', (event, action: string) => {
      if (!this.window) return { success: false, error: 'Window not available' };
      
      try {
        switch (action) {
          case 'minimize':
            this.window.minimize();
            return { success: true };
          case 'maximize':
            if (this.window.isMaximized()) {
              this.window.unmaximize();
            } else {
              this.window.maximize();
            }
            return { success: true };
          case 'close':
            this.window.close();
            return { success: true };
          default:
            return { success: false, error: 'Unknown window action' };
        }
      } catch (error) {
        console.error('[Main] Window control error:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    // File system IPC handlers
    ipcMain.handle('fs-save-flight-session', async (event, session: LocalFlightSession, dataPoints: import('../types/database').FlightDataPoint[]) => {
      try {
        const filePath = await FileSystemManager.saveFlightSession(session, dataPoints);
        return { success: true, filePath };
      } catch (error) {
        console.error('[Main] Error saving flight session:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-load-flight-session', async (event, filePath: string) => {
      try {
        const flightFile = await FileSystemManager.loadFlightSession(filePath);
        return { success: true, flightFile };
      } catch (error) {
        console.error('[Main] Error loading flight session:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-update-flight-session', async (event, filePath: string, session: LocalFlightSession) => {
      try {
        await FileSystemManager.updateFlightSession(filePath, session);
        return { success: true };
      } catch (error) {
        console.error('[Main] Error updating flight session:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-append-data-points', async (event, filePath: string, dataPoints: import('../types/database').FlightDataPoint[]) => {
      try {
        await FileSystemManager.appendDataPoints(filePath, dataPoints);
        return { success: true };
      } catch (error) {
        console.error('[Main] Error appending data points:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-list-flight-sessions', async () => {
      try {
        const sessions = await FileSystemManager.listFlightSessions();
        return { success: true, sessions };
      } catch (error) {
        console.error('[Main] Error listing flight sessions:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-delete-flight-session', async (event, filePath: string) => {
      try {
        await FileSystemManager.deleteFlightSession(filePath);
        return { success: true };
      } catch (error) {
        console.error('[Main] Error deleting flight session:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-get-storage-stats', async () => {
      try {
        const stats = await FileSystemManager.getStorageStats();
        return { success: true, stats };
      } catch (error) {
        console.error('[Main] Error getting storage stats:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-export-session-csv', async (event, filePath: string) => {
      try {
        const csvPath = await FileSystemManager.exportSessionToCsv(filePath);
        return { success: true, csvPath };
      } catch (error) {
        console.error('[Main] Error exporting session to CSV:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-export-session-gpx', async (event, filePath: string) => {
      try {
        const gpxPath = await FileSystemManager.exportSessionToGpx(filePath);
        return { success: true, gpxPath };
      } catch (error) {
        console.error('[Main] Error exporting session to GPX:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });

    ipcMain.handle('fs-ensure-directory', async (event, dirPath: string) => {
      try {
        await FileSystemManager.ensureDirectoryExists(dirPath);
        return { success: true };
      } catch (error) {
        console.error('[Main] Error ensuring directory exists:', error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    });
  }


  private cleanup() {
    if (simConnect && isConnected) {
      this.disconnectFromSimulator().catch(console.error);
    }
  }
}

// Initialize the application
new MainWindow();