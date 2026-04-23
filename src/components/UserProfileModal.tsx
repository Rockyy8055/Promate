import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getUserProfileWithPosts, Profile, ProfilePost } from '../services/api';
import { wp, hp, spacing, borderRadius, fontSize } from '../utils/responsive';
import { SHADOWS } from '../config/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface UserProfileModalProps {
  visible: boolean;
  userId: string | null;
  userName?: string;
  userAvatar?: string | null;
  onClose: () => void;
  colors: any;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  userId,
  userName,
  userAvatar,
  onClose,
  colors,
}) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [activitiesCount, setActivitiesCount] = useState(0);
  const [rank, setRank] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      if (!userId) {
        console.log('[UserProfileModal] No userId provided');
        return;
      }
      console.log('[UserProfileModal] Loading profile for userId:', userId);
      setIsLoading(true);
      try {
        const result = await getUserProfileWithPosts(userId);
        console.log('[UserProfileModal] Load result:', JSON.stringify(result, null, 2));
        if (result.success && result.data) {
          console.log('[UserProfileModal] Setting data - posts:', result.data.posts?.length, 'activities:', result.data.activitiesCount);
          setProfile(result.data.profile);
          setPosts(result.data.posts || []);
          setActivitiesCount(result.data.activitiesCount || 0);
          setRank(result.data.rank || 1);
        } else {
          console.log('[UserProfileModal] Failed:', result.error);
        }
      } catch (error) {
        console.error('[UserProfileModal] Error loading profile:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (visible && userId) {
      loadProfile();
    }
  }, [visible, userId]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { backgroundColor: colors.surface }]}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={colors.gray700} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.gray900 }]}>Profile</Text>
            <View style={styles.closeButton} />
          </View>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* Profile Card */}
              <View style={[styles.profileCard, { backgroundColor: colors.surface }]}>
                {/* Avatar */}
                <TouchableOpacity 
                  style={styles.avatarContainer}
                  onPress={() => userAvatar && setZoomedImage(userAvatar)}
                  activeOpacity={0.8}
                >
                  {userAvatar || profile?.avatar_url ? (
                    <Image 
                      source={{ uri: userAvatar || profile?.avatar_url || '' }} 
                      style={styles.avatar} 
                    />
                  ) : (
                    <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
                      <Text style={styles.avatarText}>
                        {(userName || profile?.name)?.charAt(0) || 'U'}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Name */}
                <Text style={[styles.name, { color: colors.gray900 }]}>
                  {userName || profile?.name || 'User'}
                </Text>

                {/* Reputation Card */}
                <View style={[styles.reputationCard, { backgroundColor: colors.gray100 }]}>
                  <View style={styles.reputationItem}>
                    <View style={[styles.reputationIconBg, { backgroundColor: colors.warning + '20' }]}>
                      <Ionicons name="star" size={18} color={colors.warning} />
                    </View>
                    <View>
                      <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                        {profile?.rating !== undefined && profile?.rating !== null ? profile.rating.toFixed(1) : '0.0'}
                      </Text>
                      <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Rating</Text>
                    </View>
                  </View>
                  <View style={[styles.reputationDivider, { backgroundColor: colors.gray200 }]} />
                  <View style={styles.reputationItem}>
                    <View style={[styles.reputationIconBg, { backgroundColor: colors.primary + '20' }]}>
                      <Ionicons name="trophy" size={18} color={colors.primary} />
                    </View>
                    <View>
                      <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                        Level {rank}
                      </Text>
                      <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Rank</Text>
                    </View>
                  </View>
                  <View style={[styles.reputationDivider, { backgroundColor: colors.gray200 }]} />
                  <View style={styles.reputationItem}>
                    <View style={[styles.reputationIconBg, { backgroundColor: colors.success + '20' }]}>
                      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                    </View>
                    <View>
                      <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                        {activitiesCount}
                      </Text>
                      <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Activities</Text>
                    </View>
                  </View>
                </View>

                {/* Posts Grid */}
                {posts.length > 0 && (
                  <View style={styles.postsGrid}>
                    {posts.map((post) => (
                      <TouchableOpacity 
                        key={post.id} 
                        style={styles.postGridItem}
                        onPress={() => setZoomedImage(post.media_url)}
                        activeOpacity={0.8}
                      >
                        <Image source={{ uri: post.media_url }} style={styles.postGridContent} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {posts.length === 0 && (
                  <Text style={[styles.noPostsText, { color: colors.gray500 }]}>
                    No posts yet
                  </Text>
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* Zoomed Image Modal */}
      <Modal
        visible={zoomedImage !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomedImage(null)}
      >
        <TouchableOpacity 
          style={styles.zoomModal} 
          activeOpacity={1}
          onPress={() => setZoomedImage(null)}
        >
          <Image 
            source={{ uri: zoomedImage || '' }} 
            style={styles.zoomedImage}
            resizeMode="contain"
          />
          <TouchableOpacity 
            style={styles.closeZoomButton}
            onPress={() => setZoomedImage(null)}
          >
            <Ionicons name="close-circle" size={32} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  container: {
    flex: 1,
    marginTop: hp(50),
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  closeButton: {
    width: wp(40),
    height: wp(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  profileCard: {
    margin: spacing.screen,
    borderRadius: borderRadius.xl,
    padding: spacing.xxl,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  avatarContainer: {
    marginBottom: spacing.lg,
  },
  avatar: {
    width: wp(100),
    height: wp(100),
    borderRadius: wp(50),
  },
  avatarPlaceholder: {
    width: wp(100),
    height: wp(100),
    borderRadius: wp(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: fontSize.hero,
    fontWeight: '700',
    color: '#ffffff',
  },
  name: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  reputationCard: {
    flexDirection: 'row',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.lg,
  },
  reputationItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  reputationIconBg: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  reputationValue: {
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  reputationLabel: {
    fontSize: fontSize.xs,
  },
  reputationDivider: {
    width: 1,
    height: '100%',
    marginHorizontal: spacing.sm,
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    marginTop: spacing.md,
  },
  postGridItem: {
    width: '33.33%',
    aspectRatio: 1,
    padding: 1,
  },
  postGridContent: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    borderRadius: 4,
  },
  noPostsText: {
    fontSize: fontSize.md,
    marginTop: spacing.lg,
  },
  zoomModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomedImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
  },
  closeZoomButton: {
    position: 'absolute',
    top: hp(60),
    right: spacing.screen,
  },
});
