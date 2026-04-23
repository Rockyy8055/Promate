import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  FlatList,
  Keyboard,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useAppStore } from '../../stores/appStore';
import { useTheme } from '../../hooks/useTheme';
import { LocationService } from '../../services/locationService';
import { SHADOWS } from '../../config/theme';
import { ENV } from '../../config/env';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

interface LocationPickerScreenProps {
  navigation: any;
  route: {
    params?: {
      mode?: 'pickup' | 'drop';
      onLocationSelect?: (location: { latitude: number; longitude: number; address: string }) => void;
    };
  };
}

export const LocationPickerScreen: React.FC<LocationPickerScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { location, setLocation } = useAppStore();
  const { colors, isDark } = useTheme();
  const mode = route?.params?.mode || 'default';
  const onLocationSelect = route?.params?.onLocationSelect;
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(
    location.latitude && location.longitude
      ? { latitude: location.latitude, longitude: location.longitude, address: location.address }
      : null
  );
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (!location.latitude) {
        fetchCurrentLocation();
      }
    }
  }, []);

  // Fetch place predictions from Google Places API
  const fetchPlacePredictions = async (input: string) => {
    if (!input || input.length < 1) {
      setPredictions([]);
      setShowPredictions(false);
      return;
    }

    try {
      setIsLoading(true);
      // Pass user's current location for biasing results (only if valid)
      const userLoc = (location.latitude && location.longitude) 
        ? { latitude: location.latitude, longitude: location.longitude }
        : selectedLocation?.latitude && selectedLocation?.longitude
          ? { latitude: selectedLocation.latitude, longitude: selectedLocation.longitude }
          : undefined;
      
      const results = await LocationService.searchLocations(input, userLoc);
      
      const formattedResults: PlacePrediction[] = results.map(res => ({
        place_id: res.place_id,
        description: res.description,
        structured_formatting: {
          main_text: res.main_text,
          secondary_text: res.secondary_text
        }
      }));

      setPredictions(formattedResults);
      setShowPredictions(true);
    } catch (error) {
      console.error('Error fetching predictions:', error);
      setPredictions([]);
      setShowPredictions(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle search input change with debounce
  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }
    
    searchTimeout.current = setTimeout(() => {
      fetchPlacePredictions(text);
    }, 300);
  };

  // Handle prediction selection
  const handlePredictionPress = async (prediction: PlacePrediction) => {
    setSearchQuery(prediction.description);
    setShowPredictions(false);
    setPredictions([]);
    Keyboard.dismiss();
    setIsLoading(true);

    // Use Google Places Details API for accurate coordinates
    const placeDetails = await LocationService.getPlaceDetails(prediction.place_id);
    if (placeDetails) {
      // Use the EXACT name user selected from dropdown (prediction.description)
      const newLoc = {
        latitude: placeDetails.latitude,
        longitude: placeDetails.longitude,
        address: prediction.description, // Exact name from dropdown selection
      };
      setSelectedLocation(newLoc);
      mapRef.current?.animateCamera({
        center: { latitude: placeDetails.latitude, longitude: placeDetails.longitude },
        zoom: 16,
      }, { duration: 800 });
    } else {
      // Fallback to geocoding
      const coords = await LocationService.geocodeAddress(prediction.description);
      if (coords) {
        const newLoc = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          address: prediction.description, // Exact name from dropdown selection
        };
        setSelectedLocation(newLoc);
        mapRef.current?.animateCamera({
          center: { latitude: coords.latitude, longitude: coords.longitude },
          zoom: 16,
        }, { duration: 800 });
      }
    }
    setIsLoading(false);
  };

  const fetchCurrentLocation = async () => {
    setIsLoading(true);
    const result = await LocationService.getCurrentLocation();
    if (result) {
      const newLoc = {
        latitude: result.latitude,
        longitude: result.longitude,
        address: result.address,
      };
      setSelectedLocation(newLoc);
      setSearchQuery(result.address);
      mapRef.current?.animateCamera({
        center: { latitude: result.latitude, longitude: result.longitude },
        zoom: 15,
      }, { duration: 1000 });
    }
    setIsLoading(false);
  };

  const handleSave = () => {
    if (selectedLocation) {
      // If callback provided (from task creation), use it
      if (onLocationSelect) {
        onLocationSelect(selectedLocation);
      } else {
        // Default behavior - save to app store
        setLocation({
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          address: selectedLocation.address,
        });
      }
    }
    navigation.goBack();
  };

  const handleMapPress = async (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setIsLoading(true);
    
    try {
      const address = await LocationService.getAddressFromCoords(latitude, longitude);
      setSelectedLocation({
        latitude,
        longitude,
        address,
      });
      setSearchQuery(address);
    } catch (error) {
      setSelectedLocation({
        latitude,
        longitude,
        address: 'Selected location',
      });
    }
    setIsLoading(false);
  };

  const renderPrediction = ({ item }: { item: PlacePrediction }) => (
    <TouchableOpacity
      style={[styles.predictionItem, { borderBottomColor: colors.gray200 }]}
      onPress={() => handlePredictionPress(item)}
    >
      <Ionicons name="location-outline" size={iconSize.sm} color={colors.gray500} />
      <View style={styles.predictionText}>
        <Text style={[styles.predictionMainText, { color: colors.gray900 }]} numberOfLines={1}>{item.structured_formatting.main_text}</Text>
        <Text style={[styles.predictionSecondaryText, { color: colors.gray500 }]} numberOfLines={1}>
          {item.structured_formatting.secondary_text}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top || spacing.md, backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={iconSize.md} color={colors.gray700} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={[styles.headerTitle, { color: colors.gray900 }]}>
          {mode === 'pickup' ? 'Select Pickup Location' : mode === 'drop' ? 'Select Drop Location' : 'Set Location'}
        </Text>
          <Text style={[styles.headerSubtitle, { color: colors.gray500 }]}>
          {mode === 'pickup' ? 'Choose where the runner should pick up' : mode === 'drop' ? 'Choose where the runner should deliver' : 'Select your primary location for finding and creating tasks'}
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
            placeholder="Search for area, street name..."
            value={searchQuery}
            onChangeText={handleSearchChange}
            placeholderTextColor={colors.gray400}
            onFocus={() => predictions.length > 0 && setShowPredictions(true)}
          />
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setPredictions([]);
                setShowPredictions(false);
              }}
            >
              <Ionicons name="close-circle" size={iconSize.sm} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>

        {/* Predictions Dropdown */}
        {showPredictions && predictions.length > 0 && (
          <View style={[styles.predictionsContainer, { backgroundColor: colors.surface }]}>
            <FlatList
              data={predictions}
              renderItem={renderPrediction}
              keyExtractor={(item, index) => item.place_id || index.toString()}
              style={styles.predictionsList}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        )}
      </View>

      {/* Current Location Button */}
      <TouchableOpacity style={[styles.currentLocationButton, { backgroundColor: colors.surface }]} onPress={fetchCurrentLocation}>
        <Ionicons name="locate" size={iconSize.sm} color={colors.primary} />
        <View style={styles.currentLocationText}>
          <Text style={[styles.currentLocationTitle, { color: colors.gray900 }]}>Use current location</Text>
          <Text style={[styles.currentLocationSubtitle, { color: colors.gray500 }]} numberOfLines={1}>
            {location.address || 'Tap to fetch your location'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Map */}
      <View style={styles.mapContainer}>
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
          initialRegion={{
            latitude: selectedLocation?.latitude || 12.9716,
            longitude: selectedLocation?.longitude || 77.5946,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
          onPress={handleMapPress}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {selectedLocation && (
            <Marker
              coordinate={{
                latitude: selectedLocation.latitude,
                longitude: selectedLocation.longitude,
              }}
              pinColor={colors.primary}
            />
          )}
        </MapView>
      </View>

      {/* Selected Location Display */}
      {selectedLocation && (
        <View style={[styles.selectedLocationContainer, { backgroundColor: colors.surface }]}>
          <Ionicons name="location" size={iconSize.sm} color={colors.primary} />
          <Text style={[styles.selectedLocationText, { color: colors.gray700 }]} numberOfLines={2}>
            {selectedLocation.address}
          </Text>
        </View>
      )}

      {/* Save Button */}
      <View style={[styles.saveContainer, { backgroundColor: colors.surface, borderTopColor: colors.gray200, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <TouchableOpacity
          style={[styles.saveButton, !selectedLocation && styles.saveButtonDisabled, { backgroundColor: selectedLocation ? colors.primary : colors.gray300 }]}
          onPress={handleSave}
          disabled={!selectedLocation}
        >
          <Text style={styles.saveButtonText}>Confirm Location</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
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
    zIndex: 100,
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
  predictionsContainer: {
    position: 'absolute',
    top: hp(65),
    left: spacing.md,
    right: spacing.md,
    borderRadius: borderRadius.lg,
    maxHeight: hp(250),
    ...SHADOWS.medium,
    zIndex: 101,
  },
  predictionsList: {
    borderRadius: borderRadius.lg,
  },
  predictionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  predictionText: {
    flex: 1,
  },
  predictionMainText: {
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  predictionSecondaryText: {
    fontSize: fontSize.sm,
    marginTop: hp(2),
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    ...SHADOWS.light,
  },
  currentLocationText: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  currentLocationTitle: {
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  currentLocationSubtitle: {
    fontSize: fontSize.xs,
    marginTop: hp(2),
  },
  mapContainer: {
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
  selectedLocationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
    ...SHADOWS.light,
  },
  selectedLocationText: {
    flex: 1,
    fontSize: fontSize.md,
    lineHeight: hp(20),
  },
  saveContainer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  saveButton: {
    borderRadius: borderRadius.lg,
    paddingVertical: hp(14),
    alignItems: 'center',
  },
  saveButtonDisabled: {
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
});
