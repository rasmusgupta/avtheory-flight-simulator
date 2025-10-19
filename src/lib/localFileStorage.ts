import { FlightSession, FlightDataPoint, RealtimeFlightData } from '../types/database';

// Local file storage interfaces
export interface LocalFlightSession extends FlightSession {
  localFilePath: string;
  syncStatus: 'pending' | 'syncing' | 'synced' | 'failed';
  syncError?: string;
  lastSyncAttempt?: string;
}

export interface LocalFlightFile {
  session: LocalFlightSession;
  dataPoints: FlightDataPoint[];
  metadata: {
    fileVersion: string;
    createdAt: string;
    lastModified: string;
    dataPointCount: number;
    fileSizeBytes: number;
  };
}

export interface LocalStorageStats {
  totalSessions: number;
  totalDataPoints: number;
  syncedSessions: number;
  pendingSessions: number;
  failedSessions: number;
  totalStorageSize: number; // bytes
  oldestSession: string;
  newestSession: string;
}

// File naming and path utilities
export class LocalFileStorageUtils {
  static readonly FILE_VERSION = '1.0';
  static readonly DEFAULT_BASE_PATH = ''; // Empty because FileSystemManager handles the base path
  
  static generateSessionFileName(session: FlightSession): string {
    const date = new Date(session.start_time);
    const timestamp = date.toISOString().replace(/[:.]/g, '-').substring(0, 19);
    const aircraftName = session.aircraft_title.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 30);
    return `session-${timestamp}-${aircraftName}.json`;
  }

  static generateDailyFolderName(date: Date): string {
    return date.toISOString().substring(0, 10); // YYYY-MM-DD
  }

  static generateSessionFilePath(session: FlightSession, basePath: string = this.DEFAULT_BASE_PATH): string {
    const date = new Date(session.start_time);
    const folderName = this.generateDailyFolderName(date);
    const fileName = this.generateSessionFileName(session);
    return basePath ? `${basePath}/${folderName}/${fileName}` : `${folderName}/${fileName}`;
  }

  static parseSessionIdFromPath(filePath: string): string | null {
    const match = filePath.match(/session-(.+?)-.+\.json$/);
    return match ? match[1].replace(/-/g, ':').replace('T', ':') : null;
  }

  static sanitizeFileName(name: string): string {
    return name.replace(/[^a-zA-Z0-9\-_]/g, '_').substring(0, 50);
  }
}

// Local file operations (these will be called via IPC from renderer)
export interface LocalFileOperations {
  // Session file operations
  saveFlightSession(session: LocalFlightSession, dataPoints: FlightDataPoint[]): Promise<string>;
  loadFlightSession(filePath: string): Promise<LocalFlightFile>;
  updateFlightSession(filePath: string, session: LocalFlightSession): Promise<void>;
  deleteFlightSession(filePath: string): Promise<void>;
  
  // Directory operations
  listFlightSessions(basePath?: string): Promise<LocalFlightSession[]>;
  ensureDirectoryExists(dirPath: string): Promise<void>;
  
  // Batch operations
  saveDataPoints(filePath: string, dataPoints: FlightDataPoint[]): Promise<void>;
  appendDataPoints(filePath: string, dataPoints: FlightDataPoint[]): Promise<void>;
  
  // Statistics and utilities
  getStorageStats(basePath?: string): Promise<LocalStorageStats>;
  cleanupOldSessions(daysToKeep: number, basePath?: string): Promise<number>;
  
  // Export operations
  exportSessionToCsv(filePath: string): Promise<string>;
  exportSessionToGpx(filePath: string): Promise<string>;
  exportAllSessionsToZip(basePath?: string): Promise<string>;
}

// Local session manager for renderer process
export class LocalSessionManager {
  private currentSessionPath: string | null = null;
  private dataBuffer: FlightDataPoint[] = [];
  private basePath: string;

  constructor(basePath: string = LocalFileStorageUtils.DEFAULT_BASE_PATH) {
    this.basePath = basePath;
  }

  // Start a new local session
  async startSession(session: FlightSession): Promise<string> {
    const localSession: LocalFlightSession = {
      ...session,
      localFilePath: LocalFileStorageUtils.generateSessionFilePath(session, this.basePath),
      syncStatus: 'pending'
    };

    // Save initial session file
    const saveResult = await window.electronAPI?.fileSystem?.saveFlightSession(localSession, []);
    if (!saveResult?.success || !saveResult.filePath) {
      throw new Error(saveResult?.error || 'Failed to save session file');
    }

    this.currentSessionPath = saveResult.filePath;
    this.dataBuffer = [];

    return this.currentSessionPath;
  }

