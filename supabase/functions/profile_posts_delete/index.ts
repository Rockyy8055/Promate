import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { user_id, post_id } = await req.json();

    if (!user_id || !post_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'User ID and Post ID required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the post first to delete the media file
    const { data: post } = await supabase
      .from('profile_posts')
      .select('media_url')
      .eq('id', post_id)
      .eq('user_id', user_id)
      .single();

    // Delete from storage if found
    if (post?.media_url) {
      const urlParts = post.media_url.split('/');
      const fileName = urlParts[urlParts.length - 1];
      if (fileName) {
        await supabase.storage.from('profile-media').remove([`${user_id}/${fileName}`]);
      }
    }

    // Delete from database
    const { error } = await supabase
      .from('profile_posts')
      .delete()
      .eq('id', post_id)
      .eq('user_id', user_id);

    if (error) {
      console.error('Error deleting profile post:', error);
      return new Response(
        JSON.stringify({ success: false, error: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Exception:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
