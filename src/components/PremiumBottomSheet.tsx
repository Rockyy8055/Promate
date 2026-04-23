import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Animated,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { VideoPlayer } from './VideoPlayer';
import { UserProfileModal } from './UserProfileModal';
import { wp, hp, spacing, borderRadius, fontSize } from '../utils/responsive';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Post {
  id: string;
  user_id: string;
  text: string;
  user_name: string;
  user_avatar: string | null;
  user_rating?: number;
  distance_km?: number;
  category?: string;
  media_url?: string;
  media_type?: 'image' | 'video';
  expiry_time?: string;
  expires_at?: string;
  last_active_at?: string;
  view_count?: number;
  join_count?: number;
}

interface PremiumBottomSheetProps {
  visible: boolean;
  post: Post | null;
  viewCount: number;
  joinCount: number;
  isJoining: boolean;
  isDeleting: boolean;
  isOwner: boolean;
  onClose: () => void;
  onJoin: () => void;
  onChat: () => void;
  onDelete: () => void;
  getCategoryColor: (category?: string) => string;
  getCategoryEmoji: (category?: string) => string;
  getTimeRemaining: (expiresAt: string | undefined | null) => string;
  getLiveStatus: (lastActive: string | null) => 'active' | 'recent' | 'old';
  isExpiringSoon: (post: any) => boolean;
  colors: any;
}