  // Add data points to buffer
  addDataPoints(dataPoints: FlightDataPoint[]): void {
    this.dataBuffer.push(...dataPoints);
  }

  // Flush buffer to file
  async flushBuffer(): Promise<void> {
    if (!this.currentSessionPath || this.dataBuffer.length === 0) {
      return;
    }

    await window.electronAPI?.fileSystem?.appendDataPoints(this.currentSessionPath, this.dataBuffer);
    this.dataBuffer = [];
  }

  // End session and finalize file
  async endSession(sessionUpdates: Partial<FlightSession>): Promise<void> {
    if (!this.currentSessionPath) {
      return;
    }

    // Flush any remaining data
    await this.flushBuffer();

    // Load current session and update it
    const loadResult = await window.electronAPI?.fileSystem?.loadFlightSession(this.currentSessionPath);
    if (loadResult?.success && loadResult.flightFile) {
      const updatedSession: LocalFlightSession = {
        ...loadResult.flightFile.session,
        ...sessionUpdates,
        updated_at: new Date().toISOString()
      };

      await window.electronAPI?.fileSystem?.updateFlightSession(this.currentSessionPath, updatedSession);
    }

    this.currentSessionPath = null;
    this.dataBuffer = [];
  }

  // Get current session path
  getCurrentSessionPath(): string | null {
    return this.currentSessionPath;
  }

  // Get current buffer size
  getBufferSize(): number {
    return this.dataBuffer.length;
  }
}

// CSV export utilities
export class FlightDataExporter {
  static generateCsvHeaders(): string {
    return [
      'Timestamp',
      'Latitude',
      'Longitude', 
      'Altitude (ft)',
      'Heading (deg)',
      'Airspeed (kts)',
      'Ground Speed (kts)',
      'Vertical Speed (fpm)',
      'Fuel Remaining',
      'Engine RPM',
      'Throttle Position',
      'Flaps Position',
      'Gear Position'
    ].join(',');
  }

  static dataPointToCsv(dataPoint: FlightDataPoint): string {
    return [
      dataPoint.timestamp,
      dataPoint.latitude,
      dataPoint.longitude,
      dataPoint.altitude,
      dataPoint.heading,
      dataPoint.airspeed,
      dataPoint.ground_speed,
      dataPoint.vertical_speed,
      dataPoint.fuel_remaining || '',
      dataPoint.engine_rpm || '',
      dataPoint.throttle_position || '',
      dataPoint.flaps_position || '',
      dataPoint.gear_position || ''
    ].join(',');
  }

  static generateSessionCsv(session: LocalFlightSession, dataPoints: FlightDataPoint[]): string {
    const lines = [
      '# Flight Session Data',
      `# Aircraft: ${session.aircraft_title}`,
      `# Start Time: ${session.start_time}`,
      `# Duration: ${session.total_duration} seconds`,
      `# Max Altitude: ${session.max_altitude} ft`,
      `# Max Speed: ${session.max_speed} kts`,
      `# Total Distance: ${session.total_distance} nm`,
      '',
      this.generateCsvHeaders(),
      ...dataPoints.map(dp => this.dataPointToCsv(dp))
    ];

    return lines.join('\n');
  }
}

// GPX export utilities  
export class GpxExporter {
  static generateGpxHeader(session: LocalFlightSession): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="AvTheory Flight Simulator" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${session.aircraft_title} - ${session.start_time}</name>
    <desc>Flight session recorded by AvTheory Flight Simulator</desc>
    <time>${session.start_time}</time>
  </metadata>
  <trk>
    <name>${session.aircraft_title}</name>
    <desc>Flight path from ${session.start_time}</desc>
    <trkseg>`;
  }

  static generateGpxFooter(): string {
    return `    </trkseg>
  </trk>
</gpx>`;
  }

  static dataPointToGpxTrackPoint(dataPoint: FlightDataPoint): string {
    return `      <trkpt lat="${dataPoint.latitude}" lon="${dataPoint.longitude}">
        <ele>${dataPoint.altitude * 0.3048}</ele>
        <time>${dataPoint.timestamp}</time>
        <extensions>
          <speed>${dataPoint.ground_speed * 0.514444}</speed>
          <course>${dataPoint.heading}</course>
        </extensions>
      </trkpt>`;
  }

  static generateSessionGpx(session: LocalFlightSession, dataPoints: FlightDataPoint[]): string {
    return [
      this.generateGpxHeader(session),
      ...dataPoints.map(dp => this.dataPointToGpxTrackPoint(dp)),
      this.generateGpxFooter()
    ].join('\n');
  }
}

// Note: Window type extensions are handled in preload.ts to avoid conflicts