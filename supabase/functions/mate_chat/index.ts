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

// Mate AI knowledge base
const MATE_KNOWLEDGE = {
  about: `Promate is a location-based social app that helps you discover and connect with people nearby for various activities. Whether you want to chill, play sports, get help, or just meet new people, Promate makes it easy!`,
  
  features: [
    'Post activities with categories like Chill, Sports, Help, and Work',
    'Discover nearby activities on an interactive map',
    'Join activities and connect with others',
    'Real-time messaging with other users',
    'Share photos and videos in posts',
    'Voice messages in chat',
    'View and manage your active posts',
    'Track your activity history',
    'Search activities by keywords and categories'
  ],
  
  howToUse: [
    'Create a post: Tap the + button and describe your activity',
    'Find activities: Browse the map or use the Search tab',
    'Join an activity: Tap on a post and hit Join',
    'Chat with users: Tap Chat on any post or from Messages',
    'Manage posts: Go to Profile to see your active posts and history'
  ],
  
  support: `For customer support, you can:\n1. Chat with our support team through the app\n2. Email us at support@promate.app\n3. Report issues through Settings > Help & Feedback`,
  
  tips: [
    'Keep your posts specific - mention time and location',
    'Add photos to make your posts more attractive',
    'Be responsive to messages from interested users',
    'Check the map regularly for new activities nearby',
    'Use categories to find exactly what you\'re looking for'
  ]
}

// Generate AI response based on user message
function generateResponse(userMessage: string): string {
  const msg = userMessage.toLowerCase().trim()
  
  // Greetings
  if (msg.match(/^(hi|hello|hey|hola|howdy|greetings)/)) {
    return `Hey there! I'm Mate, your Promate assistant! I'm here to help you discover all the amazing features of Promate. What would you like to know? I can tell you about:\n\n1. What Promate is\n2. How to use the app\n3. Available features\n4. Customer support\n5. Tips for getting started`
  }
  
  // About Promate
  if (msg.includes('what is promate') || msg.includes('about promate') || msg.includes('what is this app') || msg.includes('explain promate')) {
    return `${MATE_KNOWLEDGE.about}\n\nWould you like to know about specific features or how to get started?`
  }
  
  // Features
  if (msg.includes('feature') || msg.includes('what can') || msg.includes('capabilities') || msg.includes('do')) {
    const featureList = MATE_KNOWLEDGE.features.map((f, i) => `${i + 1}. ${f}`).join('\n')
    return `Here's what Promate can do:\n\n${featureList}\n\nWant me to explain any of these in detail?`
  }
  
  // How to use
  if (msg.includes('how to use') || msg.includes('how do i') || msg.includes('tutorial') || msg.includes('guide') || msg.includes('get started')) {
    const usageList = MATE_KNOWLEDGE.howToUse.map((h, i) => `${i + 1}. ${h}`).join('\n')
    return `Here's a quick guide to get you started:\n\n${usageList}\n\nNeed more details on any of these?`
  }
  
  // Support
  if (msg.includes('support') || msg.includes('help') || msg.includes('contact') || msg.includes('customer') || msg.includes('issue') || msg.includes('problem')) {
    return MATE_KNOWLEDGE.support
  }
  
  // Tips
  if (msg.includes('tip') || msg.includes('advice') || msg.includes('suggestion') || msg.includes('recommendation')) {
    const tipsList = MATE_KNOWLEDGE.tips.map((t, i) => `${i + 1}. ${t}`).join('\n')
    return `Here are some pro tips for Promate:\n\n${tipsList}\n\nWant more specific advice?`
  }
  
  // Post/Activity related
  if (msg.includes('post') || msg.includes('activity') || msg.includes('create')) {
    return `To create a post:\n1. Tap the + button on the home screen\n2. Write what you want to do\n3. Select a category (Chill, Sports, Help, Work)\n4. Add a photo if you want\n5. Set how long it should be active\n6. Tap Post!\n\nYour post will appear on the map for others to see and join!`
  }
  
  // Map related
  if (msg.includes('map') || msg.includes('nearby') || msg.includes('find')) {
    return `The map shows all active posts near you! Tap on any marker to see details. You can:\n\n1. Use the locate button to center on your location\n2. Tap refresh to see new posts\n3. Tap on a post to join or chat\n4. Use Search to filter by keywords or categories`
  }
  
  // Chat/Messaging
  if (msg.includes('chat') || msg.includes('message') || msg.includes('messaging')) {
    return `Messaging in Promate:\n\n1. Tap Chat on any post to start a conversation\n2. Send text, photos, videos, or voice messages\n3. Access all your chats from the Messages tab\n4. Real-time notifications for new messages\n\nYou can also find your conversations in the Messages section!`
  }
  
  // Profile
  if (msg.includes('profile') || msg.includes('account') || msg.includes('settings')) {
    return `Your Profile shows:\n\n1. Your active posts - posts you've created that are still live\n2. History - all your past posts\n3. Edit or delete posts anytime\n4. View your stats (joins, views)\n\nTap the profile icon to access these features!`
  }
  
  // Thank you
  if (msg.includes('thank') || msg.includes('thanks')) {
    return `You're welcome! I'm always here to help. Is there anything else you'd like to know about Promate?`
  }
  
  // Bye
  if (msg.includes('bye') || msg.includes('goodbye') || msg.includes('see you')) {
    return `Goodbye! Feel free to chat with me anytime you need help with Promate. Have fun connecting with people nearby!`
  }
  
  // Default response
  return `I'm not sure I understand that. Here's what I can help you with:\n\n1. Ask "What is Promate?" to learn about the app\n2. Ask about "features" to see what's available\n3. Ask "how to use" for a quick guide\n4. Ask about "support" for help with issues\n5. Ask for "tips" to get the most out of Promate\n\nWhat would you like to know?`
}

