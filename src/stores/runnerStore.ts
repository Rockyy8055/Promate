import { create } from 'zustand';
import { Task, TaskStatus } from '../config/supabase';
import { supabase } from '../config/supabase';
import * as api from '../services/api';
import * as Location from 'expo-location';

interface RunnerState {
  isOnline: boolean;
  currentLocation: { latitude: number; longitude: number } | null;
  activeTask: Task | null;
  earnings: number;
  completedToday: number;
  nearbyTasks: Task[];
  isLoading: boolean;
  error: string | null;
  
  // Actions
  setOnline: (isOnline: boolean) => Promise<boolean>;
  updateLocation: (lat: number, lng: number) => void;
  fetchNearbyTasks: (lat: number, lng: number, radius?: number, category?: string) => Promise<void>;
  acceptTask: (taskId: string) => Promise<{ success: boolean; otp?: string; error?: string }>;
  startTask: (taskId: string) => Promise<boolean>;
  completeTask: (taskId: string, proofUrl: string, otp: string) => Promise<{ success: boolean; payout?: number; error?: string }>;
  cancelTask: (taskId: string, reason?: string) => Promise<{ success: boolean; error?: string }>;
  fetchEarnings: () => Promise<void>;
  clearError: () => void;
}

export const useRunnerStore = create<RunnerState>((set, get) => ({
  isOnline: false,
  currentLocation: null,
  activeTask: null,
  earnings: 0,
  completedToday: 0,
  nearbyTasks: [],
  isLoading: false,
  error: null,

  setOnline: async (isOnline: boolean) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      // Update online status in database
      const { error } = await supabase
        .from('users')
        .update({ last_active_at: new Date().toISOString() })
        .eq('id', user.id);

      if (error) throw error;

      // Update location if going online
      if (isOnline && get().currentLocation) {
        const { latitude, longitude } = get().currentLocation!;
        await api.updateRunnerLocation(latitude, longitude, true);
      }

      set({ isOnline });
      return true;
    } catch (error: any) {
      set({ error: error.message });
      return false;
    }
  },

  updateLocation: (lat, lng) => {
    set({ currentLocation: { latitude: lat, longitude: lng } });
    
    // Also update in background if online
    if (get().isOnline) {
      api.updateRunnerLocation(lat, lng, true).catch(console.error);
    }
  },

  fetchNearbyTasks: async (lat: number, lng: number, radius = 5, category?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.getNearbyTasks(lat, lng, radius, category);
      
      if (result.success && result.data) {
        set({ nearbyTasks: result.data, isLoading: false });
      } else {
        // Fallback to direct query
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('status', 'posted')
          .order('created_at', { ascending: false })
          .limit(20);

        if (error) throw error;
        set({ nearbyTasks: data || [], isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  acceptTask: async (taskId: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.acceptTask(taskId);

      if (result.success && result.data) {
        const { task, otp } = result.data;
        set({
          activeTask: task,
          nearbyTasks: get().nearbyTasks.filter((t) => t.id !== taskId),
          isLoading: false,
        });
        return { success: true, otp };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  startTask: async (taskId: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.startTask(taskId);

      if (result.success && result.data) {
        set((state) => ({
          activeTask: state.activeTask?.id === taskId
            ? { ...state.activeTask, status: 'in_progress' as TaskStatus }
            : state.activeTask,
          isLoading: false,
        }));
        return true;
      }

      set({ isLoading: false, error: result.error });
      return false;
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return false;
    }
  },

  completeTask: async (taskId: string, proofUrl: string, otp: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.completeTask(taskId, otp, proofUrl);

      if (result.success && result.data) {
        const { payout } = result.data;
        set({
          activeTask: null,
          completedToday: get().completedToday + 1,
          earnings: get().earnings + (payout || 0),
          isLoading: false,
        });
        return { success: true, payout };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  cancelTask: async (taskId: string, reason?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.cancelTask(taskId, reason);

      if (result.success) {
        set({ activeTask: null, isLoading: false });
        return { success: true };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  fetchEarnings: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from('tasks')
        .select('runner_payout')
        .eq('runner_id', user.id)
        .eq('status', 'completed')
        .gte('completed_at', today.toISOString());

      if (error) throw error;

      const earnings = (data || []).reduce((sum, t) => sum + (t.runner_payout || 0), 0);

      set({
        earnings,
        completedToday: data?.length || 0,
      });
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  clearError: () => set({ error: null }),
}));
