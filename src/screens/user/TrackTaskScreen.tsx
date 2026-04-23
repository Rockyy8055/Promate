import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { Button, Card, Badge, PriceDisplay, Loading } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useTaskStore } from '../../stores';
import { useRoute, RouteProp } from '@react-navigation/native';
import { UserStackParamList } from '../../navigation/types';
import { Task } from '../../config/supabase';

type TrackTaskRouteProp = RouteProp<UserStackParamList, 'TrackTask'>;

export const TrackTaskScreen: React.FC = () => {
  const route = useRoute<TrackTaskRouteProp>();
  const { taskId } = route.params;
  const { user } = useAuthStore();
  const { fetchTaskById, currentTask, isLoading } = useTaskStore();
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);

  useEffect(() => {
    loadTask();
    getCurrentLocation();
    const interval = setInterval(loadTask, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [taskId]);

  const loadTask = async () => {
    await fetchTaskById(taskId);
  };

  const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location);
    }
  };

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'posted':
        return 'warning';
      case 'accepted':
        return 'info';
      case 'in_progress':
        return 'info';
      case 'completed':
        return 'success';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const getStatusMessage = (status: Task['status']) => {
    switch (status) {
      case 'posted':
        return 'Looking for a runner...';
      case 'accepted':
        return 'Runner assigned, waiting for pickup';
      case 'in_progress':
        return 'Your task is on the way!';
      case 'completed':
        return 'Task completed successfully';
      case 'cancelled':
        return 'Task was cancelled';
      default:
        return '';
    }
  };

  if (isLoading && !currentTask) {
    return <Loading />;
  }

  if (!currentTask) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={COLORS.error} />
          <Text style={styles.errorText}>Task not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const initialRegion = {
    latitude: currentTask.pickup_lat,
    longitude: currentTask.pickup_lng,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Map */}
      <MapView
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
      >
        {/* Pickup Marker */}
        <Marker
          coordinate={{
            latitude: currentTask.pickup_lat,
            longitude: currentTask.pickup_lng,
          }}
          title="Pickup"
          identifier="pickup"
        >
          <View style={styles.markerContainer}>
            <View style={[styles.markerDot, { backgroundColor: COLORS.secondary }]} />
          </View>
        </Marker>

        {/* Drop Marker */}
        <Marker
          coordinate={{
            latitude: currentTask.drop_lat,
            longitude: currentTask.drop_lng,
          }}
          title="Drop"
          identifier="drop"
        >
          <View style={styles.markerContainer}>
            <View style={[styles.markerDot, { backgroundColor: COLORS.error }]} />
          </View>
        </Marker>

        {/* Route Line */}
        <Polyline
          coordinates={[
            { latitude: currentTask.pickup_lat, longitude: currentTask.pickup_lng },
            { latitude: currentTask.drop_lat, longitude: currentTask.drop_lng },
          ]}
          strokeColor={COLORS.primary}
          strokeWidth={3}
        />

        {/* Current Location */}
        {currentLocation && (
          <Marker
            coordinate={{
              latitude: currentLocation.coords.latitude,
              longitude: currentLocation.coords.longitude,
            }}
            title="You"
          >
            <View style={styles.currentLocationMarker} />
          </Marker>
        )}
      </MapView>

      {/* Task Details */}
      <View style={styles.detailsContainer}>
        <View style={styles.statusHeader}>
          <Badge
            text={currentTask.status.replace('_', ' ').toUpperCase()}
            variant={getStatusColor(currentTask.status) as any}
          />
          <PriceDisplay amount={currentTask.total_price} size="medium" />
        </View>

        <Text style={styles.statusMessage}>
          {getStatusMessage(currentTask.status)}
        </Text>

        <View style={styles.locationsContainer}>
          <View style={styles.locationRow}>
            <View style={styles.locationDot}>
              <View style={[styles.dot, { backgroundColor: COLORS.secondary }]} />
            </View>
            <Text style={styles.locationText} numberOfLines={2}>
              {currentTask.pickup_address}
            </Text>
          </View>
          <View style={styles.locationConnector} />
          <View style={styles.locationRow}>
            <View style={styles.locationDot}>
              <View style={[styles.dot, { backgroundColor: COLORS.error }]} />
            </View>
            <Text style={styles.locationText} numberOfLines={2}>
              {currentTask.drop_address}
            </Text>
          </View>
        </View>

        {currentTask.description && (
          <Text style={styles.description}>{currentTask.description}</Text>
        )}

        {/* OTP for completed tasks */}
        {(currentTask.status === 'in_progress' || currentTask.status === 'accepted') && (
          <Card style={styles.otpCard}>
            <Text style={styles.otpLabel}>OTP for Runner</Text>
            <Text style={styles.otpValue}>{currentTask.otp_code}</Text>
            <Text style={styles.otpHint}>
              Share this OTP with the runner when they arrive
            </Text>
          </Card>
        )}

        {/* Proof Image */}
        {currentTask.proof_image_url && (
          <Card style={styles.proofCard}>
            <Text style={styles.proofLabel}>Delivery Proof</Text>
            <Text style={styles.proofText}>Image uploaded by runner</Text>
          </Card>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    padding: 8,
  },
  markerDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  currentLocationMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  detailsContainer: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    ...SHADOWS.dark,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusMessage: {
    fontSize: 16,
    color: COLORS.gray600,
    marginBottom: 16,
  },
  locationsContainer: {
    marginBottom: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  locationDot: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.gray700,
    lineHeight: 20,
  },
  locationConnector: {
    width: 2,
    height: 16,
    backgroundColor: COLORS.gray300,
    marginLeft: 11,
    marginVertical: 2,
  },
  description: {
    fontSize: 14,
    color: COLORS.gray500,
    fontStyle: 'italic',
    marginBottom: 16,
  },
  otpCard: {
    alignItems: 'center',
    backgroundColor: COLORS.primary + '10',
  },
  otpLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 4,
  },
  otpValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 8,
  },
  otpHint: {
    fontSize: 12,
    color: COLORS.gray400,
    marginTop: 8,
    textAlign: 'center',
  },
  proofCard: {
    alignItems: 'center',
  },
  proofLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  proofText: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: COLORS.gray600,
    marginTop: 16,
  },
});
