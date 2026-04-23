import React, { createContext, useContext, useState, useCallback } from 'react';
import { NotificationBanner, NotificationData } from './NotificationBanner';

interface NotificationContextType {
  showNotification: (notification: Omit<NotificationData, 'id'>) => void;
  dismissNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return context;
};

interface NotificationProviderProps {
  children: React.ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);

  const showNotification = useCallback((notification: Omit<NotificationData, 'id'>) => {
    const id = `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setNotifications(prev => [...prev, { ...notification, id }]);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  return (
    <NotificationContext.Provider value={{ showNotification, dismissNotification }}>
      {children}
      {notifications.map((notification, index) => (
        <NotificationBanner
          key={notification.id}
          notification={notification}
          onDismiss={() => dismissNotification(notification.id)}
          onPress={() => {
            // Handle notification press - could navigate to relevant screen
            dismissNotification(notification.id);
          }}
        />
      ))}
    </NotificationContext.Provider>
  );
};

// Helper functions for common notification types
export const NotificationHelpers = {
  newActivityNearby: (activityText: string, distance: string): Omit<NotificationData, 'id'> => ({
    type: 'new_activity',
    title: 'New Activity Nearby',
    message: `${activityText} - ${distance} away`,
  }),
  
  matchFound: (count: number): Omit<NotificationData, 'id'> => ({
    type: 'match_found',
    title: 'Match Found!',
    message: `${count} people nearby interested in similar activities`,
  }),
  
  someoneInteracted: (userName: string, activityText: string): Omit<NotificationData, 'id'> => ({
    type: 'interaction',
    title: `${userName} joined your activity`,
    message: activityText,
  }),
};
