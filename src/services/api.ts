// Promate API Service Layer
// All Edge Function calls go through this service

import { supabase } from '../config/supabase';
import { ENV } from '../config/env';

// ============================================
// TYPES (Matching Backend Schema)
// ============================================

export interface Task {
  id: string;
  title: string;
  description?: string;
  category: string;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_address: string;
  drop_lat: number;
  drop_lng: number;
  distance_km?: number;
  total_price: number;
  platform_fee: number;
  runner_payout: number;
  status: 'posted' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  priority: number;
  otp_code?: string;
  proof_image_url?: string;
  user_id: string;
  runner_id?: string;
  created_at: string;
  updated_at: string;
  accepted_at?: string;
  started_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  user_name?: string;
  runner_name?: string;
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
}

export interface User {
  id: string;
  phone: string;
  role: 'user' | 'runner' | 'admin';
  is_blocked: boolean;
  is_phone_verified: boolean;
  fcm_token?: string;
  last_active_at: string;
  created_at: string;
  updated_at: string;
  // Joined from profiles
  name?: string;
  avatar_url?: string;
  rating?: number;
  completed_tasks?: number;
  // Joined from wallets
  balance?: number;
  locked_balance?: number;
  total_earned?: number;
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

export interface Transaction {
  id: string;
  user_id: string;
  task_id?: string;
  amount: number;
  type: 'credit' | 'debit';
  source: 'task' | 'payment' | 'refund' | 'withdrawal' | 'penalty' | 'adjustment';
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

// ============================================
// EDGE FUNCTION HELPER
// ============================================

// Fallback pricing for when Edge Function fails
const FALLBACK_PRICING = {
  distance_km: 2,
  budget: 60,
  recommended: 100,
  priority: 140,
  platform_fee: 20,
  category: 'delivery' as const,
  urgency: 'normal' as const,
};

// Direct fetch for Edge Functions (uses user's JWT for auth)
const directFunctionCall = async <T = any>(
  name: string,
  body?: any
): Promise<{ success: boolean; data?: T; error?: string }> => {
  try {
    const SUPABASE_URL = 'https://qxgutnkwoyzddyjfifxc.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF4Z3V0bmt3b3l6ZGR5amZpZnhjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4ODEyNzcsImV4cCI6MjA5MDQ1NzI3N30.nnJ2Kz84hokiHkfcSBAe_e0b88saiu3ihqJHf6TBnE4';
    
    // Public functions that don't need authentication
    const publicFunctions = ['calculate_price', 'enhance_task_with_ai'];
    const isPublicFunction = publicFunctions.includes(name);
    
    // Get user's session for authenticated requests
    const { data: { session } } = await supabase.auth.getSession();
    
    // Use user's JWT for authenticated functions, anon key for public
    const authToken = isPublicFunction ? SUPABASE_ANON_KEY : (session?.access_token || SUPABASE_ANON_KEY);
    
    // Do NOT pass user_id in body - backend extracts from JWT
    const requestBody = { ...body };
    
    // Use direct fetch with proper auth token
    const response = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
        'apikey': SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    console.log(`[directFunctionCall] ${name} response:`, JSON.stringify(data).slice(0, 500));
    
    if (!response.ok) {
      return { success: false, error: data?.error || data?.message || `HTTP ${response.status}` };
    }

    // Handle edge function response structure: { success: true, data: [...] }
    if (data && typeof data.success === 'boolean') {
      if (data.success) {
        return { success: true, data: data.data || data };
      } else {
        return { success: false, error: data.error || data.message || 'Something went wrong' };
      }
    }

    return { success: true, data: data };
  } catch (error: any) {
    console.log(`Direct fetch ${name} failed:`, error.message);
    if (name === 'calculate_price') {
      return { success: true, data: FALLBACK_PRICING as T };
    }
    if (name === 'enhance_task_with_ai' && body?.raw_text) {
      return { 
        success: true, 
        data: {
          original_text: body.raw_text,
          enhanced: {
            title: body.raw_text.slice(0, 100),
            description: body.raw_text,
            category: 'other',
            instructions: body.raw_text,
            urgency: 'medium',
          }
        } as T 
      };
    }
    return { success: false, error: error.message };
  }
};

const callFunction = async <T = any>(
  name: string,
  body?: any,
  method: 'GET' | 'POST' = 'POST'
): Promise<{ success: boolean; data?: T; error?: string }> => {
  // Use direct fetch for all Edge Functions to avoid Supabase client issues
  return directFunctionCall<T>(name, body);
};

// ============================================
// PRICE CALCULATION
// ============================================

export type TaskCategory = 'delivery' | 'shopping' | 'errand' | 'other';
export type TaskUrgency = 'normal' | 'priority' | 'express';

export interface PricingOptions {
  distance_km: number;
  budget: number;
  recommended: number;
  priority: number;
  platform_fee: number;
  category: TaskCategory;
  urgency: TaskUrgency;
}

export interface PriceBreakdown {
  distance_km: number;
  base_price: number;
  distance_cost: number;
  effort_cost: number;
  urgency_cost: number;
  total_price: number;
  platform_fee: number;
  runner_payout: number;
}

export const calculatePrice = async (
  pickupLat: number,
  pickupLng: number,
  dropLat: number,
  dropLng: number,
  category: TaskCategory = 'delivery',
  urgency: TaskUrgency = 'normal',
  useGoogleMaps: boolean = false
): Promise<{ success: boolean; data?: PricingOptions; error?: string }> => {
  return callFunction<PricingOptions>('calculate_price', {
    pickup_lat: pickupLat,
    pickup_lng: pickupLng,
    drop_lat: dropLat,
    drop_lng: dropLng,
    category,
    urgency,
    use_google_maps: useGoogleMaps,
  });
};

// ============================================
// TASK OPERATIONS
// ============================================

export const createTask = async (taskData: {
  title: string;
  description?: string;
  category?: TaskCategory;
  urgency?: TaskUrgency;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_address: string;
  drop_lat: number;
  drop_lng: number;
  selected_price: number;
  priority?: number;
}): Promise<{ success: boolean; data?: Task; error?: string }> => {
  return callFunction<Task>('create_task', taskData);
};

// ============================================
// AI TASK ENHANCEMENT
// ============================================

export interface EnhancedTask {
  title: string;
  description: string;
  category: TaskCategory;
  instructions: string;
  urgency: 'low' | 'medium' | 'high';
}

export const enhanceTaskWithAI = async (
  rawText: string
): Promise<{ success: boolean; data?: { original_text: string; enhanced: EnhancedTask }; error?: string }> => {
  return callFunction('enhance_task_with_ai', { raw_text: rawText });
};

export const getNearbyTasks = async (
  lat: number,
  lng: number,
  radiusKm: number = 5,
  category?: string,
  limit: number = 50
): Promise<{ success: boolean; data?: Task[]; count?: number; error?: string }> => {
  return callFunction<Task[]>('get_nearby_tasks', {
    lat,
    lng,
    radius_km: radiusKm,
    category,
    limit,
  });
};

export const acceptTask = async (
  taskId: string
): Promise<{ success: boolean; data?: { task: Task; otp: string }; error?: string }> => {
  return callFunction('accept_task', { task_id: taskId });
};

export const startTask = async (
  taskId: string
): Promise<{ success: boolean; data?: Task; error?: string }> => {
  return callFunction<Task>('start_task', { task_id: taskId });
};

export const completeTask = async (
  taskId: string,
  otpCode: string,
  proofImageUrl?: string
): Promise<{ success: boolean; data?: { task: Task; payout: number }; error?: string }> => {
  return callFunction('complete_task', {
    task_id: taskId,
    otp_code: otpCode,
    proof_image_url: proofImageUrl,
  });
};

export const cancelTask = async (
  taskId: string,
  reason?: string
): Promise<{ success: boolean; data?: { task: Task; penalty_applied: number }; error?: string }> => {
  return callFunction('cancel_task', {
    task_id: taskId,
    reason,
  });
};

// ============================================
// WALLET OPERATIONS
// ============================================

export const getWallet = async (): Promise<{ success: boolean; data?: Wallet; error?: string }> => {
  const { data, error } = await supabase
    .from('wallets')
    .select('*')
    .single();

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Wallet };
};

export const getTransactions = async (
  limit: number = 50
): Promise<{ success: boolean; data?: Transaction[]; error?: string }> => {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Transaction[] };
};

