import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import { getRunnerDetails, RunnerDetails, TaskInfo } from '../../services/api';

interface MatchScreenProps {
  navigation: any;
  route: any;
}

export const MatchScreen: React.FC<MatchScreenProps> = ({ navigation, route }) => {
  const taskId = route?.params?.taskId;
  const [runner, setRunner] = useState<RunnerDetails | null>(null);
  const [taskInfo, setTaskInfo] = useState<TaskInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRunnerDetails();
  }, [taskId]);

  const fetchRunnerDetails = async () => {
    if (!taskId) {
      setError('No task ID provided');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const result = await getRunnerDetails(taskId);
    
    if (result.success && result.data) {
      setRunner(result.data.runner);
      setTaskInfo(result.data.task_info);
    } else {
      setError(result.error || 'Failed to fetch runner details');
    }
    setIsLoading(false);
  };

  const handleChat = () => {
    if (runner) {
      navigation.navigate('ChatScreen', { runnerId: runner.id, taskId });
    }
  };

  const handleCall = () => {
    // Masked call - show confirmation
    Alert.alert('Masked Call', 'Masked call initiated. Your number will remain private.', [
      { text: 'OK', style: 'default' }
    ]);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Finding your runner...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !runner) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={COLORS.error} />
          <Text style={styles.errorTitle}>No Runner Found</Text>
          <Text style={styles.errorText}>{error || 'Waiting for a runner to accept your task'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchRunnerDetails}>
            <Text style={styles.retryButtonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Success Animation */}
      <View style={styles.successContainer}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-circle" size={64} color={COLORS.secondary} />
        </View>
        <Text style={styles.successTitle}>Mate Found!</Text>
        <Text style={styles.successSubtitle}>Your runner is on the way</Text>
      </View>

      {/* Runner Card */}
      <View style={styles.runnerCard}>
        <View style={styles.runnerHeader}>
          <View style={styles.runnerAvatar}>
            {runner.avatar ? (
              <Image source={{ uri: runner.avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{runner.name.charAt(0)}</Text>
              </View>
            )}
          </View>
          <View style={styles.runnerInfo}>
            <Text style={styles.runnerName}>{runner.name}</Text>
            <View style={styles.ratingContainer}>
              <Ionicons name="star" size={16} color={COLORS.accent} />
              <Text style={styles.ratingText}>{runner.rating}</Text>
              <Text style={styles.tasksText}>• {runner.total_tasks} tasks</Text>
            </View>
          </View>
          <View style={styles.etaBadge}>
            <Ionicons name="time-outline" size={16} color={COLORS.primary} />
            <Text style={styles.etaText}>{runner.eta}</Text>
          </View>
        </View>

        <View style={styles.runnerDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="bicycle-outline" size={20} color={COLORS.gray500} />
            <Text style={styles.detailText}>{runner.vehicle}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="shield-checkmark-outline" size={20} color={COLORS.secondary} />
            <Text style={styles.detailText}>Verified Runner</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.chatButton} onPress={handleChat}>
            <Ionicons name="chatbubble-outline" size={22} color={COLORS.primary} />
            <Text style={styles.chatButtonText}>Chat</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.callButton} onPress={handleCall}>
            <Ionicons name="call-outline" size={22} color={COLORS.white} />
            <Text style={styles.callButtonText}>Call</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Task Info */}
      <View style={styles.taskInfo}>
        <View style={styles.taskRow}>
          <Ionicons name="location-outline" size={20} color={COLORS.secondary} />
          <Text style={styles.taskText}>Pickup in 5 min</Text>
        </View>
        <View style={styles.taskRow}>
          <Ionicons name="navigate-outline" size={20} color={COLORS.primary} />
          <Text style={styles.taskText}>Track on map</Text>
        </View>
      </View>

      {/* Privacy Notice */}
      <View style={styles.privacyNotice}>
        <Ionicons name="lock-closed-outline" size={16} color={COLORS.gray400} />
        <Text style={styles.privacyText}>
          Your phone number is hidden. Calls are masked for privacy.
        </Text>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: spacing.screen,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: fontSize.lg,
    color: COLORS.gray500,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxl,
  },
  errorTitle: {
    fontSize: fontSize.h2,
    fontWeight: '600',
    color: COLORS.gray900,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontSize: fontSize.md,
    color: COLORS.gray500,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  successIcon: {
    marginBottom: spacing.xl,
  },
  successTitle: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: hp(4),
  },
  successSubtitle: {
    fontSize: fontSize.lg,
    color: COLORS.gray500,
  },
  runnerCard: {
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginBottom: spacing.screen,
    ...SHADOWS.medium,
  },
  runnerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  runnerAvatar: {
    marginRight: spacing.sm,
  },
  avatar: {
    width: wp(56),
    height: wp(56),
    borderRadius: wp(28),
  },
  avatarPlaceholder: {
    width: wp(56),
    height: wp(56),
    borderRadius: wp(28),
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: fontSize.h2,
    fontWeight: '600',
    color: COLORS.white,
  },
  runnerInfo: {
    flex: 1,
  },
  runnerName: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: hp(4),
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp(4),
  },
  ratingText: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  tasksText: {
    fontSize: fontSize.md,
    color: COLORS.gray500,
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(6),
    borderRadius: borderRadius.xl,
    gap: wp(4),
  },
  etaText: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: COLORS.primary,
  },
  runnerDetails: {
    flexDirection: 'row',
    gap: spacing.xl,
    marginBottom: spacing.xl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray100,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    fontSize: fontSize.md,
    color: COLORS.gray600,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chatButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '15',
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    gap: spacing.sm,
  },
  chatButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.primary,
  },
  callButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    gap: spacing.sm,
  },
  callButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.white,
  },
  taskInfo: {
    backgroundColor: COLORS.white,
    borderRadius: borderRadius.xl,
    padding: spacing.screen,
    marginBottom: spacing.screen,
    ...SHADOWS.light,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  taskText: {
    fontSize: fontSize.md,
    color: COLORS.gray700,
  },
  privacyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  privacyText: {
    fontSize: fontSize.sm,
    color: COLORS.gray400,
    textAlign: 'center',
  },
});
