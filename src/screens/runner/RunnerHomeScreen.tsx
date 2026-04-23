import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Button, Card, PriceDisplay } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useRunnerStore } from '../../stores';

export const RunnerHomeScreen: React.FC = () => {
  const { user } = useAuthStore();
  const {
    isOnline,
    earnings,
    completedToday,
    setOnline,
    updateLocation,
    isLoading,
  } = useRunnerStore();

  const [location, setLocation] = useState<Location.LocationObject | null>(null);

  useEffect(() => {
    if (isOnline) {
      startLocationTracking();
    }
    return () => {
      stopLocationTracking();
    };
  }, [isOnline]);

  const startLocationTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Location permission is required to go online');
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});
    setLocation(loc);
    if (user?.id) {
      updateLocation(loc.coords.latitude, loc.coords.longitude);
    }
  };

  const stopLocationTracking = () => {
    // Cleanup location tracking
  };

  const handleToggleOnline = async () => {
    const result = await setOnline(!isOnline);
    if (!result) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        {/* Status Card */}
        <Card style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Text style={styles.statusTitle}>Your Status</Text>
            <View
              style={[
                styles.statusIndicator,
                isOnline ? styles.online : styles.offline,
              ]}
            >
              <Text style={styles.statusText}>
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.toggleButton,
              isOnline ? styles.toggleButtonOnline : styles.toggleButtonOffline,
            ]}
            onPress={handleToggleOnline}
            disabled={isLoading}
          >
            <Ionicons
              name={isOnline ? 'radio-button-on' : 'radio-button-off'}
              size={32}
              color={COLORS.white}
            />
            <Text style={styles.toggleText}>
              {isOnline ? 'Go Offline' : 'Go Online'}
            </Text>
          </TouchableOpacity>

          {isOnline && location && (
            <View style={styles.locationInfo}>
              <Ionicons name="location" size={16} color={COLORS.success} />
              <Text style={styles.locationText}>
                Location tracking active
              </Text>
            </View>
          )}
        </Card>

        {/* Earnings Summary */}
        <View style={styles.earningsContainer}>
          <Card style={styles.earningsCard}>
            <Text style={styles.earningsLabel}>Today's Earnings</Text>
            <PriceDisplay amount={earnings} size="large" color={COLORS.primary} />
          </Card>
          <Card style={styles.earningsCard}>
            <Text style={styles.earningsLabel}>Tasks Completed</Text>
            <Text style={styles.earningsValue}>{completedToday}</Text>
          </Card>
        </View>

        {/* Quick Stats */}
        <Card style={styles.statsCard}>
          <Text style={styles.statsTitle}>This Week</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <PriceDisplay amount={earnings} size="medium" />
              <Text style={styles.statLabel}>Earnings</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{completedToday}</Text>
              <Text style={styles.statLabel}>Tasks</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <View style={styles.ratingContainer}>
                <Ionicons name="star" size={16} color={COLORS.accent} />
                <Text style={styles.statValue}>{user?.rating?.toFixed(1) || '5.0'}</Text>
              </View>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
          </View>
        </Card>

        {/* Info Cards */}
        <View style={styles.infoContainer}>
          <Card style={styles.infoCard}>
            <Ionicons name="information-circle" size={24} color={COLORS.info} />
            <Text style={styles.infoText}>
              Go online to receive nearby task requests. You'll be notified when
              tasks are available in your area.
            </Text>
          </Card>
        </View>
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
  statusCard: {
    marginBottom: 20,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  statusIndicator: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  online: {
    backgroundColor: COLORS.success + '20',
  },
  offline: {
    backgroundColor: COLORS.gray200,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: SIZES.radius,
  },
  toggleButtonOnline: {
    backgroundColor: COLORS.success,
  },
  toggleButtonOffline: {
    backgroundColor: COLORS.gray400,
  },
  toggleText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.white,
    marginLeft: 12,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  locationText: {
    fontSize: 12,
    color: COLORS.success,
    marginLeft: 4,
  },
  earningsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  earningsCard: {
    flex: 1,
    alignItems: 'center',
  },
  earningsLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 8,
  },
  earningsValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  statsCard: {
    marginBottom: 20,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.gray200,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoContainer: {
    marginTop: 'auto',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.gray600,
    marginLeft: 12,
    lineHeight: 20,
  },
});
