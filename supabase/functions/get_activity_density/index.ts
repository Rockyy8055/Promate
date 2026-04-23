import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface RequestBody {
  lat: number;
  lng: number;
  radius_km?: number;
}

Deno.serve(async (req: Request) => {
  try {
    const { lat, lng, radius_km = 5 }: RequestBody = await req.json();
    
    if (!lat || !lng) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing lat/lng parameters' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get activities within radius using PostGIS-style distance calculation
    // Using Haversine formula approximation for distance
    const { data, error } = await supabase
      .rpc('get_activity_density_points', {
        center_lat: lat,
        center_lng: lng,
        radius_km: radius_km
      });

    if (error) {
      // Fallback: manual calculation if RPC doesn't exist
      const { data: activities, error: queryError } = await supabase
        .from('activity_posts')
        .select('latitude, longitude')
        .gt('expiry_time', new Date().toISOString());

      if (queryError) {
        return new Response(
          JSON.stringify({ success: false, error: queryError.message }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Group activities into grid cells for density
      const gridSize = 0.005; // ~500m grid
      const densityMap = new Map<string, number>();

      (activities || []).forEach((activity: any) => {
        const gridLat = Math.floor(activity.latitude / gridSize) * gridSize;
        const gridLng = Math.floor(activity.longitude / gridSize) * gridSize;
        const key = `${gridLat},${gridLng}`;
        
        // Check if within radius
        const distance = getDistanceKm(lat, lng, gridLat, gridLng);
        if (distance <= radius_km) {
          densityMap.set(key, (densityMap.get(key) || 0) + 1);
        }
      });

      const densityData = Array.from(densityMap.entries()).map(([key, count]) => {
        const [gridLat, gridLng] = key.split(',').map(Number);
        return {
          lat: gridLat + gridSize / 2,
          lng: gridLng + gridSize / 2,
          count
        };
      });

      return new Response(
        JSON.stringify({ success: true, data: densityData }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, data: data || [] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});

// Haversine formula for distance calculation
function getDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
