import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { Server as WSServer } from 'ws';
import { IncomingMessage } from 'http';
import * as http from 'http';

/**
 * Flight Data Server
 *
 * Provides real-time flight data streaming from MSFS 2024 via:
 * - REST API endpoints for status and current flight data
 * - WebSocket stream for continuous real-time updates
 *
 * Port: 9001 (configurable via FLIGHT_DATA_SERVER_PORT env var)
 */

interface CurrentFlightData {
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

interface FlightServer {
  app: Express;
  server: http.Server | null;
  wss: WSServer | null;
  currentFlightData: CurrentFlightData | null;
  isRecording: boolean;
  connectedClients: Set<any>;
}

export class FlightDataServer {
  private static instance: FlightServer = {
    app: express(),
    server: null,
    wss: null,
    currentFlightData: null,
    isRecording: false,
    connectedClients: new Set(),
  };

  /**
   * Initialize the Express app with routes and middleware
   */
  static initialize(): void {
    const { app } = this.instance;

    // Enable CORS for localhost connections
    app.use(
      cors({
        origin: [
          'http://localhost:3000',
          'http://localhost:3001',
          'http://127.0.0.1:3000',
          'http://127.0.0.1:3001',
        ],
        credentials: true,
      })
    );

    // JSON middleware
    app.use(express.json());

    // ===== REST Endpoints =====

    // Health check endpoint
    app.get('/api/health', (req: Request, res: Response) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '1.0',
      });
    });

    // Status endpoint - returns connection and MSFS status
    app.get('/api/status', (req: Request, res: Response) => {
      res.json({
        serverStatus: 'running',
        hasFlightData: this.instance.currentFlightData !== null,
        isRecording: this.instance.isRecording,
        aircraft: this.instance.currentFlightData?.aircraft || 'N/A',
        lastUpdate: this.instance.currentFlightData?.timestamp || null,
        connectedClients: this.instance.connectedClients.size,
        dataPoints: this.instance.currentFlightData ? 1 : 0,
      });
    });

    // Current flight data endpoint
    app.get('/api/flight-data', (req: Request, res: Response) => {
      if (!this.instance.currentFlightData) {
        return res.status(503).json({
          error: 'No flight data available - MSFS not connected or not recording',
        });
      }
      res.json({
        data: this.instance.currentFlightData,
        timestamp: new Date().toISOString(),
      });
    });

    console.log('[FlightDataServer] Initialized with Express app');
  }

  /**
   * Start the HTTP server with WebSocket support
   */
  static start(port: number = 9001): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const { app } = this.instance;

        // Create HTTP server
        this.instance.server = http.createServer(app);

        // Attach WebSocket server
        this.instance.wss = new WSServer({ noServer: true });

        // Handle WebSocket upgrade
        this.instance.server.on(
          'upgrade',
          (request: IncomingMessage, socket: any, head: Buffer) => {
            if (request.url === '/api/stream') {
              this.instance.wss!.handleUpgrade(
                request,
                socket,
                head,
                (ws) => {
                  this.instance.connectedClients.add(ws);
                  console.log(
                    `[WebSocket] Client connected. Total: ${this.instance.connectedClients.size}`
                  );

                  // Send current data on connect
                  if (this.instance.currentFlightData) {
                    ws.send(
                      JSON.stringify({
                        type: 'flightData',
                        data: this.instance.currentFlightData,
                      })
                    );
                  }

                  // Handle disconnect
                  ws.on('close', () => {
                    this.instance.connectedClients.delete(ws);
                    console.log(
                      `[WebSocket] Client disconnected. Total: ${this.instance.connectedClients.size}`
                    );
                  });

                  // Handle errors
                  ws.on('error', (error) => {
                    console.error('[WebSocket] Error:', error);
                  });
                }
              );
            } else {
              socket.destroy();
            }
          }
        );

        // Start listening
        this.instance.server.listen(port, 'localhost', () => {
          console.log(
            `[FlightDataServer] Server running on http://localhost:${port}`
          );
          console.log(
            `[FlightDataServer] WebSocket available at ws://localhost:${port}/api/stream`
          );
          resolve();
        });

        // Handle server errors
        this.instance.server.on('error', (error) => {
          console.error('[FlightDataServer] Server error:', error);
          reject(error);
        });
      } catch (error) {
        console.error('[FlightDataServer] Failed to start:', error);
        reject(error);
      }
    });
  }

  /**
   * Stop the server and close all connections
   */
  static stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.instance.server) {
        // Close all WebSocket connections
        this.instance.connectedClients.forEach((client) => {
          client.close();
        });
        this.instance.connectedClients.clear();

        // Close server
        this.instance.server.close(() => {
          console.log('[FlightDataServer] Server stopped');
          this.instance.server = null;
          this.instance.wss = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Update flight data and broadcast to all connected WebSocket clients
   */
  static updateFlightData(data: CurrentFlightData): void {
    this.instance.currentFlightData = data;

    // Broadcast to all connected clients
    if (this.instance.connectedClients.size > 0) {
      const message = JSON.stringify({
        type: 'flightData',
        data,
        timestamp: new Date().toISOString(),
      });

      this.instance.connectedClients.forEach((ws) => {
        try {
          ws.send(message);
        } catch (error) {
          console.error('[FlightDataServer] Error sending to client:', error);
          this.instance.connectedClients.delete(ws);
        }
      });
    }
  }

  /**
   * Update recording status and notify clients
   */
  static setRecording(isRecording: boolean): void {
    this.instance.isRecording = isRecording;

    // Notify all clients of recording status change
    if (this.instance.connectedClients.size > 0) {
      const message = JSON.stringify({
        type: 'recordingStatus',
        isRecording,
        timestamp: new Date().toISOString(),
      });

      this.instance.connectedClients.forEach((ws) => {
        try {
          ws.send(message);
        } catch (error) {
          console.error('[FlightDataServer] Error sending status:', error);
        }
      });
    }
  }

  /**
   * Get current server status
   */
  static getStatus() {
    return {
      running: this.instance.server !== null,
      connectedClients: this.instance.connectedClients.size,
      currentData: this.instance.currentFlightData,
      isRecording: this.instance.isRecording,
      timestamp: new Date().toISOString(),
    };
  }
}

export default FlightDataServer;
