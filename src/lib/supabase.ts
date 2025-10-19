import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from '../types/database';

// Supabase configuration - should match your main AvTheory application
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

// Create Supabase client with generic types for now
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);

// Database service class for flight data management
export class FlightDataService {
  private client: any;

  constructor(client: any) {
    this.client = client;
  }

  // Flight Sessions
  async createFlightSession(sessionData: any) {
    const { data, error } = await this.client
      .from('flight_sessions')
      .insert(sessionData)
      .select()
      .single();

    if (error) {
      console.error('Error creating flight session:', error);
      throw error;
    }

    return data;
  }

  async updateFlightSession(sessionId: string, updates: any) {
    const { data, error } = await this.client
      .from('flight_sessions')
      .update(updates)
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      console.error('Error updating flight session:', error);
      throw error;
    }

    return data;
  }

  async getFlightSessions(userId?: string, limit: number = 50) {
    let query = this.client
      .from('flight_sessions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching flight sessions:', error);
      throw error;
    }

    return data;
  }

  async getFlightSession(sessionId: string) {
    const { data, error } = await this.client
      .from('flight_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error) {
      console.error('Error fetching flight session:', error);
      throw error;
    }

    return data;
  }

  // Check if a flight session exists in the database
  async sessionExists(sessionId: string): Promise<boolean> {
    try {
      const { data, error } = await this.client
        .from('flight_sessions')
        .select('id')
        .eq('id', sessionId)
        .single();

      // If no error and we got data, session exists
      if (!error && data) {
        return true;
      }

      // If error is 'PGRST116' (no rows returned), session doesn't exist
      if (error && error.code === 'PGRST116') {
        return false;
      }

      // For other errors, throw to handle appropriately
      if (error) {
        throw error;
      }

      return false;
    } catch (error) {
      console.warn('Error checking session existence:', error);
      // On error, assume session doesn't exist to trigger sync attempt
      return false;
    }
  }

  // Flight Data Points
  async insertFlightDataPoint(dataPoint: any) {
    const { data, error } = await this.client
      .from('flight_data_points')
      .insert(dataPoint)
      .select()
      .single();

    if (error) {
      console.error('Error inserting flight data point:', error);
      throw error;
    }

    return data;
  }

  async insertFlightDataPoints(dataPoints: any[]) {
    const { data, error } = await this.client
      .from('flight_data_points')
      .insert(dataPoints)
      .select();

    if (error) {
      console.error('Error inserting flight data points:', error);
      throw error;
    }

    return data;
  }

  async getFlightDataPoints(sessionId: string, limit?: number) {
    let query = this.client
      .from('flight_data_points')
      .select('*')
      .eq('session_id', sessionId)
      .order('timestamp', { ascending: true });

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching flight data points:', error);
      throw error;
    }

    return data;
  }

  // Aircraft Information
  async getOrCreateAircraftInfo(aircraftData: { name: string; title: string; type: string }) {
    // First, try to find existing aircraft
    const { data: existing } = await this.client
      .from('aircraft_info')
      .select('*')
      .eq('title', aircraftData.title)
      .single();

    if (existing) {
      return existing;
    }

    // Create new aircraft info
    const { data, error } = await this.client
      .from('aircraft_info')
      .insert({
        name: aircraftData.name,
        title: aircraftData.title,
        type: aircraftData.type,
        manufacturer: 'Unknown', // Can be enhanced later
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating aircraft info:', error);
      throw error;
    }

    return data;
  }

  // Statistics and Analytics
  async getFlightStatistics(userId?: string) {
    // For now, return mock data since RPC functions aren't set up
    try {
      const { data, error } = await this.client
        .from('flight_sessions')
        .select('*')
        .limit(1);
      
      if (error) {
        console.warn('Statistics not available:', error);
        return [];
      }
      
      return data || [];
    } catch (err) {
      console.warn('Statistics not available:', err);
      return [];
    }
  }

  // Real-time subscriptions
  subscribeToFlightSession(sessionId: string, callback: (payload: any) => void) {
    return this.client
      .channel(`flight_session_${sessionId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'flight_sessions',
        filter: `id=eq.${sessionId}`,
      }, callback)
      .subscribe();
  }

  subscribeToFlightDataPoints(sessionId: string, callback: (payload: any) => void) {
    return this.client
      .channel(`flight_data_${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'flight_data_points',
        filter: `session_id=eq.${sessionId}`,
      }, callback)
      .subscribe();
  }

  // Cleanup and utilities
  unsubscribeAll() {
    return this.client.removeAllChannels();
  }

  async testConnection() {
    try {
      // Simple ping to test connection
      const { error } = await this.client
        .from('flight_sessions')
        .select('*')
        .limit(1);

      return !error;
    } catch {
      return false;
    }
  }
}

// Create service instance
export const flightDataService = new FlightDataService(supabase);

// Export types for convenience
export type { Database } from '../types/database';