export const walletRecharge = async (
  amount: number
): Promise<{ success: boolean; data?: { order_id: string; amount: number; transaction_id: string }; error?: string }> => {
  return callFunction('wallet_recharge', { amount });
};

export const walletWithdraw = async (
  amount: number,
  upiId?: string,
  bankAccount?: string
): Promise<{ success: boolean; data?: { transaction: Transaction; new_balance: number }; error?: string }> => {
  return callFunction('wallet_withdraw', {
    amount,
    upi_id: upiId,
    bank_account: bankAccount,
  });
};

// ============================================
// PAYMENT OPERATIONS
// ============================================

export const createRazorpayOrder = async (
  amount: number,
  purpose: 'wallet_recharge' | 'task_payment' = 'wallet_recharge',
  taskId?: string
): Promise<{
  success: boolean;
  data?: {
    order_id: string;
    amount: number;
    currency: string;
    key_id: string;
    transaction_id: string;
  };
  error?: string;
}> => {
  return callFunction('razorpay_create_order', {
    amount,
    purpose,
    task_id: taskId,
  });
};

export const verifyRazorpayPayment = async (
  orderId: string,
  paymentId: string,
  signature: string,
  transactionId?: string
): Promise<{
  success: boolean;
  data?: {
    transaction: Transaction;
    wallet_balance: number;
    amount_added: number;
  };
  error?: string;
}> => {
  return callFunction('razorpay_verify', {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
    transaction_id: transactionId,
  });
};

