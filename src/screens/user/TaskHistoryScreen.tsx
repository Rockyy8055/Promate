import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Badge, PriceDisplay, Loading, EmptyState } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useTaskStore } from '../../stores';
import { Task } from '../../config/supabase';

export const TaskHistoryScreen: React.FC = () => {
  const { user } = useAuthStore();
  const { tasks, fetchUserTasks, isLoading } = useTaskStore();
  const [filter, setFilter] = useState<'all' | 'completed' | 'pending'>('all');

  useEffect(() => {
    fetchUserTasks();
  }, []);

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return task.status === 'completed';
    if (filter === 'pending') return task.status === 'posted' || task.status === 'accepted' || task.status === 'in_progress';
    return true;
  });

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

  const filters = [
    { key: 'all' as const, label: 'All' },
    { key: 'pending' as const, label: 'Active' },
    { key: 'completed' as const, label: 'Completed' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Task History</Text>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {filters.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterTab, filter === f.key && styles.filterTabActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text
              style={[
                styles.filterText,
                filter === f.key && styles.filterTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Task List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <Loading />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="document-text-outline" size={64} color={COLORS.gray300} />}
            title="No tasks found"
            message={filter === 'all' ? 'You haven\'t created any tasks yet' : `No ${filter} tasks`}
          />
        ) : (
          filteredTasks.map((task) => (
            <Card key={task.id} style={styles.taskCard}>
              <View style={styles.taskHeader}>
                <Badge
                  text={task.status.replace('_', ' ').toUpperCase()}
                  variant={getStatusColor(task.status) as any}
                />
                <PriceDisplay amount={task.total_price} size="small" />
              </View>

              <View style={styles.taskLocations}>
                <View style={styles.locationRow}>
                  <View style={styles.locationDot}>
                    <View style={styles.pickupDot} />
                  </View>
                  <Text style={styles.locationText} numberOfLines={2}>
                    {task.pickup_address}
                  </Text>
                </View>
                <View style={styles.locationConnector} />
                <View style={styles.locationRow}>
                  <View style={styles.locationDot}>
                    <View style={styles.dropDot} />
                  </View>
                  <Text style={styles.locationText} numberOfLines={2}>
                    {task.drop_address}
                  </Text>
                </View>
              </View>

              {task.description && (
                <Text style={styles.description} numberOfLines={2}>
                  {task.description}
                </Text>
              )}

              <View style={styles.taskFooter}>
                <Text style={styles.taskDate}>
                  {new Date(task.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </Text>
                {task.priority !== undefined && task.priority > 0 && (
                  <Badge
                    text={task.priority === 1 ? 'PRIORITY' : task.priority === 2 ? 'RECOMMENDED' : 'BUDGET'}
                    variant="default"
                    style={styles.tierBadge}
                  />
                )}
              </View>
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
    paddingHorizontal: SIZES.padding,
    paddingVertical: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.padding,
    marginBottom: 16,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: COLORS.gray100,
  },
  filterTabActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 14,
    color: COLORS.gray600,
    fontWeight: '500',
  },
  filterTextActive: {
    color: COLORS.white,
  },
  scrollContent: {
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
  taskLocations: {
    marginBottom: 8,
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
    marginTop: 2,
  },
  pickupDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.secondary,
  },
  dropDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.error,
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
    marginLeft: 9,
    marginVertical: 2,
  },
  description: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 8,
    fontStyle: 'italic',
  },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
  },
  taskDate: {
    fontSize: 12,
    color: COLORS.gray400,
  },
  tierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
