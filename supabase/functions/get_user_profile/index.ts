import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from '@supabase/supabase-js'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

serve(async (req: Request) => {
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(JSON.stringify({ error: 'Server config error' }), { status: 500, headers: corsHeaders })
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    const body = await req.json().catch(() => ({}))
    const targetUserId = body.target_user_id

    if (!targetUserId) {
      return new Response(JSON.stringify({ error: 'target_user_id is required' }), { status: 400, headers: corsHeaders })
    }

    console.log('[get_user_profile] Fetching profile for:', targetUserId)

    // Fetch profile
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', targetUserId)
      .single()

    if (profileError) {
      console.log('[get_user_profile] Profile error:', profileError.message)
      return new Response(JSON.stringify({ error: profileError.message }), { status: 400, headers: corsHeaders })
    }

    // Fetch profile posts (gallery)
    const { data: profilePostsData } = await supabase
      .from('profile_posts')
      .select('*')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false })

    // Count activities
    const { count: activityCount } = await supabase
      .from('activity_posts')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', targetUserId)

    const { count: taskCount } = await supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', targetUserId)

    // Calculate rank
    const { data: allProfiles } = await supabase
      .from('profiles')
      .select('user_id, completed_tasks')

    let rank = 1
    if (allProfiles) {
      const sorted = allProfiles.sort((a, b) => (b.completed_tasks || 0) - (a.completed_tasks || 0))
      const idx = sorted.findIndex(p => p.user_id === targetUserId)
      if (idx !== -1) rank = idx + 1
    }

    const result = {
      profile: profileData,
      posts: profilePostsData || [],
      activitiesCount: (activityCount || 0) + (taskCount || 0),
      rank: rank
    }

    console.log('[get_user_profile] Result - posts:', result.posts.length, 'activities:', result.activitiesCount)

    return new Response(JSON.stringify(result), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  } catch (error: any) {
    console.error('[get_user_profile] Error:', error.message)
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders })
  }
})