// ============================================
// USER PROFILE
// ============================================

export const getProfile = async (): Promise<{ success: boolean; data?: Profile; error?: string }> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .single();

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Profile };
};

export const updateProfile = async (
  updates: Partial<Profile>
): Promise<{ success: boolean; data?: Profile; error?: string }> => {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Profile };
};

export const getUserWithProfile = async (): Promise<{ success: boolean; data?: User; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const { data, error } = await supabase
    .from('users')
    .select(`
      *,
      profiles (name, avatar_url, rating, completed_tasks),
      wallets (balance, locked_balance, total_earned)
    `)
    .eq('id', user.id)
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Flatten the data
  const userData: User = {
    ...data,
    name: data.profiles?.name,
    avatar_url: data.profiles?.avatar_url,
    rating: data.profiles?.rating,
    completed_tasks: data.profiles?.completed_tasks,
    balance: data.wallets?.balance,
    locked_balance: data.wallets?.locked_balance,
    total_earned: data.wallets?.total_earned,
  };

  return { success: true, data: userData };
};

export const getMyTasks = async (
  status?: string
): Promise<{ success: boolean; data?: Task[]; error?: string }> => {
  let query = supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Task[] };
};

export const getRunnerTasks = async (
  status?: string
): Promise<{ success: boolean; data?: Task[]; error?: string }> => {
  let query = supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Task[] };
};

// ============================================
// NOTIFICATIONS
// ============================================

export const getNotifications = async (
  limit: number = 20
): Promise<{ success: boolean; data?: Notification[]; error?: string }> => {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Notification[] };
};

export const markNotificationRead = async (
  notificationId: string
): Promise<{ success: boolean; error?: string }> => {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

export const markAllNotificationsRead = async (): Promise<{ success: boolean; error?: string }> => {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('is_read', false);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============================================
// ADMIN OPERATIONS
// ============================================

export const adminGetDashboard = async (): Promise<{ success: boolean; data?: any; error?: string }> => {
  return callFunction('admin_get_dashboard', null, 'GET');
};

export const adminGetUsers = async (params?: {
  page?: number;
  limit?: number;
  role?: 'user' | 'runner' | 'admin';
  is_blocked?: boolean;
  search?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> => {
  // Build query params
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.set('page', params.page.toString());
  if (params?.limit) queryParams.set('limit', params.limit.toString());
  if (params?.role) queryParams.set('role', params.role);
  if (params?.is_blocked !== undefined) queryParams.set('is_blocked', params.is_blocked.toString());
  if (params?.search) queryParams.set('search', params.search);

  return callFunction('admin_get_users', null, 'GET');
};

export const adminGetTasks = async (params?: {
  page?: number;
  limit?: number;
  status?: string;
  user_id?: string;
  runner_id?: string;
  is_flagged?: boolean;
}): Promise<{ success: boolean; data?: any; error?: string }> => {
  return callFunction('admin_get_tasks', null, 'GET');
};

export const adminBlockUser = async (
  userId: string,
  block: boolean,
  reason?: string
): Promise<{ success: boolean; data?: any; error?: string }> => {
  return callFunction('admin_block_user', {
    user_id: userId,
    block,
    reason,
  });
};

export const adminWalletAdjust = async (
  userId: string,
  amount: number,
  type: 'credit' | 'debit',
  reason: string
): Promise<{ success: boolean; data?: any; error?: string }> => {
  return callFunction('admin_wallet_adjust', {
    user_id: userId,
    amount,
    type,
    reason,
  });
};

export const adminGetTransactions = async (params?: {
  page?: number;
  limit?: number;
  type?: 'credit' | 'debit';
  source?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> => {
  return callFunction('admin_get_transactions', null, 'GET');
};

// ============================================
// REALTIME SUBSCRIPTIONS
// ============================================

export const subscribeToTasks = (
  userId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel('task-updates')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `user_id=eq.${userId}`,
      },
      callback
    )
    .subscribe();
};

export const subscribeToRunnerTasks = (
  runnerId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel('runner-task-updates')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `runner_id=eq.${runnerId}`,
      },
      callback
    )
    .subscribe();
};

export const subscribeToNotifications = (
  userId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel('notifications')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      callback
    )
    .subscribe();
};

export const subscribeToWallet = (
  userId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel('wallet-updates')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'transactions',
        filter: `user_id=eq.${userId}`,
      },
      callback
    )
    .subscribe();
};

