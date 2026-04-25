import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from '@supabase/supabase-js'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

interface Activity {
  id: string
  text: string
  category: string
  latitude: number
  longitude: number
  location_name: string | null
  expiry_time: string
  media_url: string | null
  media_type: string | null
  media_items: string | null
  created_at: string
  deleted_at?: string | null
  join_count: number
  view_count: number
}

// Error response helper
function errorResponse(message: string, status: number = 400) {
  console.log('ERROR:', message, status)
  return new Response(
    JSON.stringify({ success: false, error: message }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
}

serve(async (req: Request) => {
  console.log('=== GET_MY_ACTIVITIES: Request received ===')
  
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    if (req.method !== 'POST') {
      return errorResponse('Method not allowed. Use POST.', 405)
    }

    // Get environment variables
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return errorResponse('Server configuration error', 500)
    }

    // Create service role client
    const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Parse request body first
    let user_id: string | null = null
    try {
      const body = await req.json()
      user_id = body.user_id || null
      console.log('Got user_id from body:', user_id)
    } catch (e) {
      console.log('No body or invalid JSON')
    }
    
    // Also try to get user_id from JWT token as fallback
    if (!user_id) {
      const authHeader = req.headers.get('Authorization')
      if (authHeader?.startsWith('Bearer ')) {
        try {
          // Create anon client to verify JWT
          const anonClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY') || '', {
            auth: { autoRefreshToken: false, persistSession: false }
          })
          const token = authHeader.replace('Bearer ', '')
          const { data: { user } } = await anonClient.auth.getUser(token)
          if (user) {
            user_id = user.id
            console.log('Got user_id from JWT:', user_id)
          }
        } catch (e) {
          console.log('Failed to extract user from JWT')
        }
      }
    }
    
    if (!user_id) {
      return errorResponse('user_id is required. Please login.', 401)
    }

    // Validate user_id format (UUID)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(user_id)) {
      return errorResponse('Invalid user_id format', 400)
    }

    console.log('Fetching all activities for user:', user_id)

    // Fetch ALL activity_posts for this user (including deleted ones for history)
    const { data: activities, error: fetchError } = await serviceClient
      .from('activity_posts')
      .select('id, text, category, latitude, longitude, location_name, expiry_time, media_url, media_type, media_items, created_at, deleted_at, join_count, view_count, user_id, last_active_at')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })

    if (fetchError) {
      console.error('Fetch error:', fetchError.message, fetchError.details, fetchError.code)
    }

    // Get user's profile for name and avatar
    const { data: profile, error: profileError } = await serviceClient
      .from('profiles')
      .select('name, avatar_url, rating')
      .eq('user_id', user_id)
      .single()

    const userName = profile?.name || 'Anonymous'
    const userAvatar = profile?.avatar_url || null
    const userRating = profile?.rating || 5

    // Fetch ALL profile_posts for this user
    const { data: profilePosts, error: profilePostsError } = await serviceClient
      .from('profile_posts')
      .select('id, media_url, media_type, caption, created_at, user_id')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })

    if (profilePostsError) {
      console.error('Profile posts fetch error:', profilePostsError.message)
    }

    // Fetch ALL tasks for this user
    const { data: tasks, error: tasksError } = await serviceClient
      .from('tasks')
      .select('id, title, description, category, pickup_address, pickup_lat, pickup_lng, drop_address, drop_lat, drop_lng, status, total_price, created_at, completed_at, cancelled_at, user_id, runner_id, otp_code, proof_image_url')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })

    if (tasksError) {
      console.error('Tasks fetch error:', tasksError.message)
    }

    console.log('Query completed. Activities:', activities?.length || 0, 'Profile posts:', profilePosts?.length || 0, 'Tasks:', tasks?.length || 0)

    // DO NOT include profile_posts in history - only tasks and activity_posts
    // Profile posts are shown in gallery, not in history

    // Convert tasks to activity format for unified history
    const tasksAsActivities = (tasks || []).map((t: any) => ({
      id: t.id,
      text: t.title || '',
      description: t.description,
      category: t.category || 'task',
      latitude: t.pickup_lat,
      longitude: t.pickup_lng,
      location_name: t.pickup_address,
      drop_location: t.drop_address,
      status: t.status,
      price: t.total_price,
      expiry_time: null,
      media_url: t.proof_image_url,
      media_type: t.proof_image_url ? 'image' : null,
      media_items: null,
      created_at: t.created_at,
      completed_at: t.completed_at,
      cancelled_at: t.cancelled_at,
      deleted_at: null,
      join_count: 0,
      view_count: 0,
      user_id: t.user_id,
      runner_id: t.runner_id,
      user_name: userName,
      user_avatar: userAvatar,
      user_rating: userRating,
      is_task: true
    }))

    // Add user profile data to activities
    const activitiesWithUser = (activities || []).map((a: any) => ({
      ...a,
      user_name: userName,
      user_avatar: userAvatar,
      user_rating: userRating,
    }))

    // Combine all posts and sort by created_at - ONLY tasks and activity_posts, NOT profile_posts
    const allPosts = [...activitiesWithUser, ...tasksAsActivities].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

    console.log('Total posts for history:', allPosts.length)

    // Return all posts
    return new Response(
      JSON.stringify({
        success: true,
        data: allPosts,
        count: allPosts.length,
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('GET_MY_ACTIVITIES UNHANDLED ERROR:', error.message, error.stack)
    return errorResponse('Internal error: ' + error.message, 500)
  }
})
