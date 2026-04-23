import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from '@supabase/supabase-js'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

// Error response helper
function errorResponse(message: string, status: number = 400) {
  console.log('ERROR:', message, status)
  return new Response(
    JSON.stringify({ success: false, error: message }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
}

serve(async (req: Request) => {
  console.log('=== SOFT_DELETE_ACTIVITY: Request received ===')
  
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

    // Create service role client (bypasses RLS)
    const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Parse request body
    let activity_id: string | null = null
    let user_id: string | null = null
    try {
      const body = await req.json()
      activity_id = body.activity_id || null
      user_id = body.user_id || null
      console.log('Got activity_id:', activity_id, 'user_id:', user_id)
    } catch (e) {
      console.log('No body or invalid JSON')
    }
    
    if (!activity_id || !user_id) {
      return errorResponse('activity_id and user_id are required', 400)
    }

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(activity_id) || !uuidRegex.test(user_id)) {
      return errorResponse('Invalid UUID format', 400)
    }

    console.log('Soft deleting activity:', activity_id, 'for user:', user_id)

    // Soft delete - set deleted_at timestamp
    const { data, error: updateError } = await serviceClient
      .from('activity_posts')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', activity_id)
      .eq('user_id', user_id)
      .is('deleted_at', null)
      .select()

    if (updateError) {
      console.error('Update error:', updateError.message, updateError.details, updateError.code)
      return errorResponse('Failed to soft delete activity: ' + updateError.message, 500)
    }

    if (!data || data.length === 0) {
      console.log('No rows updated - activity not found or already deleted')
      return errorResponse('Activity not found or already deleted', 404)
    }

    console.log('Soft delete successful:', data[0]?.id)

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Activity soft deleted successfully',
        data: data[0]
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('SOFT_DELETE_ACTIVITY UNHANDLED ERROR:', error.message, error.stack)
    return errorResponse('Internal error: ' + error.message, 500)
  }
})
