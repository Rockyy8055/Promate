import * as Location from 'expo-location';
import { useAppStore } from '../stores/appStore';
import { ENV } from '../config/env';

export class LocationService {
  static async requestPermissions(): Promise<boolean> {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  }

  static async getCurrentLocation(): Promise<{
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    pincode: string;
  } | null> {
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        throw new Error('Location permission denied');
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = location.coords;

      // Reverse geocode
      const [addressResult] = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      const address = addressResult
        ? `${addressResult.name || ''}, ${addressResult.street || ''}, ${addressResult.city || ''}`
            .replace(/^,\s*/, '')
            .replace(/,\s*$/, '')
        : 'Unknown location';

      return {
        latitude,
        longitude,
        address,
        city: addressResult?.city || addressResult?.region || '',
        pincode: addressResult?.postalCode || '',
      };
    } catch (error) {
      console.error('Error getting location:', error);
      return null;
    }
  }

  static async geocodeAddress(address: string): Promise<{
    latitude: number;
    longitude: number;
  } | null> {
    try {
      // Use Google Geocoding API for better accuracy
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${ENV.GOOGLE_MAPS_API_KEY}&components=country:IN`
      );
      const data = await response.json();
      
      if (data.status === 'OK' && data.results[0]) {
        return {
          latitude: data.results[0].geometry.location.lat,
          longitude: data.results[0].geometry.location.lng,
        };
      }
      
      // Fallback to expo-location
      const results = await Location.geocodeAsync(address);
      if (results.length > 0) {
        return {
          latitude: results[0].latitude,
          longitude: results[0].longitude,
        };
      }
      return null;
    } catch (error) {
      console.error('Error geocoding address:', error);
      return null;
    }
  }

  static async searchLocations(query: string, userLocation?: { latitude: number; longitude: number }): Promise<Array<{ description: string; place_id: string; main_text: string; secondary_text: string }>> {
    try {
      if (!query || query.length < 1) return [];
      
      // Use Google Places Autocomplete API for proper suggestions
      let url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&key=${ENV.GOOGLE_MAPS_API_KEY}&components=country:in&language=en`;
      
      // Bias results towards user's current location if available
      if (userLocation?.latitude && userLocation?.longitude) {
        url += `&location=${userLocation.latitude},${userLocation.longitude}&radius=50000`;
      }
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.predictions) {
        return data.predictions.slice(0, 10).map((prediction: any) => ({
          description: prediction.description,
          place_id: prediction.place_id,
          main_text: prediction.structured_formatting?.main_text || prediction.terms?.[0]?.value || query,
          secondary_text: prediction.structured_formatting?.secondary_text || prediction.terms?.slice(1).map((t: any) => t.value).join(', ') || '',
        }));
      }
      
      // If no results or API error, return empty array
      if (data.status === 'ZERO_RESULTS') {
        return [];
      }
      
      console.warn('Places API status:', data.status, data.error_message || '');
      return [];
    } catch (error) {
      console.error('Error searching locations:', error);
      return [];
    }
  }

  static async getPlaceDetails(placeId: string): Promise<{ latitude: number; longitude: number; address: string } | null> {
    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&key=${ENV.GOOGLE_MAPS_API_KEY}&fields=geometry,formatted_address`
      );
      const data = await response.json();
      
      if (data.status === 'OK' && data.result) {
        return {
          latitude: data.result.geometry.location.lat,
          longitude: data.result.geometry.location.lng,
          address: data.result.formatted_address,
        };
      }
      return null;
    } catch (error) {
      console.error('Error getting place details:', error);
      return null;
    }
  }

  static async getAddressFromCoords(latitude: number, longitude: number): Promise<string> {
    try {
      const [addressResult] = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (addressResult) {
        return `${addressResult.name || ''}, ${addressResult.street || ''}, ${addressResult.city || ''}`
          .replace(/^,\s*/, '')
          .replace(/,\s*$/, '');
      }
      return 'Selected location';
    } catch (error) {
      console.error('Error reverse geocoding:', error);
      return 'Selected location';
    }
  }
}