// ============================================
// STORAGE OPERATIONS
// ============================================

export const uploadAvatar = async (
  userId: string,
  file: Blob,
  extension: string = 'jpg'
): Promise<{ success: boolean; url?: string; error?: string }> => {
  const fileName = `${userId}/avatar.${extension}`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(fileName, file, { upsert: true });

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(fileName);

  return { success: true, url: publicUrl };
};

export const uploadTaskProof = async (
  taskId: string,
  file: Blob,
  extension: string = 'jpg'
): Promise<{ success: boolean; url?: string; error?: string }> => {
  const fileName = `${taskId}/proof.${extension}`;

  const { error } = await supabase.storage
    .from('task-proofs')
    .upload(fileName, file);

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: { publicUrl } } = supabase.storage
    .from('task-proofs')
    .getPublicUrl(fileName);

  return { success: true, url: publicUrl };
};

// ============================================
// USER LOCATION (for runners)
// ============================================

export const updateRunnerLocation = async (
  lat: number,
  lng: number,
  isOnline: boolean = true
): Promise<{ success: boolean; error?: string }> => {
  const { error } = await supabase
    .from('user_locations')
    .upsert({
      user_id: (await supabase.auth.getUser()).data.user?.id,
      lat,
      lng,
      is_online: isOnline,
      last_updated: new Date().toISOString(),
    });

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============================================
// RUNNER DETAILS
// ============================================

export interface RunnerDetails {
  id: string;
  name: string;
  avatar: string | null;
  rating: number;
  total_tasks: number;
  completed_tasks: number;
  is_verified: boolean;
  vehicle: string;
  eta: string;
  phone: string;
}

export interface TaskInfo {
  pickup_eta: string;
  status: string;
  accepted_at: string;
}

export const getRunnerDetails = async (
  taskId: string
): Promise<{
  success: boolean;
  data?: {
    task: Partial<Task>;
    runner: RunnerDetails | null;
    task_info: TaskInfo | null;
  };
  error?: string;
}> => {
  return callFunction('get_runner_details', { task_id: taskId });
};

// ============================================
// MESSAGES (IN-APP CHAT)
// ============================================

export interface Message {
  id: string;
  task_id?: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  message_type?: 'text' | 'image' | 'video' | 'audio';
  media_url?: string;
  is_read: boolean;
  read_at?: string;
  created_at: string;
  sender_name?: string;
  sender_avatar?: string;
}

export const getMessages = async (
  taskId: string,
  limit: number = 50
): Promise<{ success: boolean; data?: Message[]; error?: string }> => {
  const { data, error } = await supabase
    .from('messages')
    .select(`
      *,
      sender:profiles!messages_sender_id_fkey(name, avatar_url)
    `)
    .eq('task_id', taskId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) {
    return { success: false, error: error.message };
  }

  const messages = data?.map((msg: any) => ({
    ...msg,
    sender_name: msg.sender?.name,
    sender_avatar: msg.sender?.avatar_url,
  })) as Message[];

  return { success: true, data: messages };
};

export const sendMessage = async (
  taskId: string,
  receiverId: string,
  message: string
): Promise<{ success: boolean; data?: Message; error?: string }> => {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      task_id: taskId,
      sender_id: (await supabase.auth.getUser()).data.user?.id,
      receiver_id: receiverId,
      message,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Message };
};

