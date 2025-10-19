import { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { flightDataService } from '../lib/supabase';
import {
  FlightSession,
  FlightDataPoint,
  RealtimeFlightData,
  FlightSessionStatus
} from '../types/database';
import {
  LocalFlightSession,
  LocalSessionManager,
  LocalFileStorageUtils
} from '../lib/localFileStorage';
import { useSettings } from '../contexts/SettingsContext';

interface UseFlightSessionOptions {
  saveToLocal?: boolean; // Use local file storage instead of database
  syncAfterSession?: boolean; // Sync to database after session ends
  saveInterval?: number; // milliseconds
  batchSize?: number;
}

export const useFlightSession = (options: UseFlightSessionOptions = {}) => {
  const {
    saveToLocal = true, // Default to local storage
    syncAfterSession = true, // Default to sync after session
    saveInterval = 10000, // 10 seconds (reduce frequency)
    batchSize = 50 // Larger batch size to reduce writes
  } = options;

  // Get settings from context
  const { settings } = useSettings();

  // Session state
  const [currentSession, setCurrentSession] = useState<LocalFlightSession | null>(null);
  const [sessionStatus, setSessionStatus] = useState<FlightSessionStatus>('idle');
  const [isRecording, setIsRecording] = useState(false);
  const [dataPointCount, setDataPointCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isAutoRecording, setIsAutoRecording] = useState(false);
  const [manualStopFlag, setManualStopFlag] = useState(false);

  // Internal state for local storage
  const localSessionManager = useRef(new LocalSessionManager());
  const saveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sessionStartTimeRef = useRef<Date | null>(null);
  const lastDataPointRef = useRef<FlightDataPoint | null>(null);
  const connectionLostTimeRef = useRef<Date | null>(null);
  const connectionTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastFlushTimeRef = useRef<number>(0);

  // Auto-recording evaluation
  const shouldStartAutoRecording = useCallback((flightData: RealtimeFlightData): boolean => {
    if (!settings.autoRecordingEnabled) {
      return false;
    }

    // If minimum conditions are disabled, always return true (start recording immediately)
    if (!settings.useMinimumConditions) {
      return true;
    }

    const altitudeCondition = flightData.altitude > settings.minAltitudeForRecording;
    const airspeedCondition = flightData.airspeed > settings.minAirspeedForRecording;

    return altitudeCondition || airspeedCondition;
  }, [settings]);

  const shouldStopAutoRecording = useCallback((flightData: RealtimeFlightData): boolean => {
    if (!isAutoRecording) {
      return false;
    }

    // If minimum conditions are disabled, never auto-stop (only stop manually or on disconnect)
    if (!settings.useMinimumConditions) {
      return false;
    }

    // Stop if both conditions are false for a period
    const altitudeCondition = flightData.altitude <= settings.minAltitudeForRecording;
    const airspeedCondition = flightData.airspeed <= settings.minAirspeedForRecording;

    return altitudeCondition && airspeedCondition;
  }, [settings, isAutoRecording]);

  // Start a new flight session
  const startSession = useCallback(async (aircraftInfo: { type: string; title: string }) => {
    console.log('[useFlightSession] startSession called with:', aircraftInfo);
    console.log('[useFlightSession] Current state:', {
      currentSession: currentSession?.id || null,
      sessionStatus,
      isRecording,
      isAutoRecording
    });
    
    try {
      setSessionStatus('starting');
      setError(null);

      const sessionId = uuidv4();
      const startTime = new Date();
      sessionStartTimeRef.current = startTime;

      const baseSession: FlightSession = {
        id: sessionId,
        user_id: undefined, // User ID not needed - local storage only
        aircraft_type: aircraftInfo.type,
        aircraft_title: aircraftInfo.title,
        start_time: startTime.toISOString(),
        total_duration: 0,
        max_altitude: 0,
        max_speed: 0,
        max_ground_speed: 0,
        total_distance: 0,
        flight_path_points: 0,
        created_at: startTime.toISOString(),
      };

      console.log('[useFlightSession] Creating session with data:', baseSession);
      console.log('[useFlightSession] saveToLocal:', saveToLocal);

      let session: LocalFlightSession;

      if (saveToLocal) {
        // Create local session
        const localFilePath = LocalFileStorageUtils.generateSessionFilePath(baseSession);
        session = {
          ...baseSession,
          localFilePath,
          syncStatus: 'pending'
        };

        console.log('[useFlightSession] Starting local session manager...');
        await localSessionManager.current.startSession(baseSession);
        console.log('[useFlightSession] Local session started successfully');
      } else {
        // Fallback to database (legacy mode)
        console.log('[useFlightSession] Creating session in database...');
        const dbSession = await flightDataService.createFlightSession(baseSession);
        session = {
          ...dbSession,
          localFilePath: '',
          syncStatus: 'synced'
        };
        console.log('[useFlightSession] Session created in database:', session);
      }

      console.log('[useFlightSession] Setting session state...');
      setCurrentSession(session);
      setSessionStatus('active');
      setIsRecording(true);
      setDataPointCount(0);
      console.log('[useFlightSession] Session state set successfully');

      // Start auto-save interval for local storage
      if (saveToLocal && saveInterval > 0) {
        saveIntervalRef.current = setInterval(() => {
          flushLocalBuffer();
        }, saveInterval);
      }

      return session;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start session';
      console.error('[useFlightSession] Start session error:', err);
      setError(errorMessage);
      setSessionStatus('idle');
      throw err;
    }
  }, [saveToLocal, saveInterval]);

  // Auto-start a new flight session
  const autoStartSession = useCallback(async (aircraftTitle: string) => {
    if (currentSession || !settings.autoRecordingEnabled) {
      return null;
    }

    const sessionName = `${settings.recordingSessionNamePrefix} - ${new Date().toLocaleTimeString()}`;
    
    try {
      const session = await startSession({
        type: 'General Aviation',
        title: aircraftTitle || sessionName,
      });
      
      setIsAutoRecording(true);
      return session;
    } catch (err) {
      console.error('Failed to auto-start session:', err);
      return null;
    }
  }, [currentSession, settings, startSession]);

  // Flush local buffer to file
  const flushLocalBuffer = useCallback(async () => {
    if (!saveToLocal || localSessionManager.current.getBufferSize() === 0) {
      return;
    }

    try {
      await localSessionManager.current.flushBuffer();
      console.log('[useFlightSession] Local buffer flushed successfully');
    } catch (err) {
      console.error('[useFlightSession] Failed to flush local buffer:', err);
      setError(err instanceof Error ? err.message : 'Failed to save data');
    }
  }, [saveToLocal]);

  // End current flight session
  const endSession = useCallback(async (manualStop = false) => {
    if (!currentSession || !sessionStartTimeRef.current) {
      return null;
    }

    try {
      setSessionStatus('ending');
      setIsRecording(false);

      // Clear auto-save interval
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
        saveIntervalRef.current = null;
      }

      const endTime = new Date();
      const totalDuration = Math.round((endTime.getTime() - sessionStartTimeRef.current.getTime()) / 1000);

      const sessionUpdates: Partial<FlightSession> = {
        end_time: endTime.toISOString(),
        total_duration: totalDuration,
        flight_path_points: dataPointCount,
        max_altitude: currentSession.max_altitude,
        max_speed: currentSession.max_speed,
        max_ground_speed: currentSession.max_ground_speed,
        total_distance: currentSession.total_distance,
        updated_at: endTime.toISOString(),
      };

      let updatedSession: LocalFlightSession | null = null;

      if (saveToLocal) {
        // End local session and flush any remaining data
        await flushLocalBuffer();
        await localSessionManager.current.endSession(sessionUpdates);

        updatedSession = {
          ...currentSession,
          ...sessionUpdates
        };

        console.log('[useFlightSession] Local session ended successfully');

        // Trigger sync to database if enabled
        if (syncAfterSession) {
          console.log('[useFlightSession] Starting post-session database sync...');
          // This will be implemented when we create the sync service
          updatedSession.syncStatus = 'pending';
        }
      } else {
        // Legacy database mode
        const dbUpdatedSession = await flightDataService.updateFlightSession(currentSession.id, sessionUpdates);
        updatedSession = {
          ...dbUpdatedSession,
          localFilePath: '',
          syncStatus: 'synced' as const
        };
      }

      setCurrentSession(null);
      setSessionStatus('completed');
      setIsAutoRecording(false);
      sessionStartTimeRef.current = null;
      lastDataPointRef.current = null;

      // Set manual stop flag if this was a manual stop
      if (manualStop) {
        console.log('[useFlightSession] Manual stop requested, setting flag to prevent auto-restart');
        setManualStopFlag(true);
      }

      console.log('[useFlightSession] Session ended successfully:', updatedSession?.id);
      
      return updatedSession;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to end session';
      console.error('[useFlightSession] End session error:', err);
      setError(errorMessage);
      setSessionStatus('active'); // Revert to active state
      setIsRecording(true);
      throw err;
    }
  }, [currentSession, dataPointCount, saveToLocal, syncAfterSession, flushLocalBuffer]);

  // Evaluate auto-recording conditions with flight data
  const evaluateAutoRecording = useCallback(async (flightData: RealtimeFlightData, aircraftTitle: string) => {
    console.log('[useFlightSession] evaluateAutoRecording called with:', {
      flightData: {
        altitude: flightData.altitude,
        airspeed: flightData.airspeed,
        aircraft: flightData.aircraft
      },
      aircraftTitle,
      currentSession: currentSession?.id || null,
      isAutoRecording,
      settings: {
        autoRecordingEnabled: settings.autoRecordingEnabled,
        useMinimumConditions: settings.useMinimumConditions
      }
    });

    // Reset connection lost timer since we received data
    connectionLostTimeRef.current = null;
    if (connectionTimeoutRef.current) {
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }

    // Reset manual stop flag in certain conditions
    if (manualStopFlag) {
      // Reset if aircraft is on ground (landed)
      if (flightData.altitude < settings.minAltitudeForRecording && flightData.airspeed < settings.minAirspeedForRecording) {
        console.log('[useFlightSession] Aircraft appears to be on ground, resetting manual stop flag');
        setManualStopFlag(false);
      }
      // Reset if no current session exists and flight conditions are good (new flight starting)
      else if (!currentSession && shouldStartAutoRecording(flightData)) {
        console.log('[useFlightSession] No active session and flight conditions good, resetting manual stop flag for new flight');
        setManualStopFlag(false);
      }
    }

    // Check if we should start auto-recording
    const shouldStart = shouldStartAutoRecording(flightData);
    console.log('[useFlightSession] Should start auto-recording?', shouldStart, 'Current session exists:', !!currentSession, 'Manual stop flag:', manualStopFlag);

    if (!currentSession && shouldStart && !manualStopFlag) {
      console.log('[useFlightSession] Auto-recording conditions met, starting session...');
      try {
        const result = await autoStartSession(aircraftTitle);
        console.log('[useFlightSession] Auto-start session result:', result);
        if (result) {
          // Session was successfully created, add this data point to it
          await addDataPoint(flightData);
        }
      } catch (error) {
        console.error('[useFlightSession] Error starting auto session:', error);
      }
      return;
    }

    // Check if we should stop auto-recording (for sessions that are auto-started)
    if (isAutoRecording && shouldStopAutoRecording(flightData)) {
      console.log('[useFlightSession] Auto-recording conditions no longer met, ending session...');
      await endSession();
      return;
    }

    // Add data point to existing session if we have one and are recording
    if (currentSession && isRecording) {
      try {
        await addDataPoint(flightData);
      } catch (error) {
        console.error('[useFlightSession] Error adding data point:', error);
      }
    }

    // Set timeout to stop recording if no data is received
    connectionTimeoutRef.current = setTimeout(() => {
      if (isAutoRecording && currentSession) {
        console.log('[useFlightSession] Connection lost, stopping auto-recording...');
        endSession().catch(console.error);
      }
    }, 30000); // 30 second timeout
  }, [currentSession, isAutoRecording, shouldStartAutoRecording, shouldStopAutoRecording, autoStartSession, endSession, settings, manualStopFlag]);

  // Add flight data point
  const addDataPoint = useCallback(async (flightData: RealtimeFlightData) => {
    if (!currentSession || !isRecording) {
      return null;
    }

    try {
      const dataPoint: FlightDataPoint = {
        id: uuidv4(),
        session_id: currentSession.id,
        timestamp: new Date().toISOString(),
        latitude: flightData.latitude,
        longitude: flightData.longitude,
        altitude: flightData.altitude,
        heading: flightData.heading,
        airspeed: flightData.airspeed,
        ground_speed: flightData.groundSpeed,
        vertical_speed: flightData.verticalSpeed,
        fuel_remaining: flightData.fuelRemaining,
        engine_rpm: flightData.engineRpm,
        throttle_position: flightData.throttlePosition,
        flaps_position: flightData.flapsPosition,
        gear_position: flightData.gearPosition,
      };

      // Calculate distance if we have a previous point
      let distance = 0;
      if (lastDataPointRef.current) {
        distance = calculateDistance(
          lastDataPointRef.current.latitude,
          lastDataPointRef.current.longitude,
          dataPoint.latitude,
          dataPoint.longitude
        );
      }

      // Update session statistics
      setCurrentSession(prev => {
        if (!prev) return null;

        return {
          ...prev,
          max_altitude: Math.max(prev.max_altitude, flightData.altitude),
          max_speed: Math.max(prev.max_speed, flightData.airspeed),
          max_ground_speed: Math.max(prev.max_ground_speed, flightData.groundSpeed),
          total_distance: prev.total_distance + distance,
        };
      });

      lastDataPointRef.current = dataPoint;
      setDataPointCount(prev => prev + 1);

      if (saveToLocal) {
        // Add to local session manager
        localSessionManager.current.addDataPoints([dataPoint]);

        // Flush buffer if it's getting full, but not more than once every 2 seconds
        const now = Date.now();
        if (localSessionManager.current.getBufferSize() >= batchSize &&
            (now - lastFlushTimeRef.current) > 2000) {
          lastFlushTimeRef.current = now;
          await flushLocalBuffer();
        }
      } else {
        // Legacy database mode - add to buffer and save
        // (This would require the old dataBufferRef approach)
        console.warn('[useFlightSession] Database mode not fully implemented in this update');
      }

      return dataPoint;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to add data point';
      setError(errorMessage);
      console.error('Error adding data point:', err);
      return null;
    }
  }, [currentSession, isRecording, saveToLocal, batchSize, flushLocalBuffer]);

  // Legacy save buffered data to database (kept for compatibility)
  const saveBufferedData = useCallback(async () => {
    if (saveToLocal) {
      return await flushLocalBuffer();
    }
    
    // Legacy database mode would go here
    console.warn('[useFlightSession] Legacy database saveBufferedData not implemented');
    return [];
  }, [saveToLocal, flushLocalBuffer]);

  // Pause/resume recording
  const pauseRecording = useCallback(() => {
    setIsRecording(false);
    setSessionStatus('paused');
  }, []);

  const resumeRecording = useCallback(() => {
    setIsRecording(true);
    setSessionStatus('active');
  }, []);

  // Get session duration
  const getSessionDuration = useCallback(() => {
    if (!sessionStartTimeRef.current) return 0;
    return Math.round((Date.now() - sessionStartTimeRef.current.getTime()) / 1000);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
        saveIntervalRef.current = null;
      }
      
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
      
      // Flush any remaining local data
      if (saveToLocal && localSessionManager.current.getBufferSize() > 0) {
        flushLocalBuffer().catch(console.error);
      }
    };
  }, [saveToLocal, flushLocalBuffer]);

  return {
    // State
    currentSession,
    sessionStatus,
    isRecording,
    dataPointCount,
    error,
    isAutoRecording,
    
    // Actions
    startSession,
    endSession,
    addDataPoint,
    pauseRecording,
    resumeRecording,
    saveBufferedData,
    evaluateAutoRecording,
    
    // Local storage specific actions
    flushLocalBuffer,
    
    // Utilities
    getSessionDuration,
    bufferedDataCount: saveToLocal ? localSessionManager.current.getBufferSize() : 0,
    currentSessionPath: saveToLocal ? localSessionManager.current.getCurrentSessionPath() : null,
    
    // Configuration
    saveToLocal,
    syncAfterSession,
  };
};

// Utility function to calculate distance between two points (Haversine formula)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3440.065; // Radius of Earth in nautical miles
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}