serve(async (req: Request) => {
  console.log('=== MATE_CHAT: Request received ===')
  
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
    let message: string | null = null
    
    try {
      const body = await req.json()
      user_id = body.user_id || null
      message = body.message || null
      console.log('Got user_id:', user_id, 'message:', message)
    } catch (e) {
      console.log('No body or invalid JSON')
    }
    
    if (!user_id || !message) {
      return errorResponse('user_id and message are required', 400)
    }

    // Generate AI response
    const aiResponse = generateResponse(message)
    
    // Store conversation in database for history
    const MATE_BOT_ID = 'mate-bot-00000000-0000-0000-0000-000000000001'
    
    // Ensure Mate bot profile exists
    await serviceClient
      .from('profiles')
      .upsert({
        user_id: MATE_BOT_ID,
        name: 'Mate',
        avatar_url: null
      }, { onConflict: 'user_id' })
    
    // Save user message
    const { data: userMessage, error: userMsgError } = await serviceClient
      .from('messages')
      .insert({
        sender_id: user_id,
        receiver_id: MATE_BOT_ID,
        message: message,
        message_type: 'text',
        task_id: null
      })
      .select()
      .single()

    if (userMsgError) {
      console.error('Error saving user message:', userMsgError.message, userMsgError.details, userMsgError.code)
    } else {
      console.log('User message saved:', userMessage?.id)
    }

    // Save bot response
    const { data: botMessage, error: insertError } = await serviceClient
      .from('messages')
      .insert({
        sender_id: MATE_BOT_ID,
        receiver_id: user_id,
        message: aiResponse,
        message_type: 'text',
        task_id: null
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error saving bot message:', insertError.message, insertError.details, insertError.code)
    } else {
      console.log('Bot message saved:', botMessage?.id)
    }

    console.log('Mate response generated successfully')

    return new Response(
      JSON.stringify({
        success: true,
        response: aiResponse,
        userMessage: userMessage,
        botMessage: botMessage
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: any) {
    console.error('MATE_CHAT UNHANDLED ERROR:', error.message, error.stack)
    return errorResponse('Internal error: ' + error.message, 500)
  }
})
