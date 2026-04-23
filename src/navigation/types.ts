import { Task } from '../config/supabase';

export type AuthStackParamList = {
  PhoneEntry: undefined;
  OtpVerification: { phone: string };
  ProfileSetup: undefined;
  LegalAgreement: undefined;
};

// New Main Tab Navigation (5 tabs)
export type MainTabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  PostTab: undefined;
  MessagesTab: undefined;
  ProfileTab: undefined;
};

// Main Stack (screens accessible from tabs)
export type MainStackParamList = {
  MainTabs: NavigatorProperty;
  Home: undefined;
  Search: undefined;
  CreatePost: undefined;
  PostDetails: { postId: string };
  Messages: undefined;
  Chat: { userId: string; postId?: string };
  Profile: undefined;
  EditProfile: undefined;
  LocationPicker: { mode: 'pickup' | 'drop'; onLocationSelect?: (location: { latitude: number; longitude: number; address: string }) => void } | undefined;
};

// Keep old types for backward compatibility with existing screens
export type UserStackParamList = {
  Home: undefined;
  CreateTask: undefined;
  Payment: { task: Task };
  TaskDetails: { taskId: string };
  TrackTask: { taskId: string };
  TaskHistory: undefined;
  Wallet: undefined;
  Profile: undefined;
};

export type RunnerStackParamList = {
  RunnerHome: undefined;
  TaskList: undefined;
  TaskExecution: { taskId: string };
  RunnerWallet: undefined;
  RunnerProfile: undefined;
};

export type AdminStackParamList = {
  AdminHome: undefined;
  AdminUsers: undefined;
  AdminTasks: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorProperty;
  Main: NavigatorProperty;
  UserApp: NavigatorProperty;
  RunnerApp: NavigatorProperty;
  AdminApp: NavigatorProperty;
};

type NavigatorProperty = {
  screen?: string;
  params?: any;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
