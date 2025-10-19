import { flightDataService } from './supabase';
import { LocalFlightSession, LocalFlightFile } from './localFileStorage';
import { FlightSession, FlightDataPoint } from '../types/database';

export interface SyncResult {
  success: boolean;
  sessionId: string;
  error?: string;
  syncedDataPoints?: number;
}

export interface BatchSyncResult {
  totalSessions: number;
  successfulSyncs: number;
  failedSyncs: number;
  results: SyncResult[];
  errors: string[];
}

export interface SyncProgress {
  currentSession: number;
  totalSessions: number;
  sessionId: string;
  status: 'syncing' | 'success' | 'error';
  message: string;
}

// Database synchronization service
export class DatabaseSyncService {
  private isActive = false;
  private progressCallbacks: ((progress: SyncProgress) => void)[] = [];

  // Subscribe to sync progress updates
  onProgress(callback: (progress: SyncProgress) => void): () => void {
    this.progressCallbacks.push(callback);
    return () => {
      this.progressCallbacks = this.progressCallbacks.filter(cb => cb !== callback);
    };
  }

  // Emit progress update to all subscribers
  private emitProgress(progress: SyncProgress): void {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (error) {
        console.warn('[SyncService] Progress callback error:', error);
      }
    });
  }

  // Check if sync service is currently running
  isRunning(): boolean {
    return this.isActive;
  }

  // Test database connection
  async testConnection(): Promise<boolean> {
    try {
      // Try to make a simple query to test connection
      await flightDataService.getFlightSessions(undefined, 1);
      return true;
    } catch (error) {
      console.warn('[SyncService] Database connection test failed:', error);
      return false;
    }
  }

  // Check if a session exists in database and auto-sync if not
  async checkAndAutoSync(localSession: LocalFlightSession): Promise<SyncResult | null> {
    try {
      // First test if we can connect to the database
      const canConnect = await this.testConnection();
      if (!canConnect) {
        console.log(`[SyncService] Database not available, skipping sync for session ${localSession.id}`);
        return null; // Skip sync if database unavailable
      }

      // Check if session exists in database
      const existsInDb = await flightDataService.sessionExists(localSession.id);

      if (existsInDb) {
        console.log(`[SyncService] Session ${localSession.id} already exists in database`);
        // Update local status to 'synced' if it wasn't already
        if (localSession.syncStatus !== 'synced') {
          await this.updateLocalSyncStatus(localSession.localFilePath, 'synced');
        }
        return null; // No sync needed
      }

      console.log(`[SyncService] Session ${localSession.id} not found in database, starting auto-sync...`);

      // Update local sync status to 'syncing'
      await this.updateLocalSyncStatus(localSession.localFilePath, 'syncing');

      // Sync the session
      const result = await this.syncSession(localSession);

      // Update local sync status based on result
      const newStatus = result.success ? 'synced' : 'failed';
      await this.updateLocalSyncStatus(localSession.localFilePath, newStatus);

      return result;
    } catch (error) {
      console.error(`[SyncService] Error in checkAndAutoSync for session ${localSession.id}:`, error);

      // Update local sync status to 'failed'
      await this.updateLocalSyncStatus(localSession.localFilePath, 'failed');

      return {
        success: false,
        sessionId: localSession.id,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  // Update the sync status of a local session file
  private async updateLocalSyncStatus(filePath: string, status: 'pending' | 'syncing' | 'synced' | 'failed'): Promise<void> {
    try {
      // Load current session
      const response = await window.electronAPI?.fileSystem?.loadFlightSession(filePath);
      if (!response?.success || !response.flightFile) {
        console.warn(`[SyncService] Could not load session to update sync status: ${filePath}`);
        return;
      }

      // Update sync status
      const updatedSession = {
        ...response.flightFile.session,
        syncStatus: status,
        updated_at: new Date().toISOString()
      };

      // Save updated session
      await window.electronAPI?.fileSystem?.updateFlightSession(filePath, updatedSession);
      console.log(`[SyncService] Updated sync status to '${status}' for session ${updatedSession.id}`);
    } catch (error) {
      console.error(`[SyncService] Error updating sync status for ${filePath}:`, error);
    }
  }

  // Sync a single local flight session to database
  async syncSession(localSession: LocalFlightSession): Promise<SyncResult> {
    console.log(`[SyncService] Starting sync for session ${localSession.id}`);
    
    try {
      // Load the local flight file
      const response = await window.electronAPI?.fileSystem?.loadFlightSession(localSession.localFilePath);
      if (!response?.success || !response.flightFile) {
        throw new Error(`Failed to load local session file: ${response?.error || 'Unknown error'}`);
      }

      const flightFile: LocalFlightFile = response.flightFile;
      console.log(`[SyncService] Loaded ${flightFile.dataPoints.length} data points for session ${localSession.id}`);

      // Convert LocalFlightSession to regular FlightSession for database
      const dbSession: Omit<FlightSession, 'id' | 'created_at'> = {
        user_id: localSession.user_id,
        aircraft_type: localSession.aircraft_type,
        aircraft_title: localSession.aircraft_title,
        start_time: localSession.start_time,
        end_time: localSession.end_time,
        total_duration: localSession.total_duration,
        origin_airport: localSession.origin_airport,
        destination_airport: localSession.destination_airport,
        max_altitude: localSession.max_altitude,
        max_speed: localSession.max_speed,
        max_ground_speed: localSession.max_ground_speed,
        total_distance: localSession.total_distance,
        flight_path_points: localSession.flight_path_points,
        updated_at: localSession.updated_at,
      };

      // Create session in database
      console.log(`[SyncService] Creating session in database...`);
      const createdSession = await flightDataService.createFlightSession(dbSession);
      console.log(`[SyncService] Session created with ID: ${createdSession.id}`);

      // Sync data points in batches
      let syncedDataPoints = 0;
      const batchSize = 50; // Reasonable batch size for database inserts
      const totalBatches = Math.ceil(flightFile.dataPoints.length / batchSize);

      for (let i = 0; i < totalBatches; i++) {
        const batchStart = i * batchSize;
        const batchEnd = Math.min((i + 1) * batchSize, flightFile.dataPoints.length);
        const batch = flightFile.dataPoints.slice(batchStart, batchEnd);

        // Update session IDs in data points to match the new database session
        const dbDataPoints = batch.map(dp => ({
          ...dp,
          session_id: createdSession.id
        }));

        console.log(`[SyncService] Syncing batch ${i + 1}/${totalBatches} (${batch.length} points)...`);
        await flightDataService.insertFlightDataPoints(dbDataPoints);
        syncedDataPoints += batch.length;
      }

      // Update local session sync status
      const updatedLocalSession: LocalFlightSession = {
        ...localSession,
        syncStatus: 'synced',
        lastSyncAttempt: new Date().toISOString(),
        syncError: undefined
      };

      if (window.electronAPI?.fileSystem) {
        const updateResponse = await window.electronAPI.fileSystem.updateFlightSession(
          localSession.localFilePath, 
          updatedLocalSession
        );

        if (!updateResponse?.success) {
          console.warn(`[SyncService] Failed to update local sync status: ${updateResponse?.error}`);
        }
      }

      console.log(`[SyncService] Successfully synced session ${localSession.id} with ${syncedDataPoints} data points`);

      return {
        success: true,
        sessionId: localSession.id,
        syncedDataPoints
      };

    } catch (error) {
      console.error(`[SyncService] Failed to sync session ${localSession.id}:`, error);

      // Update local session with error status
      const failedLocalSession: LocalFlightSession = {
        ...localSession,
        syncStatus: 'failed',
        lastSyncAttempt: new Date().toISOString(),
        syncError: error instanceof Error ? error.message : String(error)
      };

      try {
        await window.electronAPI?.fileSystem?.updateFlightSession(
          localSession.localFilePath, 
          failedLocalSession
        );
      } catch (updateError) {
        console.warn(`[SyncService] Failed to update error status:`, updateError);
      }

      return {
        success: false,
        sessionId: localSession.id,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  // Sync all pending local sessions to database
  async syncAllPendingSessions(): Promise<BatchSyncResult> {
    if (this.isActive) {
      throw new Error('Sync operation already in progress');
    }

    console.log('[SyncService] Starting batch sync of all pending sessions');
    this.isActive = true;

    try {
      // Get all local sessions
      const response = await window.electronAPI?.fileSystem?.listFlightSessions();
      if (!response?.success || !response.sessions) {
        throw new Error(`Failed to list local sessions: ${response?.error || 'Unknown error'}`);
      }

      const allSessions: LocalFlightSession[] = response.sessions;
      const pendingSessions = allSessions.filter(session => session.syncStatus === 'pending');

      console.log(`[SyncService] Found ${pendingSessions.length} pending sessions out of ${allSessions.length} total`);

      if (pendingSessions.length === 0) {
        return {
          totalSessions: 0,
          successfulSyncs: 0,
          failedSyncs: 0,
          results: [],
          errors: []
        };
      }

      const results: SyncResult[] = [];
      const errors: string[] = [];
      let successfulSyncs = 0;
      let failedSyncs = 0;

      // Sync each session
      for (let i = 0; i < pendingSessions.length; i++) {
        const session = pendingSessions[i];
        
        this.emitProgress({
          currentSession: i + 1,
          totalSessions: pendingSessions.length,
          sessionId: session.id,
          status: 'syncing',
          message: `Syncing session ${session.aircraft_title} (${session.start_time})`
        });

        try {
          const result = await this.syncSession(session);
          results.push(result);

          if (result.success) {
            successfulSyncs++;
            this.emitProgress({
              currentSession: i + 1,
              totalSessions: pendingSessions.length,
              sessionId: session.id,
              status: 'success',
              message: `Synced ${result.syncedDataPoints} data points`
            });
          } else {
            failedSyncs++;
            errors.push(`${session.id}: ${result.error}`);
            this.emitProgress({
              currentSession: i + 1,
              totalSessions: pendingSessions.length,
              sessionId: session.id,
              status: 'error',
              message: result.error || 'Unknown error'
            });
          }
        } catch (error) {
          failedSyncs++;
          const errorMessage = error instanceof Error ? error.message : String(error);
          errors.push(`${session.id}: ${errorMessage}`);
          
          results.push({
            success: false,
            sessionId: session.id,
            error: errorMessage
          });

          this.emitProgress({
            currentSession: i + 1,
            totalSessions: pendingSessions.length,
            sessionId: session.id,
            status: 'error',
            message: errorMessage
          });
        }

        // Small delay to prevent overwhelming the database
        if (i < pendingSessions.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      const batchResult: BatchSyncResult = {
        totalSessions: pendingSessions.length,
        successfulSyncs,
        failedSyncs,
        results,
        errors
      };

      console.log(`[SyncService] Batch sync completed: ${successfulSyncs} successful, ${failedSyncs} failed`);
      return batchResult;

    } finally {
      this.isActive = false;
    }
  }

  // Get sync statistics
  async getSyncStats(): Promise<{
    totalSessions: number;
    pendingSessions: number;
    syncedSessions: number;
    failedSessions: number;
    lastSyncTime?: string;
  }> {
    try {
      const response = await window.electronAPI?.fileSystem?.listFlightSessions();
      if (!response?.success || !response.sessions) {
        throw new Error('Failed to get session list');
      }

      const sessions: LocalFlightSession[] = response.sessions;
      const stats = {
        totalSessions: sessions.length,
        pendingSessions: sessions.filter(s => s.syncStatus === 'pending').length,
        syncedSessions: sessions.filter(s => s.syncStatus === 'synced').length,
        failedSessions: sessions.filter(s => s.syncStatus === 'failed').length,
        lastSyncTime: sessions
          .filter(s => s.lastSyncAttempt)
          .sort((a, b) => new Date(b.lastSyncAttempt!).getTime() - new Date(a.lastSyncAttempt!).getTime())[0]?.lastSyncAttempt
      };

      return stats;
    } catch (error) {
      console.error('[SyncService] Failed to get sync stats:', error);
      throw error;
    }
  }

  // Test database connection
  async testDatabaseConnection(): Promise<boolean> {
    try {
      const connectionTest = await flightDataService.testConnection();
      console.log(`[SyncService] Database connection test: ${connectionTest ? 'SUCCESS' : 'FAILED'}`);
      return connectionTest;
    } catch (error) {
      console.error('[SyncService] Database connection error:', error);
      return false;
    }
  }
}

// Export singleton instance
export const syncService = new DatabaseSyncService();