export const PremiumBottomSheet: React.FC<PremiumBottomSheetProps> = ({
  visible,
  post,
  viewCount,
  joinCount,
  isJoining,
  isDeleting,
  onClose,
  onJoin,
  onChat,
  onDelete,
  getCategoryColor,
  getCategoryEmoji,
  getTimeRemaining,
  getLiveStatus,
  isExpiringSoon,
  colors,
}) => {
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
  const [showZoomedAvatar, setShowZoomedAvatar] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 50,
          friction: 12,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: SCREEN_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleJoin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onJoin();
  };

  const handleChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onChat();
  };

  const handleDelete = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    onDelete();
  };

  const handleButtonPressIn = (anim: Animated.Value) => {
    Animated.spring(anim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handleButtonPressOut = (anim: Animated.Value) => {
    Animated.spring(anim, {
      toValue: 1,
      friction: 3,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  if (!post || !visible) return null;

  const liveStatus = getLiveStatus(post.last_active_at || null);
  const categoryColor = getCategoryColor(post.category);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          {/* Handle */}
          <View style={styles.handleContainer}>
            <View style={[styles.handle, { backgroundColor: colors.gray300 }]} />
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* User Info Header */}
            <View style={styles.header}>
              <View style={styles.userInfo}>
                <TouchableOpacity 
                  style={styles.avatarWrapper}
                  onPress={() => post.user_avatar && setShowZoomedAvatar(true)}
                  activeOpacity={0.8}
                >
                  {post.user_avatar ? (
                    <Image source={{ uri: post.user_avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatarPlaceholder, { backgroundColor: categoryColor }]}>
                      <Text style={styles.avatarText}>{post.user_name?.charAt(0) || '?'}</Text>
                    </View>
                  )}
                  {/* Live Badge */}
                  {liveStatus === 'active' && (
                    <View style={styles.liveBadge}>
                      <View style={styles.liveDot} />
                    </View>
                  )}
                </TouchableOpacity>
                <View style={styles.nameContainer}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.userName, { color: colors.gray900 }]}>
                      {post.user_name}
                    </Text>
                    {post.user_rating && (
                      <View style={styles.ratingBadge}>
                        <Ionicons name="star" size={12} color="#FFB800" />
                        <Text style={styles.ratingText}>{post.user_rating.toFixed(1)}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.distance, { color: colors.gray500 }]}>
                    {post.distance_km?.toFixed(1)} km away
                  </Text>
                </View>
              </View>
              <View style={[styles.categoryBadge, { backgroundColor: categoryColor + '20' }]}>
                <Ionicons name={getCategoryEmoji(post.category) as any} size={20} color={categoryColor} />
              </View>
            </View>

            {/* Media Section */}
            {post.media_url && (
              <View style={styles.mediaContainer}>
                {post.media_type === 'image' ? (
                  <Image
                    source={{ uri: post.media_url }}
                    style={styles.media}
                    resizeMode="cover"
                  />
                ) : (
                  <VideoPlayer uri={post.media_url} style={styles.media} autoPlay />
                )}
              </View>
          )}

          {/* Post Text */}
          <Text style={[styles.postText, { color: colors.gray900 }]}>
            {post.text}
          </Text>

          {/* Meta Row */}
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="eye-outline" size={16} color={colors.gray500} />
              <Text style={[styles.metaText, { color: colors.gray500 }]}>
                {viewCount} viewed
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="people-outline" size={16} color={colors.primary} />
              <Text style={[styles.metaText, { color: colors.primary }]}>
                {joinCount} joining
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color={colors.gray500} />
              <Text style={[styles.metaText, { color: colors.gray500 }]}>
                {getTimeRemaining(post.expiry_time || post.expires_at)}
              </Text>
            </View>
            {isExpiringSoon(post) && (
              <View style={styles.expiringBadge}>
                <Ionicons name="flame" size={14} color="#FF6B6B" />
                <Text style={styles.expiringText}>Ending soon</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={handleJoin}
              disabled={isJoining}
              activeOpacity={0.9}
            >
              {isJoining ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.primaryButtonText}>Join</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: colors.primary }]}
              onPress={handleChat}
              activeOpacity={0.9}
            >
              <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
              <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>Chat</Text>
            </TouchableOpacity>
          </View>

          {/* Delete Button (if owner) */}
          <TouchableOpacity
            style={[styles.deleteButton, { borderColor: colors.error }]}
            onPress={handleDelete}
            disabled={isDeleting}
            activeOpacity={0.9}
          >
            {isDeleting ? (
              <ActivityIndicator color={colors.error} size="small" />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
                <Text style={[styles.deleteButtonText, { color: colors.error }]}>Delete</Text>
              </>
            )}
          </TouchableOpacity>

          {/* View Profile Button */}
          <TouchableOpacity
            style={[styles.viewProfileButton, { backgroundColor: colors.gray100 }]}
            onPress={() => setShowProfileModal(true)}
            activeOpacity={0.9}
          >
            <Ionicons name="person-outline" size={18} color={colors.gray700} />
            <Text style={[styles.viewProfileButtonText, { color: colors.gray700 }]}>View Profile</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Pressable>

    {/* Zoomed Avatar Modal */}
    <Modal
      visible={showZoomedAvatar}
      transparent
      animationType="fade"
      onRequestClose={() => setShowZoomedAvatar(false)}
    >
      <Pressable 
        style={styles.zoomModal}
        onPress={() => setShowZoomedAvatar(false)}
      >
        <Image 
          source={{ uri: post?.user_avatar || '' }} 
          style={styles.zoomedAvatar}
          resizeMode="contain"
        />
        <TouchableOpacity 
          style={styles.closeZoomButton}
          onPress={() => setShowZoomedAvatar(false)}
        >
          <Ionicons name="close-circle" size={32} color="#fff" />
        </TouchableOpacity>
      </Pressable>
    </Modal>

    {/* User Profile Modal */}
    <UserProfileModal
      visible={showProfileModal}
      userId={post?.user_id || null}
      userName={post?.user_name}
      userAvatar={post?.user_avatar}
      onClose={() => setShowProfileModal(false)}
      colors={colors}
    />
  </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: hp(600),
    overflow: 'hidden',
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 34,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  liveBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#00D26A',
  },
  nameContainer: {
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255, 184, 0, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFB800',
  },
  distance: {
    fontSize: 14,
    marginTop: 2,
  },
  categoryBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaContainer: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  media: {
    width: '100%',
    height: 250,
    borderRadius: 16,
  },
  postText: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 16,
    lineHeight: 28,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 14,
    fontWeight: '500',
  },
  expiringBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 107, 107, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  expiringText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF6B6B',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 2,
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  viewProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    marginTop: 8,
    gap: 8,
  },
  viewProfileButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  zoomModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomedAvatar: {
    width: SCREEN_WIDTH * 0.9,
    height: SCREEN_WIDTH * 0.9,
    borderRadius: SCREEN_WIDTH * 0.45,
  },
  closeZoomButton: {
    position: 'absolute',
    top: hp(60),
    right: spacing.screen,
  },
});
