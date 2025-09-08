// Database Types for AvTheory Flight Simulator

export interface FlightSession {
  id: string;
  user_id?: string;
  aircraft_type: string;
  aircraft_title: string;
  start_time: string;
  end_time?: string;
  total_duration: number; // seconds
  origin_airport?: string;
  destination_airport?: string;
  max_altitude: number;
  max_speed: number;
  max_ground_speed: number;
  total_distance: number; // nautical miles
  flight_path_points: number;
  created_at: string;
  updated_at?: string;
}

export interface FlightDataPoint {
  id: string;
  session_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  altitude: number; // feet
  heading: number; // degrees
  airspeed: number; // knots
  ground_speed: number; // knots
  vertical_speed: number; // feet per minute
  fuel_remaining?: number;
  engine_rpm?: number;
  throttle_position?: number;
  flaps_position?: number;
  gear_position?: number;
}

export interface AircraftInfo {
  id: string;
  name: string;
  title: string;
  type: string;
  manufacturer: string;
  max_speed?: number;
  service_ceiling?: number;
  fuel_capacity?: number;
  empty_weight?: number;
  max_weight?: number;
  created_at: string;
}

export interface FlightStatistics {
  session_id: string;
  total_flights: number;
  total_flight_time: number;
  total_distance: number;
  average_altitude: number;
  average_speed: number;
  airports_visited: string[];
  aircraft_used: string[];
  last_flight: string;
}

// Supabase Database Schema
export interface Database {
  public: {
    Tables: {
      flight_sessions: {
        Row: FlightSession;
        Insert: Omit<FlightSession, 'id' | 'created_at'>;
        Update: Partial<Omit<FlightSession, 'id' | 'created_at'>>;
      };
      flight_data_points: {
        Row: FlightDataPoint;
        Insert: Omit<FlightDataPoint, 'id'>;
        Update: Partial<Omit<FlightDataPoint, 'id'>>;
      };
      aircraft_info: {
        Row: AircraftInfo;
        Insert: Omit<AircraftInfo, 'id' | 'created_at'>;
        Update: Partial<Omit<AircraftInfo, 'id' | 'created_at'>>;
      };
    };
    Views: {
      flight_statistics: {
        Row: FlightStatistics;
      };
    };
    Functions: {
      get_flight_statistics: {
        Args: { user_id?: string };
        Returns: FlightStatistics[];
      };
    };
  };
}

// Real-time flight data from SimConnect
export interface RealtimeFlightData {
  altitude: number;
  airspeed: number;
  heading: number;
  latitude: number;
  longitude: number;
  verticalSpeed: number;
  aircraft: string;
  groundSpeed: number;
  timestamp?: Date;
  // Additional fields that can be captured
  fuelRemaining?: number;
  engineRpm?: number;
  throttlePosition?: number;
  flapsPosition?: number;
  gearPosition?: number;
}

// Flight session management
export interface FlightSessionManager {
  currentSession: FlightSession | null;
  isRecording: boolean;
  dataPointCount: number;
  sessionStartTime: Date | null;
  lastDataPoint: FlightDataPoint | null;
}

export type FlightSessionStatus = 'idle' | 'starting' | 'active' | 'paused' | 'ending' | 'completed';