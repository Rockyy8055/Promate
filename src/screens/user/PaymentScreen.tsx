import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Button, Card, PriceDisplay } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useTaskStore, useWalletStore } from '../../stores';
import RazorpayCheckout from '../../utils/razorpayMock';
import { ENV } from '../../config/env';
import { UserStackParamList } from '../../navigation/types';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as api from '../../services/api';

type PaymentRouteProp = RouteProp<UserStackParamList, 'Payment'>;
type NavigationProp = NativeStackNavigationProp<UserStackParamList, 'Payment'>;

export const PaymentScreen: React.FC = () => {
  const route = useRoute<PaymentRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { task } = route.params;
  const { user } = useAuthStore();
  const { cancelTask } = useTaskStore();
  const { balance, addMoney } = useWalletStore();
  const [isLoading, setIsLoading] = React.useState(false);
  const [paymentMethod, setPaymentMethod] = React.useState<'razorpay' | 'wallet'>('razorpay');

  // Use new schema properties
  const taskPrice = task.total_price || 0;
  const taskDistance = task.distance_km || 0;
  const priorityLabel = task.priority === 1 ? 'Priority' : task.priority === 2 ? 'Recommended' : 'Budget';

  const handleRazorpayPayment = async () => {
    if (!user?.id) return;

    setIsLoading(true);
    try {
      // Create Razorpay order via Edge Function
      const orderResult = await api.createRazorpayOrder(taskPrice, 'task_payment', task.id);
      
      if (!orderResult.success || !orderResult.data) {
        Alert.alert('Error', orderResult.error || 'Failed to create order');
        setIsLoading(false);
        return;
      }

      const { order_id, key_id } = orderResult.data;

      const options = {
        description: `Task payment - ${task.description?.substring(0, 30) || task.title || 'Delivery'}`,
        image: 'https://promate.app/logo.png',
        currency: 'INR',
        key: key_id || ENV.RAZORPAY_KEY_ID,
        amount: taskPrice * 100, // Razorpay expects amount in paise
        order_id: order_id,
        name: 'Promate',
        prefill: {
          contact: user.phone,
        },
        theme: { color: COLORS.primary },
      };

      RazorpayCheckout.open(options)
        .then(async (data: any) => {
          // Verify payment
          const verifyResult = await api.verifyRazorpayPayment(
            order_id,
            data.razorpay_payment_id || '',
            data.razorpay_signature || ''
          );

          if (verifyResult.success) {
            Alert.alert(
              'Payment Successful',
              'Your task has been created and is now posted for a runner.',
              [
                {
                  text: 'Track Task',
                  onPress: () => navigation.navigate('TrackTask' as any, { taskId: task.id }),
                },
              ]
            );
          } else {
            Alert.alert('Payment Verification Failed', verifyResult.error || 'Please contact support');
          }
        })
        .catch((error: any) => {
          console.log('Razorpay error:', error);
          if (error.code !== 0) {
            Alert.alert('Payment Failed', 'Please try again');
          }
        });
    } catch (error) {
      console.error('Payment error:', error);
      Alert.alert('Error', 'Failed to initiate payment');
    } finally {
      setIsLoading(false);
    }
  };

  const handleWalletPayment = async () => {
    if (!user?.id) return;

    if (balance < taskPrice) {
      Alert.alert('Insufficient Balance', 'Please add money to your wallet');
      return;
    }

    setIsLoading(true);
    try {
      // For wallet payment, we need to deduct from wallet
      // This should be handled by the backend when task is created
      // For now, we'll just show success
      Alert.alert(
        'Payment Successful',
        'Your task has been created and is now posted for a runner.',
        [
          {
            text: 'Track Task',
            onPress: () => navigation.navigate('TrackTask' as any, { taskId: task.id }),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to process payment');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePay = () => {
    if (paymentMethod === 'razorpay') {
      handleRazorpayPayment();
    } else {
      handleWalletPayment();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <Text style={styles.title}>Payment</Text>

        {/* Task Summary */}
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Task Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Distance</Text>
            <Text style={styles.summaryValue}>{taskDistance.toFixed(1)} km</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Priority</Text>
            <Text style={styles.summaryValue}>{priorityLabel}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <PriceDisplay amount={taskPrice} size="large" />
          </View>
        </Card>

        {/* Payment Methods */}
        <Text style={styles.sectionTitle}>Payment Method</Text>

        <Card
          style={StyleSheet.flatten([
            styles.paymentMethod,
            paymentMethod === 'razorpay' && styles.paymentMethodSelected,
          ])}
        >
          <TouchableOpacity
            style={styles.paymentMethodContent}
            onPress={() => setPaymentMethod('razorpay')}
          >
            <View style={styles.paymentMethodInfo}>
              <Text style={styles.paymentMethodTitle}>Pay Online</Text>
              <Text style={styles.paymentMethodDescription}>
                Credit/Debit Card, UPI, Net Banking
              </Text>
            </View>
            <View
              style={[
                styles.radioButton,
                paymentMethod === 'razorpay' && styles.radioButtonSelected,
              ]}
            >
              {paymentMethod === 'razorpay' && (
                <View style={styles.radioButtonInner} />
              )}
            </View>
          </TouchableOpacity>
        </Card>

        <Card
          style={StyleSheet.flatten([
            styles.paymentMethod,
            paymentMethod === 'wallet' && styles.paymentMethodSelected,
          ])}
        >
          <TouchableOpacity
            style={styles.paymentMethodContent}
            onPress={() => setPaymentMethod('wallet')}
          >
            <View style={styles.paymentMethodInfo}>
              <Text style={styles.paymentMethodTitle}>Pay from Wallet</Text>
              <Text style={styles.paymentMethodDescription}>
                Balance: ₹{balance.toFixed(2)}
              </Text>
            </View>
            <View
              style={[
                styles.radioButton,
                paymentMethod === 'wallet' && styles.radioButtonSelected,
              ]}
            >
              {paymentMethod === 'wallet' && (
                <View style={styles.radioButtonInner} />
              )}
            </View>
          </TouchableOpacity>
        </Card>

        {paymentMethod === 'wallet' && balance < taskPrice && (
          <Text style={styles.insufficientBalance}>
            Insufficient wallet balance. Please add money or choose another payment method.
          </Text>
        )}

        <Button
          title={`Pay ₹${taskPrice}`}
          onPress={handlePay}
          loading={isLoading}
          disabled={paymentMethod === 'wallet' && balance < taskPrice}
          style={styles.payButton}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    padding: SIZES.padding,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginBottom: 24,
  },
  summaryCard: {
    marginBottom: 24,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.gray600,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: 12,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 12,
  },
  paymentMethod: {
    marginBottom: 12,
    borderWidth: 2,
    borderColor: COLORS.gray200,
  } as ViewStyle,
  paymentMethodSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  } as ViewStyle,
  paymentMethodContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paymentMethodInfo: {
    flex: 1,
  },
  paymentMethodTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  paymentMethodDescription: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.gray300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonSelected: {
    borderColor: COLORS.primary,
  },
  radioButtonInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  insufficientBalance: {
    fontSize: 12,
    color: COLORS.error,
    textAlign: 'center',
    marginBottom: 16,
  },
  payButton: {
    marginTop: 'auto',
    marginBottom: 32,
  },
});