export const subscribeToMessages = (
  taskId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel(`messages:${taskId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `task_id=eq.${taskId}`,
      },
      callback
    )
    .subscribe();
};

// ============================================
// CONVERSATIONS
// ============================================

export interface Conversation {
  id: string;
  user_id: string;
  other_user_id: string;
  other_user_name: string;
  other_user_avatar: string | null;
  last_message: string;
  last_message_time: string;
  unread_count: number;
}

export const getConversations = async (): Promise<{ success: boolean; data?: Conversation[]; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const result = await callEdgeFunction('get_conversations', { user_id: user.id });

  if (result.success && result.data) {
    return { success: true, data: result.data as Conversation[] };
  }
  
  return { success: false, error: result.error || 'Failed to fetch conversations' };
};

// Send message without task (direct message)
export const sendDirectMessage = async (
  receiverId: string,
  message: string,
  messageType: 'text' | 'image' | 'video' | 'audio' = 'text',
  mediaUrl?: string
): Promise<{ success: boolean; data?: Message; error?: string }> => {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      sender_id: (await supabase.auth.getUser()).data.user?.id,
      receiver_id: receiverId,
      message,
      message_type: messageType,
      media_url: mediaUrl,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Message };
};

// Get direct messages between two users
export const getDirectMessages = async (
  otherUserId: string,
  limit: number = 50
): Promise<{ success: boolean; data?: Message[]; error?: string }> => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const { data, error } = await supabase
    .from('messages')
    .select(`
      *,
      sender:profiles!messages_sender_id_fkey(name, avatar_url)
    `)
    .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) {
    return { success: false, error: error.message };
  }

  const messages = data?.map((msg: any) => ({
    ...msg,
    sender_name: msg.sender?.name,
    sender_avatar: msg.sender?.avatar_url,
  })) as Message[];

  return { success: true, data: messages };
};

// Subscribe to direct messages
export const subscribeToDirectMessages = (
  userId: string,
  otherUserId: string,
  callback: (payload: any) => void
) => {
  return supabase
    .channel(`direct_messages:${userId}:${otherUserId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
      },
      (payload) => {
        const msg = payload.new as any;
        // Filter to only messages between these two users
        if (
          (msg.sender_id === userId && msg.receiver_id === otherUserId) ||
          (msg.sender_id === otherUserId && msg.receiver_id === userId)
        ) {
          callback(payload);
        }
      }
    )
    .subscribe();
};

// Mark messages as read
export const markMessagesAsRead = async (
  otherUserId: string
): Promise<{ success: boolean; error?: string }> => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const { error } = await supabase
    .from('messages')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('sender_id', otherUserId)
    .eq('receiver_id', userId)
    .eq('is_read', false);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============================================
// MATE AI CHATBOT
// ============================================

export const MATE_BOT_ID = 'mate-bot-00000000-0000-0000-0000-000000000001';

export const sendMateMessage = async (
  message: string
): Promise<{ success: boolean; response?: string; userMessage?: Message; botMessage?: Message; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  console.log('[sendMateMessage] Calling mate_chat with:', { user_id: user.id, message });
  const result = await callEdgeFunction('mate_chat', { 
    user_id: user.id, 
    message 
  });
  console.log('[sendMateMessage] Result:', JSON.stringify(result).slice(0, 500));

  if (result.success && result.data) {
    return { 
      success: true, 
      response: result.data.response,
      userMessage: result.data.userMessage as Message,
      botMessage: result.data.botMessage as Message
    };
  }
  
  return { success: false, error: result.error || 'Failed to get response from Mate' };
};

// ============================================
// RUNNER ONLINE STATUS
// ============================================

export const setRunnerOnline = async (
  isOnline: boolean
): Promise<{ success: boolean; error?: string }> => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ is_online: isOnline })
    .eq('user_id', userId);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============================================
// TERMS ACCEPTANCE
// ============================================

export const checkTermsAcceptance = async (): Promise<{ accepted: boolean; timestamp?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { accepted: false };
  }

  const { data, error } = await supabase
    .from('users')
    .select('terms_accepted, terms_accepted_at')
    .eq('id', user.id)
    .single();

  if (error || !data) {
    return { accepted: false };
  }

  return {
    accepted: data.terms_accepted || false,
    timestamp: data.terms_accepted_at || undefined,
  };
};

