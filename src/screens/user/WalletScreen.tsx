import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, PriceDisplay, Loading, Divider } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useWalletStore } from '../../stores';
import { Transaction } from '../../config/supabase';
import RazorpayCheckout from '../../utils/razorpayMock';
import { ENV } from '../../config/env';

export const WalletScreen: React.FC = () => {
  const { user } = useAuthStore();
  const {
    balance,
    transactions,
    fetchWallet,
    fetchTransactions,
    addMoney,
    isLoading,
  } = useWalletStore();
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [amount, setAmount] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchWallet();
    fetchTransactions();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWallet();
    await fetchTransactions();
    setRefreshing(false);
  };

  const quickAmounts = [100, 200, 500, 1000];

  const handleAddMoney = async (selectedAmount: number) => {
    if (!user?.id) return;

    try {
      const options = {
        description: 'Add money to wallet',
        image: 'https://your-logo-url.com/logo.png',
        currency: 'INR',
        key: ENV.RAZORPAY_KEY_ID,
        amount: selectedAmount * 100, // Razorpay expects amount in paise
        name: 'Promate',
        order_id: '', // Will be generated from backend
        prefill: {
          contact: user.phone,
        },
        theme: { color: COLORS.primary },
      };

      RazorpayCheckout.open(options)
        .then(async (data: any) => {
          // Handle success - addMoney now handles Razorpay internally
          const result = await addMoney(selectedAmount);
          if (result.success) {
            Alert.alert('Success', `₹${selectedAmount} added to your wallet`);
            setShowAddMoney(false);
            setAmount('');
          } else {
            Alert.alert('Error', result.error || 'Failed to add money');
          }
        })
        .catch((error: any) => {
          // Handle failure
          console.log('Razorpay error:', error);
          if (error.code !== 0) {
            Alert.alert('Error', 'Payment cancelled or failed');
          }
        });
    } catch (error) {
      console.error('Payment error:', error);
      Alert.alert('Error', 'Failed to initiate payment');
    }
  };

  const getTransactionIcon = (type: Transaction['type'], source: Transaction['source']) => {
    if (type === 'credit') {
      switch (source) {
        case 'payment':
          return 'add-circle';
        case 'task':
          return 'cash';
        case 'refund':
          return 'refresh-circle';
        default:
          return 'add-circle';
      }
    } else {
      switch (source) {
        case 'task':
          return 'remove-circle';
        default:
          return 'remove-circle';
      }
    }
  };

  const getTransactionColor = (type: Transaction['type']) => {
    return type === 'credit' ? COLORS.success : COLORS.error;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Wallet</Text>
      </View>

      {/* Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <PriceDisplay amount={balance} size="large" color={COLORS.white} />
        <Button
          title="Add Money"
          onPress={() => setShowAddMoney(true)}
          variant="outline"
          size="small"
          style={styles.addMoneyButton}
        />
      </View>

      {/* Transactions */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Recent Transactions</Text>

        {isLoading ? (
          <Loading />
        ) : transactions.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={48} color={COLORS.gray400} />
            <Text style={styles.emptyText}>No transactions yet</Text>
          </Card>
        ) : (
          transactions.map((transaction) => (
            <Card key={transaction.id} style={styles.transactionCard}>
              <View style={styles.transactionContent}>
                <View
                  style={[
                    styles.transactionIcon,
                    { backgroundColor: getTransactionColor(transaction.type) + '20' },
                  ]}
                >
                  <Ionicons
                    name={getTransactionIcon(transaction.type, transaction.source) as any}
                    size={20}
                    color={getTransactionColor(transaction.type)}
                  />
                </View>
                <View style={styles.transactionDetails}>
                  <Text style={styles.transactionSource}>
                    {transaction.source.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                  </Text>
                  <Text style={styles.transactionDate}>
                    {new Date(transaction.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <PriceDisplay
                  amount={transaction.amount}
                  size="small"
                  color={getTransactionColor(transaction.type)}
                />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add Money Modal */}
      <Modal
        visible={showAddMoney}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAddMoney(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Money</Text>
              <TouchableOpacity onPress={() => setShowAddMoney(false)}>
                <Ionicons name="close" size={24} color={COLORS.gray600} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={(text) => setAmount(text.replace(/[^0-9]/g, ''))}
              placeholder="Enter amount"
              keyboardType="number-pad"
              placeholderTextColor={COLORS.gray400}
            />

            <View style={styles.quickAmounts}>
              {quickAmounts.map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[
                    styles.quickAmountButton,
                    amount === amt.toString() && styles.quickAmountButtonActive,
                  ]}
                  onPress={() => setAmount(amt.toString())}
                >
                  <Text
                    style={[
                      styles.quickAmountText,
                      amount === amt.toString() && styles.quickAmountTextActive,
                    ]}
                  >
                    ₹{amt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Button
              title={`Add ₹${amount || '0'}`}
              onPress={() => handleAddMoney(parseInt(amount) || 0)}
              disabled={!amount || parseInt(amount) < 10}
              style={styles.confirmButton}
            />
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
    paddingHorizontal: SIZES.padding,
    paddingVertical: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  balanceCard: {
    margin: SIZES.padding,
    padding: 24,
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  balanceLabel: {
    fontSize: 14,
    color: COLORS.white,
    opacity: 0.8,
    marginBottom: 8,
  },
  addMoneyButton: {
    marginTop: 16,
    borderColor: COLORS.white,
  },
  scrollContent: {
    padding: SIZES.padding,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 12,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.gray500,
    marginTop: 12,
  },
  transactionCard: {
    marginBottom: 8,
  },
  transactionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionSource: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  transactionDate: {
    fontSize: 12,
    color: COLORS.gray400,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  amountInput: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    padding: 16,
    backgroundColor: COLORS.gray50,
    borderRadius: SIZES.radius,
    marginBottom: 16,
    color: COLORS.gray900,
  },
  quickAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 4,
    borderRadius: 8,
    backgroundColor: COLORS.gray100,
    alignItems: 'center',
  },
  quickAmountButtonActive: {
    backgroundColor: COLORS.primary,
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray600,
  },
  quickAmountTextActive: {
    color: COLORS.white,
  },
  confirmButton: {
    marginTop: 8,
  },
});
