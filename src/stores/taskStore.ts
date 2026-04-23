import { create } from 'zustand';
import { Task, TaskStatus } from '../config/supabase';
import { supabase } from '../config/supabase';
import * as api from '../services/api';

interface TaskState {
  tasks: Task[];
  currentTask: Task | null;
  nearbyTasks: Task[];
  priceBreakdown: api.PriceBreakdown | null;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  calculatePrice: (pickupLat: number, pickupLng: number, dropLat: number, dropLng: number) => Promise<boolean>;
  fetchUserTasks: (status?: TaskStatus) => Promise<void>;
  fetchNearbyTasks: (lat: number, lng: number, radius?: number, category?: string) => Promise<void>;
  fetchTaskById: (taskId: string) => Promise<Task | null>;
  createTask: (taskData: Partial<Task>) => Promise<{ success: boolean; task?: Task; error?: string }>;
  acceptTask: (taskId: string) => Promise<{ success: boolean; otp?: string; error?: string }>;
  startTask: (taskId: string) => Promise<boolean>;
  completeTask: (taskId: string, otpCode: string, proofImageUrl?: string) => Promise<{ success: boolean; payout?: number; error?: string }>;
  cancelTask: (taskId: string, reason?: string) => Promise<{ success: boolean; penalty?: number; error?: string }>;
  setCurrentTask: (task: Task | null) => void;
  clearError: () => void;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  currentTask: null,
  nearbyTasks: [],
  priceBreakdown: null,
  isLoading: false,
  error: null,

  calculatePrice: async (pickupLat, pickupLng, dropLat, dropLng) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.calculatePrice(pickupLat, pickupLng, dropLat, dropLng);
      
      if (result.success && result.data) {
        set({ priceBreakdown: result.data, isLoading: false });
        return true;
      }
      
      set({ error: result.error || 'Failed to calculate price', isLoading: false });
      return false;
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return false;
    }
  },

  fetchUserTasks: async (status?: TaskStatus) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.getMyTasks(status);
      
      if (result.success && result.data) {
        set({ tasks: result.data, isLoading: false });
      } else {
        set({ error: result.error, isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchNearbyTasks: async (lat: number, lng: number, radius = 5, category?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.getNearbyTasks(lat, lng, radius, category);
      
      if (result.success && result.data) {
        set({ nearbyTasks: result.data, isLoading: false });
      } else {
        // Fallback to direct query if Edge Function fails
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

  fetchTaskById: async (taskId: string) => {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .single();

      if (error) throw error;

      set({ currentTask: data });
      return data;
    } catch (error: any) {
      set({ error: error.message });
      return null;
    }
  },

  createTask: async (taskData: Partial<Task>) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.createTask({
        title: taskData.title || 'Delivery',
        description: taskData.description,
        category: taskData.category || 'delivery',
        pickup_address: taskData.pickup_address || '',
        pickup_lat: taskData.pickup_lat || 0,
        pickup_lng: taskData.pickup_lng || 0,
        drop_address: taskData.drop_address || '',
        drop_lat: taskData.drop_lat || 0,
        drop_lng: taskData.drop_lng || 0,
        priority: taskData.priority || 0,
      });

      if (result.success && result.data) {
        set((state) => ({
          tasks: [result.data!, ...state.tasks],
          isLoading: false,
        }));
        return { success: true, task: result.data };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  acceptTask: async (taskId: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.acceptTask(taskId);

      if (result.success && result.data) {
        const { task, otp } = result.data;
        set((state) => ({
          currentTask: task,
          nearbyTasks: state.nearbyTasks.filter((t) => t.id !== taskId),
          isLoading: false,
        }));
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
          currentTask: state.currentTask?.id === taskId 
            ? { ...state.currentTask, status: 'in_progress' }
            : state.currentTask,
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'in_progress' as TaskStatus } : t
          ),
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

  completeTask: async (taskId: string, otpCode: string, proofImageUrl?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.completeTask(taskId, otpCode, proofImageUrl);

      if (result.success && result.data) {
        const { task, payout } = result.data;
        set((state) => ({
          currentTask: null,
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'completed' as TaskStatus } : t
          ),
          isLoading: false,
        }));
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

      if (result.success && result.data) {
        const { task, penalty_applied } = result.data;
        set((state) => ({
          currentTask: null,
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'cancelled' as TaskStatus } : t
          ),
          nearbyTasks: state.nearbyTasks.filter((t) => t.id !== taskId),
          isLoading: false,
        }));
        return { success: true, penalty: penalty_applied };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  setCurrentTask: (task) => set({ currentTask: task }),

  clearError: () => set({ error: null }),
}));