export const acceptTerms = async (): Promise<{ success: boolean; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const { error } = await supabase
    .from('users')
    .update({
      terms_accepted: true,
      terms_accepted_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============================================
// ACTIVITIES API (Using Edge Functions)
// ============================================

export interface Activity {
  id: string;
  user_id: string;
  text: string;
  category: string | null;
  latitude: number;
  longitude: number;
  location_name: string | null;
  expiry_time: string;
  created_at: string;
  user_name: string | null;
  user_avatar: string | null;
  distance_km: number | null;
  view_count?: number;
  join_count?: number;
  last_active_at?: string | null;
  deleted_at?: string | null; // Soft delete timestamp
  // Media support (Live Moments)
  media_url?: string | null;
  media_type?: 'image' | 'video' | null;
  media_items?: string | null; // JSON string of [{url, type}]
  // Reputation
  user_rating?: number | null;
  user_level?: number | null;
}

// Helper to call Edge Functions
const callEdgeFunction = async (functionName: string, payload: any): Promise<{ success: boolean; data?: any; error?: string }> => {
  try {
    // Check session exists
    const { data: { session } } = await supabase.auth.getSession();
    
    console.log('[API] Calling:', functionName, payload);

    const SUPABASE_URL = ENV.SUPABASE_URL;
    const SUPABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY;
    
    // Use anon key for all Edge Function calls (gateway validation)
    // User authentication handled by user_id in payload
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
    };
    
    // For authenticated endpoints, add user_id to payload
    const publicEndpoints = ['get_nearby_activities', 'increment_view'];
    let finalPayload = { ...payload };
    
    if (!publicEndpoints.includes(functionName)) {
      if (!session) {
        return { success: false, error: 'Please login to continue' };
      }
      finalPayload.user_id = session.user.id;
    }
    
    const response = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(finalPayload),
    });

    const data = await response.json();
    console.log('[API] Response status:', response.status, 'data:', data);

    if (!response.ok) {
      return { success: false, error: data?.error || data?.message || `HTTP ${response.status}` };
    }

    // Handle backend response: { success: true/false, data: {...}, error: "..." }
    if (data && typeof data.success === 'boolean') {
      if (data.success) {
        return { success: true, data: data.data || data };
      } else {
        return { success: false, error: data.error || data.message || 'Something went wrong' };
      }
    }

    // Fallback: data is the response
    return { success: true, data };
  } catch (err: any) {
    console.error('[API] Exception:', err);
    return { success: false, error: err.message || 'Request failed' };
  }
};

// Helper to handle API errors and trigger logout if needed
export const handleApiError = (
  result: { success: boolean; error?: string; needsLogin?: boolean },
  onLogout: () => void
): boolean => {
  if (result.needsLogin) {
    onLogout();
    return true;
  }
  return false;
};

export const getNearbyActivities = async (
  latitude: number,
  longitude: number,
  radiusKm: number = 2
): Promise<{ success: boolean; data?: Activity[]; error?: string }> => {
  const result = await callEdgeFunction('get_nearby_activities', {
    lat: latitude,
    lng: longitude,
    radius_km: radiusKm,
  });

  if (result.success && result.data) {
    return { success: true, data: result.data as Activity[] };
  }
  
  return { success: false, error: result.error || 'Failed to fetch nearby activities' };
};

export const getMyActivities = async (): Promise<{ success: boolean; data?: Activity[]; error?: string }> => {
  console.log('[getMyActivities] Starting...');
  
  const result = await callEdgeFunction('get_my_activities', {});
  console.log('[getMyActivities] Result:', JSON.stringify(result).slice(0, 500));

  if (result.success && result.data) {
    console.log('[getMyActivities] Success, data length:', result.data?.length);
    return { success: true, data: result.data as Activity[] };
  }
  
  console.log('[getMyActivities] Failed:', result.error);
  return { success: false, error: result.error || 'Failed to fetch my activities' };
};

export const createActivity = async (params: {
  text: string;
  category?: string;
  expiry_minutes?: number;
  latitude: number;
  longitude: number;
  address?: string;
  media_url?: string | null;
  media_type?: 'image' | 'video' | null;
  media_items?: string | null; // JSON string of [{url, type}]
}): Promise<{ success: boolean; data?: Activity; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  // Pass user_id to backend
  const result = await callEdgeFunction('create_activity', {
    user_id: user.id,
    text: params.text,
    category: params.category || null,
    latitude: params.latitude,
    longitude: params.longitude,
    location_name: params.address || null,
    expiry_minutes: params.expiry_minutes || 60,
    media_url: params.media_url || null,
    media_type: params.media_type || null,
    media_items: params.media_items || null,
  });

  if (result.success && result.data) {
    return { success: true, data: result.data as Activity };
  }
  
  return { success: false, error: result.error || 'Failed to create activity' };
};

export const incrementActivityView = async (
  activityId: string
): Promise<{ success: boolean; data?: { view_count: number }; error?: string }> => {
  const result = await callEdgeFunction('increment_activity_view', {
    activity_id: activityId,
  });

  if (result.success && result.data) {
    return { success: true, data: { view_count: result.data.view_count || 0 } };
  }
  
  return { success: false, error: result.error || 'Failed to increment view' };
};

export const joinActivity = async (
  activityId: string
): Promise<{ success: boolean; data?: { join_count: number }; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  // Backend extracts user from JWT, no need to pass user_id
  const result = await callEdgeFunction('join_activity', {
    activity_id: activityId,
  });

  if (result.success && result.data) {
    return { success: true, data: { join_count: result.data.join_count || 0 } };
  }
  
  return { success: false, error: result.error || 'Failed to join activity' };
};

