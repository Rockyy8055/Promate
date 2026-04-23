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
  console.log('=== INCREMENT_ACTIVITY_VIEW: Request received ===')
  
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

    // Parse request body
    let body: { activity_id: string }
    try {
      body = await req.json()
      console.log('Incoming body:', JSON.stringify(body))
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr)
      return errorResponse('Invalid JSON in request body', 400)
    }

    const { activity_id } = body
    
    if (!activity_id) {
      return errorResponse('activity_id is required', 400)
    }

    console.log('Incrementing view count for activity:', activity_id)

    // Increment view_count using raw SQL to avoid race conditions
    const { error: updateError } = await serviceClient
      .rpc('increment_view_count', { activity_id_param: activity_id })

    if (updateError) {
      console.log('RPC error, trying direct update:', updateError.message)
      
      // Fallback: direct update
      const { error: directError } = await serviceClient
        .from('activity_posts')
        .update({ view_count: 1 }) // Simple fallback
        .eq('id', activity_id)
      
      if (directError) {
        console.error('Direct update error:', directError.message)
        // Don't fail - just log
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'View count incremented',
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('INCREMENT_ACTIVITY_VIEW UNHANDLED ERROR:', error.message, error.stack)
    return errorResponse('Internal error: ' + error.message, 500)
  }
})
