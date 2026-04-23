import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  RefreshControl,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useWalletStore } from '../../stores/walletStore';
import { useAuthStore } from '../../stores/authStore';
import { COLORS, SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import RazorpayCheckout from '../../utils/razorpayMock';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface WalletScreenProps {
  navigation: any;
}

export const WalletScreen: React.FC<WalletScreenProps> = ({ navigation }) => {
  const { user } = useAuthStore();
  const { balance, lockedBalance, totalEarned, transactions, fetchWallet, fetchTransactions, addMoney, isLoading } = useWalletStore();
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [amount, setAmount] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchWallet();
    fetchTransactions();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchWallet(), fetchTransactions()]);
    setRefreshing(false);
  };

  const handleAddMoney = async () => {
    const amountNum = parseInt(amount);
    if (!amountNum || amountNum < 10) {
      Alert.alert('Invalid Amount', 'Minimum amount is ₹10');
      return;
    }

    try {
      const options = {
        description: 'Add money to wallet',
        image: '',
        currency: 'INR',
        key: 'rzp_test_xxxxx',
        amount: amountNum * 100,
        name: 'Promate Wallet',
        order_id: '',
        prefill: {
          contact: user?.phone || '',
        },
        theme: { color: COLORS.primary },
      };

      const result = await RazorpayCheckout.open(options);
      await addMoney(amountNum);
      setShowAddMoney(false);
      setAmount('');
      Alert.alert('Success', `₹${amountNum} added to your wallet`);
    } catch (error: any) {
      if (error.code !== 'PAYMENT_CANCELLED') {
        Alert.alert('Error', 'Payment failed. Please try again.');
      }
    }
  };

  const quickAmounts = [100, 200, 500, 1000];

  const formatDate = (date: string) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  const getTransactionIcon = (type: string, source: string) => {
    if (type === 'credit') {
      switch (source) {
        case 'payment': return 'arrow-down-circle';
        case 'task': return 'checkmark-circle';
        case 'refund': return 'refresh-circle';
        default: return 'add-circle';
      }
    } else {
      switch (source) {
        case 'task': return 'checkmark-done';
        default: return 'remove-circle';
      }
    }
  };

  const getTransactionColor = (type: string) => {
    return type === 'credit' ? COLORS.secondary : COLORS.error;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.gray700} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wallet</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <View style={styles.secureBadge}>
              <Ionicons name="shield-checkmark" size={14} color={COLORS.secondary} />
              <Text style={styles.secureText}>Secure</Text>
            </View>
          </View>
          <Text style={styles.balanceAmount}>₹{(balance || 0).toFixed(2)}</Text>
          
          <View style={styles.balanceDetails}>
            <View style={styles.balanceDetailItem}>
              <Text style={styles.balanceDetailLabel}>Locked</Text>
              <Text style={styles.balanceDetailValue}>₹{(lockedBalance || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.balanceDetailDivider} />
            <View style={styles.balanceDetailItem}>
              <Text style={styles.balanceDetailLabel}>Total Earned</Text>
              <Text style={[styles.balanceDetailValue, { color: COLORS.secondary }]}>₹{(totalEarned || 0).toFixed(2)}</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.addMoneyButton} onPress={() => setShowAddMoney(true)}>
            <Ionicons name="add" size={20} color={COLORS.white} />
            <Text style={styles.addMoneyButtonText}>Add Money</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickActionButton}>
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.primary + '15' }]}>
              <Ionicons name="card-outline" size={22} color={COLORS.primary} />
            </View>
            <Text style={styles.quickActionText}>Withdraw</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton}>
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.secondary + '15' }]}>
              <Ionicons name="list-outline" size={22} color={COLORS.secondary} />
            </View>
            <Text style={styles.quickActionText}>History</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton}>
            <View style={[styles.quickActionIcon, { backgroundColor: COLORS.accent + '15' }]}>
              <Ionicons name="gift-outline" size={22} color={COLORS.accent} />
            </View>
            <Text style={styles.quickActionText}>Rewards</Text>
          </TouchableOpacity>
        </View>

        {/* Transactions */}
        <View style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          
          {transactions && transactions.length > 0 ? (
            transactions.slice(0, 10).map((txn: any) => (
              <View key={txn.id} style={styles.transactionItem}>
                <View style={[styles.transactionIcon, { backgroundColor: getTransactionColor(txn.type) + '15' }]}>
                  <Ionicons name={getTransactionIcon(txn.type, txn.source) as any} size={20} color={getTransactionColor(txn.type)} />
                </View>
                <View style={styles.transactionInfo}>
                  <Text style={styles.transactionDescription}>{txn.description || txn.source}</Text>
                  <Text style={styles.transactionDate}>{formatDate(txn.created_at)}</Text>
                </View>
                <Text style={[styles.transactionAmount, { color: getTransactionColor(txn.type) }]}>
                  {txn.type === 'credit' ? '+' : '-'}₹{txn.amount}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={48} color={COLORS.gray300} />
              <Text style={styles.emptyStateText}>No transactions yet</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add Money Modal */}
      <Modal visible={showAddMoney} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Money</Text>
              <TouchableOpacity onPress={() => setShowAddMoney(false)}>
                <Ionicons name="close" size={24} color={COLORS.gray500} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.amountInput}
              placeholder="Enter amount"
              placeholderTextColor={COLORS.gray400}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <View style={styles.quickAmounts}>
              {quickAmounts.map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[styles.quickAmountButton, amount === amt.toString() && styles.quickAmountButtonActive]}
                  onPress={() => setAmount(amt.toString())}
                >
                  <Text style={[styles.quickAmountText, amount === amt.toString() && styles.quickAmountTextActive]}>₹{amt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.payButton, !amount && styles.payButtonDisabled]}
              onPress={handleAddMoney}
              disabled={!amount}
            >
              <Text style={styles.payButtonText}>Add ₹{amount || '0'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  content: {
    flex: 1,
    padding: spacing.screen,
  },
  balanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.xl,
    padding: spacing.xxl,
    marginBottom: spacing.xl,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  balanceLabel: {
    fontSize: fontSize.md,
    color: COLORS.white,
    opacity: 0.8,
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(4),
    borderRadius: borderRadius.lg,
    gap: wp(4),
  },
  secureText: {
    fontSize: fontSize.xs,
    color: COLORS.white,
  },
  balanceAmount: {
    fontSize: fontSize.hero,
    fontWeight: '700',
    color: COLORS.white,
    marginBottom: spacing.xl,
  },
  balanceDetails: {
    flexDirection: 'row',
    backgroundColor: COLORS.white + '15',
    borderRadius: borderRadius.lg,
    padding: spacing.screen,
    marginBottom: spacing.xl,
  },
  balanceDetailItem: {
    flex: 1,
    alignItems: 'center',
  },
  balanceDetailLabel: {
    fontSize: fontSize.xs,
    color: COLORS.white,
    opacity: 0.7,
    marginBottom: hp(4),
  },
  balanceDetailValue: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.white,
  },
  balanceDetailDivider: {
    width: wp(1),
    backgroundColor: COLORS.white + '30',
  },
  addMoneyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    gap: spacing.sm,
  },
  addMoneyButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.primary,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.xl,
    padding: spacing.screen,
    marginBottom: spacing.xl,
    ...SHADOWS.light,
  },
  quickActionButton: {
    alignItems: 'center',
  },
  quickActionIcon: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  quickActionText: {
    fontSize: fontSize.xs,
    color: COLORS.gray600,
  },
  transactionsSection: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: spacing.sm,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    ...SHADOWS.light,
  },
  transactionIcon: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: fontSize.md,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  transactionDate: {
    fontSize: fontSize.xs,
    color: COLORS.gray500,
    marginTop: hp(2),
  },
  transactionAmount: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: hp(40),
  },
  emptyStateText: {
    fontSize: fontSize.md,
    color: COLORS.gray500,
    marginTop: spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: wp(24),
    borderTopRightRadius: wp(24),
    padding: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  modalTitle: {
    fontSize: fontSize.h4,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  amountInput: {
    backgroundColor: COLORS.gray100,
    borderRadius: borderRadius.lg,
    padding: spacing.screen,
    fontSize: fontSize.h2,
    fontWeight: '600',
    color: COLORS.gray900,
    textAlign: 'center',
    marginBottom: spacing.screen,
  },
  quickAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
  },
  quickAmountButton: {
    flex: 1,
    backgroundColor: COLORS.gray100,
    borderRadius: borderRadius.md,
    paddingVertical: hp(12),
    marginHorizontal: wp(4),
    alignItems: 'center',
  },
  quickAmountButtonActive: {
    backgroundColor: COLORS.primary + '15',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  quickAmountText: {
    fontSize: fontSize.md,
    fontWeight: '500',
    color: COLORS.gray600,
  },
  quickAmountTextActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  payButton: {
    backgroundColor: COLORS.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: hp(16),
    alignItems: 'center',
  },
  payButtonDisabled: {
    backgroundColor: COLORS.gray300,
  },
  payButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.white,
  },
});
