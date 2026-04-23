import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Button, Card, Badge, PriceDisplay, Loading, EmptyState } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useRunnerStore, useTaskStore } from '../../stores';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RunnerStackParamList } from '../../navigation/types';
import { Task } from '../../config/supabase';

type NavigationProp = NativeStackNavigationProp<RunnerStackParamList, 'TaskList'>;

export const TaskListScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuthStore();
  const { isOnline, currentLocation, acceptTask } = useRunnerStore();
  const { nearbyTasks, fetchNearbyTasks, isLoading } = useTaskStore();
  const [refreshing, setRefreshing] = useState(false);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);

  useEffect(() => {
    loadTasks();
  }, [user?.id, isOnline]);

  const loadTasks = async () => {
    if (user?.id && isOnline) {
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
      await fetchNearbyTasks(loc.coords.latitude, loc.coords.longitude);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
  };

  const handleAcceptTask = async (taskId: string) => {
    Alert.alert(
      'Accept Task',
      'Are you sure you want to accept this task?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          onPress: async () => {
            const result = await acceptTask(taskId);
            if (result.success) {
              navigation.navigate('TaskExecution', { taskId });
            } else {
              Alert.alert('Error', result.error || 'Failed to accept task');
            }
          },
        },
      ]
    );
  };

  const calculateDistance = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ) => {
    const R = 6371;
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

  const getTaskDistance = (task: Task) => {
    if (!location) return 0;
    return calculateDistance(
      location.coords.latitude,
      location.coords.longitude,
      task.pickup_lat,
      task.pickup_lng
    );
  };

  if (!isOnline) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.offlineContainer}>
          <Ionicons name="radio-button-off" size={64} color={COLORS.gray400} />
          <Text style={styles.offlineTitle}>You're Offline</Text>
          <Text style={styles.offlineText}>
            Go online from the Status tab to see available tasks near you
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading && !refreshing) {
    return <Loading />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Available Tasks</Text>
        <View style={styles.onlineIndicator}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>Online</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {nearbyTasks.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="cube-outline" size={64} color={COLORS.gray300} />}
            title="No tasks available"
            message="New tasks will appear here when available in your area"
          />
        ) : (
          nearbyTasks.map((task) => (
            <Card key={task.id} style={styles.taskCard}>
              <View style={styles.taskHeader}>
                <View style={styles.distanceContainer}>
                  <Ionicons name="location" size={16} color={COLORS.primary} />
                  <Text style={styles.distanceText}>
                    {getTaskDistance(task).toFixed(1)} km away
                  </Text>
                </View>
                <PriceDisplay amount={task.runner_payout || task.total_price} size="medium" />
              </View>

              <View style={styles.taskLocations}>
                <View style={styles.locationRow}>
                  <View style={styles.locationDot}>
                    <View style={[styles.dot, { backgroundColor: COLORS.secondary }]} />
                  </View>
                  <Text style={styles.locationText} numberOfLines={2}>
                    {task.pickup_address}
                  </Text>
                </View>
                <View style={styles.locationConnector} />
                <View style={styles.locationRow}>
                  <View style={styles.locationDot}>
                    <View style={[styles.dot, { backgroundColor: COLORS.error }]} />
                  </View>
                  <Text style={styles.locationText} numberOfLines={2}>
                    {task.drop_address}
                  </Text>
                </View>
              </View>

              <View style={styles.taskDetails}>
                <View style={styles.detailRow}>
                  <Ionicons name="navigate" size={16} color={COLORS.gray500} />
                  <Text style={styles.detailText}>{task.distance_km?.toFixed(1) || getTaskDistance(task).toFixed(1)} km trip</Text>
                </View>
                <Badge
                  text={task.priority === 1 ? 'PRIORITY' : task.priority === 2 ? 'RECOMMENDED' : 'STANDARD'}
                  variant="default"
                />
              </View>

              {task.description && (
                <Text style={styles.description} numberOfLines={2}>
                  {task.description}
                </Text>
              )}

              <Button
                title="Accept Task"
                onPress={() => handleAcceptTask(task.id)}
                size="small"
                style={styles.acceptButton}
              />
            </Card>
          ))
        )}
      </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.padding,
    paddingVertical: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  onlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  onlineText: {
    fontSize: 14,
    color: COLORS.success,
    fontWeight: '500',
  },
  scrollContent: {
    padding: SIZES.padding,
    paddingBottom: 100,
  },
  offlineContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  offlineTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.gray700,
    marginTop: 16,
  },
  offlineText: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginTop: 8,
  },
  taskCard: {
    marginBottom: 12,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  distanceText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: 4,
  },
  taskLocations: {
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  locationDot: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.gray700,
    lineHeight: 20,
  },
  locationConnector: {
    width: 2,
    height: 12,
    backgroundColor: COLORS.gray300,
    marginLeft: 9,
    marginVertical: 2,
  },
  taskDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 12,
    color: COLORS.gray500,
    marginLeft: 4,
  },
  description: {
    fontSize: 13,
    color: COLORS.gray500,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  acceptButton: {
    marginTop: 8,
  },
});
