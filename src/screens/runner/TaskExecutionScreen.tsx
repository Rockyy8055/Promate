import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { Button, Card, Badge, PriceDisplay, Loading } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useRunnerStore, useTaskStore } from '../../stores';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import { RunnerStackParamList } from '../../navigation/types';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

type TaskExecutionRouteProp = RouteProp<RunnerStackParamList, 'TaskExecution'>;
type NavigationProp = NativeStackNavigationProp<RunnerStackParamList, 'TaskExecution'>;

export const TaskExecutionScreen: React.FC = () => {
  const route = useRoute<TaskExecutionRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { taskId } = route.params;
  const { user } = useAuthStore();
  const { startTask, completeTask, cancelTask, activeTask } = useRunnerStore();
  const { fetchTaskById, currentTask, isLoading } = useTaskStore();
  
  const [currentLocation, setCurrentLocation] = useState<Location.LocationObject | null>(null);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    loadTask();
    getCurrentLocation();
  }, [taskId]);

  const loadTask = async () => {
    await fetchTaskById(taskId);
  };

  const getCurrentLocation = async () => {
    const loc = await Location.getCurrentPositionAsync({});
    setCurrentLocation(loc);
  };

  const handleStartTask = async () => {
    if (!user?.id) return;
    
    Alert.alert(
      'Start Task',
      'Are you at the pickup location? This will mark the task as in progress.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start',
          onPress: async () => {
            const result = await startTask(taskId);
            if (!result) {
              Alert.alert('Error', 'Failed to start task');
            }
          },
        },
      ]
    );
  };

  const handleOpenNavigation = (lat: number, lng: number, label: string) => {
    const url = Platform.OS === 'ios'
      ? `maps://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`
      : `google.navigation:q=${lat},${lng}`;
    
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open navigation app');
    });
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera permission is required');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setProofImage(result.assets[0].uri);
    }
  };

  const handleCompleteTask = async () => {
    if (!user?.id) return;
    
    if (!proofImage) {
      Alert.alert('Error', 'Please take a proof image before completing the task');
      return;
    }

    setShowOtpModal(true);
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      Alert.alert('Error', 'Please enter the complete OTP');
      return;
    }

    setIsUploading(true);
    
    // Complete task with OTP and proof image
    const result = await completeTask(taskId, proofImage || '', otpCode);
    
    if (result.success) {
      setShowOtpModal(false);
      Alert.alert(
        'Task Completed!',
        `You earned ₹${result.payout || currentTask?.runner_payout || 0}`,
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } else {
      Alert.alert('Error', result.error || 'Failed to complete task');
    }
    
    setIsUploading(false);
  };

  const handleCancelTask = async () => {
    if (!user?.id) return;

    Alert.alert(
      'Cancel Task',
      'Are you sure you want to cancel this task? This may affect your rating.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            const result = await cancelTask(taskId);
            if (result) {
              navigation.goBack();
            } else {
              Alert.alert('Error', 'Failed to cancel task');
            }
          },
        },
      ]
    );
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
        <Marker
          coordinate={{
            latitude: currentTask.pickup_lat,
            longitude: currentTask.pickup_lng,
          }}
          title="Pickup"
        >
          <View style={styles.marker}>
            <View style={[styles.markerDot, { backgroundColor: COLORS.secondary }]} />
          </View>
        </Marker>
        <Marker
          coordinate={{
            latitude: currentTask.drop_lat,
            longitude: currentTask.drop_lng,
          }}
          title="Drop"
        >
          <View style={styles.marker}>
            <View style={[styles.markerDot, { backgroundColor: COLORS.error }]} />
          </View>
        </Marker>
        {currentLocation && (
          <Marker
            coordinate={{
              latitude: currentLocation.coords.latitude,
              longitude: currentLocation.coords.longitude,
            }}
            title="You"
          >
            <View style={styles.currentMarker} />
          </Marker>
        )}
        <Polyline
          coordinates={[
            { latitude: currentTask.pickup_lat, longitude: currentTask.pickup_lng },
            { latitude: currentTask.drop_lat, longitude: currentTask.drop_lng },
          ]}
          strokeColor={COLORS.primary}
          strokeWidth={3}
        />
      </MapView>

      {/* Task Details */}
      <View style={styles.detailsContainer}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.statusRow}>
            <Badge
              text={currentTask.status.replace('_', ' ').toUpperCase()}
              variant={currentTask.status === 'in_progress' ? 'info' : 'warning'}
            />
            <PriceDisplay amount={currentTask.runner_payout || currentTask.total_price} size="medium" />
          </View>

          <View style={styles.locationsContainer}>
            <View style={styles.locationRow}>
              <Ionicons name="location" size={20} color={COLORS.secondary} />
              <View style={styles.locationContent}>
                <Text style={styles.locationLabel}>Pickup</Text>
                <Text style={styles.locationText}>{currentTask.pickup_address}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleOpenNavigation(currentTask.pickup_lat, currentTask.pickup_lng, 'Pickup')}
              >
                <Ionicons name="navigate" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
            <View style={styles.locationRow}>
              <Ionicons name="flag" size={20} color={COLORS.error} />
              <View style={styles.locationContent}>
                <Text style={styles.locationLabel}>Drop</Text>
                <Text style={styles.locationText}>{currentTask.drop_address}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleOpenNavigation(currentTask.drop_lat, currentTask.drop_lng, 'Drop')}
              >
                <Ionicons name="navigate" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {currentTask.description && (
            <Card style={styles.descriptionCard}>
              <Text style={styles.descriptionLabel}>Description</Text>
              <Text style={styles.descriptionText}>{currentTask.description}</Text>
            </Card>
          )}

          {/* Proof Image Section */}
          {(currentTask.status === 'accepted' || currentTask.status === 'in_progress') && (
            <Card style={styles.proofCard}>
              <Text style={styles.proofLabel}>Delivery Proof</Text>
              <TouchableOpacity
                style={styles.proofImageButton}
                onPress={handlePickImage}
              >
                {proofImage ? (
                  <View style={styles.proofImagePreview}>
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
                    <Text style={styles.proofImageText}>Image captured</Text>
                  </View>
                ) : (
                  <View style={styles.proofImagePlaceholder}>
                    <Ionicons name="camera" size={32} color={COLORS.gray400} />
                    <Text style={styles.proofImagePlaceholderText}>Take a photo</Text>
                  </View>
                )}
              </TouchableOpacity>
            </Card>
          )}

          {/* Action Buttons */}
          <View style={styles.actionsContainer}>
            {currentTask.status === 'accepted' && (
              <>
                <Button
                  title="Start Task"
                  onPress={handleStartTask}
                  style={styles.actionButton}
                />
                <Button
                  title="Cancel Task"
                  onPress={handleCancelTask}
                  variant="outline"
                  style={styles.actionButton}
                />
              </>
            )}
            {currentTask.status === 'in_progress' && (
              <>
                <Button
                  title="Complete Task"
                  onPress={handleCompleteTask}
                  style={styles.actionButton}
                />
                <Button
                  title="Cancel Task"
                  onPress={handleCancelTask}
                  variant="danger"
                  style={styles.actionButton}
                />
              </>
            )}
          </View>
        </ScrollView>
      </View>

      {/* OTP Modal */}
      <Modal
        visible={showOtpModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowOtpModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter OTP</Text>
            <Text style={styles.modalSubtitle}>
              Ask the customer for the 6-digit OTP
            </Text>

            <View style={styles.otpContainer}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  style={styles.otpInput}
                  value={digit}
                  onChangeText={(value) => {
                    const newOtp = [...otp];
                    newOtp[index] = value.replace(/[^0-9]/g, '');
                    setOtp(newOtp);
                  }}
                  keyboardType="number-pad"
                  maxLength={1}
                  selectTextOnFocus
                />
              ))}
            </View>

            <Button
              title="Verify & Complete"
              onPress={handleVerifyOtp}
              loading={isUploading}
              disabled={otp.some((d) => !d)}
              style={styles.verifyButton}
            />
            <Button
              title="Cancel"
              onPress={() => setShowOtpModal(false)}
              variant="outline"
              size="small"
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
  map: {
    height: 250,
  },
  marker: {
    padding: 8,
  },
  markerDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  currentMarker: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  detailsContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24,
    padding: 20,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  locationsContainer: {
    marginBottom: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  locationContent: {
    flex: 1,
    marginLeft: 12,
  },
  locationLabel: {
    fontSize: 12,
    color: COLORS.gray500,
  },
  locationText: {
    fontSize: 14,
    color: COLORS.gray900,
    marginTop: 2,
  },
  descriptionCard: {
    marginBottom: 16,
  },
  descriptionLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 4,
  },
  descriptionText: {
    fontSize: 14,
    color: COLORS.gray700,
    fontStyle: 'italic',
  },
  proofCard: {
    marginBottom: 16,
    alignItems: 'center',
  },
  proofLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
    marginBottom: 12,
  },
  proofImageButton: {
    width: '100%',
  },
  proofImagePlaceholder: {
    height: 100,
    backgroundColor: COLORS.gray100,
    borderRadius: SIZES.radius,
    justifyContent: 'center',
    alignItems: 'center',
  },
  proofImagePlaceholderText: {
    fontSize: 14,
    color: COLORS.gray400,
    marginTop: 8,
  },
  proofImagePreview: {
    height: 100,
    backgroundColor: COLORS.success + '20',
    borderRadius: SIZES.radius,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  proofImageText: {
    fontSize: 14,
    color: COLORS.success,
    marginLeft: 8,
  },
  actionsContainer: {
    gap: 12,
    paddingBottom: 20,
  },
  actionButton: {
    marginBottom: 8,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 24,
    width: '85%',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginBottom: 24,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    width: '100%',
  },
  otpInput: {
    width: 45,
    height: 56,
    borderRadius: SIZES.radius,
    borderWidth: 2,
    borderColor: COLORS.gray200,
    backgroundColor: COLORS.gray50,
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
    color: COLORS.gray900,
  },
  verifyButton: {
    width: '100%',
    marginBottom: 12,
  },
});
