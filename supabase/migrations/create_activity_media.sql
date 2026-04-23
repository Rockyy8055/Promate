-- Create activity_media table for multiple media support
CREATE TABLE IF NOT EXISTS activity_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES activity_posts(id) ON DELETE CASCADE,
  media_url TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  thumbnail_url TEXT,
  duration INTEGER, -- for videos, duration in seconds
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_activity_media_activity_id ON activity_media(activity_id);
CREATE INDEX IF NOT EXISTS idx_activity_media_sort_order ON activity_media(activity_id, sort_order);

-- Enable RLS
ALTER TABLE activity_media ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view media
CREATE POLICY "Anyone can view activity media" ON activity_media
  FOR SELECT USING (true);

-- Policy: Only activity owner can insert media
CREATE POLICY "Activity owner can insert media" ON activity_media
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM activity_posts 
      WHERE activity_posts.id = activity_media.activity_id 
      AND activity_posts.user_id = auth.uid()
    )
  );

-- Policy: Only activity owner can delete media
CREATE POLICY "Activity owner can delete media" ON activity_media
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM activity_posts 
      WHERE activity_posts.id = activity_media.activity_id 
      AND activity_posts.user_id = auth.uid()
    )
  );
