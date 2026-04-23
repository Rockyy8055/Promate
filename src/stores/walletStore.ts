import { create } from 'zustand';
import { Transaction, Wallet } from '../config/supabase';
import * as api from '../services/api';
import Razorpay from '../utils/razorpayMock';
import { ENV } from '../config/env';

interface WalletState {
  balance: number;
  lockedBalance: number;
  totalEarned: number;
  totalWithdrawn: number;
  wallet: Wallet | null;
  transactions: Transaction[];
  isLoading: boolean;
  error: string | null;
  
  // Actions
  fetchWallet: () => Promise<void>;
  fetchTransactions: (limit?: number) => Promise<void>;
  addMoney: (amount: number) => Promise<{ success: boolean; error?: string }>;
  withdrawMoney: (amount: number, upiId?: string, bankAccount?: string) => Promise<{ success: boolean; error?: string }>;
  clearError: () => void;
}

export const useWalletStore = create<WalletState>((set, get) => ({
  balance: 0,
  lockedBalance: 0,
  totalEarned: 0,
  totalWithdrawn: 0,
  wallet: null,
  transactions: [],
  isLoading: false,
  error: null,

  fetchWallet: async () => {
    try {
      const result = await api.getWallet();
      
      if (result.success && result.data) {
        set({
          wallet: result.data,
          balance: result.data.balance,
          lockedBalance: result.data.locked_balance,
          totalEarned: result.data.total_earned,
          totalWithdrawn: result.data.total_withdrawn,
        });
      }
    } catch (error: any) {
      set({ error: error.message });
    }
  },

  fetchTransactions: async (limit = 50) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.getTransactions(limit);
      
      if (result.success && result.data) {
        set({ transactions: result.data, isLoading: false });
      } else {
        set({ error: result.error, isLoading: false });
      }
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  addMoney: async (amount: number) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Create Razorpay order via Edge Function
      const orderResult = await api.createRazorpayOrder(amount, 'wallet_recharge');
      
      if (!orderResult.success || !orderResult.data) {
        set({ isLoading: false, error: orderResult.error });
        return { success: false, error: orderResult.error };
      }

      const { order_id, key_id, transaction_id } = orderResult.data;

      // 2. Open Razorpay checkout
      const options = {
        description: 'Wallet Recharge',
        image: 'https://promate.app/logo.png',
        currency: 'INR',
        key: key_id || ENV.RAZORPAY_KEY_ID,
        amount: amount * 100, // Razorpay expects paise
        order_id: order_id,
        name: 'Promate Wallet',
        prefill: {
          email: '',
          contact: '',
        },
        theme: { color: '#528FF0' },
      };

      const payment = await Razorpay.open(options);

      // 3. Verify payment via Edge Function
      const verifyResult = await api.verifyRazorpayPayment(
        order_id,
        payment.razorpay_payment_id || '',
        payment.razorpay_signature || '',
        transaction_id
      );

      if (verifyResult.success && verifyResult.data) {
        // Refresh wallet and transactions
        await get().fetchWallet();
        await get().fetchTransactions();
        set({ isLoading: false });
        return { success: true };
      }

      set({ isLoading: false, error: verifyResult.error });
      return { success: false, error: verifyResult.error };
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      return { success: false, error: error.message };
    }
  },

  withdrawMoney: async (amount: number, upiId?: string, bankAccount?: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.walletWithdraw(amount, upiId, bankAccount);

      if (result.success && result.data) {
        // Refresh wallet and transactions
        await get().fetchWallet();
        await get().fetchTransactions();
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

  clearError: () => set({ error: null }),
}));
