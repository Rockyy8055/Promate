import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Dimensions,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../hooks/useTheme';
import { Post, PostCategory } from '../../types/post';
import { SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { getNearbyPosts } from '../../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Category chips for filtering
const CATEGORIES: { id: PostCategory; label: string; emoji: string }[] = [
  { id: 'chill', label: 'Chill', emoji: 'cafe' },
  { id: 'sports', label: 'Sports', emoji: 'football' },
  { id: 'help', label: 'Help', emoji: 'construct' },
  { id: 'work', label: 'Work', emoji: 'briefcase' },
];

export const SearchScreen: React.FC = ({ navigation }: any) => {
  const { nearbyPosts, location, setNearbyPosts, selectedPost, setSelectedPost } = useAppStore();
  const { user } = useAuthStore();
  const { colors, isDark } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PostCategory | null>(null);
  const [filteredPosts, setFilteredPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showPostSheet, setShowPostSheet] = useState(false);

  useEffect(() => {
    loadPosts();
  }, [location.latitude, location.longitude]);

  useEffect(() => {
    filterPosts();
  }, [searchQuery, selectedCategory, nearbyPosts]);

  const loadPosts = async () => {
    if (!location.latitude || !location.longitude) return;
    
    setIsLoading(true);
    try {
      const result = await getNearbyPosts(location.latitude, location.longitude, 5);
      if (result.success && result.data) {
        setNearbyPosts(result.data as Post[]);
      } else {
        setNearbyPosts([]);
      }
    } catch (error) {
      console.error('Error loading posts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterPosts = () => {
    let posts = nearbyPosts;

    // Exclude user's own posts
    if (user?.id) {
      posts = posts.filter(post => post.user_id !== user.id);
    }

    // Filter by category
    if (selectedCategory) {
      posts = posts.filter(post => post.category === selectedCategory);
    }

    // Filter by search query (keyword search)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      posts = posts.filter(post =>
        post.text.toLowerCase().includes(query) ||
        post.user_name?.toLowerCase().includes(query) ||
        post.location_name?.toLowerCase().includes(query)
      );
    }

    setFilteredPosts(posts);
  };

  const handlePostPress = (post: Post) => {
    setSelectedPost(post);
    setShowPostSheet(true);
  };

  const getCategoryColor = (category: PostCategory | null) => {
    switch (category) {
      case 'chill': return '#8B4513';
      case 'sports': return '#228B22';
      case 'help': return '#FF6B6B';
      case 'work': return '#4A90D9';
      default: return colors.primary;
    }
  };

  const getTimeAgo = (dateString: string) => {
    const now = new Date();
    const postDate = new Date(dateString);
    const diffMs = now.getTime() - postDate.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return postDate.toLocaleDateString();
  };

  const getTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diffMs = expiry.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffMs <= 0) return 'Expired';
    if (diffMins < 60) return `${diffMins}m left`;
    return `${diffHours}h left`;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Header */}
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <View style={[styles.searchContainer, { backgroundColor: isDark ? colors.gray100 : colors.gray100 }]}>
          <Ionicons name="search" size={18} color={colors.gray400} />
          <TextInput
            style={[styles.searchInput, { color: colors.gray900 }]}
            placeholder="Search activities..."
            placeholderTextColor={colors.gray400}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Chips */}
      <View style={styles.categoriesContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryChip,
                { backgroundColor: colors.surface },
                selectedCategory === category.id && { backgroundColor: colors.primary },
              ]}
              onPress={() => setSelectedCategory(selectedCategory === category.id ? null : category.id)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={category.emoji as any}
                size={14}
                color={selectedCategory === category.id ? colors.white : getCategoryColor(category.id)}
              />
              <Text
                style={[
                  styles.categoryText,
                  { color: colors.gray600 },
                  selectedCategory === category.id && { color: colors.white },
                ]}
              >
                {category.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Loading State */}
      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {/* Posts List */}
      {!isLoading && (
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {filteredPosts.length > 0 ? (
            <>
              <Text style={[styles.resultsCount, { color: colors.gray500 }]}>
                {filteredPosts.length} {filteredPosts.length === 1 ? 'activity' : 'activities'} nearby
              </Text>
              {filteredPosts.map((post) => (
                <TouchableOpacity
                  key={post.id}
                  style={[styles.postCard, { backgroundColor: colors.surface }]}
                  onPress={() => handlePostPress(post)}
                  activeOpacity={0.7}
                >
                  <View style={styles.postHeader}>
                    <View style={styles.userInfo}>
                      {post.user_avatar ? (
                        <Image source={{ uri: post.user_avatar }} style={styles.avatar} />
                      ) : (
                        <View
                          style={[
                            styles.avatarPlaceholder,
                            { backgroundColor: getCategoryColor(post.category) },
                          ]}
                        >
                          <Text style={styles.avatarText}>
                            {post.user_name?.charAt(0) || '?'}
                          </Text>
                        </View>
                      )}
                      <View>
                        <Text style={[styles.userName, { color: colors.gray900 }]}>{post.user_name}</Text>
                        <Text style={[styles.postTime, { color: colors.gray500 }]}>{getTimeAgo(post.created_at)}</Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.categoryBadge,
                        { backgroundColor: getCategoryColor(post.category) + '20' },
                      ]}
                    >
                      <Ionicons
                        name={CATEGORIES.find(c => c.id === post.category)?.emoji as any || 'location'}
                        size={14}
                        color={getCategoryColor(post.category)}
                      />
                    </View>
                  </View>

                  <Text style={[styles.postText, { color: colors.gray900 }]}>{post.text}</Text>

                  <View style={styles.postFooter}>
                    <View style={styles.distanceContainer}>
                      <Ionicons name="location-outline" size={14} color={colors.gray500} />
                      <Text style={[styles.distance, { color: colors.gray500 }]}>{post.distance_km?.toFixed(1)} km</Text>
                    </View>
                    <Text style={[styles.expiry, { color: colors.gray400 }]}>{getTimeRemaining(post.expires_at)}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={48} color={colors.gray300} />
              <Text style={[styles.emptyTitle, { color: colors.gray600 }]}>No activities found</Text>
              <Text style={[styles.emptySubtitle, { color: colors.gray400 }]}>
                {searchQuery ? 'Try a different search' : 'Be the first to post nearby'}
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* Post Details Bottom Sheet */}
      <Modal
        visible={showPostSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPostSheet(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowPostSheet(false)}>
          <View style={[styles.bottomSheet, { backgroundColor: colors.surface }]}>
            {selectedPost && (
              <>
                <View style={[styles.sheetHandle, { backgroundColor: colors.gray200 }]} />
                
                <View style={styles.sheetHeader}>
                  <View style={styles.sheetUserInfo}>
                    {selectedPost.user_avatar ? (
                      <Image source={{ uri: selectedPost.user_avatar }} style={styles.sheetAvatar} />
                    ) : (
                      <View style={[styles.sheetAvatarPlaceholder, { backgroundColor: getCategoryColor(selectedPost.category) }]}>
                        <Text style={styles.sheetAvatarText}>{selectedPost.user_name?.charAt(0) || '?'}</Text>
                      </View>
                    )}
                    <View>
                      <Text style={[styles.sheetUserName, { color: colors.gray900 }]}>{selectedPost.user_name}</Text>
                      <Text style={[styles.sheetDistance, { color: colors.gray500 }]}>{selectedPost.distance_km?.toFixed(1)} km away</Text>
                    </View>
                  </View>
                </View>

                <Text style={[styles.sheetPostText, { color: colors.gray900 }]}>{selectedPost.text}</Text>

                <View style={styles.sheetActions}>
                  <TouchableOpacity style={[styles.joinButton, { backgroundColor: colors.primary }]} onPress={() => setShowPostSheet(false)}>
                    <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                    <Text style={styles.joinButtonText}>Join</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.chatButton, { backgroundColor: colors.primary + '10' }]} 
                    onPress={() => {
                      setShowPostSheet(false);
                      navigation.navigate('Chat', { userId: selectedPost.user_id });
                    }}
                  >
                    <Ionicons name="chatbubble" size={20} color={colors.primary} />
                    <Text style={[styles.chatButtonText, { color: colors.primary }]}>Chat</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: hp(10),
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.sm,
    fontSize: fontSize.md,
  },
  // Category Chips
  categoriesContainer: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
    backgroundColor: 'transparent',
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: hp(6),
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
    height: hp(32),
    ...SHADOWS.light,
  },
  categoryChipActive: {
  },
  categoryEmoji: {
    fontSize: fontSize.sm,
    marginRight: spacing.xs,
  },
  categoryText: {
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  categoryTextActive: {
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: spacing.screen,
  },
  resultsCount: {
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
  },
  postCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...SHADOWS.light,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    marginRight: spacing.sm,
  },
  avatarPlaceholder: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  avatarText: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  userName: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  postTime: {
    fontSize: fontSize.xs,
    marginTop: hp(2),
  },
  categoryBadge: {
    width: wp(28),
    height: wp(28),
    borderRadius: wp(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  postText: {
    fontSize: fontSize.lg,
    fontWeight: '500',
    marginBottom: spacing.sm,
  },
  postFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  distance: {
    fontSize: fontSize.sm,
  },
  expiry: {
    fontSize: fontSize.xs,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: hp(60),
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginTop: spacing.lg,
  },
  emptySubtitle: {
    fontSize: fontSize.md,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  // Bottom Sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  sheetHandle: {
    width: wp(40),
    height: hp(4),
    borderRadius: borderRadius.full,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  sheetUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sheetAvatar: {
    width: wp(44),
    height: wp(44),
    borderRadius: wp(22),
    marginRight: spacing.md,
  },
  sheetAvatarPlaceholder: {
    width: wp(44),
    height: wp(44),
    borderRadius: wp(22),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  sheetAvatarText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  sheetUserName: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  sheetDistance: {
    fontSize: fontSize.sm,
    marginTop: hp(2),
  },
  sheetPostText: {
    fontSize: fontSize.h3,
    fontWeight: '500',
    marginBottom: spacing.xxl,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  joinButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  joinButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  chatButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  chatButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
});