export const deleteActivity = async (
  activityId: string
): Promise<{ success: boolean; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const result = await callEdgeFunction('delete_activity', {
    user_id: user.id,
    activity_id: activityId,
  });

  if (result.success) {
    return { success: true };
  }
  
  return { success: false, error: result.error || 'Failed to delete activity' };
};

// Delete activity permanently from map and active posts
export const hideActivity = async (
  activityId: string
): Promise<{ success: boolean; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  // Permanently delete from activity_posts
  const { error } = await supabase
    .from('activity_posts')
    .delete()
    .eq('id', activityId)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
};

// Soft delete - hides from map/active but keeps in history
export const softDeleteActivity = async (
  activityId: string
): Promise<{ success: boolean; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  // Use edge function to bypass RLS
  const result = await callEdgeFunction('soft_delete_activity', {
    activity_id: activityId,
    user_id: user.id
  });

  if (result.success) {
    return { success: true };
  }
  
  return { success: false, error: result.error || 'Failed to soft delete activity' };
};

// Permanent delete - removes from database completely
export const permanentDeleteActivity = async (
  activityId: string
): Promise<{ success: boolean; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  const { error } = await supabase
    .from('activity_posts')
    .delete()
    .eq('id', activityId)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
};

export const getPeopleNearbyCount = async (
  latitude: number,
  longitude: number,
  radiusKm: number = 5
): Promise<{ success: boolean; data?: { count: number; active_count: number }; error?: string }> => {
  const result = await callEdgeFunction('get_people_nearby_count', {
    lat: latitude,
    lng: longitude,
    radius_km: radiusKm,
  });

  if (result.success && result.data) {
    return { success: true, data: result.data as { count: number; active_count: number } };
  }
  
  return { success: false, error: result.error || 'Failed to get people count' };
};

// Get all user posts including inactive ones (for history)
export const getMyPostsHistory = async (): Promise<{ success: boolean; data?: Activity[]; error?: string }> => {
  console.log('[getMyPostsHistory] Starting...');
  
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    console.log('[getMyPostsHistory] No user found');
    return { success: false, error: 'Not authenticated' };
  }

  console.log('[getMyPostsHistory] User ID:', user.id);

  // Use edge function to bypass RLS
  const result = await callEdgeFunction('get_my_activities', { user_id: user.id });
  
  if (result.success && result.data) {
    console.log('[getMyPostsHistory] Found posts:', result.data?.length || 0);
    return { success: true, data: result.data as Activity[] };
  }
  
  console.log('[getMyPostsHistory] Error:', result.error);
  return { success: false, error: result.error || 'Failed to fetch posts' };
};

// ============================================
// HEATMAP API
// ============================================

export interface ActivityDensity {
  lat: number;
  lng: number;
  count: number;
}

export const getActivityDensity = async (
  latitude: number,
  longitude: number,
  radiusKm: number = 5
): Promise<{ success: boolean; data?: ActivityDensity[]; error?: string }> => {
  const result = await callEdgeFunction('get_activity_density', {
    lat: latitude,
    lng: longitude,
    radius_km: radiusKm,
  });

  if (result.success && result.data) {
    return { success: true, data: result.data as ActivityDensity[] };
  }
  
  return { success: false, error: result.error || 'Failed to get activity density' };
};

// ============================================
// ACTIVITY MATCHING API
// ============================================

export interface MatchResult {
  matched_count: number;
  nearby_users: number;
}

export const matchActivityUsers = async (
  activityId: string
): Promise<{ success: boolean; data?: MatchResult; error?: string }> => {
  const result = await callEdgeFunction('match_activity_users', {
    activity_id: activityId,
  });

  if (result.success && result.data) {
    return { success: true, data: result.data as MatchResult };
  }
  
  return { success: false, error: result.error || 'Failed to match users' };
};

// ============================================
// MEDIA UPLOAD API
// ============================================

