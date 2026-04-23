-- Add deleted_at column for soft delete support
ALTER TABLE activity_posts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_activity_posts_deleted_at ON activity_posts(deleted_at);

-- Update the RPC function to exclude soft-deleted posts
CREATE OR REPLACE FUNCTION get_nearby_activities(
  p_lat FLOAT,
  p_lng FLOAT,
  p_radius_km FLOAT DEFAULT 2
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  text TEXT,
  category TEXT,
  latitude FLOAT,
  longitude FLOAT,
  location_name TEXT,
  expiry_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  last_active_at TIMESTAMPTZ,
  join_count INTEGER,
  view_count INTEGER,
  media_url TEXT,
  media_type TEXT,
  media_items TEXT,
  distance_meters FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ap.id,
    ap.user_id,
    ap.text,
    ap.category,
    ap.latitude,
    ap.longitude,
    ap.location_name,
    ap.expiry_time,
    ap.created_at,
    ap.last_active_at,
    ap.join_count,
    ap.view_count,
    ap.media_url,
    ap.media_type,
    ap.media_items,
    (
      6371000 * acos(
        cos(radians(p_lat)) * cos(radians(ap.latitude)) *
        cos(radians(ap.longitude) - radians(p_lng)) +
        sin(radians(p_lat)) * sin(radians(ap.latitude))
      )
    )::FLOAT AS distance_meters
  FROM activity_posts ap
  WHERE 
    ap.expiry_time > NOW()
    AND ap.deleted_at IS NULL
    AND (
      6371000 * acos(
        cos(radians(p_lat)) * cos(radians(ap.latitude)) *
        cos(radians(ap.longitude) - radians(p_lng)) +
        sin(radians(p_lat)) * sin(radians(ap.latitude))
      )
    ) <= (p_radius_km * 1000)
  ORDER BY distance_meters ASC;
END;
$$;
