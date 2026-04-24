import { create } from 'zustand';
import { User, Profile, Wallet, UserWithDetails } from '../config/supabase';
import { supabase } from '../config/supabase';

interface AuthState {
  user: UserWithDetails | null;
  profile: Profile | null;
  wallet: Wallet | null;
  session: any;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  initialize: () => Promise<void>;
  signInWithPhone: (phone: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (phone: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  forceLogout: () => void;
  fetchUserData: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  wallet: null,
  session: null,
  isAuthenticated: false,
  isInitialized: false,
  isLoading: false,
  error: null,

  initialize: async () => {
    try {
      // Check if Supabase is available
      if (!supabase) {
        console.error('[AUTH] Supabase client not initialized - cannot proceed');
        set({ isInitialized: true });
        return;
      }
      
      const { data: { session }, error } = await supabase.auth.getSession();
      
      // Handle invalid refresh token error
      if (error) {
        console.log('[AUTH] Session error, clearing:', error.message);
        await supabase.auth.signOut();
        set({ isInitialized: true });
        return;
      }
      
      console.log('[AUTH] Initialize - session exists:', !!session, 'token:', session?.access_token?.substring(0, 20) + '...');
      
      if (session?.user) {
        set({ session });
        await get().fetchUserData();
        set({ isAuthenticated: true, isInitialized: true });
      } else {
        set({ isInitialized: true });
      }

      // Listen for auth changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        console.log('[AUTH] State change:', event, 'session:', !!session);
        if (event === 'SIGNED_IN' && session?.user) {
          set({ session });
          await get().fetchUserData();
          set({ isAuthenticated: true });
        } else if (event === 'SIGNED_OUT') {
          set({
            session: null,
            user: null,
            profile: null,
            wallet: null,
            isAuthenticated: false,
          });
        } else if (event === 'TOKEN_REFRESHED') {
          console.log('[AUTH] Token refreshed');
          set({ session });
        }
      });

      // Note: subscription.unsubscribe() should be called on cleanup
    } catch (error) {
      console.error('Auth initialization error:', error);
      // Clear any stale session on error
      await supabase.auth.signOut();
      set({ isInitialized: true });
    }
  },

  fetchUserData: async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      // Fetch user, profile, and wallet data
      const [userRes, profileRes, walletRes] = await Promise.all([
        supabase.from('users').select('*').eq('id', authUser.id).single(),
        supabase.from('profiles').select('*').eq('user_id', authUser.id).single(),
        supabase.from('wallets').select('*').eq('user_id', authUser.id).single(),
      ]);

      // Combine data
      const userWithDetails: UserWithDetails = {
        ...(userRes.data || {}),
        name: profileRes.data?.name,
        avatar_url: profileRes.data?.avatar_url,
        rating: profileRes.data?.rating,
        completed_tasks: profileRes.data?.completed_tasks,
        balance: walletRes.data?.balance,
        locked_balance: walletRes.data?.locked_balance,
        total_earned: walletRes.data?.total_earned,
      };

      set({
        user: userWithDetails,
        profile: profileRes.data,
        wallet: walletRes.data,
      });
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  },

  signInWithPhone: async (phone: string) => {
    set({ isLoading: true, error: null });
    try {
      console.log('[AUTH] Sending OTP via Twilio to:', phone);
      
      // Use Supabase phone auth with Twilio
      const { error } = await supabase.auth.signInWithOtp({
        phone,
        options: {
          channel: 'sms',
        },
      });

      if (error) {
        console.error('[AUTH] Twilio error:', error);
        set({ isLoading: false, error: error.message });
        return { success: false, error: error.message };
      }

      console.log('[AUTH] OTP sent successfully via Twilio');
      set({ isLoading: false });
      return { success: true };
    } catch (error: any) {
      console.error('[AUTH] OTP exception:', error);
      set({ isLoading: false, error: error.message });
      return { success: false, error: error.message };
    }
  },

  verifyOtp: async (phone: string, otp: string) => {
    set({ isLoading: true, error: null });
    try {
      console.log('[AUTH] Verifying OTP via Twilio for:', phone);
      
      // Use Supabase phone auth verification with Twilio
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token: otp,
        type: 'sms',
      });

      if (error) {
        set({ isLoading: false, error: error.message });
        return { success: false, error: error.message };
      }

      if (data.user) {
        console.log('[AUTH] OTP verified, session:', data.session?.access_token?.substring(0, 20) + '...');
        set({ session: data.session });
        // The auth trigger will create user/profile/wallet records
        // Fetch the data after a short delay to ensure trigger completes
        setTimeout(async () => {
          await get().fetchUserData();
          set({ isAuthenticated: true, isLoading: false });
        }, 500);
      }

      return { success: true };
    } catch (error: any) {
      set({ isLoading: false, error: error.message });
      return { success: false, error: error.message };
    }
  },

  signOut: async () => {
    set({ isLoading: true });
    await supabase.auth.signOut();
    set({
      user: null,
      profile: null,
      wallet: null,
      session: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  forceLogout: () => {
    set({
      user: null,
      profile: null,
      wallet: null,
      session: null,
      isAuthenticated: false,
      isLoading: false,
      error: 'Session expired. Please login again.',
    });
  },

  updateProfile: async (updates: Partial<Profile>) => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return false;

      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('user_id', authUser.id);

      if (error) return false;

      // Update local state
      set((state) => ({
        profile: state.profile ? { ...state.profile, ...updates } : null,
        user: state.user ? { ...state.user, ...updates } : null,
      }));

      return true;
    } catch (error) {
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));
