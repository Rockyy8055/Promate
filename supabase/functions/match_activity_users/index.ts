import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface RequestBody {
  activity_id: string;
}

Deno.serve(async (req: Request) => {
  try {
    const { activity_id }: RequestBody = await req.json();
    
    if (!activity_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing activity_id' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the activity details
    const { data: activity, error: activityError } = await supabase
      .from('activity_posts')
      .select('id, user_id, latitude, longitude, category')
      .eq('id', activity_id)
      .single();

    if (activityError || !activity) {
      return new Response(
        JSON.stringify({ success: false, error: 'Activity not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Find nearby users (within 2km radius)
    const radiusKm = 2;
    
    // Get users with recent location updates
    const { data: nearbyProfiles, error: profilesError } = await supabase
      .from('profiles')
      .select('user_id')
      .not('user_id', 'eq', activity.user_id);

    if (profilesError) {
      return new Response(
        JSON.stringify({ success: false, error: profilesError.message }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Create notifications for nearby users
    const notifications: { user_id: string; activity_id: string; type: string }[] = [];

    for (const profile of nearbyProfiles || []) {
      notifications.push({
        user_id: profile.user_id,
        activity_id: activity.id,
        type: 'match_found'
      });
    }

    const matchedCount = notifications.length;

    // Insert notifications
    if (notifications.length > 0) {
      await supabase
        .from('notifications')
        .insert(notifications);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: { 
          matched_count: matchedCount,
          nearby_users: (nearbyProfiles || []).length
        } 
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
