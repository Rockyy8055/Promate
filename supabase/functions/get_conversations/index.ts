import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from '@supabase/supabase-js'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

interface Conversation {
  id: string
  user_id: string
  other_user_id: string
  other_user_name: string
  other_user_avatar: string | null
  last_message: string
  last_message_time: string
  unread_count: number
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
  console.log('=== GET_CONVERSATIONS: Request received ===')
  
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    if (req.method !== 'POST') {
      return errorResponse('Method not allowed. Use POST.', 405)
    }

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return errorResponse('Server configuration error', 500)
    }

    const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    let user_id: string | null = null
    try {
      const body = await req.json()
      user_id = body.user_id || null
      console.log('Got user_id:', user_id)
    } catch (e) {
      console.log('No body or invalid JSON')
    }
    
    if (!user_id) {
      return errorResponse('user_id is required', 400)
    }

    // Get all conversations for this user
    // First get all messages, then fetch profiles separately
    const { data: sentMessages, error: sentError } = await serviceClient
      .from('messages')
      .select('id, receiver_id, message, created_at, is_read')
      .eq('sender_id', user_id)
      .order('created_at', { ascending: false })

    const { data: receivedMessages, error: receivedError } = await serviceClient
      .from('messages')
      .select('id, sender_id, message, created_at, is_read')
      .eq('receiver_id', user_id)
      .order('created_at', { ascending: false })

    if (sentError || receivedError) {
      console.error('Error fetching messages:', sentError?.message || receivedError?.message)
      return errorResponse('Failed to fetch conversations', 500)
    }

    // Get unique user IDs to fetch profiles
    const userIds = new Set<string>()
    for (const msg of sentMessages || []) {
      userIds.add(msg.receiver_id)
    }
    for (const msg of receivedMessages || []) {
      userIds.add(msg.sender_id)
    }

    // Fetch profiles for all users
    const { data: profiles, error: profilesError } = await serviceClient
      .from('profiles')
      .select('user_id, name, avatar_url')
      .in('user_id', Array.from(userIds))

    // Build profiles map
    const profilesMap = new Map<string, { name: string; avatar_url: string | null }>()
    for (const profile of profiles || []) {
      profilesMap.set(profile.user_id, { name: profile.name || 'Unknown', avatar_url: profile.avatar_url })
    }

    // Build conversations map
    const conversationsMap = new Map<string, Conversation>()

    // Process sent messages
    for (const msg of sentMessages || []) {
      const otherId = msg.receiver_id
      if (!conversationsMap.has(otherId)) {
        const profile = profilesMap.get(otherId)
        conversationsMap.set(otherId, {
          id: otherId,
          user_id: user_id,
          other_user_id: otherId,
          other_user_name: profile?.name || 'Unknown',
          other_user_avatar: profile?.avatar_url || null,
          last_message: msg.message,
          last_message_time: msg.created_at,
          unread_count: 0, // Sent messages are always read
        })
      }
    }

    // Process received messages
    for (const msg of receivedMessages || []) {
      const otherId = msg.sender_id
      const existing = conversationsMap.get(otherId)
      const profile = profilesMap.get(otherId)
      
      if (!existing) {
        conversationsMap.set(otherId, {
          id: otherId,
          user_id: user_id,
          other_user_id: otherId,
          other_user_name: profile?.name || 'Unknown',
          other_user_avatar: profile?.avatar_url || null,
          last_message: msg.message,
          last_message_time: msg.created_at,
          unread_count: msg.is_read ? 0 : 1,
        })
      } else {
        // Update if this message is newer
        if (new Date(msg.created_at) > new Date(existing.last_message_time)) {
          existing.last_message = msg.message
          existing.last_message_time = msg.created_at
        }
        if (!msg.is_read) {
          existing.unread_count += 1
        }
      }
    }

    // Convert to array and sort by last message time
    const conversations = Array.from(conversationsMap.values())
      .sort((a, b) => new Date(b.last_message_time).getTime() - new Date(a.last_message_time).getTime())

    console.log('Found conversations:', conversations.length)

    return new Response(
      JSON.stringify({
        success: true,
        data: conversations,
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('GET_CONVERSATIONS UNHANDLED ERROR:', error.message, error.stack)
    return errorResponse('Internal error: ' + error.message, 500)
  }
})
