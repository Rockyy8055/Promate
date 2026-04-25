import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  Dimensions,
  TextInput,
  Switch,
  ActivityIndicator,
  ActionSheetIOS,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../../stores/authStore';
import { useAppStore } from '../../stores/appStore';
import { useTheme } from '../../hooks/useTheme';
import { ThemeMode, SHADOWS, COLORS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { getMyPostsHistory, permanentDeleteActivity, softDeleteActivity, Post, uploadProfileMedia, createProfilePost, getProfilePosts, deleteProfilePost, ProfilePost } from '../../services/api';
import { supabase } from '../../config/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const INTERESTS = [
  { id: 'gym', label: 'Gym', emoji: 'barbell-outline' },
  { id: 'football', label: 'Football', emoji: 'football-outline' },
  { id: 'chill', label: 'Chill', emoji: 'cafe-outline' },
  { id: 'study', label: 'Study', emoji: 'book-outline' },
  { id: 'music', label: 'Music', emoji: 'musical-notes-outline' },
  { id: 'gaming', label: 'Gaming', emoji: 'game-controller-outline' },
  { id: 'movies', label: 'Movies', emoji: 'film-outline' },
  { id: 'food', label: 'Food', emoji: 'restaurant-outline' },
  { id: 'travel', label: 'Travel', emoji: 'airplane-outline' },
  { id: 'photography', label: 'Photography', emoji: 'camera-outline' },
];

