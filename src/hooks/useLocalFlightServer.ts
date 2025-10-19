import { useEffect, useState, useCallback } from 'react';

interface LocalFlightData {
  altitude: number;
  airspeed: number;
  heading: number;
  latitude: number;
  longitude: number;
  verticalSpeed: number;
  aircraft: string;
  groundSpeed: number;
  timestamp: string;
}

interface UseLocalFlightServerResult {
  flightData: LocalFlightData | null;
  serverConnected: boolean;
  isRecording: boolean;
  error: string | null;
}

/**
 * Hook to connect to the local flight data server via WebSocket
 *
 * Handles:
 * - WebSocket connection to ws://localhost:9001/api/stream
 * - Real-time flight data updates
 * - Recording status updates
 * - Auto-reconnection on disconnect
 * - Error handling and logging
 */
export const useLocalFlightServer = (): UseLocalFlightServerResult => {
  const [flightData, setFlightData] = useState<LocalFlightData | null>(null);
  const [serverConnected, setServerConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connectWebSocket = useCallback(() => {
    console.log('[useLocalFlightServer] Attempting to connect to localhost:9001...');

    try {
      const ws = new WebSocket('ws://localhost:9001/api/stream');

      ws.onopen = () => {
        console.log('[WebSocket] Connected to flight data server');
        setServerConnected(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === 'flightData') {
            setFlightData(message.data);
            setError(null);
          } else if (message.type === 'recordingStatus') {
            setIsRecording(message.isRecording);
          }
        } catch (parseError) {
          console.error('[WebSocket] Error parsing message:', parseError);
        }
      };

      ws.onerror = (event) => {
        console.error('[WebSocket] Error:', event);
        setServerConnected(false);
        setError('WebSocket connection error');
      };

      ws.onclose = () => {
        console.log('[WebSocket] Disconnected from flight data server');
        setServerConnected(false);

        // Auto-reconnect after 2 seconds
        const reconnectTimer = setTimeout(() => {
          console.log('[WebSocket] Attempting to reconnect...');
          connectWebSocket();
        }, 2000);

        return () => clearTimeout(reconnectTimer);
      };

      return ws;
    } catch (err) {
      console.error('[WebSocket] Connection error:', err);
      setServerConnected(false);
      setError('Failed to establish WebSocket connection');

      // Retry after 2 seconds
      const retryTimer = setTimeout(() => {
        connectWebSocket();
      }, 2000);

      return () => clearTimeout(retryTimer);
    }
  }, []);

  useEffect(() => {
    console.log('[useLocalFlightServer] Hook mounted, initiating connection');
    const ws = connectWebSocket();

    return () => {
      console.log('[useLocalFlightServer] Hook unmounting, closing connection');
      if (ws instanceof WebSocket) {
        ws.close();
      }
    };
  }, [connectWebSocket]);

  return { flightData, serverConnected, isRecording, error };
};

export default useLocalFlightServer;
