import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Card, PriceDisplay } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useTaskStore, useWalletStore } from '../../stores';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { UserStackParamList } from '../../navigation/types';
import { Task } from '../../config/supabase';

type NavigationProp = NativeStackNavigationProp<UserStackParamList, 'Home'>;

type PricingTier = 'budget' | 'recommended' | 'priority';

interface LocationData {
  latitude: number;
  longitude: number;
  address: string;
}

const PRICING = {
  budget: { multiplier: 0.8, label: 'Budget', description: 'Flexible timing' },
  recommended: { multiplier: 1, label: 'Recommended', description: 'Best value' },
  priority: { multiplier: 1.5, label: 'Priority', description: 'Fast delivery' },
};

const BASE_PRICE_PER_KM = 15;

export const CreateTaskScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuthStore();
  const { createTask, isLoading } = useTaskStore();
  const { balance } = useWalletStore();

  const [pickup, setPickup] = useState<LocationData | null>(null);
  const [drop, setDrop] = useState<LocationData | null>(null);
  const [description, setDescription] = useState('');
  const [pricingTier, setPricingTier] = useState<PricingTier>('recommended');
  const [distance, setDistance] = useState(0);

  // Navigate to LocationPickerScreen for location selection
  const openLocationPicker = (type: 'pickup' | 'drop') => {
    navigation.navigate('LocationPicker' as any, {
      mode: type,
      onLocationSelect: (location: { latitude: number; longitude: number; address: string }) => {
        const locationData: LocationData = {
          latitude: location.latitude,
          longitude: location.longitude,
          address: location.address,
        };
        if (type === 'pickup') {
          setPickup(locationData);
        } else {
          setDrop(locationData);
        }
      },
    });
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  useEffect(() => {
    if (pickup && drop) {
      const dist = calculateDistance(
        pickup.latitude,
        pickup.longitude,
        drop.latitude,
        drop.longitude
      );
      setDistance(Math.round(dist * 10) / 10);
    }
  }, [pickup, drop]);

  const calculatePrice = () => {
    const basePrice = distance * BASE_PRICE_PER_KM;
    const finalPrice = basePrice * PRICING[pricingTier].multiplier;
    return Math.round(Math.max(finalPrice, 30)); // Minimum 30
  };

  const handleCreateTask = async () => {
    if (!user?.id) {
      Alert.alert('Error', 'Please login to create a task');
      return;
    }

    if (!pickup || !drop) {
      Alert.alert('Error', 'Please select pickup and drop locations');
      return;
    }

    if (!description.trim()) {
      Alert.alert('Error', 'Please enter a description');
      return;
    }

    const totalPrice = calculatePrice();
    const platformFee = Math.round(totalPrice * 0.15); // 15% platform fee
    const runnerPayout = totalPrice - platformFee;

    // Map pricing tier to priority number
    const priorityMap = { budget: 3, recommended: 2, priority: 1 };

    const taskData: Partial<Task> = {
      title: description.trim().substring(0, 50),
      description: description.trim(),
      pickup_address: pickup.address,
      pickup_lat: pickup.latitude,
      pickup_lng: pickup.longitude,
      drop_address: drop.address,
      drop_lat: drop.latitude,
      drop_lng: drop.longitude,
      distance_km: distance,
      total_price: totalPrice,
      platform_fee: platformFee,
      runner_payout: runnerPayout,
      priority: priorityMap[pricingTier],
      category: 'delivery',
    };

    const result = await createTask(taskData);

    if (result.success && result.task) {
      navigation.navigate('Payment' as any, { task: result.task });
    } else {
      Alert.alert('Error', result.error || 'Failed to create task');
    }
  };

  const pricingOptions: { key: PricingTier; label: string; description: string }[] = [
    { key: 'budget', ...PRICING.budget },
    { key: 'recommended', ...PRICING.recommended },
    { key: 'priority', ...PRICING.priority },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title}>Create New Task</Text>

            {/* Pickup Location */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Pickup Location</Text>
              <TouchableOpacity
                style={styles.locationButton}
                onPress={() => openLocationPicker('pickup')}
              >
                <Ionicons name="location" size={24} color={COLORS.secondary} />
                <View style={styles.locationText}>
                  <Text style={styles.locationLabel}>Pickup</Text>
                  <Text style={styles.locationValue} numberOfLines={1}>
                    {pickup?.address || 'Tap to select pickup location'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
              </TouchableOpacity>
            </View>

            {/* Drop Location */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Drop Location</Text>
              <TouchableOpacity
                style={styles.locationButton}
                onPress={() => openLocationPicker('drop')}
              >
                <Ionicons name="flag" size={24} color={COLORS.error} />
                <View style={styles.locationText}>
                  <Text style={styles.locationLabel}>Drop</Text>
                  <Text style={styles.locationValue} numberOfLines={1}>
                    {drop?.address || 'Tap to select drop location'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
              </TouchableOpacity>
            </View>

            {/* Distance */}
            {distance > 0 && (
              <View style={styles.distanceContainer}>
                <Ionicons name="navigate" size={20} color={COLORS.primary} />
                <Text style={styles.distanceText}>{distance} km</Text>
              </View>
            )}

            {/* Description */}
            <View style={styles.section}>
              <Input
                label="Description"
                placeholder="What needs to be done?"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                style={styles.descriptionInput}
                containerStyle={styles.descriptionContainer}
              />
            </View>

            {/* Pricing Options */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Pricing Option</Text>
              <View style={styles.pricingContainer}>
                {pricingOptions.map((option) => (
                  <TouchableOpacity
                    key={option.key}
                    style={[
                      styles.pricingOption,
                      pricingTier === option.key && styles.pricingOptionSelected,
                    ]}
                    onPress={() => setPricingTier(option.key)}
                  >
                    <Text
                      style={[
                        styles.pricingLabel,
                        pricingTier === option.key && styles.pricingLabelSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text style={styles.pricingDescription}>{option.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Price Summary */}
            {distance > 0 && (
              <Card style={styles.priceCard}>
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Distance</Text>
                  <Text style={styles.priceValue}>{distance} km</Text>
                </View>
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Pricing Tier</Text>
                  <Text style={styles.priceValue}>{PRICING[pricingTier].label}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.priceRow}>
                  <Text style={styles.totalLabel}>Total Price</Text>
                  <PriceDisplay amount={calculatePrice()} size="large" />
                </View>
              </Card>
            )}

            {/* Wallet Balance */}
            <View style={styles.walletInfo}>
              <Ionicons name="wallet-outline" size={20} color={COLORS.gray500} />
              <Text style={styles.walletText}>
                Wallet Balance: ₹{balance.toFixed(2)}
              </Text>
            </View>

            {/* Create Button */}
            <Button
              title="Continue to Payment"
              onPress={handleCreateTask}
              loading={isLoading}
              disabled={!pickup || !drop || !description.trim()}
              style={styles.createButton}
            />
          </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: SIZES.padding,
    paddingBottom: 100,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginBottom: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
    marginBottom: 8,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: 16,
    ...SHADOWS.light,
  },
  locationText: {
    flex: 1,
    marginLeft: 12,
  },
  locationLabel: {
    fontSize: 12,
    color: COLORS.gray500,
  },
  locationValue: {
    fontSize: 14,
    color: COLORS.gray900,
    marginTop: 2,
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '10',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignSelf: 'center',
    marginBottom: 20,
  },
  distanceText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: 8,
  },
  descriptionContainer: {
    marginBottom: 0,
  },
  descriptionInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  pricingContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  pricingOption: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: 12,
    borderWidth: 2,
    borderColor: COLORS.gray200,
    alignItems: 'center',
  },
  pricingOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  pricingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  pricingLabelSelected: {
    color: COLORS.primary,
  },
  pricingDescription: {
    fontSize: 11,
    color: COLORS.gray500,
    marginTop: 4,
  },
  priceCard: {
    marginTop: 8,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 14,
    color: COLORS.gray600,
  },
  priceValue: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: 8,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  walletInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  walletText: {
    fontSize: 14,
    color: COLORS.gray500,
    marginLeft: 8,
  },
  createButton: {
    marginTop: 8,
  },
});