export const ProfileScreen: React.FC = ({ navigation }: any) => {
  const { user, signOut, updateProfile } = useAuthStore();
  const { themeMode, setThemeMode, setSelectedPost } = useAppStore();
  const { colors } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [notifications, setNotifications] = useState(true);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(user?.interests || []);
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [profilePosts, setProfilePosts] = useState<ProfilePost[]>([]);
  const [isUploadingPost, setIsUploadingPost] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [completedTasksCount, setCompletedTasksCount] = useState(0);

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user]);

  useEffect(() => {
    loadMyPosts();
    loadProfilePosts();
    loadCompletedTasksCount();
  }, []);

  const loadCompletedTasksCount = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const { count, error } = await supabase
        .from('tasks')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', authUser.id)
        .eq('status', 'completed');

      if (!error && count !== null) {
        setCompletedTasksCount(count);
      }
    } catch (error) {
      console.error('Error loading completed tasks count:', error);
    }
  };

  const loadProfilePosts = async () => {
    const result = await getProfilePosts();
    if (result.success && result.data) {
      setProfilePosts(result.data);
    }
  };

  const pickProfileMedia = async () => {
    try {
      console.log('[Profile] pickProfileMedia called');
      
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow access to your photos');
        return;
      }

      console.log('[Profile] Launching image picker...');
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        allowsMultipleSelection: false,
      });

      console.log('[Profile] Picker result:', result.canceled ? 'canceled' : `${result.assets?.length || 0} assets`);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        
        // Ask for caption
        Alert.prompt(
          'Add Caption',
          'Enter a caption for your post (optional)',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => uploadPostWithoutCaption(asset.uri) },
            { text: 'Skip', onPress: () => uploadPostWithoutCaption(asset.uri) },
            { text: 'Post', onPress: (caption) => uploadPostWithCaption(asset.uri, caption || undefined) }
          ],
          'plain-text'
        );
      }
    } catch (error) {
      console.error('[Profile] Error picking media:', error);
      Alert.alert('Error', 'Failed to pick media');
      setIsUploadingPost(false);
    }
  };

  const uploadPostWithoutCaption = async (uri: string) => {
    await uploadPostWithCaption(uri, undefined);
  };

  const uploadPostWithCaption = async (uri: string, caption?: string) => {
    setIsUploadingPost(true);
    try {
      // Upload to storage
      const uploadResult = await uploadProfileMedia(uri, 'image');
      console.log('[Profile] Upload result:', uploadResult);
      
      if (!uploadResult.success || !uploadResult.url) {
        Alert.alert('Error', uploadResult.error || 'Failed to upload media');
        setIsUploadingPost(false);
        return;
      }
      
      // Save to database with caption
      const createResult = await createProfilePost(uploadResult.url, 'image', caption);
      console.log('[Profile] Create result:', createResult);
      
      if (createResult.success && createResult.data) {
        setProfilePosts(prev => [createResult.data!, ...prev]);
        // Reload history to show new post
        loadMyPosts();
      } else {
        Alert.alert('Error', createResult.error || 'Failed to save post');
      }
    } catch (error) {
      console.error('[Profile] Error uploading:', error);
      Alert.alert('Error', 'Failed to upload post');
    }
    setIsUploadingPost(false);
  };

  const handleDeleteProfilePost = (post: ProfilePost) => {
    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteProfilePost(post.id);
            if (result.success) {
              setProfilePosts(prev => prev.filter(p => p.id !== post.id));
            } else {
              Alert.alert('Error', result.error || 'Failed to delete post');
            }
          },
        },
      ]
    );
  };

  const loadMyPosts = async () => {
    setIsLoadingPosts(true);
    try {
      const result = await getMyPostsHistory();
      if (result.success && result.data) {
        setMyPosts(result.data);
      }
    } catch (error) {
      console.error('Error loading my posts:', error);
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const handleDeletePost = async (post: Post, isHistorySection: boolean = false) => {
    if (isHistorySection) {
      // Permanent delete from history
      Alert.alert(
        'Delete Permanently',
        'This will permanently remove this post from your history. This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete Forever',
            style: 'destructive',
            onPress: async () => {
              try {
                const result = await permanentDeleteActivity(post.id);
                if (result.success) {
                  setMyPosts(myPosts.filter(p => p.id !== post.id));
                } else {
                  Alert.alert('Error', result.error || 'Failed to delete post');
                }
              } catch (error) {
                console.error('Error deleting post:', error);
                Alert.alert('Error', 'Failed to delete post');
              }
            },
          },
        ]
      );
    } else {
      // Soft delete from active posts - hides from map but keeps in history
      Alert.alert(
        'Remove Post',
        'This will remove your post from the map. You can still see it in your history.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              try {
                const result = await softDeleteActivity(post.id);
                if (result.success) {
                  // Update local state to show as deleted
                  setMyPosts(myPosts.map(p => 
                    p.id === post.id ? { ...p, deleted_at: new Date().toISOString() } : p
                  ));
                } else {
                  Alert.alert('Error', result.error || 'Failed to remove post');
                }
              } catch (error) {
                console.error('Error removing post:', error);
                Alert.alert('Error', 'Failed to remove post');
              }
            },
          },
        ]
      );
    }
  };

  const handleSave = async () => {
    if (name.trim()) {
      await updateProfile({ name: name.trim(), interests: selectedInterests });
      setIsEditing(false);
    }
  };

  const showImagePicker = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take Photo', 'Choose from Gallery'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            takePhoto();
          } else if (buttonIndex === 2) {
            pickImage();
          }
        }
      );
    } else {
      Alert.alert(
        'Change Profile Photo',
        'Choose an option',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Take Photo', onPress: takePhoto },
          { text: 'Choose from Gallery', onPress: pickImage },
        ]
      );
    }
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Please allow access to your photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await uploadAvatar(result.assets[0].uri);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to pick image');
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Please allow access to your camera');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await uploadAvatar(result.assets[0].uri);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to take photo');
    }
  };

  const uploadAvatar = async (uri: string) => {
    if (!user?.id) return;

    setUploading(true);
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();
      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('activities')
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
        });

      if (uploadError) {
        Alert.alert('Error', uploadError.message);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('activities')
        .getPublicUrl(filePath);

      await updateProfile({ avatar_url: publicUrl });
      Alert.alert('Success', 'Profile photo updated!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: signOut },
      ]
    );
  };

  const toggleInterest = (interestId: string) => {
    setSelectedInterests(prev =>
      prev.includes(interestId)
        ? prev.filter(id => id !== interestId)
        : [...prev, interestId]
    );
  };

  const handlePostPress = (post: Post) => {
    setSelectedPost(post);
    navigation.navigate('PostDetails', { postId: post.id });
  };

  const handleEditPost = (post: Post) => {
    Alert.alert(
      'Add Media',
      'Choose an option',
      [
        { text: 'Take Photo', onPress: () => addMediaToPost(post, 'camera', 'image') },
        { text: 'Record Video', onPress: () => addMediaToPost(post, 'camera', 'video') },
        { text: 'Choose Photos', onPress: () => addMediaToPost(post, 'gallery', 'image') },
        { text: 'Choose Videos', onPress: () => addMediaToPost(post, 'gallery', 'video') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const addMediaToPost = async (post: Post, source: 'camera' | 'gallery', type: 'image' | 'video') => {
    try {
      let result: ImagePicker.ImagePickerResult;
      
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission denied', 'Please allow camera access');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: type === 'image' ? ['images'] : ['videos'],
          quality: 0.8,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission denied', 'Please allow photo access');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: type === 'image' ? ['images'] : ['videos'],
          allowsMultipleSelection: true,
          selectionLimit: 10,
          quality: 0.8,
        });
      }

      if (result.canceled || !result.assets) return;

      setUploading(true);
      
      // Get existing media items
      let existingItems: { url: string; type: string }[] = [];
      if (post.media_items) {
        try {
          existingItems = JSON.parse(post.media_items);
        } catch {}
      }

      // Upload new items
      const newItems: { url: string; type: string }[] = [];
      for (const asset of result.assets) {
        const uploadResult = await uploadActivityMedia(asset.uri, type);
        if (uploadResult.success && uploadResult.url) {
          newItems.push({ url: uploadResult.url, type });
        }
      }

      const allItems = [...existingItems, ...newItems].slice(0, 10);

      // Update post in database
      const { error } = await supabase
        .from('activity_posts')
        .update({ media_items: JSON.stringify(allItems) })
        .eq('id', post.id);

      if (error) {
        Alert.alert('Error', error.message);
      } else {
        // Update local state
        setMyPosts(prev => prev.map(p => 
          p.id === post.id ? { ...p, media_items: JSON.stringify(allItems) } : p
        ));
        Alert.alert('Success', 'Media added successfully!');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add media');
    } finally {
      setUploading(false);
    }
  };

  const uploadActivityMedia = async (uri: string, type: 'image' | 'video'): Promise<{ success: boolean; url?: string; error?: string }> => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();
      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `${user?.id}-${Date.now()}.${fileExt}`;
      const filePath = `activity-media/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('activities')
        .upload(filePath, arrayBuffer, {
          contentType: type === 'video' ? 'video/mp4' : `image/${fileExt}`,
        });

      if (uploadError) {
        return { success: false, error: uploadError.message };
      }

      const { data: { publicUrl } } = supabase.storage
        .from('activities')
        .getPublicUrl(filePath);

      return { success: true, url: publicUrl };
    } catch (error: any) {
      return { success: false, error: error.message };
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

  const isActivityActive = (post: Post) => {
    if (!post.expiry_time) return false;
    const expiry = new Date(post.expiry_time);
    return expiry.getTime() > Date.now();
  };

  const getCategoryColor = (category: string | null) => {
    switch (category) {
      case 'chill': return '#8B4513';
      case 'sports': return '#228B22';
      case 'help': return '#FF6B6B';
      case 'work': return '#4A90D9';
      default: return colors.primary;
    }
  };

  const themeOptions: { mode: ThemeMode; icon: string; label: string }[] = [
    { mode: 'light', icon: 'sunny-outline', label: 'Light' },
    { mode: 'dark', icon: 'moon-outline', label: 'Dark' },
  ];

  const menuItems = [
    {
      id: 'terms',
      icon: 'document-text-outline',
      label: 'Terms & Conditions',
      onPress: () => navigation.navigate('TermsAndConditions'),
    },
    {
      id: 'about',
      icon: 'information-circle-outline',
      label: 'About',
      onPress: () => navigation.navigate('About'),
    },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.gray700} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>Profile</Text>
        <View style={styles.headerRightButtons}>
          <TouchableOpacity 
            onPress={pickProfileMedia} 
            style={styles.addButton}
            disabled={isUploadingPost}
          >
            {isUploadingPost ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="add" size={24} color={colors.primary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setIsEditing(!isEditing)} style={styles.editButton}>
            <Ionicons name={isEditing ? 'close' : 'create-outline'} size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: colors.surface }]}>
          <View style={styles.avatarContainer}>
            {user?.avatar_url ? (
              <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>{name?.charAt(0) || 'U'}</Text>
              </View>
            )}
            {isEditing && (
              <TouchableOpacity 
                style={[styles.cameraButton, { backgroundColor: colors.primary }]}
                onPress={showImagePicker}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="camera" size={16} color="#ffffff" />
                )}
              </TouchableOpacity>
            )}
          </View>

          {isEditing ? (
            <TextInput
              style={[styles.nameInput, { color: colors.gray900, borderBottomColor: colors.primary }]}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.gray400}
              autoFocus
            />
          ) : (
            <Text style={[styles.name, { color: colors.gray900 }]}>{name || 'User'}</Text>
          )}

          {/* Profile Posts Grid - Inside Card */}
          {profilePosts.length > 0 && (
            <View style={styles.postsGridInCard}>
              {profilePosts.map((post) => (
                <TouchableOpacity 
                  key={post.id} 
                  style={styles.postGridItemInCard}
                  onPress={() => setZoomedImage(post.media_url)}
                  onLongPress={() => handleDeleteProfilePost(post)}
                  activeOpacity={0.8}
                >
                  <Image source={{ uri: post.media_url }} style={styles.postGridContent} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {isEditing && (
            <TouchableOpacity style={[styles.saveButton, { backgroundColor: colors.primary }]} onPress={handleSave}>
              <Text style={styles.saveButtonText}>Save Changes</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Reputation Stats */}
        <View style={[styles.reputationCard, { backgroundColor: colors.surface }]}>
          <View style={styles.reputationItem}>
            <View style={[styles.reputationIconBg, { backgroundColor: colors.warning + '20' }]}>
              <Ionicons name="star" size={20} color={colors.warning} />
            </View>
            <View>
              <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                {user?.rating?.toFixed(1) || '5.0'}
              </Text>
              <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Rating</Text>
            </View>
          </View>
          <View style={[styles.reputationDivider, { backgroundColor: colors.gray200 }]} />
          <View style={styles.reputationItem}>
            <View style={[styles.reputationIconBg, { backgroundColor: colors.primary + '20' }]}>
              <Ionicons name="trophy" size={20} color={colors.primary} />
            </View>
            <View>
              <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                Level {user?.level || 1}
              </Text>
              <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Rank</Text>
            </View>
          </View>
          <View style={[styles.reputationDivider, { backgroundColor: colors.gray200 }]} />
          <View style={styles.reputationItem}>
            <View style={[styles.reputationIconBg, { backgroundColor: colors.success + '20' }]}>
              <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            </View>
            <View>
              <Text style={[styles.reputationValue, { color: colors.gray900 }]}>
                {myPosts.length}
              </Text>
              <Text style={[styles.reputationLabel, { color: colors.gray500 }]}>Activities</Text>
            </View>
          </View>
        </View>

        {/* My Posts Section - Active Posts Only */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>My Active Posts</Text>
            <TouchableOpacity onPress={loadMyPosts}>
              <Ionicons name="refresh-outline" size={18} color={colors.gray500} />
            </TouchableOpacity>
          </View>

          {isLoadingPosts ? (
            <View style={styles.postsLoading}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : myPosts.filter(p => isActivityActive(p) && !p.deleted_at).length > 0 ? (
            <View style={styles.postsList}>
              {myPosts.filter(p => isActivityActive(p) && !p.deleted_at).slice(0, 5).map((post) => (
                <View
                  key={post.id}
                  style={[styles.postCard, { backgroundColor: colors.surface }]}
                >
                  <TouchableOpacity
                    style={styles.postCardContent}
                    onPress={() => handlePostPress(post)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.postHeader}>
                      <Text style={[styles.postText, { color: colors.gray900 }]} numberOfLines={1}>
                        {post.text}
                      </Text>
                      <View style={[styles.postStatus, { backgroundColor: isActivityActive(post) ? colors.success + '20' : colors.gray200 }]}>
                        <Text style={[styles.postStatusText, { color: isActivityActive(post) ? colors.success : colors.gray500 }]}>
                          {isActivityActive(post) ? getTimeRemaining(post.expiry_time) : 'Expired'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.postFooter}>
                      <Text style={[styles.postTime, { color: colors.gray400 }]}>
                        {getTimeAgo(post.created_at)}
                      </Text>
                      {post.location_name && (
                        <View style={styles.postLocation}>
                          <Ionicons name="location-outline" size={12} color={colors.gray400} />
                          <Text style={[styles.postLocationText, { color: colors.gray400 }]} numberOfLines={1}>
                            {post.location_name}
                          </Text>
                        </View>
                      )}
                    </View>
                    {/* Media thumbnails */}
                    {post.media_items && (() => {
                      try {
                        const items = JSON.parse(post.media_items);
                        return items.length > 0 ? (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.postMediaScroll}>
                            {items.map((item: {url: string, type: string}, idx: number) => (
                              <View key={idx} style={styles.postMediaThumb}>
                                {item.type === 'image' ? (
                                  <Image source={{ uri: item.url }} style={styles.postMediaImage} />
                                ) : (
                                  <View style={[styles.postMediaImage, { backgroundColor: colors.gray200, alignItems: 'center', justifyContent: 'center' }]}>
                                    <Ionicons name="play" size={14} color={colors.gray500} />
                                  </View>
                                )}
                              </View>
                            ))}
                          </ScrollView>
                        ) : null;
                      } catch { return null; }
                    })()}
                  </TouchableOpacity>
                  <View style={styles.postActions}>
                    <TouchableOpacity
                      style={styles.postDeleteButton}
                      onPress={() => handleDeletePost(post)}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              {myPosts.length > 3 && (
                <TouchableOpacity style={styles.viewAllButton}>
                  <Text style={[styles.viewAllText, { color: colors.primary }]}>
                    View all {myPosts.length} posts
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={[styles.emptyPosts, { backgroundColor: colors.surface }]}>
              <Ionicons name="newspaper-outline" size={32} color={colors.gray300} />
              <Text style={[styles.emptyPostsText, { color: colors.gray400 }]}>
                No active posts
              </Text>
            </View>
          )}
        </View>

        {/* History Section - All Posts Including Expired */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>History</Text>
            <Text style={[styles.historyCount, { color: colors.gray500 }]}>{myPosts.length} total</Text>
          </View>

          {myPosts.length > 0 ? (
            <View style={styles.postsList}>
              {myPosts.map((post: any) => (
                <View
                  key={post.id}
                  style={[styles.postCard, { backgroundColor: colors.surface }]}
                >
                  <TouchableOpacity
                    style={styles.postCardContent}
                    onPress={() => handlePostPress(post)}
                    activeOpacity={0.7}
                  >
                    {/* Profile Post with prominent image */}
                    {post.is_profile_post && post.media_url && (
                      <View style={styles.profilePostContainer}>
                        <Image source={{ uri: post.media_url }} style={styles.profilePostImage} resizeMode="cover" />
                        <View style={styles.profilePostOverlay}>
                          <Text style={[styles.postTime, { color: '#fff' }]}>
                            {getTimeAgo(post.created_at)}
                          </Text>
                        </View>
                      </View>
                    )}
                    
                    {/* Title for non-profile posts or profile posts without media */}
                    {(!post.is_profile_post || !post.media_url) && (
                      <View style={styles.postHeader}>
                        <Text style={[styles.postText, { color: colors.gray900 }]} numberOfLines={2}>
                          {post.is_task ? (post.text || post.title || 'Task') :
                           post.text || post.title || 'Activity'}
                        </Text>
                        <View style={[styles.postStatus, { 
                          backgroundColor: post.deleted_at ? colors.error + '20' : 
                            post.status === 'completed' ? colors.success + '20' :
                            post.status === 'cancelled' ? colors.error + '20' :
                            post.status === 'posted' ? colors.primary + '20' :
                            isActivityActive(post) ? colors.success + '20' : colors.gray200 
                        }]}>
                          <Text style={[styles.postStatusText, { 
                            color: post.deleted_at ? colors.error : 
                              post.status === 'completed' ? colors.success :
                              post.status === 'cancelled' ? colors.error :
                              post.status === 'posted' ? colors.primary :
                              isActivityActive(post) ? colors.success : colors.gray500 
                          }]}>
                            {post.deleted_at ? 'Deleted' : 
                              post.status ? post.status.charAt(0).toUpperCase() + post.status.slice(1) :
                              isActivityActive(post) ? 'Active' : 'Expired'}
                          </Text>
                        </View>
                      </View>
                    )}
                    
                    {/* Caption for profile posts */}
                    {post.is_profile_post && (post.text || post.caption) && (
                      <Text style={[styles.postDescription, { color: colors.gray600 }]} numberOfLines={2}>
                        {post.text || post.caption}
                      </Text>
                    )}
                    
                    {/* Time for profile posts (below caption) */}
                    {post.is_profile_post && !post.media_url && (
                      <Text style={[styles.postTime, { color: colors.gray400 }]}>
                        {getTimeAgo(post.created_at)}
                      </Text>
                    )}
                    
                    {/* Description for tasks */}
                    {post.description && !post.is_profile_post && (
                      <Text style={[styles.postDescription, { color: colors.gray600 }]} numberOfLines={2}>
                        {post.description}
                      </Text>
                    )}
                    
                    {/* Footer for non-profile posts */}
                    {!post.is_profile_post && (
                      <View style={styles.postFooter}>
                        <Text style={[styles.postTime, { color: colors.gray400 }]}>
                          {getTimeAgo(post.created_at)}
                        </Text>
                        {post.price && (
                          <Text style={[styles.postPrice, { color: colors.primary }]}>
                            Rs. {post.price}
                          </Text>
                        )}
                      </View>
                    )}
                    
                    {/* Pickup location */}
                    {post.location_name && !post.is_profile_post && (
                      <View style={styles.postLocationRow}>
                        <Ionicons name="location-outline" size={12} color={colors.success} />
                        <Text style={[styles.postLocationText, { color: colors.gray400 }]} numberOfLines={1}>
                          Pick: {post.location_name}
                        </Text>
                      </View>
                    )}
                    
                    {/* Drop location for tasks */}
                    {post.drop_location && !post.is_profile_post && (
                      <View style={styles.postLocationRow}>
                        <Ionicons name="flag-outline" size={12} color={colors.error} />
                        <Text style={[styles.postLocationText, { color: colors.gray400 }]} numberOfLines={1}>
                          Drop: {post.drop_location}
                        </Text>
                      </View>
                    )}
                    
                    {/* Media thumbnails for non-profile posts */}
                    {!post.is_profile_post && (post.media_items || post.media_url) && (() => {
                      try {
                        const items = post.media_items ? JSON.parse(post.media_items) : 
                          post.media_url ? [{url: post.media_url, type: post.media_type || 'image'}] : [];
                        return items.length > 0 ? (
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.postMediaScroll}>
                            {items.map((item: {url: string, type: string}, idx: number) => (
                              <View key={idx} style={styles.postMediaThumb}>
                                {item.type === 'image' ? (
                                  <Image source={{ uri: item.url }} style={styles.postMediaImage} />
                                ) : (
                                  <View style={[styles.postMediaImage, { backgroundColor: colors.gray200, alignItems: 'center', justifyContent: 'center' }]}>
                                    <Ionicons name="play" size={14} color={colors.gray500} />
                                  </View>
                                )}
                              </View>
                            ))}
                          </ScrollView>
                        ) : null;
                      } catch { return null; }
                    })()}
                    
                    {/* Completed/Cancelled time */}
                    {(post.completed_at || post.cancelled_at) && (
                      <Text style={[styles.postCompletedTime, { color: colors.gray400 }]}>
                        {post.completed_at ? `Completed: ${getTimeAgo(post.completed_at)}` : 
                         post.cancelled_at ? `Cancelled: ${getTimeAgo(post.cancelled_at)}` : ''}
                      </Text>
                    )}
                  </TouchableOpacity>
                  <View style={styles.postActions}>
                    <TouchableOpacity
                      style={styles.postDeleteButton}
                      onPress={() => handleDeletePost(post, true)}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={[styles.emptyPosts, { backgroundColor: colors.surface }]}>
              <Ionicons name="time-outline" size={32} color={colors.gray300} />
              <Text style={[styles.emptyPostsText, { color: colors.gray400 }]}>
                No history yet
              </Text>
            </View>
          )}
        </View>

        {/* Appearance / Theme Selection */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Appearance</Text>
          <View style={[styles.themeSelector, { backgroundColor: colors.surface }]}>
            {themeOptions.map((option) => (
              <TouchableOpacity
                key={option.mode}
                style={[styles.themeOption, themeMode === option.mode && { backgroundColor: colors.surfaceAlt }]}
                onPress={() => setThemeMode(option.mode)}
              >
                <Ionicons name={option.icon as any} size={22} color={themeMode === option.mode ? colors.primary : colors.gray400} />
                <Text style={[styles.themeText, themeMode === option.mode && { color: colors.primary, fontWeight: '600' }]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Notifications */}
        <View style={styles.section}>
          <View style={[styles.notificationToggle, { backgroundColor: colors.surface }]}>
            <View style={styles.notificationInfo}>
              <Ionicons name="notifications-outline" size={22} color={colors.gray600} />
              <Text style={[styles.notificationText, { color: colors.gray900 }]}>Push Notifications</Text>
            </View>
            <Switch
              value={notifications}
              onValueChange={setNotifications}
              trackColor={{ false: colors.gray300, true: colors.primaryLight }}
              thumbColor={notifications ? colors.primary : '#ffffff'}
            />
          </View>
        </View>

        {/* Menu Items */}
        <View style={[styles.menuSection, { backgroundColor: colors.surface }]}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.menuItem, index === menuItems.length - 1 && styles.menuItemLast, { borderBottomColor: colors.gray100 }]}
              onPress={item.onPress}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name={item.icon as any} size={22} color={colors.gray600} />
                <Text style={[styles.menuItemText, { color: colors.gray900 }]}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={[styles.signOutText, { color: colors.error }]}>Sign Out</Text>
        </TouchableOpacity>

        {/* Version */}
        <Text style={[styles.version, { color: colors.gray400 }]}>Tap About page to know more about Promate</Text>
      </ScrollView>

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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  backButton: { padding: spacing.sm },
  headerTitle: { fontSize: fontSize.xl, fontWeight: '600' },
  headerRightButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  addButton: { padding: spacing.sm },
  editButton: { padding: spacing.sm },
  content: { flex: 1, padding: spacing.screen },
  profileCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xxl,
    paddingBottom: spacing.sm,
    alignItems: 'center',
    marginBottom: spacing.xl,
    ...SHADOWS.medium,
  },
  reputationCard: {
    flexDirection: 'row',
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...SHADOWS.light,
  },
  reputationItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  reputationIconBg: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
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
  avatarContainer: { position: 'relative', marginBottom: spacing.lg },
  avatar: { width: wp(100), height: wp(100), borderRadius: wp(50) },
  avatarPlaceholder: {
    width: wp(100),
    height: wp(100),
    borderRadius: wp(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: fontSize.hero, fontWeight: '600', color: '#ffffff' },
  cameraButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: wp(32),
    height: wp(32),
    borderRadius: wp(16),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  postsGridInCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.md,
    width: '100%',
  },
  postGridItemInCard: {
    width: '33.33%',
    aspectRatio: 1,
    padding: 1,
  },
  postsSection: {
    marginBottom: spacing.xl,
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  postGridItem: {
    width: (SCREEN_WIDTH - spacing.screen * 2 - 4) / 3,
    height: (SCREEN_WIDTH - spacing.screen * 2 - 4) / 3,
  },
  postGridContent: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  name: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    textAlign: 'center',
  },
  nameInput: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    textAlign: 'center',
    borderBottomWidth: 2,
    paddingVertical: hp(4),
    marginBottom: spacing.sm,
  },
  saveButton: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xxl,
    paddingVertical: hp(10),
    borderRadius: borderRadius.md,
  },
  saveButtonText: { color: '#ffffff', fontSize: fontSize.md, fontWeight: '600' },
  section: { marginBottom: spacing.xl },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: { fontSize: fontSize.lg, fontWeight: '600', marginBottom: spacing.md },
  historyCount: { fontSize: fontSize.sm },
  // My Posts styles
  postsLoading: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  postsList: {
    gap: spacing.sm,
  },
  postCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    ...SHADOWS.light,
  },
  postCardContent: {
    flex: 1,
    padding: spacing.md,
  },
  profilePostContainer: {
    width: '100%',
    height: hp(150),
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  profilePostImage: {
    width: '100%',
    height: '100%',
  },
  profilePostOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  postEditButton: {
    padding: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postDeleteButton: {
    padding: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postMediaScroll: {
    marginVertical: spacing.xs,
  },
  postMediaThumb: {
    marginRight: spacing.xs,
  },
  postMediaImage: {
    width: wp(40),
    height: wp(40),
    borderRadius: borderRadius.sm,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  postText: {
    fontSize: fontSize.md,
    fontWeight: '500',
    flex: 1,
    marginRight: spacing.sm,
  },
  postStatus: {
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(4),
    borderRadius: borderRadius.full,
  },
  postStatusText: {
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
  postFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  postTime: {
    fontSize: fontSize.xs,
  },
  postPrice: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  postDescription: {
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  postLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  postLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
    justifyContent: 'flex-end',
  },
  postLocationText: {
    fontSize: fontSize.xs,
    flex: 1,
  },
  postCompletedTime: {
    fontSize: fontSize.xs,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  viewAllButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  emptyPosts: {
    borderRadius: borderRadius.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    ...SHADOWS.light,
  },
  emptyPostsText: {
    fontSize: fontSize.md,
    marginTop: spacing.sm,
  },
  interestsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  interestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: hp(8),
    borderRadius: borderRadius.full,
    gap: spacing.xs,
    ...SHADOWS.light,
  },
  interestText: { fontSize: fontSize.md, fontWeight: '500' },
  interestHint: {
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  themeSelector: {
    flexDirection: 'row',
    borderRadius: borderRadius.xl,
    padding: spacing.sm,
    ...SHADOWS.light,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(12),
    borderRadius: borderRadius.lg,
    gap: spacing.xs,
  },
  themeText: { fontSize: fontSize.sm, fontWeight: '500' },
  notificationToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: borderRadius.xl,
    padding: spacing.screen,
    ...SHADOWS.light,
  },
  notificationInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  notificationText: { fontSize: fontSize.lg },
  menuSection: { borderRadius: borderRadius.xl, marginBottom: spacing.xl, ...SHADOWS.light },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.screen,
    borderBottomWidth: 1,
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  menuItemText: { fontSize: fontSize.lg },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(16),
    gap: spacing.sm,
  },
  signOutText: { fontSize: fontSize.lg, fontWeight: '500' },
  version: { textAlign: 'center', fontSize: fontSize.xs, marginBottom: spacing.xl },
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
