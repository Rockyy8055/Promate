export type PostCategory = 'chill' | 'sports' | 'help' | 'work' | 'other';

export type PostExpiry = '1h' | '3h';

export interface Post {
  id: string;
  user_id: string;
  text: string;
  category: PostCategory | null;
  expiry: PostExpiry;
  latitude: number;
  longitude: number;
  address?: string;
  location_name?: string | null;
  created_at: string;
  expiry_time: string; // Match API field name
  expires_at: string; // Keep for backward compatibility
  is_active: boolean;
  deleted_at?: string | null; // Soft delete timestamp
  
  // User info (joined)
  user_name?: string | null;
  user_avatar?: string | null;
  
  // Distance from current user (calculated)
  distance_km?: number | null;
  view_count?: number;
  join_count?: number;
  last_active_at?: string | null;
  
  // Media support
  media_url?: string | null;
  media_type?: 'image' | 'video' | null;
  media_items?: string | null;
}

export interface CreatePostData {
  text: string;
  category?: PostCategory;
  expiry: PostExpiry;
  latitude: number;
  longitude: number;
  address?: string;
}

export interface NearbyPost extends Post {
  distance_km: number;
}
