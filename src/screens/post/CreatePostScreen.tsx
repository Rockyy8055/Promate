import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Dimensions,
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { VideoPlayer } from '../../components/VideoPlayer';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../hooks/useTheme';
import { PostCategory, PostExpiry } from '../../types/post';
import { SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { createPost, uploadActivityMedia, matchActivityUsers } from '../../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CATEGORIES: { id: PostCategory; label: string; emoji: string; color: string }[] = [
  { id: 'chill', label: 'Chill', emoji: 'cafe-outline', color: '#8B4513' },
  { id: 'sports', label: 'Sports', emoji: 'football-outline', color: '#228B22' },
  { id: 'help', label: 'Help', emoji: 'build-outline', color: '#FF6B6B' },
  { id: 'work', label: 'Work', emoji: 'briefcase-outline', color: '#4A90D9' },
];

const QUICK_EXPIRY_OPTIONS: { id: PostExpiry; label: string }[] = [
  { id: '1h', label: '1 hour' },
  { id: '3h', label: '3 hours' },
];

export const CreatePostScreen: React.FC = ({ navigation }: any) => {
  const { location, setLocation, setNearbyPosts, nearbyPosts } = useAppStore();
  const { user } = useAuthStore();
  const { colors, isDark } = useTheme();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [expiry, setExpiry] = useState<PostExpiry>('1h');
  const [isLoading, setIsLoading] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customHours, setCustomHours] = useState(1);
  const [customMinutes, setCustomMinutes] = useState(0);
  // Media state - support multiple media
  const [mediaItems, setMediaItems] = useState<{ uri: string; type: 'image' | 'video' }[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [showMatchToast, setShowMatchToast] = useState(false);
  const [matchCount, setMatchCount] = useState(0);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Please allow access to your photos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });

    if (!result.canceled && result.assets) {
      const newItems = result.assets.map(asset => ({ uri: asset.uri, type: 'image' as const }));
      setMediaItems(prev => [...prev, ...newItems].slice(0, 10));
    }
  };

  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Please allow access to your photos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      videoMaxDuration: 60,
      quality: 0.8,
    });

    if (!result.canceled && result.assets) {
      const newItems = result.assets.map(asset => ({ uri: asset.uri, type: 'video' as const }));
      setMediaItems(prev => [...prev, ...newItems].slice(0, 10));
    }
  };

  const captureImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Please allow access to your camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setMediaItems(prev => [...prev, { uri: result.assets[0].uri, type: 'image' }].slice(0, 10));
    }
  };

  const captureVideo = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied', 'Please allow access to your camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: 60,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setMediaItems(prev => [...prev, { uri: result.assets[0].uri, type: 'video' }].slice(0, 10));
    }
  };

  const showMediaOptions = () => {
    if (mediaItems.length >= 10) {
      Alert.alert('Limit reached', 'Maximum 10 media items allowed');
      return;
    }
    Alert.alert(
      'Add Media',
      'Choose an option',
      [
        { text: 'Take Photo', onPress: captureImage },
        { text: 'Record Video (max 60s)', onPress: captureVideo },
        { text: 'Choose Photos', onPress: pickImage },
        { text: 'Choose Videos', onPress: pickVideo },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const removeMediaItem = (index: number) => {
    setMediaItems(prev => prev.filter((_, i) => i !== index));
  };

  const handlePost = async () => {
    if (!text.trim()) {
      Alert.alert('Error', 'Please enter what you\'re up for');
      return;
    }

    if (!location.latitude) {
      Alert.alert('Error', 'Please enable location to post');
      return;
    }

    setIsLoading(true);
    try {
      // Calculate expiry minutes
      let expiryMinutes = 60;
      if (expiry === 'custom') {
        expiryMinutes = customHours * 60 + customMinutes;
      } else if (expiry === '3h') {
        expiryMinutes = 180;
      }

      // Upload all media items
      let uploadedMedia: { url: string; type: 'image' | 'video' }[] = [];
      if (mediaItems.length > 0) {
        setIsUploadingMedia(true);
        for (const item of mediaItems) {
          const uploadResult = await uploadActivityMedia(item.uri, item.type);
          if (uploadResult.success && uploadResult.url) {
            uploadedMedia.push({ url: uploadResult.url, type: item.type });
          }
        }
        setIsUploadingMedia(false);
      }

      const result = await createPost({
        text: text.trim(),
        category: category || undefined,
        expiry_minutes: expiryMinutes,
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address,
        // Store first media as primary for backward compatibility
        media_url: uploadedMedia[0]?.url || null,
        media_type: uploadedMedia[0]?.type || null,
        // Store all media as JSON string
        media_items: uploadedMedia.length > 0 ? JSON.stringify(uploadedMedia) : null,
      });

      if (result.success && result.data) {
        // Add the new post to the nearby posts list
        setNearbyPosts([result.data as any, ...nearbyPosts]);
        
        // Try to match with nearby users
        const matchResult = await matchActivityUsers(result.data.id);
        if (matchResult.success && matchResult.data && matchResult.data.matched_count > 0) {
          setMatchCount(matchResult.data.matched_count);
          setShowMatchToast(true);
          setTimeout(() => setShowMatchToast(false), 3000);
        }
        
        Alert.alert('Success', 'Your activity has been posted!', [
          { text: 'OK', onPress: () => navigation.navigate('HomeTab') }
        ]);
        setText('');
        setCategory(null);
        setExpiry('1h');
        setMediaItems([]);
      } else {
        Alert.alert('Error', result.error || 'Failed to post activity');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to post activity');
    } finally {
      setIsLoading(false);
      setIsUploadingMedia(false);
    }
  };

  const handleCustomExpirySelect = () => {
    setExpiry('custom');
    setShowCustomPicker(false);
  };

  const getExpiryDisplayText = () => {
    if (expiry === 'custom') {
      if (customHours === 0 && customMinutes === 0) return 'Set time';
      if (customHours === 0) return `${customMinutes} min`;
      if (customMinutes === 0) return `${customHours} hr`;
      return `${customHours}h ${customMinutes}m`;
    }
    return QUICK_EXPIRY_OPTIONS.find(o => o.id === expiry)?.label || '1 hour';
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.gray900 }]}>What are you up for?</Text>
          <Text style={[styles.subtitle, { color: colors.gray500 }]}>
            Let people nearby know what you're doing
          </Text>
        </View>

        {/* Text Input */}
        <View style={styles.inputSection}>
          <TextInput
            style={[styles.textInput, { backgroundColor: colors.surface, color: colors.gray900 }]}
            placeholder="Chai? Cricket? Need help? Gym?"
            placeholderTextColor={colors.gray400}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={100}
          />
          <Text style={[styles.charCount, { color: colors.gray400 }]}>{text.length}/100</Text>
        </View>

        {/* Media Upload Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Add Media (optional)</Text>
            <Text style={[styles.mediaCount, { color: colors.gray500 }]}>{mediaItems.length}/10</Text>
          </View>
          
          {mediaItems.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaList}>
              {mediaItems.map((item, index) => (
                <View key={index} style={styles.mediaItemContainer}>
                  {item.type === 'image' ? (
                    <Image source={{ uri: item.uri }} style={styles.mediaItemThumb} />
                  ) : (
                    <View style={styles.mediaItemThumb}>
                      <Ionicons name="play-circle" size={32} color={colors.white} />
                    </View>
                  )}
                  <TouchableOpacity 
                    style={[styles.removeMediaButton, { backgroundColor: colors.error }]}
                    onPress={() => removeMediaItem(index)}
                  >
                    <Ionicons name="close" size={14} color={colors.white} />
                  </TouchableOpacity>
                </View>
              ))}
              {mediaItems.length < 10 && (
                <TouchableOpacity
                  style={[styles.addMoreMediaButton, { backgroundColor: colors.surface, borderColor: colors.gray200 }]}
                  onPress={showMediaOptions}
                >
                  <Ionicons name="add" size={24} color={colors.gray500} />
                </TouchableOpacity>
              )}
            </ScrollView>
          ) : (
            <TouchableOpacity
              style={[styles.addMediaButton, { backgroundColor: colors.surface, borderColor: colors.gray200 }]}
              onPress={showMediaOptions}
            >
              <Ionicons name="camera-outline" size={24} color={colors.gray500} />
              <Text style={[styles.addMediaText, { color: colors.gray500 }]}>Add photos or videos</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Category Selection */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Category (optional)</Text>
          <View style={styles.categoriesGrid}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryCard,
                  { backgroundColor: colors.surface, borderColor: colors.gray200 },
                  category === cat.id && { borderColor: cat.color, backgroundColor: cat.color + '10' },
                ]}
                onPress={() => setCategory(category === cat.id ? null : cat.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.categoryIcon, { backgroundColor: cat.color + '20' }]}>
                  <Ionicons name={cat.emoji as any} size={24} color={cat.color} />
                </View>
                <Text style={[
                  styles.categoryLabel,
                  { color: colors.gray700 },
                  category === cat.id && { color: cat.color },
                ]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Expiry Selection */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Expires in</Text>
          <View style={styles.expiryContainer}>
            {QUICK_EXPIRY_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.expiryButton,
                  { backgroundColor: colors.surface, borderColor: colors.gray200 },
                  expiry === option.id && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setExpiry(option.id)}
              >
                <Text style={[
                  styles.expiryText,
                  { color: colors.gray700 },
                  expiry === option.id && { color: colors.white },
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[
                styles.expiryButton,
                { backgroundColor: colors.surface, borderColor: colors.gray200 },
                expiry === 'custom' && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              onPress={() => setShowCustomPicker(true)}
            >
              <Ionicons 
                name="time-outline" 
                size={18} 
                color={expiry === 'custom' ? colors.white : colors.gray600}
                style={styles.customIcon}
              />
              <Text style={[
                styles.expiryText,
                { color: colors.gray700 },
                expiry === 'custom' && { color: colors.white },
              ]}>
                {getExpiryDisplayText()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Location Info */}
        <View style={[styles.locationInfo, { backgroundColor: colors.surface }]}>
          <Ionicons name="location" size={20} color={colors.primary} />
          <Text style={[styles.locationText, { color: colors.gray600 }]}>
            {location.address || 'Location not set'}
          </Text>
        </View>
      </ScrollView>

      {/* Match Toast */}
      {showMatchToast && (
        <View style={[styles.matchToast, { backgroundColor: colors.primary }]}>
          <Ionicons name="people" size={18} color={colors.white} />
          <Text style={styles.matchToastText}>{matchCount} people nearby interested!</Text>
        </View>
      )}

      {/* Post Button */}
      <View style={[styles.footer, { backgroundColor: colors.surface }]}>
        <TouchableOpacity
          style={[styles.postButton, { backgroundColor: colors.primary }, (!text.trim() || isLoading) && { backgroundColor: colors.gray300 }]}
          onPress={handlePost}
          disabled={!text.trim() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="send" size={20} color={colors.white} />
              <Text style={styles.postButtonText}>Post</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Custom Expiry Time Picker Modal */}
      <Modal
        visible={showCustomPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCustomPicker(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowCustomPicker(false)}>
          <View style={[styles.pickerModal, { backgroundColor: colors.surface }]}>
            <View style={[styles.pickerHandle, { backgroundColor: colors.gray200 }]} />
            
            <Text style={[styles.pickerTitle, { color: colors.gray900 }]}>Set Custom Expiry</Text>
            <Text style={[styles.pickerSubtitle, { color: colors.gray500 }]}>How long should your post be visible?</Text>

            <View style={styles.pickerRow}>
              {/* Hours Picker */}
              <View style={styles.pickerColumn}>
                <Text style={[styles.pickerLabel, { color: colors.gray500 }]}>Hours</Text>
                <View style={styles.pickerValueContainer}>
                  <TouchableOpacity 
                    style={styles.pickerButton}
                    onPress={() => setCustomHours(Math.min(23, customHours + 1))}
                  >
                    <Ionicons name="chevron-up" size={24} color={colors.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.pickerValue, { color: colors.gray900 }]}>{customHours}</Text>
                  <TouchableOpacity 
                    style={styles.pickerButton}
                    onPress={() => setCustomHours(Math.max(0, customHours - 1))}
                  >
                    <Ionicons name="chevron-down" size={24} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.pickerSeparator, { color: colors.gray900 }]}>:</Text>

              {/* Minutes Picker */}
              <View style={styles.pickerColumn}>
                <Text style={[styles.pickerLabel, { color: colors.gray500 }]}>Minutes</Text>
                <View style={styles.pickerValueContainer}>
                  <TouchableOpacity 
                    style={styles.pickerButton}
                    onPress={() => setCustomMinutes(Math.min(59, customMinutes + 5))}
                  >
                    <Ionicons name="chevron-up" size={24} color={colors.primary} />
                  </TouchableOpacity>
                  <Text style={[styles.pickerValue, { color: colors.gray900 }]}>{customMinutes.toString().padStart(2, '0')}</Text>
                  <TouchableOpacity 
                    style={styles.pickerButton}
                    onPress={() => setCustomMinutes(Math.max(0, customMinutes - 5))}
                  >
                    <Ionicons name="chevron-down" size={24} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={styles.pickerActions}>
              <TouchableOpacity 
                style={[styles.pickerCancelButton, { backgroundColor: colors.gray100 }]}
                onPress={() => setShowCustomPicker(false)}
              >
                <Text style={[styles.pickerCancelText, { color: colors.gray600 }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.pickerConfirmButton, { backgroundColor: colors.primary }]}
                onPress={handleCustomExpirySelect}
              >
                <Text style={styles.pickerConfirmText}>Set</Text>
              </TouchableOpacity>
            </View>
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
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: spacing.screen,
  },
  header: {
    marginBottom: spacing.xxl,
  },
  title: {
    fontSize: fontSize.h1,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.lg,
  },
  inputSection: {
    marginBottom: spacing.xxl,
  },
  textInput: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    fontSize: fontSize.xl,
    minHeight: hp(120),
    textAlignVertical: 'top',
    ...SHADOWS.light,
  },
  charCount: {
    fontSize: fontSize.sm,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  section: {
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 2,
    gap: spacing.sm,
    ...SHADOWS.light,
  },
  categoryIcon: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  expiryContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  expiryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(14),
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    ...SHADOWS.light,
  },
  expiryButtonActive: {
  },
  expiryText: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  expiryTextActive: {
  },
  customIcon: {
    marginRight: spacing.xs,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...SHADOWS.light,
  },
  locationText: {
    flex: 1,
    fontSize: fontSize.md,
  },
  // Media styles
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  mediaCount: {
    fontSize: fontSize.sm,
  },
  mediaList: {
    marginHorizontal: -spacing.md,
  },
  mediaItemContainer: {
    position: 'relative',
    marginHorizontal: spacing.xs,
  },
  mediaItemThumb: {
    width: wp(100),
    height: wp(100),
    borderRadius: borderRadius.md,
    backgroundColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoreMediaButton: {
    width: wp(100),
    height: wp(100),
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: spacing.xs,
  },
  mediaPreviewContainer: {
    position: 'relative',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  mediaPreview: {
    width: '100%',
    height: hp(200),
    borderRadius: borderRadius.lg,
  },
  removeMediaButton: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: wp(24),
    height: wp(24),
    borderRadius: wp(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMediaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: spacing.sm,
  },
  addMediaText: {
    fontSize: fontSize.md,
  },
  matchToast: {
    position: 'absolute',
    top: spacing.xl,
    left: spacing.screen,
    right: spacing.screen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
    ...SHADOWS.medium,
  },
  matchToastText: {
    color: '#ffffff',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  footer: {
    padding: spacing.screen,
    ...SHADOWS.medium,
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    paddingVertical: hp(16),
    gap: spacing.sm,
    ...SHADOWS.medium,
  },
  postButtonDisabled: {
  },
  postButtonText: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: '#ffffff',
  },
  // Custom Time Picker Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  pickerModal: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  pickerHandle: {
    width: wp(40),
    height: hp(4),
    borderRadius: borderRadius.full,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  pickerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  pickerSubtitle: {
    fontSize: fontSize.md,
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  pickerColumn: {
    alignItems: 'center',
    width: wp(100),
  },
  pickerLabel: {
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
  },
  pickerValueContainer: {
    alignItems: 'center',
  },
  pickerButton: {
    padding: spacing.sm,
  },
  pickerValue: {
    fontSize: fontSize.hero,
    fontWeight: '700',
    marginVertical: spacing.sm,
  },
  pickerSeparator: {
    fontSize: fontSize.hero,
    fontWeight: '700',
    marginHorizontal: spacing.md,
    marginTop: hp(20),
  },
  pickerActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pickerCancelButton: {
    flex: 1,
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  pickerCancelText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  pickerConfirmButton: {
    flex: 1,
    paddingVertical: hp(14),
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  pickerConfirmText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: '#ffffff',
  },
});