export const uploadActivityMedia = async (
  uri: string,
  type: 'image' | 'video'
): Promise<{ success: boolean; url?: string; error?: string }> => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: 'Not authenticated' };
  }

  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    const arrayBuffer = await new Response(blob).arrayBuffer();
    const fileExt = uri.split('.').pop() || (type === 'video' ? 'mp4' : 'jpg');
    const fileName = `${user.id}-${Date.now()}.${fileExt}`;
    const filePath = `activity-media/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('activities')
      .upload(filePath, arrayBuffer, {
        contentType: type === 'video' ? 'video/mp4' : `image/${fileExt}`,
        upsert: false,
      });

    if (uploadError) {
      return { success: false, error: uploadError.message };
    }

    const { data: { publicUrl } } = supabase.storage
      .from('activities')
      .getPublicUrl(filePath);

    return { success: true, url: publicUrl };
  } catch (error: any) {
    return { success: false, error: error.message || 'Failed to upload media' };
  }
};

// Legacy aliases for backward compatibility
export const getNearbyPosts = getNearbyActivities;
export const getMyPosts = getMyActivities;
export const createPost = createActivity;
export const incrementView = incrementActivityView;
export type Post = Activity;

// ============================================
// PROFILE POSTS
// ============================================

export interface ProfilePost {
  id: string;
  user_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  thumbnail_url?: string;
  caption?: string;
  created_at: string;
}

export const uploadProfileMedia = async (
  uri: string,
  mediaType: 'image' | 'video'
): Promise<{ success: boolean; url?: string; error?: string }> => {
  try {
    console.log('[uploadProfileMedia] Starting upload for:', uri, 'type:', mediaType);
    
    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (!userId) {
      console.error('[uploadProfileMedia] No user ID');
      return { success: false, error: 'Not authenticated' };
    }

    const fileExt = uri.split('.').pop()?.split('?')[0] || 'jpg';
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `${userId}/${fileName}`;

    console.log('[uploadProfileMedia] File path:', filePath);

    // For React Native, we need to use FormData with the URI
    const formData = new FormData();
    
    // @ts-ignore - React Native specific
    const file = {
      uri: uri,
      type: mediaType === 'video' ? 'video/mp4' : 'image/jpeg',
      name: fileName,
    };
    
    // @ts-ignore
    formData.append('file', file);

    // Use Supabase storage upload with ArrayBuffer approach
    const response = await fetch(uri);
    const arrayBuffer = await response.arrayBuffer();
    
    console.log('[uploadProfileMedia] File size:', arrayBuffer.byteLength);

    const { data, error: uploadError } = await supabase.storage
      .from('profile-media')
      .upload(filePath, arrayBuffer, {
        contentType: mediaType === 'video' ? 'video/mp4' : 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      console.error('[uploadProfileMedia] Upload error:', uploadError);
      return { success: false, error: uploadError.message };
    }

    console.log('[uploadProfileMedia] Upload success:', data);

    const { data: { publicUrl } } = supabase.storage
      .from('profile-media')
      .getPublicUrl(filePath);

    console.log('[uploadProfileMedia] Public URL:', publicUrl);

    return { success: true, url: publicUrl };
  } catch (error: any) {
    console.error('[uploadProfileMedia] Exception:', error);
    return { success: false, error: error.message || 'Failed to upload media' };
  }
};

export const createProfilePost = async (
  mediaUrl: string,
  mediaType: 'image' | 'video',
  caption?: string
): Promise<{ success: boolean; data?: ProfilePost; error?: string }> => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const result = await callEdgeFunction('profile_posts_create', {
    user_id: userId,
    media_url: mediaUrl,
    media_type: mediaType,
    caption,
  });

  if (result.success) {
    return { success: true, data: result.data as ProfilePost };
  }
  return { success: false, error: result.error };
};

export const getProfilePosts = async (
  userId?: string
): Promise<{ success: boolean; data?: ProfilePost[]; error?: string }> => {
  const uid = userId || (await supabase.auth.getUser()).data.user?.id;
  if (!uid) {
    return { success: false, error: 'Not authenticated' };
  }

  const result = await callEdgeFunction('profile_posts_get', { user_id: uid });
  if (result.success) {
    return { success: true, data: result.data as ProfilePost[] };
  }
  return { success: false, error: result.error };
};

export const deleteProfilePost = async (
  postId: string
): Promise<{ success: boolean; error?: string }> => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const result = await callEdgeFunction('profile_posts_delete', {
    user_id: userId,
    post_id: postId,
  });
  return { success: result.success, error: result.error };
};

// Get user profile with posts by user ID
export const getUserProfileWithPosts = async (
  targetUserId: string
): Promise<{ success: boolean; data?: { profile: Profile; posts: ProfilePost[]; activitiesCount: number; rank: number }; error?: string }> => {
  try {
    // Use edge function to bypass RLS
    const result = await callEdgeFunction('get_user_profile', { target_user_id: targetUserId });
    
    if (result.success && result.data) {
      return {
        success: true,
        data: {
          profile: result.data.profile,
          posts: result.data.posts || [],
          activitiesCount: result.data.activitiesCount || 0,
          rank: result.data.rank || 1,
        },
      };
    }
    
    return { success: false, error: result.error || 'Failed to fetch profile' };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};
