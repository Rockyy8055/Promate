import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card, PriceDisplay, Loading, EmptyState } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAdminStore } from '../../stores';
import { Task } from '../../config/supabase';

type TaskFilter = 'all' | 'posted' | 'in_progress' | 'completed' | 'cancelled';

export const TaskManagementScreen: React.FC = () => {
  const { tasks, fetchTasks, cancelTask, isLoading } = useAdminStore();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadTasks();
  }, [filter]);

  const loadTasks = async () => {
    await fetchTasks(filter);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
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

  const handleCancelTask = async (task: Task) => {
    Alert.alert(
      'Cancel Task',
      'Are you sure you want to cancel this task? This action cannot be undone.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            const result = await cancelTask(task.id);
            if (!result.success) {
              Alert.alert('Error', result.error || 'Failed to cancel task');
            } else {
              Alert.alert('Success', 'Task has been cancelled');
            }
          },
        },
      ]
    );
  };

  const renderTask = ({ item }: { item: Task }) => (
    <Card style={styles.taskCard}>
      <View style={styles.taskHeader}>
        <Badge
          text={item.status.replace('_', ' ').toUpperCase()}
          variant={getStatusColor(item.status) as any}
        />
        <PriceDisplay amount={item.total_price} size="medium" />
      </View>

      <View style={styles.locationsContainer}>
        <View style={styles.locationRow}>
          <Ionicons name="location" size={16} color={COLORS.secondary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.pickup_address}
          </Text>
        </View>
        <View style={styles.locationRow}>
          <Ionicons name="flag" size={16} color={COLORS.error} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.drop_address}
          </Text>
        </View>
      </View>

      <View style={styles.taskDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="navigate" size={14} color={COLORS.gray500} />
          <Text style={styles.detailText}>{item.distance_km?.toFixed(1) || '-'} km</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="calendar" size={14} color={COLORS.gray500} />
          <Text style={styles.detailText}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="pricetag" size={14} color={COLORS.gray500} />
          <Text style={styles.detailText}>
            {item.priority === 1 ? 'Priority' : item.priority === 2 ? 'Recommended' : 'Budget'}
          </Text>
        </View>
      </View>

      <View style={styles.userRow}>
        <View style={styles.userInfo}>
          <Ionicons name="person" size={16} color={COLORS.gray500} />
          <Text style={styles.userLabel}>User:</Text>
          <Text style={styles.userName}>{item.user_name || 'Unknown'}</Text>
        </View>
        {item.runner_name && (
          <View style={styles.userInfo}>
            <Ionicons name="car" size={16} color={COLORS.gray500} />
            <Text style={styles.userLabel}>Runner:</Text>
            <Text style={styles.userName}>{item.runner_name}</Text>
          </View>
        )}
      </View>

      {item.description && (
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
      )}

      {(item.status === 'posted' || item.status === 'accepted') && (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => handleCancelTask(item)}
        >
          <Ionicons name="close-circle" size={16} color={COLORS.error} />
          <Text style={styles.cancelButtonText}>Cancel Task</Text>
        </TouchableOpacity>
      )}
    </Card>
  );

  if (isLoading && !tasks.length) {
    return <Loading />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Tasks</Text>
        <Text style={styles.count}>{tasks.length}</Text>
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        {(['all', 'posted', 'in_progress', 'completed', 'cancelled'] as TaskFilter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[styles.filterText, filter === f && styles.filterTextActive]}
            >
              {f.replace('_', ' ').charAt(0).toUpperCase() + f.replace('_', ' ').slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Task List */}
      <FlatList
        data={tasks}
        renderItem={renderTask}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <EmptyState
            icon={<Ionicons name="cube-outline" size={64} color={COLORS.gray300} />}
            title="No tasks found"
            message="Tasks matching your filter will appear here"
          />
        }
        showsVerticalScrollIndicator={false}
      />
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
  count: {
    fontSize: 16,
    color: COLORS.gray500,
  },
  filters: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.padding,
    marginBottom: 16,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    color: COLORS.gray600,
  },
  filterTextActive: {
    color: COLORS.white,
    fontWeight: '600',
  },
  listContent: {
    padding: SIZES.padding,
    paddingBottom: 100,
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
  locationsContainer: {
    marginBottom: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  locationText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.gray700,
    marginLeft: 8,
  },
  taskDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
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
  userRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
    paddingTop: 12,
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginLeft: 4,
  },
  userName: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray700,
    marginLeft: 4,
  },
  description: {
    fontSize: 12,
    color: COLORS.gray500,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    backgroundColor: COLORS.error + '10',
    borderRadius: SIZES.radius,
  },
  cancelButtonText: {
    fontSize: 13,
    color: COLORS.error,
    marginLeft: 6,
    fontWeight: '500',
  },
});
