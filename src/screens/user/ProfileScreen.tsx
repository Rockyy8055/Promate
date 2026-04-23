import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Avatar, Divider, Badge } from '../../components';
import { COLORS, SIZES, SHADOWS } from '../../config/theme';
import { useAuthStore } from '../../stores';
import { supabase } from '../../config/supabase';
import { getMyActivities, Activity, deleteActivity } from '../../services/api';

export const ProfileScreen: React.FC = ({ navigation }: any) => {
  const { user, signOut, updateProfile } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [myActivities, setMyActivities] = useState<Activity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  console.log('[Profile] Component rendering, user:', user?.id);

  useFocusEffect(
    useCallback(() => {
      console.log('[Profile] useFocusEffect triggered');
      fetchMyActivities();
    }, [])
  );

  const fetchMyActivities = async () => {
    setLoadingActivities(true);
    console.log('[Profile] Fetching my activities...');
    const result = await getMyActivities();
    console.log('[Profile] Result:', JSON.stringify(result));
    if (result.success && result.data) {
      console.log('[Profile] Activities count:', result.data.length);
      setMyActivities(result.data);
    } else {
      console.log('[Profile] No activities or error:', result.error);
    }
    setLoadingActivities(false);
  };

  const pickImage = async () => {
    console.log('[Profile] pickImage called');
    
    try {
      console.log('[Profile] Requesting media library permission...');
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      console.log('[Profile] Permission status:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Please allow access to your photos in Settings');
        return;
      }

      console.log('[Profile] Launching image library...');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      console.log('[Profile] Picker result:', result);

      if (!result.canceled && result.assets && result.assets[0]) {
        await uploadAvatar(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('[Profile] pickImage error:', error);
      Alert.alert('Error', error.message || 'Failed to open gallery');
    }
  };

  const takePhoto = async () => {
    console.log('[Profile] takePhoto called');
    
    try {
      console.log('[Profile] Requesting camera permission...');
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      console.log('[Profile] Camera permission status:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Please allow access to your camera in Settings');
        return;
      }

      console.log('[Profile] Launching camera...');
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      console.log('[Profile] Camera result:', result);

      if (!result.canceled && result.assets && result.assets[0]) {
        await uploadAvatar(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('[Profile] takePhoto error:', error);
      Alert.alert('Error', error.message || 'Failed to open camera');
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
        .from('avatars')
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (uploadError) {
        Alert.alert('Upload failed', uploadError.message);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      await updateProfile({ avatar_url: publicUrl });
      Alert.alert('Success', 'Profile photo updated');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true);
            await signOut();
            setIsLoading(false);
          },
        },
      ]
    );
  };

  const handleDeleteActivity = async (activityId: string) => {
    Alert.alert(
      'Delete Activity',
      'Are you sure you want to delete this activity from your history? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteActivity(activityId);
            if (result.success) {
              setMyActivities(prev => prev.filter(a => a.id !== activityId));
              Alert.alert('Deleted', 'Activity removed from history');
            } else {
              Alert.alert('Error', result.error || 'Failed to delete activity');
            }
          },
        },
      ]
    );
  };

  const menuItems = [
    {
      icon: 'person-outline' as const,
      label: 'Edit Profile',
      onPress: () => Alert.alert('Coming Soon', 'This feature is coming soon'),
    },
    {
      icon: 'notifications-outline' as const,
      label: 'Notifications',
      onPress: () => Alert.alert('Coming Soon', 'This feature is coming soon'),
    },
    {
      icon: 'shield-checkmark-outline' as const,
      label: 'Privacy & Security',
      onPress: () => Alert.alert('Coming Soon', 'This feature is coming soon'),
    },
    {
      icon: 'help-circle-outline' as const,
      label: 'Help & Support',
      onPress: () => Alert.alert('Coming Soon', 'This feature is coming soon'),
    },
    {
      icon: 'information-circle-outline' as const,
      label: 'About',
      onPress: () => navigation.getParent()?.navigate('About'),
    },
    {
      icon: 'document-text-outline' as const,
      label: 'Terms & Conditions',
      onPress: () => Alert.alert('Coming Soon', 'This feature is coming soon'),
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={styles.header}>
          <Avatar source={user?.avatar_url} name={user?.name} size="large" />
          <Text style={styles.name}>{user?.name || 'User'}</Text>
          <Text style={styles.phone}>{user?.phone}</Text>
          
          {/* Image Upload Buttons */}
          <TouchableOpacity 
            style={styles.uploadButtonMain} 
            onPress={() => {
              console.log('[Profile] Upload button pressed');
              Alert.alert(
                'Change Profile Photo',
                'Choose an option',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Take Photo', onPress: takePhoto },
                  { text: 'Choose from Gallery', onPress: pickImage },
                ]
              );
            }}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <>
                <Ionicons name="camera" size={20} color={COLORS.white} />
                <Text style={styles.uploadButtonMainText}>Change Photo</Text>
              </>
            )}
          </TouchableOpacity>
          
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{user?.completed_tasks || 0}</Text>
              <Text style={styles.statLabel}>Tasks</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <View style={styles.ratingContainer}>
                <Ionicons name="star" size={16} color={COLORS.accent} />
                <Text style={styles.statValue}>{user?.rating?.toFixed(1) || '5.0'}</Text>
              </View>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
          </View>
        </View>

        {/* Role Badge */}
        <Card style={styles.roleCard}>
          <View style={styles.roleContent}>
            <Ionicons
              name={user?.role === 'runner' ? 'bicycle' : 'person'}
              size={24}
              color={COLORS.primary}
            />
            <View style={styles.roleText}>
              <Text style={styles.roleLabel}>Account Type</Text>
              <Text style={styles.roleValue}>
                {user?.role === 'runner' ? 'Runner' : user?.role === 'admin' ? 'Admin' : 'User'}
              </Text>
            </View>
          </View>
          <Badge
            text={user?.role?.toUpperCase() || 'USER'}
            variant={user?.role === 'runner' ? 'success' : 'info'}
          />
        </Card>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.menuItem}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={styles.menuIcon}>
                <Ionicons name={item.icon} size={22} color={COLORS.gray600} />
              </View>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>
          ))}
        </View>

        {/* My Activities Section */}
        <View style={styles.activitiesSection}>
          <Text style={styles.sectionTitle}>Activity History</Text>
          <Text style={styles.sectionSubtitle}>All your activities are saved here until you delete them</Text>
          {loadingActivities ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={styles.loadingActivities} />
          ) : myActivities.length === 0 ? (
            <Text style={styles.noActivities}>No activities yet</Text>
          ) : (
            myActivities.map((activity) => {
              const isExpired = activity.expiry_time && new Date(activity.expiry_time) < new Date();
              const isDeleted = activity.deleted_at != null;
              
              return (
              <View key={activity.id} style={[styles.activityCard, isDeleted && styles.deletedCard]}>
                <View style={styles.activityHeader}>
                  <Text style={[styles.activityText, isDeleted && styles.deletedText]}>{activity.text}</Text>
                  <TouchableOpacity 
                    style={styles.deleteButton}
                    onPress={() => handleDeleteActivity(activity.id)}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
                <View style={styles.activityMeta}>
                  <Badge
                    text={activity.category || 'general'}
                    variant="info"
                    size="small"
                  />
                  <View style={styles.statusRow}>
                    {isDeleted ? (
                      <Badge text="DELETED" variant="error" size="small" />
                    ) : isExpired ? (
                      <Badge text="EXPIRED" variant="warning" size="small" />
                    ) : (
                      <Text style={styles.activeText}>
                        {activity.expiry_time 
                          ? `${Math.round((new Date(activity.expiry_time).getTime() - Date.now()) / 60000)}m left`
                          : 'Active'}
                      </Text>
                    )}
                  </View>
                </View>
                <Text style={styles.activityDate}>
                  Created {new Date(activity.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit'
                  })}
                </Text>
              </View>
            );})
          )}
        </View>

        {/* Sign Out Button */}
        <Button
          title="Sign Out"
          onPress={handleSignOut}
          variant="danger"
          loading={isLoading}
          style={styles.signOutButton}
        />

        {/* App Version */}
        <Text style={styles.version}>Promate v1.0.0</Text>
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
    alignItems: 'center',
    paddingVertical: 24,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.gray900,
    marginTop: 12,
  },
  phone: {
    fontSize: 14,
    color: COLORS.gray500,
    marginTop: 4,
  },
  uploadButtonMain: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    marginTop: 12,
    gap: 8,
  },
  uploadButtonMainText: {
    fontSize: 14,
    color: COLORS.white,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: 16,
    ...SHADOWS.light,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.gray200,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.gray900,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  roleContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roleIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  roleText: {
    marginLeft: 12,
  },
  roleLabel: {
    fontSize: 12,
    color: COLORS.gray500,
  },
  roleValue: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  menuSection: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    ...SHADOWS.light,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
    color: COLORS.gray700,
  },
  signOutButton: {
    marginTop: 24,
  },
  activitiesSection: {
    marginTop: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 12,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  deleteButton: {
    padding: 4,
  },
  deletedCard: {
    opacity: 0.6,
    backgroundColor: COLORS.gray100,
  },
  deletedText: {
    textDecorationLine: 'line-through',
    color: COLORS.gray500,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeText: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '500',
  },
  activityDate: {
    fontSize: 11,
    color: COLORS.gray400,
    marginTop: 8,
  },
  loadingActivities: {
    marginVertical: 20,
  },
  noActivities: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginTop: 16,
  },
  activityCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: 16,
    marginBottom: 12,
    ...SHADOWS.light,
  },
  activityText: {
    fontSize: 16,
    color: COLORS.gray900,
    marginBottom: 8,
  },
  activityMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activityExpiry: {
    fontSize: 12,
    color: COLORS.gray500,
  },
  version: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.gray400,
    marginTop: 24,
  },
});
