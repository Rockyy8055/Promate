import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Modal,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Animated,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_GOOGLE, Region, Heatmap } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { VideoPlayer } from '../../components/VideoPlayer';
import { PremiumBottomSheet } from '../../components/PremiumBottomSheet';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../hooks/useTheme';
import { Post } from '../../types/post';
import { SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { getNearbyPosts, Post as ApiPost, incrementView, joinActivity, getPeopleNearbyCount, hideActivity, getActivityDensity } from '../../services/api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Clustering configuration
const CLUSTER_RADIUS_KM = 0.05; // 50 meters - only cluster very close posts
const MIN_POSTS_FOR_CLUSTER = 5; // Need 5+ posts to form cluster

// Live status thresholds
const ACTIVE_THRESHOLD_MIN = 5;
const RECENT_THRESHOLD_MIN = 30;
const EXPIRING_SOON_THRESHOLD_MIN = 10;

// Helper function to calculate distance between two points
const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Get live status based on last_active_at
const getLiveStatus = (lastActiveAt: string | null): 'active' | 'recent' | 'old' => {
  if (!lastActiveAt) return 'old';
  const now = new Date();
  const lastActive = new Date(lastActiveAt);
  const diffMin = (now.getTime() - lastActive.getTime()) / 60000;
  
  if (diffMin < ACTIVE_THRESHOLD_MIN) return 'active';
  if (diffMin < RECENT_THRESHOLD_MIN) return 'recent';
  return 'old';
};

// Check if expiring soon
const isExpiringSoon = (post: Post): boolean => {
  const expiryTime = post.expiry_time || post.expires_at;
  if (!expiryTime) return false;
  const now = new Date();
  const expiry = new Date(expiryTime);
  const diffMin = (expiry.getTime() - now.getTime()) / 60000;
  return diffMin > 0 && diffMin < EXPIRING_SOON_THRESHOLD_MIN;
};

// Cluster type
interface Cluster {
  id: string;
  latitude: number;
  longitude: number;
  posts: Post[];
  isCluster: true;
}

// Single marker type (non-clustered)
interface SingleMarker {
  id: string;
  post: Post;
  isCluster: false;
}

type MapMarker = Cluster | SingleMarker;

// Premium Marker Component with Haptic Feedback
const CustomMarker: React.FC<{
  post: Post;
  isSelected: boolean;
  onPress: () => void;
  isDark?: boolean;
}> = ({ post, isSelected, onPress, isDark }) => {
  const liveStatus = getLiveStatus(post.last_active_at || null);
  const expiringSoon = isExpiringSoon(post);

  // Debug log to see marker data
  console.log('[CustomMarker] Rendering marker for post:', post.id, 'user_name:', post.user_name, 'user_avatar:', post.user_avatar?.substring(0, 50));

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  // Always return 1 for solid markers (no transparency)
  const getOpacity = () => 1;

  const markerBgColor = isDark ? '#2d2d2d' : '#FFFFFF';
  const markerTextColor = isDark ? '#ffffff' : '#333';
  
  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.9}>
      <View style={[
        styles.markerContainer,
        { opacity: getOpacity() },
      ]}>
        {/* Task Text Above Marker */}
        <View style={[styles.markerTextContainer, { backgroundColor: markerBgColor }]}>
          <Text style={[styles.markerText, { color: markerTextColor }]} numberOfLines={2}>
            {post.text}
          </Text>
        </View>
        
        {/* Profile Image with Red Story Ring */}
        <View style={[
          styles.markerPin,
          isSelected && styles.markerPinSelected,
        ]}>
          {/* Red Story Ring - covers entire profile */}
          <View style={styles.storyRing} />
          
          {post.user_avatar ? (
            <Image source={{ uri: post.user_avatar }} style={styles.markerAvatar} />
          ) : (
            <View style={styles.markerAvatarPlaceholder}>
              <Text style={styles.markerAvatarText}>
                {post.user_name?.charAt(0) || '?'}
              </Text>
            </View>
          )}
          
          {/* Active Now Badge - Green Dot */}
          {liveStatus === 'active' && (
            <View style={styles.activeBadge}>
              <View style={styles.activeDot} />
            </View>
          )}
        </View>
        
        {/* User Name Below Marker */}
        <Text style={[styles.markerName, { backgroundColor: markerBgColor, color: markerTextColor }]} numberOfLines={1}>
          {post.user_name?.split(' ')[0] || 'User'}
        </Text>
        
        {/* Expiring Soon Indicator */}
        {expiringSoon && (
          <View style={styles.expiringBadge}>
            <Ionicons name="time" size={10} color="#FF6B6B" />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

// Cluster Marker Component
const ClusterMarker: React.FC<{
  cluster: Cluster;
  isSelected: boolean;
  onPress: () => void;
}> = ({ cluster, isSelected, onPress }) => {
  const size = cluster.posts.length >= 10 ? 'large' : cluster.posts.length >= 5 ? 'medium' : 'small';
  
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
      <View style={[
        styles.clusterMarker,
        isSelected && styles.clusterMarkerSelected,
        size === 'large' && styles.clusterMarkerLarge,
        size === 'medium' && styles.clusterMarkerMedium,
      ]}>
        <Text style={styles.clusterText}>{cluster.posts.length}</Text>
      </View>
    </TouchableOpacity>
  );
};

export const HomeScreen: React.FC = ({ navigation }: any) => {
  const { location, setLocation, nearbyPosts, setNearbyPosts, selectedPost, setSelectedPost } = useAppStore();
  const { user } = useAuthStore();
  const { colors, isDark } = useTheme();
  
  // Map style based on theme - memoized to force re-render on theme change
  const mapCustomStyle = useMemo(() => {
    if (isDark) {
      return [
        { elementType: 'geometry', stylers: [{ color: '#1a1a1a' }] },
        { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a1a' }] },
        { elementType: 'labels.text.fill', stylers: [{ color: '#6b7280' }] },
        { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2d2d2d' }] },
        { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#1a1a1a' }] },
        { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f0f0f' }] },
        { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#252525' }] },
        { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1a2a1a' }] },
        { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#252525' }] },
        { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#1a1a1a' }] },
      ];
    }
    return [];
  }, [isDark]);
  const mapRef = useRef<MapView>(null);
  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [showPostSheet, setShowPostSheet] = useState(false);
  const [showClusterSheet, setShowClusterSheet] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState<Cluster | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapData, setHeatmapData] = useState<{ latitude: number; longitude: number; weight: number }[]>([]);
  const [isFetchingPosts, setIsFetchingPosts] = useState(false);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [peopleNearby, setPeopleNearby] = useState({ count: 0, activeCount: 0 });
  const [viewCount, setViewCount] = useState(0);
  const [joinCount, setJoinCount] = useState(0);
  const [isJoining, setIsJoining] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Cluster posts based on proximity
  const clusteredMarkers: MapMarker[] = useMemo(() => {
    if (nearbyPosts.length === 0) return [];
    
    const clusters: Cluster[] = [];
    const processedIds = new Set<string>();
    
    // Group posts into clusters
    nearbyPosts.forEach((post) => {
      if (processedIds.has(post.id)) return;
      
      const nearbyInCluster: Post[] = [post];
      
      nearbyPosts.forEach((otherPost) => {
        if (otherPost.id === post.id || processedIds.has(otherPost.id)) return;
        
        const distance = getDistanceKm(
          post.latitude, post.longitude,
          otherPost.latitude, otherPost.longitude
        );
        
        if (distance <= CLUSTER_RADIUS_KM) {
          nearbyInCluster.push(otherPost);
        }
      });
      
      if (nearbyInCluster.length >= MIN_POSTS_FOR_CLUSTER) {
        // Calculate cluster center
        const centerLat = nearbyInCluster.reduce((sum, p) => sum + p.latitude, 0) / nearbyInCluster.length;
        const centerLon = nearbyInCluster.reduce((sum, p) => sum + p.longitude, 0) / nearbyInCluster.length;
        
        clusters.push({
          id: `cluster-${post.id}`,
          latitude: centerLat,
          longitude: centerLon,
          posts: nearbyInCluster,
          isCluster: true,
        });
        
        nearbyInCluster.forEach(p => processedIds.add(p.id));
      }
    });
    
    // Create single markers for non-clustered posts
    const singleMarkers: SingleMarker[] = nearbyPosts
      .filter(post => !processedIds.has(post.id))
      .map(post => ({
        id: post.id,
        post,
        isCluster: false,
      }));
    
    return [...clusters, ...singleMarkers];
  }, [nearbyPosts]);

  useEffect(() => {
    fetchLocation();
  }, []);

  // Auto-refresh every 5 seconds
  useEffect(() => {
    if (!location.latitude || !location.longitude) return;
    
    const interval = setInterval(() => {
      console.log('[AutoRefresh] Refreshing nearby posts...');
      loadNearbyPosts();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [location.latitude, location.longitude]);

  useEffect(() => {
    if (location.latitude && location.longitude) {
      // Animate map to the selected location
      mapRef.current?.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }, 500);
      loadNearbyPosts();
    }
  }, [location.latitude, location.longitude]);

  const fetchLocation = async () => {
    setIsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.log('Location permission denied');
        setIsLoading(false);
        return;
      }

      // If we already have a selected location, use it
      if (location.latitude && location.longitude) {
        mapRef.current?.animateToRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }, 1000);
        setIsLoading(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = position.coords;

      const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
      const address = addresses[0];

      setLocation({
        latitude,
        longitude,
        address: `${address.street || ''} ${address.city || ''}`.trim(),
        city: address.city || '',
        pincode: address.postalCode || '',
        isLoading: false,
      });

      mapRef.current?.animateToRegion({
        latitude,
        longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }, 1000);
    } catch (error) {
      console.error('Error fetching location:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadNearbyPosts = async () => {
    if (!location.latitude || !location.longitude) return;
    
    setIsFetchingPosts(true);
    try {
      // Use 10km radius to show more posts
      const result = await getNearbyPosts(location.latitude, location.longitude, 10);
      console.log('[loadNearbyPosts] Result:', result.success, 'count:', result.data?.length || 0);
      if (result.success && result.data) {
        // Debug: Log ALL posts to see user data
        result.data.forEach((post: any, idx: number) => {
          console.log(`[loadNearbyPosts] Post ${idx}: id=${post.id}, user_id=${post.user_id}, user_name=${post.user_name}, user_avatar=${post.user_avatar?.substring(0, 30) || 'none'}`);
        });
        setNearbyPosts(result.data as Post[]);
      } else {
        console.log('[loadNearbyPosts] No data or error:', result.error);
        setNearbyPosts([]);
      }
    } catch (error) {
      console.error('Error loading nearby posts:', error);
      setNearbyPosts([]);
    } finally {
      setIsFetchingPosts(false);
    }
  };

  const handleMarkerPress = async (post: Post) => {
    setSelectedMarkerId(post.id);
    setSelectedPost(post);
    setShowPostSheet(true);
    setViewCount(post.view_count || 0);
    setJoinCount(post.join_count || 0);
    
    // Increment view count
    try {
      const result = await incrementView(post.id);
      if (result.success && result.data) {
        setViewCount(result.data.view_count);
      }
    } catch (error) {
      console.error('Error incrementing view:', error);
    }
  };

  const handleClusterPress = (cluster: Cluster) => {
    setSelectedMarkerId(cluster.id);
    setSelectedCluster(cluster);
    setShowClusterSheet(true);
  };

  const handleClusterPostPress = (post: Post) => {
    setSelectedPost(post);
    setShowClusterSheet(false);
    setShowPostSheet(true);
  };

  const handleJoin = async () => {
    if (!selectedPost || isJoining) return;
    
    setIsJoining(true);
    try {
      const result = await joinActivity(selectedPost.id);
      if (result.success && result.data) {
        setJoinCount(result.data.join_count);
        // Update the post in nearbyPosts
        setNearbyPosts(nearbyPosts.map(p => 
          p.id === selectedPost.id 
            ? { ...p, join_count: result.data!.join_count }
            : p
        ));
      }
    } catch (error) {
      console.error('Error joining activity:', error);
    } finally {
      setIsJoining(false);
    }
    setShowPostSheet(false);
    setSelectedPost(null);
    setSelectedMarkerId(null);
  };

  const handleChat = () => {
    if (selectedPost) {
      navigation.navigate('Chat', { userId: selectedPost.user_id, postId: selectedPost.id });
    }
    setShowPostSheet(false);
    setSelectedPost(null);
    setSelectedMarkerId(null);
  };

  const handleDelete = async () => {
    if (!selectedPost || isDeleting) return;
    
    Alert.alert(
      'Remove Activity',
      'This will remove your activity from the map. It will still be visible in your post history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              // Use softDeleteActivity to mark as deleted
              const { softDeleteActivity } = await import('../../services/api');
              const result = await softDeleteActivity(selectedPost.id);
              if (result.success) {
                // Remove from nearbyPosts locally
                const updatedPosts = nearbyPosts.filter(p => p.id !== selectedPost.id);
                setNearbyPosts(updatedPosts);
                // Also update appStore
                useAppStore.getState().setNearbyPosts(updatedPosts);
                setIsDeleting(false);
                setSelectedPost(null);
                setSelectedMarkerId(null);
                setShowPostSheet(false);
              } else {
                Alert.alert('Error', result.error || 'Failed to remove activity');
              }
            } catch (error) {
              console.error('Error removing activity:', error);
              Alert.alert('Error', 'Failed to remove activity');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleMapPress = () => {
    setSelectedMarkerId(null);
    setShowClusterSheet(false);
  };

  const getCategoryEmoji = (category: string | null) => {
    switch (category) {
      case 'chill': return 'cafe-outline';
      case 'sports': return 'football-outline';
      case 'help': return 'build-outline';
      case 'work': return 'briefcase-outline';
      default: return 'location-outline';
    }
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

  const getTimeRemaining = (expiresAt: string | undefined | null) => {
    if (!expiresAt) return '';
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
    <View style={styles.container}>
      {/* Map */}
      <MapView
        key={isDark ? 'dark' : 'light'}
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        customMapStyle={mapCustomStyle}
        initialRegion={{
          latitude: location.latitude || 12.9716,
          longitude: location.longitude || 77.5946,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        onPress={handleMapPress}
      >
        {/* Heatmap Overlay */}
        {showHeatmap && heatmapData.length > 0 && (
          <Heatmap
            points={heatmapData}
            radius={50}
            opacity={0.6}
            gradient={{
              colors: ['#00ff00', '#ffff00', '#ff0000'],
              startPoints: [0.2, 0.5, 0.8],
              colorMapSize: 200,
            }}
          />
        )}

        {clusteredMarkers.map((marker) => {
          if (marker.isCluster) {
            return (
              <Marker
                key={marker.id}
                coordinate={{
                  latitude: marker.latitude,
                  longitude: marker.longitude,
                }}
                onPress={() => handleClusterPress(marker)}
                tracksViewChanges={true}
              >
                <ClusterMarker
                  cluster={marker}
                  isSelected={selectedMarkerId === marker.id}
                  onPress={() => handleClusterPress(marker)}
                />
              </Marker>
            );
          } else {
            return (
              <Marker
                key={marker.id}
                coordinate={{
                  latitude: marker.post.latitude,
                  longitude: marker.post.longitude,
                }}
                onPress={() => handleMarkerPress(marker.post)}
                tracksViewChanges={Platform.OS === 'android' ? selectedMarkerId === marker.id : true}
              >
                <CustomMarker
                  post={marker.post}
                  isSelected={selectedMarkerId === marker.id}
                  onPress={() => handleMarkerPress(marker.post)}
                  isDark={isDark}
                />
              </Marker>
            );
          }
        })}
      </MapView>

      {/* Heatmap Toggle Button */}
      <TouchableOpacity 
        style={[styles.heatmapButton, { backgroundColor: showHeatmap ? colors.primary : colors.surface }]}
        onPress={async () => {
          if (!showHeatmap) {
            // Fetch heatmap data
            const result = await getActivityDensity(location.latitude, location.longitude, 5);
            if (result.success && result.data) {
              const points = result.data.map(d => ({
                latitude: d.lat,
                longitude: d.lng,
                weight: d.count,
              }));
              setHeatmapData(points);
            }
          }
          setShowHeatmap(!showHeatmap);
        }}
      >
        <Ionicons name="flame" size={20} color={showHeatmap ? colors.white : colors.gray600} />
      </TouchableOpacity>

      {/* Current Location Button */}
      <TouchableOpacity 
        style={styles.currentLocationButton}
        onPress={async () => {
          setIsLoading(true);
          try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
              Alert.alert('Permission denied', 'Location permission is required');
              setIsLoading(false);
              return;
            }
            
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            const { latitude, longitude } = position.coords;
            
            mapRef.current?.animateToRegion({
              latitude,
              longitude,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            }, 500);
            
            setLocation({
              latitude,
              longitude,
              address: 'Current Location',
            });
          } catch (error) {
            console.error('Error getting location:', error);
            Alert.alert('Error', 'Failed to get current location');
          } finally {
            setIsLoading(false);
          }
        }}
      >
        <Ionicons name="locate" size={24} color={colors.primary} />
      </TouchableOpacity>

      {/* Refresh Button */}
      <TouchableOpacity 
        style={[styles.refreshButton, { backgroundColor: colors.surface }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          loadNearbyPosts();
        }}
      >
        <Ionicons name="refresh" size={22} color={colors.primary} />
      </TouchableOpacity>

      {/* Loading Indicator */}
      {(isLoading || isFetchingPosts) && (
        <View style={[styles.loadingOverlay, { backgroundColor: colors.surface }]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {/* People Nearby Count Header */}
      {peopleNearby.count > 0 && (
        <View style={styles.peopleNearbyHeader} pointerEvents="none">
          <View style={styles.peopleNearbyContent}>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
            </View>
            <Text style={styles.peopleNearbyText}>
              {peopleNearby.activeCount > 0 
                ? `${peopleNearby.activeCount} people active nearby`
                : `${peopleNearby.count} people nearby`
              }
            </Text>
          </View>
        </View>
      )}

      {/* Center Location Marker */}
      {location.latitude && location.longitude && (
        <View style={styles.centerMarkerContainer} pointerEvents="none">
          <View style={styles.centerMarkerPin}>
            <Ionicons name="location" size={28} color={colors.primary} />
          </View>
          <View style={styles.centerMarkerDot} />
        </View>
      )}

      {/* Top Bar */}
      <SafeAreaView style={styles.topBar} edges={['top']}>
        <TouchableOpacity
          style={[styles.locationButton, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('LocationPicker')}
        >
          <Ionicons name="location" size={20} color={colors.primary} />
          <View style={styles.locationTextContainer}>
            <Text style={[styles.locationLabel, { color: colors.gray900 }]} numberOfLines={1}>
              {location.address || 'Set Location'}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={16} color={colors.gray500} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.profileButton, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('ProfileTab')}
        >
          {user?.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
              <Text style={styles.avatarText}>{user?.name?.charAt(0) || 'U'}</Text>
            </View>
          )}
        </TouchableOpacity>
      </SafeAreaView>

      {/* Premium Post Bottom Sheet */}
      {showPostSheet && selectedPost && (
        <PremiumBottomSheet
          visible={showPostSheet}
          post={selectedPost}
          viewCount={viewCount}
          joinCount={joinCount}
          isJoining={isJoining}
          isDeleting={isDeleting}
          isOwner={selectedPost?.user_id === user?.id}
          onClose={() => {
            setShowPostSheet(false);
            setSelectedMarkerId(null);
          }}
          onJoin={handleJoin}
          onChat={handleChat}
          onDelete={handleDelete}
          getCategoryColor={getCategoryColor}
          getCategoryEmoji={getCategoryEmoji}
          getTimeRemaining={getTimeRemaining}
          getLiveStatus={getLiveStatus}
          isExpiringSoon={isExpiringSoon}
          colors={colors}
        />
      )}

      {/* Cluster Bottom Sheet */}
      <Modal
        visible={showClusterSheet}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowClusterSheet(false);
          setSelectedMarkerId(null);
        }}
      >
        <Pressable style={styles.modalOverlay} onPress={() => {
          setShowClusterSheet(false);
          setSelectedMarkerId(null);
        }}>
          <View style={styles.clusterSheet}>
            {selectedCluster && (
              <>
                <View style={styles.sheetHandle} />
                
                <Text style={styles.clusterSheetTitle}>
                  {selectedCluster.posts.length} activities nearby
                </Text>

                <ScrollView 
                  style={styles.clusterList}
                  showsVerticalScrollIndicator={false}
                >
                  {selectedCluster.posts.map((post) => (
                    <TouchableOpacity
                      key={post.id}
                      style={styles.clusterPostCard}
                      onPress={() => handleClusterPostPress(post)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.clusterPostHeader}>
                        {post.user_avatar ? (
                          <Image source={{ uri: post.user_avatar }} style={styles.clusterPostAvatar} />
                        ) : (
                          <View style={[styles.clusterPostAvatarPlaceholder, { backgroundColor: getCategoryColor(post.category) }]}>
                            <Text style={styles.clusterPostAvatarText}>{post.user_name?.charAt(0) || '?'}</Text>
                          </View>
                        )}
                        <View style={styles.clusterPostInfo}>
                          <Text style={styles.clusterPostName}>{post.user_name}</Text>
                          <Text style={styles.clusterPostDistance}>{post.distance_km?.toFixed(1)} km</Text>
                        </View>
                        <View style={[styles.clusterPostBadge, { backgroundColor: getCategoryColor(post.category) + '20' }]}>
                          <Ionicons name={getCategoryEmoji(post.category) as any} size={14} color={getCategoryColor(post.category)} />
                        </View>
                      </View>
                      <Text style={styles.clusterPostText} numberOfLines={2}>{post.text}</Text>
                      {/* Media thumbnails */}
                      {post.media_items && (() => {
                        try {
                          const items = JSON.parse(post.media_items);
                          return items.length > 0 ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clusterMediaScroll}>
                              {items.slice(0, 5).map((item: {url: string, type: string}, idx: number) => (
                                <View key={idx} style={styles.clusterMediaThumb}>
                                  {item.type === 'image' ? (
                                    <Image source={{ uri: item.url }} style={styles.clusterMediaImage} />
                                  ) : (
                                    <View style={[styles.clusterMediaImage, { backgroundColor: colors.gray200, alignItems: 'center', justifyContent: 'center' }]}>
                                      <Ionicons name="play" size={16} color={colors.gray500} />
                                    </View>
                                  )}
                                </View>
                              ))}
                              {items.length > 5 && (
                                <View style={[styles.clusterMediaThumb, { backgroundColor: colors.gray100, alignItems: 'center', justifyContent: 'center' }]}>
                                  <Text style={{ color: colors.gray500 }}>+{items.length - 5}</Text>
                                </View>
                              )}
                            </ScrollView>
                          ) : null;
                        } catch { return null; }
                      })()}
                      <Text style={styles.clusterPostExpiry}>{getTimeRemaining(post.expiry_time)}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  heatmapButton: {
    position: 'absolute',
    bottom: hp(180),
    right: spacing.md,
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.premium,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  currentLocationButton: {
    position: 'absolute',
    bottom: hp(120),
    right: spacing.md,
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.premium,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  loadingOverlay: {
    position: 'absolute',
    top: hp(100),
    alignSelf: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.full,
    ...SHADOWS.medium,
  },
  emptyState: {
    position: 'absolute',
    top: hp(120),
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderRadius: borderRadius.xl,
    ...SHADOWS.medium,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  emptySubtitle: {
    fontSize: fontSize.md,
    marginTop: spacing.xs,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 24,
    ...SHADOWS.premium,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  locationTextContainer: {
    marginLeft: spacing.sm,
    marginRight: spacing.sm,
    maxWidth: wp(150),
  },
  locationLabel: {
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  profileButton: {
    borderRadius: borderRadius.full,
    ...SHADOWS.medium,
  },
  avatar: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
  },
  avatarPlaceholder: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  // Custom Marker Styles
  markerPin: {
    width: wp(50),
    height: wp(50),
    borderRadius: wp(25),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    ...SHADOWS.medium,
  },
  storyRing: {
    position: 'absolute',
    width: wp(50),
    height: wp(50),
    borderRadius: wp(25),
    borderWidth: 3,
    borderColor: '#FF3B30',
  },
  markerPinSelected: {
    transform: [{ scale: 1.15 }],
  },
  markerPinWithMedia: {
    borderColor: '#FF6B6B',
    borderWidth: 3,
  },
  markerPinWithMediaGradient: {
    borderColor: '#FF6B6B',
  },
  markerAvatar: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
  },
  markerAvatarPlaceholder: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C63FF',
  },
  markerAvatarText: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: '#fff',
  },
  // Cluster Marker Styles
  clusterMarker: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.medium,
  },
  clusterMarkerSelected: {
    transform: [{ scale: 1.15 }],
    borderWidth: 3,
  },
  clusterMarkerSmall: {
    width: wp(44),
    height: wp(44),
    borderRadius: wp(22),
  },
  clusterMarkerMedium: {
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
  },
  clusterMarkerLarge: {
    width: wp(60),
    height: wp(60),
    borderRadius: wp(30),
  },
  clusterText: {
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  // Cluster Sheet Styles
  clusterSheet: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xxl,
    paddingBottom: spacing.xxxl,
    maxHeight: hp(500),
  },
  clusterSheetTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  clusterList: {
    maxHeight: hp(400),
  },
  clusterPostCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...SHADOWS.light,
  },
  clusterPostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  clusterPostAvatar: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    marginRight: spacing.sm,
  },
  clusterPostAvatarPlaceholder: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  clusterPostAvatarText: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  clusterPostInfo: {
    flex: 1,
  },
  clusterPostName: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  clusterPostDistance: {
    fontSize: fontSize.xs,
  },
  clusterPostBadge: {
    width: wp(28),
    height: wp(28),
    borderRadius: wp(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterPostText: {
    fontSize: fontSize.md,
    marginBottom: spacing.xs,
  },
  clusterPostExpiry: {
    fontSize: fontSize.xs,
  },
  clusterMediaScroll: {
    marginVertical: spacing.xs,
  },
  clusterMediaThumb: {
    marginRight: spacing.xs,
  },
  clusterMediaImage: {
    width: wp(48),
    height: wp(48),
    borderRadius: borderRadius.sm,
  },
  // Bottom Sheet Styles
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
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
    marginRight: spacing.md,
  },
  userAvatarPlaceholder: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  userAvatarText: {
    fontSize: fontSize.xl,
    fontWeight: '600',
  },
  userName: {
    fontSize: fontSize.xl,
    fontWeight: '600',
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    backgroundColor: 'rgba(255, 193, 7, 0.15)',
  },
  ratingText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  distance: {
    fontSize: fontSize.sm,
    marginTop: hp(2),
  },
  categoryBadge: {
    width: wp(36),
    height: wp(36),
    borderRadius: wp(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  postText: {
    fontSize: fontSize.xl,
    fontWeight: '500',
    marginBottom: spacing.md,
  },
  postMedia: {
    width: '100%',
    height: hp(200),
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  sheetMeta: {
    flexDirection: 'row',
    marginBottom: spacing.xxl,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    fontSize: fontSize.sm,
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
    paddingVertical: hp(12),
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.xs,
  },
  chatButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(12),
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.xs,
  },
  deleteButtonDisabled: {
    opacity: 0.6,
  },
  deleteButtonText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  // Marker Container with Name
  markerContainer: {
    alignItems: 'center',
  },
  markerTextContainer: {
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(4),
    borderRadius: borderRadius.lg,
    marginBottom: hp(4),
    width: wp(140),
    ...SHADOWS.medium,
  },
  markerText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: fontSize.xs * 1.2,
  },
  markerName: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    marginTop: hp(2),
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(2),
    borderRadius: borderRadius.md,
  },
  activeBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: wp(14),
    height: wp(14),
    borderRadius: wp(7),
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
    backgroundColor: '#22C55E',
  },
  expiringBadge: {
    position: 'absolute',
    top: wp(-8),
    right: wp(-8),
    width: wp(18),
    height: wp(18),
    borderRadius: wp(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  // People Nearby Header
  peopleNearbyHeader: {
    position: 'absolute',
    top: hp(100),
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  peopleNearbyContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    ...SHADOWS.medium,
  },
  liveIndicator: {
    marginRight: spacing.xs,
  },
  liveDot: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
  },
  peopleNearbyText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  // Social Proof Styles
  socialProofRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  socialProofItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  socialProofText: {
    fontSize: fontSize.sm,
  },
  // Expiring Soon Badge
  expiringSoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: hp(4),
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
  },
  expiringSoonText: {
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
  // User Avatar Wrapper with Active Badge
  userAvatarWrapper: {
    position: 'relative',
    marginRight: spacing.md,
  },
  sheetActiveBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: wp(16),
    height: wp(16),
    borderRadius: wp(8),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  sheetActiveDot: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
  },
  // Join Button Disabled
  joinButtonDisabled: {
    opacity: 0.6,
  },
  // Center Location Marker
  centerMarkerContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: wp(-20),
    marginTop: hp(-40),
    alignItems: 'center',
  },
  centerMarkerPin: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerMarkerDot: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(6),
  },
  refreshButton: {
    position: 'absolute',
    bottom: hp(60),
    right: spacing.md,
    width: wp(52),
    height: wp(52),
    borderRadius: wp(26),
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.medium,
  },
});
