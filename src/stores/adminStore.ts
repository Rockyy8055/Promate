import { create } from 'zustand';
import { supabase, User, Task } from '../config/supabase';
import * as api from '../services/api';

interface AdminStats {
  revenue: {
    today: number;
    week: number;
    month: number;
  };
  tasks: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
    avgValue: number;
    completionRate: number;
  };
  users: {
    total: number;
    runners: number;
    activeRunners: number;
  };
  commission: {
    total: number;
    today: number;
  };
}

interface AdminState {
  stats: AdminStats | null;
  users: any[];
  tasks: any[];
  isLoading: boolean;
  error: string | null;
  
  fetchStats: () => Promise<void>;
  fetchUsers: (filter?: 'all' | 'user' | 'runner' | 'admin', page?: number, limit?: number) => Promise<void>;
  fetchTasks: (status?: string, page?: number, limit?: number) => Promise<void>;
  blockUser: (userId: string, block: boolean, reason?: string) => Promise<{ success: boolean; error?: string }>;
  walletAdjust: (userId: string, amount: number, type: 'credit' | 'debit', reason: string) => Promise<{ success: boolean; error?: string }>;
  cancelTask: (taskId: string, reason?: string) => Promise<{ success: boolean; error?: string }>;
  clearError: () => void;
}

export const useAdminStore = create<AdminState>((set, get) => ({
  stats: null,
  users: [],
  tasks: [],
  isLoading: false,
  error: null,

  fetchStats: async () => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.adminGetDashboard();
      
      if (result.success && result.data) {
        set({ stats: result.data, isLoading: false });
      } else {
        // Fallback: calculate stats manually
        const [tasksRes, usersRes] = await Promise.all([
          supabase.from('tasks').select('total_price, platform_fee, status, created_at'),
          supabase.from('users').select('role, is_blocked'),
        ]);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);

        const tasks = tasksRes.data || [];
        const users = usersRes.data || [];

        const todayTasks = tasks.filter(t => new Date(t.created_at) >= today);
        const weekTasks = tasks.filter(t => new Date(t.created_at) >= weekAgo);
        const completedTasks = tasks.filter(t => t.status === 'completed');

        const stats: AdminStats = {
          revenue: {
            today: todayTasks.reduce((sum, t) => sum + (t.total_price || 0), 0),
            week: weekTasks.reduce((sum, t) => sum + (t.total_price || 0), 0),
            month: 0,
          },
          tasks: {
            total: tasks.length,
            pending: tasks.filter(t => t.status === 'posted').length,
            inProgress: tasks.filter(t => t.status === 'in_progress').length,
            completed: completedTasks.length,
            cancelled: tasks.filter(t => t.status === 'cancelled').length,
            avgValue: tasks.length ? tasks.reduce((sum, t) => sum + (t.total_price || 0), 0) / tasks.length : 0,
            completionRate: tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0,
          },
          users: {
            total: users.length,
            runners: users.filter(u => u.role === 'runner').length,
            activeRunners: users.filter(u => u.role === 'runner' && !u.is_blocked).length,
          },
          commission: {
            total: completedTasks.reduce((sum, t) => sum + (t.platform_fee || t.total_price * 0.2 || 0), 0),
            today: todayTasks.filter(t => t.status === 'completed').reduce((sum, t) => sum + (t.platform_fee || t.total_price * 0.2 || 0), 0),
          },
        };

        set({ stats, isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchUsers: async (filter = 'all', page = 1, limit = 20) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.adminGetUsers({
        page,
        limit,
        role: filter !== 'all' ? filter as any : undefined,
      });

      if (result.success && result.data) {
        set({ users: result.data.users || result.data, isLoading: false });
      } else {
        // Fallback: direct query
        let query = supabase
          .from('users')
          .select(`
            *,
            profiles (name, avatar_url, rating, completed_tasks),
            wallets (balance, total_earned)
          `);

        if (filter !== 'all') {
          query = query.eq('role', filter);
        }

        const { data, error } = await query
          .order('created_at', { ascending: false })
          .range((page - 1) * limit, page * limit - 1);

        if (error) throw error;
        set({ users: data || [], isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchTasks: async (status, page = 1, limit = 20) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.adminGetTasks({
        page,
        limit,
        status,
      });

      if (result.success && result.data) {
        set({ tasks: result.data.tasks || result.data, isLoading: false });
      } else {
        // Fallback: direct query
        let query = supabase
          .from('tasks')
          .select(`
            *,
            user:users!tasks_user_id_fkey(id, phone),
            runner:users!tasks_runner_id_fkey(id, phone)
          `);

        if (status) {
          query = query.eq('status', status);
        }

        const { data, error } = await query
          .order('created_at', { ascending: false })
          .range((page - 1) * limit, page * limit - 1);

        if (error) throw error;
        set({ tasks: data || [], isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  blockUser: async (userId: string, block: boolean, reason?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.adminBlockUser(userId, block, reason);

      if (result.success) {
        // Update local state
        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId ? { ...u, is_blocked: block } : u
          ),
          isLoading: false,
        }));
        return { success: true };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  walletAdjust: async (userId: string, amount: number, type: 'credit' | 'debit', reason: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.adminWalletAdjust(userId, amount, type, reason);

      if (result.success) {
        // Refresh users to get updated wallet
        await get().fetchUsers();
        set({ isLoading: false });
        return { success: true };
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
        // Update local state
        set((state) => ({
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'cancelled' } : t
          ),
          isLoading: false,
        }));
        return { success: true };
      }

      set({ isLoading: false, error: result.error });
      return { success: false, error: result.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  clearError: () => set({ error: null }),
}));
