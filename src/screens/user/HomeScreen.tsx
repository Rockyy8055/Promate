import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Badge, PriceDisplay, Loading } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore, useTaskStore, useWalletStore } from '../../stores';
import { UserStackParamList } from '../../navigation/types';
import { Task } from '../../config/supabase';

type NavigationProp = NativeStackNavigationProp<UserStackParamList, 'Home'>;

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuthStore();
  const { tasks, fetchUserTasks, isLoading } = useTaskStore();
  const { balance, fetchWallet } = useWalletStore();
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    fetchUserTasks();
    fetchWallet();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUserTasks();
    await fetchWallet();
    setRefreshing(false);
  };

  const activeTasks = tasks.filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled'
  );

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

  const quickActions = [
    {
      icon: 'add-circle' as const,
      label: 'New Task',
      color: COLORS.primary,
      onPress: () => navigation.navigate('CreateTask' as any),
    },
    {
      icon: 'time' as const,
      label: 'History',
      color: COLORS.secondary,
      onPress: () => navigation.navigate('TaskHistory'),
    },
    {
      icon: 'wallet' as const,
      label: 'Wallet',
      color: COLORS.accent,
      onPress: () => navigation.navigate('Wallet'),
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello,</Text>
            <Text style={styles.name}>{user?.name || 'User'}</Text>
          </View>
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => navigation.navigate('Profile')}
          >
            <Text style={styles.profileInitial}>
              {user?.name?.charAt(0) || 'U'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Wallet Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceContent}>
            <Text style={styles.balanceLabel}>Wallet Balance</Text>
            <PriceDisplay amount={balance} size="large" color={COLORS.white} />
          </View>
          <TouchableOpacity
            style={styles.addMoneyButton}
            onPress={() => navigation.navigate('Wallet')}
          >
            <Ionicons name="add" size={20} color={COLORS.primary} />
            <Text style={styles.addMoneyText}>Add Money</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsContainer}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.actionButton}
              onPress={action.onPress}
              activeOpacity={0.7}
            >
              <View
                style={[styles.actionIcon, { backgroundColor: action.color + '20' }]}
              >
                <Ionicons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Active Tasks */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Tasks</Text>
            {activeTasks.length > 0 && (
              <TouchableOpacity onPress={() => navigation.navigate('TaskHistory')}>
                <Text style={styles.seeAll}>See All</Text>
              </TouchableOpacity>
            )}
          </View>

          {isLoading ? (
            <Loading />
          ) : activeTasks.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={48} color={COLORS.gray400} />
              <Text style={styles.emptyText}>No active tasks</Text>
              <Text style={styles.emptySubtext}>
                Create a new task to get started
              </Text>
            </Card>
          ) : (
            activeTasks.slice(0, 3).map((task) => (
              <Card
                key={task.id}
                style={styles.taskCard}
                onPress={() => navigation.navigate('TrackTask' as any, { taskId: task.id })}
              >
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
                    <Text style={styles.locationText} numberOfLines={1}>
                      {task.pickup_address}
                    </Text>
                  </View>
                  <View style={styles.locationConnector} />
                  <View style={styles.locationRow}>
                    <View style={styles.locationDot}>
                      <View style={styles.dropDot} />
                    </View>
                    <Text style={styles.locationText} numberOfLines={1}>
                      {task.drop_address}
                    </Text>
                  </View>
                </View>
                <Text style={styles.taskTime}>
                  {new Date(task.created_at).toLocaleDateString()}
                </Text>
              </Card>
            ))
          )}
        </View>

        {/* Create Task CTA */}
        {activeTasks.length === 0 && (
          <Button
            title="Create Your First Task"
            onPress={() => navigation.navigate('CreateTask' as any)}
            style={styles.ctaButton}
          />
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
  scrollContent: {
    padding: SIZES.padding,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 16,
    color: COLORS.gray500,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInitial: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.white,
  },
  balanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    ...SHADOWS.medium,
  },
  balanceContent: {},
  balanceLabel: {
    fontSize: 14,
    color: COLORS.white,
    opacity: 0.8,
    marginBottom: 4,
  },
  addMoneyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addMoneyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: 4,
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: 16,
    marginHorizontal: 4,
    ...SHADOWS.light,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray700,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  seeAll: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray600,
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.gray400,
    marginTop: 4,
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
    alignItems: 'center',
  },
  locationDot: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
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
  },
  locationConnector: {
    width: 2,
    height: 16,
    backgroundColor: COLORS.gray300,
    marginLeft: 9,
    marginVertical: 2,
  },
  taskTime: {
    fontSize: 12,
    color: COLORS.gray400,
  },
  ctaButton: {
    marginTop: 16,
  },
});
