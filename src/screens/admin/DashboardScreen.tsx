import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Loading, PriceDisplay } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAdminStore } from '../../stores';

export const DashboardScreen: React.FC = () => {
  const { stats, fetchStats, isLoading } = useAdminStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    await fetchStats();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  if (isLoading && !stats) {
    return <Loading />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Dashboard</Text>

        {/* Revenue Cards */}
        <View style={styles.revenueContainer}>
          <Card style={styles.revenueCard}>
            <Text style={styles.revenueLabel}>Today</Text>
            <PriceDisplay amount={stats?.revenue.today || 0} size="large" color={COLORS.primary} />
          </Card>
          <Card style={styles.revenueCard}>
            <Text style={styles.revenueLabel}>This Week</Text>
            <PriceDisplay amount={stats?.revenue.week || 0} size="medium" color={COLORS.gray700} />
          </Card>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: COLORS.primary + '20' }]}>
              <Ionicons name="cube" size={24} color={COLORS.primary} />
            </View>
            <Text style={styles.statValue}>{stats?.tasks.total || 0}</Text>
            <Text style={styles.statLabel}>Total Tasks</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: COLORS.warning + '20' }]}>
              <Ionicons name="time" size={24} color={COLORS.warning} />
            </View>
            <Text style={styles.statValue}>{stats?.tasks.pending || 0}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: COLORS.info + '20' }]}>
              <Ionicons name="car" size={24} color={COLORS.info} />
            </View>
            <Text style={styles.statValue}>{stats?.tasks.inProgress || 0}</Text>
            <Text style={styles.statLabel}>In Progress</Text>
          </Card>

          <Card style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: COLORS.success + '20' }]}>
              <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
            </View>
            <Text style={styles.statValue}>{stats?.tasks.completed || 0}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </Card>
        </View>

        {/* Users Stats */}
        <Card style={styles.usersCard}>
          <Text style={styles.cardTitle}>Users Overview</Text>
          <View style={styles.usersStats}>
            <View style={styles.userStat}>
              <Ionicons name="person" size={20} color={COLORS.secondary} />
              <Text style={styles.userStatValue}>{stats?.users.total || 0}</Text>
              <Text style={styles.userStatLabel}>Total Users</Text>
            </View>
            <View style={styles.userStatDivider} />
            <View style={styles.userStat}>
              <Ionicons name="car-sport" size={20} color={COLORS.accent} />
              <Text style={styles.userStatValue}>{stats?.users.runners || 0}</Text>
              <Text style={styles.userStatLabel}>Runners</Text>
            </View>
            <View style={styles.userStatDivider} />
            <View style={styles.userStat}>
              <Ionicons name="ellipse" size={20} color={COLORS.success} />
              <Text style={styles.userStatValue}>{stats?.users.activeRunners || 0}</Text>
              <Text style={styles.userStatLabel}>Online Now</Text>
            </View>
          </View>
        </Card>

        {/* Platform Stats */}
        <Card style={styles.platformCard}>
          <Text style={styles.cardTitle}>Platform Metrics</Text>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Commission Rate</Text>
            <Text style={styles.metricValue}>15%</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Total Commission</Text>
            <PriceDisplay amount={stats?.commission.total || 0} size="small" />
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Avg. Task Value</Text>
            <PriceDisplay amount={stats?.tasks.avgValue || 0} size="small" />
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Completion Rate</Text>
            <Text style={styles.metricValue}>{stats?.tasks.completionRate || 0}%</Text>
          </View>
        </Card>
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginBottom: 20,
  },
  revenueContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  revenueCard: {
    flex: 1,
    alignItems: 'center',
  },
  revenueLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    width: '48%',
    alignItems: 'center',
    padding: 16,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  usersCard: {
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 16,
  },
  usersStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userStat: {
    flex: 1,
    alignItems: 'center',
  },
  userStatValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginTop: 8,
  },
  userStatLabel: {
    fontSize: 11,
    color: COLORS.gray500,
    marginTop: 4,
  },
  userStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.gray200,
  },
  platformCard: {
    marginBottom: 20,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricLabel: {
    fontSize: 14,
    color: COLORS.gray600,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
});
