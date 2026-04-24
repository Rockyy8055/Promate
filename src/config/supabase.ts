import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { ENV, isSupabaseConfigured } from './env';

// Defensive Supabase initialization - won't crash if env vars missing
let supabaseClient: ReturnType<typeof createClient> | null = null;

try {
  if (isSupabaseConfigured()) {
    supabaseClient = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    console.log('[SUPABASE] Client initialized successfully');
  } else {
    console.error('[SUPABASE] Missing configuration - client not initialized');
  }
} catch (error) {
  console.error('[SUPABASE] Failed to initialize:', error);
}

// Export with null fallback - code should check before using
export const supabase = supabaseClient!;

// ============================================
// DATABASE TYPES (Matching Backend Schema)
// ============================================

export type UserRole = 'user' | 'runner' | 'admin';
export type TaskStatus = 'posted' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
export type TransactionType = 'credit' | 'debit';
export type TransactionSource = 'task' | 'payment' | 'refund' | 'withdrawal' | 'penalty' | 'adjustment';

export interface User {
  id: string;
  phone: string;
  email?: string;
  name?: string; // From profiles join
  avatar_url?: string; // From profiles join
  role: UserRole;
  is_blocked: boolean;
  is_active?: boolean; // Computed from is_blocked for UI
  is_phone_verified: boolean;
  rating?: number; // From profiles join
  total_tasks?: number; // From profiles join
  completed_tasks?: number; // From profiles join
  total_earnings?: number; // From wallet join
  fcm_token?: string;
  last_active_at: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  user_id: string;
  name: string;
  avatar_url?: string;
  rating: number;
  total_tasks: number;
  completed_tasks: number;
  cancelled_tasks: number;
  is_verified: boolean;
  verification_documents?: any;
  address?: string;
  city?: string;
  pincode?: string;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  user_id: string;
  balance: number;
  locked_balance: number;
  total_earned: number;
  total_withdrawn: number;
  razorpay_account_id?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  category: string;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  pickup_location?: any; // PostGIS geography
  drop_address: string;
  drop_lat: number;
  drop_lng: number;
  drop_location?: any; // PostGIS geography
  distance_km?: number;
  total_price: number;
  platform_fee: number;
  runner_payout: number;
  status: TaskStatus;
  priority: number;
  otp_code?: string;
  proof_image_url?: string;
  user_id: string;
  runner_id?: string;
  accepted_at?: string;
  started_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  user_name?: string;
  runner_name?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  task_id?: string;
  amount: number;
  type: TransactionType;
  source: TransactionSource;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  description?: string;
  status: 'pending' | 'completed' | 'failed';
  metadata?: any;
  balance_before?: number;
  balance_after?: number;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  data?: any;
  is_read: boolean;
  read_at?: string;
  created_at: string;
}

export interface Review {
  id: string;
  task_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment?: string;
  created_at: string;
}

export interface AdminLog {
  id: string;
  admin_id: string;
  action: string;
  target_type?: string;
  target_id?: string;
  data?: any;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

// Combined user with profile and wallet for UI
export interface UserWithDetails extends User {
  name?: string;
  avatar_url?: string;
  rating?: number;
  completed_tasks?: number;
  balance?: number;
  locked_balance?: number;
  total_earned?: number;
}
