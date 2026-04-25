import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeMode } from '../config/theme';
import { Post, CreatePostData } from '../types/post';

interface LocationState {
  latitude: number | null;
  longitude: number | null;
  address: string;
  city: string;
  pincode: string;
  isLoading: boolean;
}

interface AppState {
  // Location
  location: LocationState;
  setLocation: (location: Partial<LocationState>) => void;
  clearLocation: () => void;
  
  // Theme
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  
  // Terms acceptance
  termsAccepted: boolean;
  setTermsAccepted: (accepted: boolean) => void;
  checkLocalTermsAcceptance: () => Promise<void>;
  
  // Nearby Posts
  nearbyPosts: Post[];
  setNearbyPosts: (posts: Post[]) => void;
  
  // My Posts
  myPosts: Post[];
  setMyPosts: (posts: Post[]) => void;
  
  // Selected post for bottom sheet
  selectedPost: Post | null;
  setSelectedPost: (post: Post | null) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Location
  location: {
    latitude: null,
    longitude: null,
    address: '',
    city: '',
    pincode: '',
    isLoading: false,
  },
  setLocation: (locationData) => set((state) => ({
    location: { ...state.location, ...locationData }
  })),
  clearLocation: () => set({
    location: {
      latitude: null,
      longitude: null,
      address: '',
      city: '',
      pincode: '',
      isLoading: false,
    }
  }),
  
  // Theme (default to light)
  themeMode: 'light',
  setThemeMode: (mode) => set({ themeMode: mode }),
  
  // Terms acceptance
  termsAccepted: false,
  setTermsAccepted: (accepted) => {
    AsyncStorage.setItem('terms_accepted', accepted ? 'true' : 'false');
    set({ termsAccepted: accepted });
  },
  checkLocalTermsAcceptance: async () => {
    try {
      const accepted = await AsyncStorage.getItem('terms_accepted');
      set({ termsAccepted: accepted === 'true' });
    } catch (error) {
      console.error('Error checking terms acceptance:', error);
    }
  },
  
  // Nearby Posts
  nearbyPosts: [],
  setNearbyPosts: (posts) => set({ nearbyPosts: posts }),
  
  // My Posts
  myPosts: [],
  setMyPosts: (posts) => set({ myPosts: posts }),
  
  // Selected post
  selectedPost: null,
  setSelectedPost: (post) => set({ selectedPost: post }),
}));
