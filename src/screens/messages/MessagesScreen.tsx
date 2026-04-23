import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../hooks/useTheme';
import { SHADOWS } from '../../config/theme';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { getConversations, Conversation, MATE_BOT_ID } from '../../services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Mate bot conversation
const MATE_BOT_CONVERSATION: Conversation = {
  id: MATE_BOT_ID,
  user_id: '',
  other_user_id: MATE_BOT_ID,
  other_user_name: 'Mate',
  other_user_avatar: null,
  last_message: 'Hey! I\'m Mate, your Promate assistant. Tap to chat!',
  last_message_time: new Date().toISOString(),
  unread_count: 0,
};

export const MessagesScreen: React.FC = ({ navigation }: any) => {
  const { user } = useAuthStore();
  const { colors, isDark } = useTheme();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    setIsLoading(true);
    const result = await getConversations();
    if (result.success && result.data) {
      setConversations(result.data);
    } else {
      setConversations([]);
    }
    setIsLoading(false);
  };

  const handleChatPress = (conversation: Conversation) => {
    // Check if this is Mate bot
    if (conversation.other_user_id === MATE_BOT_ID) {
      navigation.navigate('MateChat');
      return;
    }
    
    navigation.navigate('Chat', { 
      receiverId: conversation.other_user_id,
      receiverName: conversation.other_user_name,
      receiverAvatar: conversation.other_user_avatar
    });
  };

  const getTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const renderConversation = ({ item }: { item: Conversation }) => {
    const isMateBot = item.other_user_id === MATE_BOT_ID;
    
    return (
      <TouchableOpacity
        style={[
          styles.conversationItem, 
          { backgroundColor: colors.surface, borderBottomColor: isDark ? colors.gray100 : colors.gray50 },
          isMateBot && styles.mateBotItem
        ]}
        onPress={() => handleChatPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.avatarContainer}>
          {isMateBot ? (
            <View style={[styles.avatarPlaceholder, { backgroundColor: '#FFD700' }]}>
              <Ionicons name="sparkles" size={24} color="#000" />
            </View>
          ) : item.other_user_avatar ? (
            <Image source={{ uri: item.other_user_avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
              <Text style={styles.avatarText}>{item.other_user_name.charAt(0)}</Text>
            </View>
          )}
          {item.unread_count > 0 && (
            <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.unreadText}>{item.unread_count}</Text>
            </View>
          )}
        </View>

        <View style={styles.conversationContent}>
          <View style={styles.conversationHeader}>
            <View style={styles.nameRow}>
              <Text style={[styles.userName, { color: colors.gray900 }]}>{item.other_user_name}</Text>
              {isMateBot && (
                <View style={styles.botBadge}>
                  <Text style={styles.botBadgeText}>AI</Text>
                </View>
              )}
            </View>
            <Text style={[styles.timestamp, { color: colors.gray400 }]}>{getTimeAgo(item.last_message_time)}</Text>
          </View>
          <Text style={[styles.lastMessage, { color: colors.gray500 }]} numberOfLines={1}>
            {item.last_message}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: isDark ? colors.gray200 : colors.gray100 }]}>
        <Text style={[styles.headerTitle, { color: colors.gray900 }]}>Messages</Text>
      </View>

      {/* Conversations List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={[MATE_BOT_CONVERSATION, ...conversations]}
          renderItem={renderConversation}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onRefresh={loadConversations}
          refreshing={isLoading}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={64} color={colors.gray300} />
              <Text style={[styles.emptyTitle, { color: colors.gray600 }]}>No messages yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.gray400 }]}>
                Start a conversation by tapping on a post
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: fontSize.h2,
    fontWeight: '700',
  },
  listContent: {
    paddingVertical: spacing.sm,
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  mateBotItem: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  botBadge: {
    backgroundColor: '#FFD700',
    paddingHorizontal: wp(6),
    paddingVertical: hp(2),
    borderRadius: wp(4),
  },
  botBadgeText: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: '#000',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: spacing.md,
  },
  avatar: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
  },
  avatarPlaceholder: {
    width: wp(48),
    height: wp(48),
    borderRadius: wp(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: fontSize.xl,
    fontWeight: '600',
  },
  unreadBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    borderRadius: wp(10),
    paddingHorizontal: wp(6),
    paddingVertical: hp(2),
    minWidth: wp(20),
    alignItems: 'center',
  },
  unreadText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  conversationContent: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp(4),
  },
  userName: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: fontSize.sm,
  },
  lastMessage: {
    fontSize: fontSize.md,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(80),
  },
  emptyTitle: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    marginTop: spacing.xl,
  },
  emptySubtitle: {
    fontSize: fontSize.md,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
