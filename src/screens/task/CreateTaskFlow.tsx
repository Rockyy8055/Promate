import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Animated,
  Dimensions,
  Platform,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { SHADOWS } from '../../config/theme';
import { useAppStore } from '../../stores/appStore';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../hooks/useTheme';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import { LocationService } from '../../services/locationService';
import { 
  calculatePrice, 
  enhanceTaskWithAI, 
  createTask, 
  PricingOptions,
  TaskCategory,
  EnhancedTask 
} from '../../services/api';

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');

type Step = 'pickup' | 'drop' | 'details' | 'price' | 'searching';

interface LocationData {
  address: string;
  latitude: number;
  longitude: number;
}

export const CreateTaskFlow: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { location: homeLocation } = useAppStore();
  const { isAuthenticated, session } = useAuthStore();
  const { colors, isDark } = useTheme();
  const [step, setStep] = useState<Step>('pickup');
  
  // Initialize pickup with home location if available
  const [pickup, setPickup] = useState<LocationData | null>(
    (homeLocation.latitude && homeLocation.longitude) ? {
      address: homeLocation.address || 'Home',
      latitude: homeLocation.latitude,
      longitude: homeLocation.longitude
    } : null
  );
  
  // Initialize drop with home location (drop is always home)
  const [drop, setDrop] = useState<LocationData | null>(
    (homeLocation.latitude && homeLocation.longitude) ? {
      address: homeLocation.address || 'Home',
      latitude: homeLocation.latitude,
      longitude: homeLocation.longitude
    } : null
  );
  const [description, setDescription] = useState('');
  const [enhancedTask, setEnhancedTask] = useState<EnhancedTask | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedPriceTier, setSelectedPriceTier] = useState<'budget' | 'recommended' | 'priority'>('recommended');
  const [pricingData, setPricingData] = useState<PricingOptions | null>(null);
  const [isCalculatingPrice, setIsCalculatingPrice] = useState(false);
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ description: string; place_id: string }>>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [mapRegion, setMapRegion] = useState({
    latitude: homeLocation.latitude || 12.9716,
    longitude: homeLocation.longitude || 77.5946,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  });

  const mapRef = useRef<MapView>(null);
  const spinAnim = useRef(new Animated.Value(0)).current;

  // Sync map region when location or step changes
  useEffect(() => {
    const targetLoc = step === 'pickup' ? pickup : drop;
    if (targetLoc) {
      const newRegion = {
        latitude: targetLoc.latitude,
        longitude: targetLoc.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      };
      setMapRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 1000);
    }
  }, [step]);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length > 0) {
      setIsSearching(true);
      // Pass current location for biasing results
      const userLoc = (homeLocation.latitude && homeLocation.longitude)
        ? { latitude: homeLocation.latitude, longitude: homeLocation.longitude }
        : pickup?.latitude && pickup?.longitude
          ? { latitude: pickup.latitude, longitude: pickup.longitude }
          : undefined;
      const results = await LocationService.searchLocations(query, userLoc);
      setSearchResults(results);
      setIsSearching(false);
    } else {
      setSearchResults([]);
    }
  };

  const selectSearchResult = async (result: { description: string; place_id: string; main_text?: string; secondary_text?: string }) => {
    setIsSearching(true);
    
    // Use Google Places Details API for accurate coordinates
    const placeDetails = await LocationService.getPlaceDetails(result.place_id);
    if (placeDetails) {
      // Use the EXACT name user selected from dropdown (result.description)
      const newLoc = {
        address: result.description, // Exact name from dropdown selection
        latitude: placeDetails.latitude,
        longitude: placeDetails.longitude,
      };
      
      if (step === 'pickup') {
        setPickup(newLoc);
      } else {
        setDrop(newLoc);
      }
      
      mapRef.current?.animateCamera({
        center: { latitude: placeDetails.latitude, longitude: placeDetails.longitude },
        zoom: 16,
      }, { duration: 800 });
      
      setSearchQuery('');
      setSearchResults([]);
    } else {
      // Fallback to geocoding
      const coords = await LocationService.geocodeAddress(result.description);
      if (coords) {
        const newLoc = {
          address: result.description, // Exact name from dropdown selection
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        
        if (step === 'pickup') {
          setPickup(newLoc);
        } else {
          setDrop(newLoc);
        }
        
        mapRef.current?.animateCamera({
          center: { latitude: coords.latitude, longitude: coords.longitude },
          zoom: 16,
        }, { duration: 800 });
        
        setSearchQuery('');
        setSearchResults([]);
      }
    }
    setIsSearching(false);
  };

  const startSpinning = () => {
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    ).start();
  };

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const handleMapPress = async (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    const address = await LocationService.getAddressFromCoords(latitude, longitude);
    const newLoc = { address, latitude, longitude };
    
    if (step === 'pickup') {
      setPickup(newLoc);
    } else if (step === 'drop') {
      setDrop(newLoc);
    }
  };

  // Enhance task description with AI
  const enhanceWithAI = async () => {
    if (!description.trim()) {
      Alert.alert('Error', 'Please enter a task description first');
      return;
    }

    setIsEnhancing(true);
    try {
      const result = await enhanceTaskWithAI(description);

      if (result.success && result.data?.enhanced) {
        const enhanced = result.data.enhanced;
        setEnhancedTask(enhanced);
        // Update description with enhanced version
        const combinedDescription = enhanced.description || description;
        setDescription(combinedDescription);
        Alert.alert('Success', 'Task enhanced with AI!', [
          { text: 'OK', onPress: () => {} }
        ]);
      } else {
        Alert.alert('Error', result.error || 'Failed to enhance task');
      }
    } catch (error) {
      console.error('Enhance error:', error);
      Alert.alert('Error', 'Failed to connect to AI service');
    } finally {
      setIsEnhancing(false);
    }
  };

  // Pick image from gallery
  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (!permissionResult.granted) {
      Alert.alert('Permission Required', 'Please allow access to your photo library');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  // Calculate price when moving to price step
  const fetchPricing = async () => {
    if (!pickup || !drop) return;
    
    setIsCalculatingPrice(true);
    try {
      const category: TaskCategory = enhancedTask?.category || 'delivery';
      const result = await calculatePrice(
        pickup.latitude,
        pickup.longitude,
        drop.latitude,
        drop.longitude,
        category,
        'normal',
        true // Use Google Maps for accurate distance
      );
      
      if (result.success && result.data) {
        setPricingData(result.data);
      } else {
        // Fallback to default pricing
        console.error('Price calculation failed:', result.error);
      }
    } catch (error) {
      console.error('Price calculation error:', error);
    } finally {
      setIsCalculatingPrice(false);
    }
  };

  // Create task and submit
  const handleCreateTask = async () => {
    if (!pickup || !drop || !pricingData) {
      Alert.alert('Error', 'Missing required information');
      return;
    }

    // Check if user is authenticated
    if (!isAuthenticated || !session) {
      Alert.alert(
        'Login Required',
        'Please login to create a task',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Auth' as never) }
        ]
      );
      return;
    }

    setIsCreatingTask(true);
    try {
      const selectedPrice = pricingData[selectedPriceTier];
      
      const result = await createTask({
        title: enhancedTask?.title || description.slice(0, 100),
        description: description,
        category: enhancedTask?.category || 'delivery',
        urgency: 'normal',
        pickup_address: pickup.address,
        pickup_lat: pickup.latitude,
        pickup_lng: pickup.longitude,
        drop_address: drop.address,
        drop_lat: drop.latitude,
        drop_lng: drop.longitude,
        selected_price: selectedPrice,
      });

      if (result.success && result.data) {
        setStep('searching');
        startSpinning();
        setTimeout(() => {
          navigation.navigate('MatchScreen' as never, { taskId: result.data?.id } as never);
        }, 3000);
      } else {
        Alert.alert('Error', result.error || 'Failed to create task');
      }
    } catch (error) {
      console.error('Create task error:', error);
      Alert.alert('Error', 'Failed to create task');
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleBack = () => {
    Keyboard.dismiss();
    if (step === 'pickup') {
      navigation.goBack();
    } else if (step === 'drop') {
      setStep('pickup');
    } else if (step === 'details') {
      setStep('pickup'); // Go back to pickup (skip drop)
    } else if (step === 'price') {
      setStep('details');
    }
  };

  const handleNext = () => {
    Keyboard.dismiss();
    if (step === 'pickup') {
      // Skip drop selection - go directly to details (drop is already set to home)
      setStep('details');
    } else if (step === 'drop') {
      setStep('details');
    } else if (step === 'details') {
      setStep('price');
      fetchPricing();
    } else if (step === 'price') {
      handleCreateTask();
    }
  };

  // Dynamic price options from API
  const priceOptions = pricingData ? [
    { id: 'budget', label: 'Budget', price: `₹${pricingData.budget}`, time: '45-60 min', color: colors.gray500 },
    { id: 'recommended', label: 'Recommended', price: `₹${pricingData.recommended}`, time: '30-45 min', color: colors.primary },
    { id: 'priority', label: 'Priority', price: `₹${pricingData.priority}`, time: '15-30 min', color: colors.accent },
  ] : [
    { id: 'budget', label: 'Budget', price: '₹--', time: '--', color: colors.gray500 },
    { id: 'recommended', label: 'Recommended', price: '₹--', time: '--', color: colors.primary },
    { id: 'priority', label: 'Priority', price: '₹--', time: '--', color: colors.accent },
  ];

  const renderPickupDrop = (type: 'pickup' | 'drop') => (
    <KeyboardAvoidingView 
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top || spacing.md, backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={iconSize.md} color={colors.gray700} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>
            {type === 'pickup' ? 'Select Pickup' : 'Select Drop Location'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {type === 'pickup' 
              ? 'Select the location where you want your item to be picked up from'
              : 'Select the location where you want your item to be delivered'}
          </Text>
        </View>
        <View style={{ width: iconSize.md + spacing.sm }} />
      </View>

      {/* Search */}
      <View style={[styles.searchContainer, { backgroundColor: colors.surface }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.gray100 }]}>
          <Ionicons name="search" size={iconSize.sm} color={colors.gray400} />
          <TextInput
            style={[styles.searchInput, { color: colors.gray900 }]}
            placeholder={type === 'pickup' ? 'Where to pickup from?' : 'Where to deliver?'}
            placeholderTextColor={colors.gray400}
            value={searchQuery}
            onChangeText={handleSearch}
            returnKeyType="search"
          />
          {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
        </View>
        
        {searchResults.length > 0 && (
          <View style={[styles.searchResults, { backgroundColor: colors.surface }]}>
            {searchResults.map((result, index) => (
              <TouchableOpacity
                key={result.place_id || index}
                style={[styles.searchResultItem, { borderBottomColor: colors.gray200 }]}
                onPress={() => selectSearchResult(result)}
              >
                <Ionicons name="location-outline" size={iconSize.sm} color={colors.gray500} />
                <Text style={[styles.searchResultText, { color: colors.gray700 }]} numberOfLines={1}>{result.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Map */}
      <View style={styles.mapWrapper}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          customMapStyle={isDark ? [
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
          ] : undefined}
          region={mapRegion}
          onRegionChangeComplete={setMapRegion}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {pickup && (
            <Marker 
              coordinate={{ latitude: pickup.latitude, longitude: pickup.longitude }} 
              pinColor={colors.secondary} 
              title="Pickup"
            />
          )}
          {drop && (
            <Marker 
              coordinate={{ latitude: drop.latitude, longitude: drop.longitude }} 
              pinColor={colors.error} 
              title="Drop"
            />
          )}
        </MapView>
      </View>

      {/* Selected Location & Confirm Button */}
      <View style={[styles.bottomContainer, { backgroundColor: colors.surface, borderTopColor: colors.gray200, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {(type === 'pickup' ? pickup : drop) && (
          <View style={[styles.selectedLocation, { backgroundColor: colors.gray100 }]}>
            <Ionicons name="checkmark-circle" size={iconSize.sm} color={colors.secondary} />
            <Text style={[styles.selectedLocationText, { color: colors.gray700 }]} numberOfLines={2}>
              {type === 'pickup' ? pickup?.address : drop?.address}
            </Text>
          </View>
        )}
        <TouchableOpacity
          style={[styles.nextButton, { backgroundColor: colors.primary }, !(type === 'pickup' ? pickup : drop) && { backgroundColor: colors.gray300 }]}
          onPress={handleNext}
          disabled={!(type === 'pickup' ? pickup : drop)}
        >
          <Text style={styles.nextButtonText}>Confirm & Continue</Text>
          <Ionicons name="arrow-forward" size={iconSize.sm} color={colors.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );

  const renderDetails = () => (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top || spacing.md, backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={iconSize.md} color={colors.gray700} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>Task Details</Text>
        <View style={{ width: iconSize.md + spacing.sm }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Route Summary */}
        <View style={[styles.routeSummary, { backgroundColor: colors.surface }]}>
          <View style={styles.routePoint}>
            <View style={[styles.routeDot, { backgroundColor: colors.secondary }]} />
            <Text style={[styles.routeText, { color: colors.gray700 }]} numberOfLines={1}>{pickup?.address || 'Pickup location not selected'}</Text>
          </View>
          <View style={[styles.routeLine, { backgroundColor: colors.gray300 }]} />
          <View style={styles.routePoint}>
            <View style={[styles.routeDot, { backgroundColor: colors.error }]} />
            <Text style={[styles.routeText, { color: colors.gray700 }]} numberOfLines={1}>{drop?.address || 'Drop location not selected'}</Text>
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>What needs to be done?</Text>
          <TextInput
            style={[styles.descriptionInput, { backgroundColor: colors.surface, color: colors.gray900, borderColor: colors.gray200 }]}
            placeholder="Describe your task in detail..."
            placeholderTextColor={colors.gray400}
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
          />
          {/* Enhance with AI Button */}
          <TouchableOpacity 
            style={[styles.enhanceButton, { backgroundColor: colors.primary + '15' }, !description.trim() && styles.enhanceButtonDisabled]}
            onPress={enhanceWithAI}
            disabled={!description.trim() || isEnhancing}
          >
            {isEnhancing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="sparkles" size={iconSize.sm} color={colors.primary} />
                <Text style={[styles.enhanceButtonText, { color: colors.primary }]}>Enhance using AI</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Image Upload */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Add Image (Optional)</Text>
          <TouchableOpacity style={[styles.uploadButton, { backgroundColor: colors.surface, borderColor: colors.gray200 }]} onPress={pickImage}>
            {selectedImage ? (
              <Image source={{ uri: selectedImage }} style={styles.previewImage} />
            ) : (
              <>
                <Ionicons name="images-outline" size={iconSize.md} color={colors.gray400} />
                <Text style={[styles.uploadText, { color: colors.gray500 }]}>Upload from Gallery</Text>
              </>
            )}
          </TouchableOpacity>
          {selectedImage && (
            <TouchableOpacity style={styles.removeImageButton} onPress={() => setSelectedImage(null)}>
              <Ionicons name="close-circle" size={iconSize.sm} color={colors.error} />
              <Text style={[styles.removeImageText, { color: colors.error }]}>Remove Image</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomContainer, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <TouchableOpacity
          style={[styles.nextButton, !description && styles.nextButtonDisabled]}
          onPress={handleNext}
          disabled={!description}
        >
          <Text style={styles.nextButtonText}>Continue</Text>
          <Ionicons name="arrow-forward" size={iconSize.sm} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderPrice = () => (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top || spacing.md, backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={iconSize.md} color={colors.gray700} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>Choose Speed</Text>
        <View style={{ width: iconSize.md + spacing.sm }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Route Summary */}
        <View style={[styles.routeSummary, { backgroundColor: colors.surface }]}>
          <View style={styles.routePoint}>
            <View style={[styles.routeDot, { backgroundColor: colors.secondary }]} />
            <Text style={[styles.routeText, { color: colors.gray700 }]} numberOfLines={1}>{pickup?.address}</Text>
          </View>
          <View style={[styles.routeLine, { backgroundColor: colors.gray300 }]} />
          <View style={styles.routePoint}>
            <View style={[styles.routeDot, { backgroundColor: colors.error }]} />
            <Text style={[styles.routeText, { color: colors.gray700 }]} numberOfLines={1}>{drop?.address}</Text>
          </View>
          {pricingData && (
            <Text style={[styles.distanceText, { color: colors.gray500 }]}>
              Distance: {pricingData.distance_km.toFixed(1)} km
            </Text>
          )}
        </View>

        {/* Price Options */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.gray900 }]}>Select Delivery Speed</Text>
          
          {isCalculatingPrice ? (
            <View style={[styles.loadingContainer, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.gray500 }]}>Calculating best prices...</Text>
            </View>
          ) : (
            priceOptions.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.priceCard,
                  { backgroundColor: colors.surface },
                  selectedPriceTier === option.id && { borderColor: option.color, borderWidth: 2 },
                ]}
                onPress={() => setSelectedPriceTier(option.id as any)}
              >
                <View style={styles.priceInfo}>
                  <View style={[styles.priceBadge, { backgroundColor: option.color + '20' }]}>
                    {option.id === 'priority' && <Ionicons name="flash" size={14} color={option.color} />}
                    <Text style={[styles.priceLabel, { color: option.color }]}>{option.label}</Text>
                  </View>
                  <Text style={[styles.priceTime, { color: colors.gray500 }]}>{option.time}</Text>
                </View>
                <Text style={[styles.priceAmount, { color: colors.gray900 }]}>{option.price}</Text>
                {selectedPriceTier === option.id && (
                  <Ionicons name="checkmark-circle" size={iconSize.sm} color={option.color} style={styles.priceCheck} />
                )}
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomContainer, { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.totalContainer}>
          <Text style={[styles.totalLabel, { color: colors.gray600 }]}>Total Amount</Text>
          <Text style={[styles.totalAmount, { color: colors.gray900 }]}>
            {pricingData ? priceOptions.find(p => p.id === selectedPriceTier)?.price : '₹--'}
          </Text>
        </View>
        <TouchableOpacity 
          style={[styles.nextButton, (!pricingData || isCreatingTask) && styles.nextButtonDisabled]} 
          onPress={handleNext}
          disabled={!pricingData || isCreatingTask}
        >
          {isCreatingTask ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Text style={styles.nextButtonText}>Find a Mate</Text>
              <Ionicons name="search" size={iconSize.sm} color={COLORS.white} />
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSearching = () => (
    <View style={styles.container}>
      <View style={styles.searchingContent}>
        <Animated.View style={[styles.searchingIcon, { transform: [{ rotate: spin }] }]}>
          <Ionicons name="search" size={64} color={COLORS.primary} />
        </Animated.View>
        <Text style={styles.searchingTitle}>Finding a mate near you...</Text>
        <Text style={styles.searchingSubtitle}>
          We're matching you with the best available runner
        </Text>
        <View style={styles.searchingDots}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
        </View>
      </View>
    </View>
  );

  if (step === 'pickup' || step === 'drop') {
    return renderPickupDrop(step);
  }
  if (step === 'details') {
    return renderDetails();
  }
  if (step === 'price') {
    return renderPrice();
  }
  return renderSearching();
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
  },
  headerTextContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: fontSize.xs,
    textAlign: 'center',
    marginTop: hp(2),
  },
  searchContainer: {
    padding: spacing.md,
    zIndex: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? hp(12) : hp(8),
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.md,
  },
  searchResults: {
    position: 'absolute',
    top: hp(65),
    left: spacing.md,
    right: spacing.md,
    borderRadius: borderRadius.lg,
    ...SHADOWS.medium,
    zIndex: 100,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  searchResultText: {
    flex: 1,
    fontSize: fontSize.md,
  },
  mapWrapper: {
    flex: 1,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    ...SHADOWS.medium,
  },
  map: {
    flex: 1,
  },
  bottomContainer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  selectedLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  selectedLocationText: {
    flex: 1,
    fontSize: fontSize.md,
    lineHeight: hp(20),
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    gap: spacing.sm,
  },
  nextButtonDisabled: {
  },
  nextButtonText: {
    color: '#ffffff',
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: spacing.screen,
  },
  section: {
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  routeSummary: {
    borderRadius: borderRadius.xl,
    padding: spacing.screen,
    marginBottom: spacing.xl,
    ...SHADOWS.light,
  },
  routePoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  routeDot: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
  },
  routeText: {
    flex: 1,
    fontSize: fontSize.md,
  },
  routeLine: {
    width: wp(2),
    height: hp(15),
    marginLeft: wp(4),
    marginVertical: hp(2),
  },
  descriptionInput: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    fontSize: fontSize.md,
    minHeight: hp(100),
    textAlignVertical: 'top',
    ...SHADOWS.light,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    gap: spacing.sm,
    borderStyle: 'dashed',
    borderWidth: 1,
  },
  uploadText: {
    fontSize: fontSize.md,
  },
  priceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.xl,
    padding: spacing.screen,
    marginBottom: spacing.sm,
    ...SHADOWS.light,
  },
  priceInfo: {
    flex: 1,
  },
  priceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: wp(10),
    paddingVertical: hp(4),
    borderRadius: borderRadius.lg,
    gap: wp(4),
    marginBottom: hp(4),
  },
  priceLabel: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  priceTime: {
    fontSize: fontSize.sm,
  },
  priceAmount: {
    fontSize: fontSize.h2,
    fontWeight: '700',
  },
  priceCheck: {
    marginLeft: spacing.sm,
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  totalLabel: {
    fontSize: fontSize.lg,
  },
  totalAmount: {
    fontSize: fontSize.h2,
    fontWeight: '700',
  },
  searchingContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  searchingIcon: {
    marginBottom: spacing.xxl,
  },
  searchingTitle: {
    fontSize: fontSize.h2,
    fontWeight: '600',
    color: COLORS.gray900,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  searchingSubtitle: {
    fontSize: fontSize.lg,
    color: COLORS.gray500,
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },
  searchingDots: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dot: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    backgroundColor: COLORS.gray300,
  },
  dotActive: {
    backgroundColor: COLORS.primary,
  },
  enhanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '15',
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  enhanceButtonDisabled: {
    opacity: 0.5,
  },
  enhanceButtonText: {
    fontSize: fontSize.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  previewImage: {
    width: '100%',
    height: hp(150),
    borderRadius: borderRadius.lg,
    resizeMode: 'cover',
  },
  removeImageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  removeImageText: {
    fontSize: fontSize.sm,
    color: COLORS.error,
  },
  distanceText: {
    fontSize: fontSize.sm,
    color: COLORS.gray500,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    borderRadius: borderRadius.xl,
  },
  loadingText: {
    fontSize: fontSize.md,
    marginTop: spacing.md,
  },
});
