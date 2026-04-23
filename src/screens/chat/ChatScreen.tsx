import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Audio from 'expo-av';
import * as Haptics from 'expo-haptics';
import { COLORS, SHADOWS } from '../../config/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../stores/authStore';
import { wp, hp, spacing, borderRadius, iconSize, fontSize } from '../../utils/responsive';
import { 
  getDirectMessages, 
  sendDirectMessage,
  subscribeToDirectMessages,
  markMessagesAsRead,
  Message as ApiMessage 
} from '../../services/api';
import { supabase } from '../../config/supabase';

interface ChatScreenProps {
  navigation: any;
  route: any;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({ navigation, route }) => {
  const { receiverId, receiverName, receiverAvatar } = route.params || {};
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [showMediaOptions, setShowMediaOptions] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!receiverId || !user?.id) return;
    
    loadMessages();
    markAsRead();
    
    // Subscribe to new messages
    const channel = subscribeToDirectMessages(user.id, receiverId, (payload) => {
      const newMessage = payload.new as ApiMessage;
      setMessages(prev => {
        // Avoid duplicates
        if (prev.some(m => m.id === newMessage.id)) return prev;
        return [...prev, newMessage];
      });
      // Mark as read if received
      if (newMessage.sender_id === receiverId) {
        markAsRead();
      }
    });

    return () => {
      supabase.removeChannel(channel);
      if (recording) {
        recording.stopAndUnloadAsync();
      }
    };
  }, [receiverId, user?.id]);

  const markAsRead = async () => {
    if (receiverId) {
      await markMessagesAsRead(receiverId);
    }
  };

  const loadMessages = async () => {
    setIsLoading(true);
    const result = await getDirectMessages(receiverId);
    if (result.success && result.data) {
      setMessages(result.data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const handleSend = async () => {
    if (!inputText.trim() || isSending || !receiverId) {
      console.log('[Chat] Cannot send - inputText:', inputText.trim(), 'isSending:', isSending, 'receiverId:', receiverId);
      return;
    }

    setIsSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const messageText = inputText.trim();
    setInputText('');

    console.log('[Chat] Sending message to:', receiverId, 'text:', messageText);
    const result = await sendDirectMessage(receiverId, messageText);
    console.log('[Chat] Send result:', result);
    
    if (!result.success) {
      setInputText(messageText);
      Alert.alert('Error', result.error || 'Failed to send message');
    } else if (result.data) {
      console.log('[Chat] Message sent successfully:', result.data.id);
      setMessages(prev => [...prev, result.data!]);
    }
    setIsSending(false);
  };

  const handlePickImage = async (useCamera: boolean = false) => {
    setShowMediaOptions(false);
    
    const permissionResult = useCamera 
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (!permissionResult.granted) {
      Alert.alert('Permission Required', 'Please grant camera/photo library access');
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });

    if (!result.canceled && result.assets[0]) {
      await uploadAndSendMedia(result.assets[0].uri, 'image');
    }
  };

  const handlePickVideo = async () => {
    setShowMediaOptions(false);
    
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permission Required', 'Please grant photo library access');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      videoQuality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      await uploadAndSendMedia(result.assets[0].uri, 'video');
    }
  };

  const uploadAndSendMedia = async (uri: string, type: 'image' | 'video') => {
    if (!receiverId || isSending) return;
    
    setIsSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `messages/${user?.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('media')
        .upload(filePath, blob);

      if (uploadError) {
        Alert.alert('Error', 'Failed to upload media');
        setIsSending(false);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('media')
        .getPublicUrl(filePath);

      const result = await sendDirectMessage(receiverId, type === 'image' ? '📷 Photo' : '🎬 Video', type, publicUrl);
      if (result.success && result.data) {
        setMessages(prev => [...prev, result.data!]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send media');
    }
    
    setIsSending(false);
  };

  const startRecording = async () => {
    const { status } = await Audio.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please grant microphone access');
      return;
    }

    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(newRecording);
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (error) {
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopRecording = async () => {
    if (!recording || !receiverId) return;

    setIsRecording(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        const response = await fetch(uri);
        const blob = await response.blob();
        const filePath = `messages/${user?.id}/audio_${Date.now()}.m4a`;

        const { error: uploadError } = await supabase.storage
          .from('media')
          .upload(filePath, blob);

        if (uploadError) {
          Alert.alert('Error', 'Failed to upload audio');
          return;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('media')
          .getPublicUrl(filePath);

        const result = await sendDirectMessage(receiverId, '🎤 Voice message', 'audio', publicUrl);
        if (result.success && result.data) {
          setMessages(prev => [...prev, result.data!]);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send voice message');
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const isMyMessage = (msg: ApiMessage) => msg.sender_id === user?.id;

  const renderMessageContent = (message: ApiMessage) => {
    if (message.message_type === 'image' && message.media_url) {
      return (
        <Image 
          source={{ uri: message.media_url }} 
          style={styles.messageImage}
          resizeMode="cover"
        />
      );
    }
    if (message.message_type === 'video' && message.media_url) {
      return (
        <View style={styles.mediaMessage}>
          <Ionicons name="videocam" size={24} color={isMyMessage(message) ? COLORS.white : colors.primary} />
          <Text style={[styles.messageText, isMyMessage(message) ? styles.messageTextMe : [styles.messageTextOther, { color: colors.gray900 }]]}>
            🎬 Video
          </Text>
        </View>
      );
    }
    if (message.message_type === 'audio' && message.media_url) {
      return (
        <View style={styles.mediaMessage}>
          <Ionicons name="mic" size={24} color={isMyMessage(message) ? COLORS.white : colors.primary} />
          <Text style={[styles.messageText, isMyMessage(message) ? styles.messageTextMe : [styles.messageTextOther, { color: colors.gray900 }]]}>
            🎤 Voice message
          </Text>
        </View>
      );
    }
    return (
      <Text style={[styles.messageText, isMyMessage(message) ? styles.messageTextMe : [styles.messageTextOther, { color: colors.gray900 }]]}>
        {message.message}
      </Text>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.gray700} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          {receiverAvatar ? (
            <Image source={{ uri: receiverAvatar }} style={styles.headerAvatar} />
          ) : (
            <View style={[styles.headerAvatarPlaceholder, { backgroundColor: colors.primary }]}>
              <Text style={styles.headerAvatarText}>{(receiverName || 'U').charAt(0)}</Text>
            </View>
          )}
          <View>
            <Text style={[styles.headerName, { color: colors.gray900 }]}>{receiverName || 'User'}</Text>
          </View>
        </View>
        <TouchableOpacity 
          style={[styles.callButton, { backgroundColor: colors.primary + '15' }]}
          onPress={() => Alert.alert('Coming Soon', 'Voice & video calls coming soon!')}
        >
          <Ionicons name="call-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.gray500 }]}>Loading messages...</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={64} color={colors.gray300} />
              <Text style={[styles.emptyText, { color: colors.gray500 }]}>No messages yet</Text>
              <Text style={[styles.emptySubtext, { color: colors.gray400 }]}>Start the conversation!</Text>
            </View>
          ) : (
            messages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageBubble,
                  isMyMessage(message) 
                    ? [styles.messageBubbleMe, { backgroundColor: colors.primary }] 
                    : [styles.messageBubbleOther, { backgroundColor: colors.surface }],
                ]}
              >
                {renderMessageContent(message)}
                <Text
                  style={[
                    styles.messageTime,
                    isMyMessage(message) ? styles.messageTimeMe : [styles.messageTimeOther, { color: colors.gray400 }],
                  ]}
                >
                  {formatTime(message.created_at)}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={[styles.inputContainer, { backgroundColor: colors.surface, borderTopColor: colors.gray200 }]}>
          {/* Action buttons row */}
          <View style={styles.actionButtonsRow}>
            {/* Camera button */}
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: colors.gray100 }]}
              onPress={() => handlePickImage(true)}
            >
              <Ionicons name="camera" size={22} color={colors.gray600} />
            </TouchableOpacity>
            
            {/* Attach button */}
            <TouchableOpacity 
              style={[styles.actionButton, { backgroundColor: colors.gray100 }]}
              onPress={() => setShowMediaOptions(true)}
            >
              <Ionicons name="attach" size={22} color={colors.gray600} />
            </TouchableOpacity>
          </View>
          
          {/* Input box */}
          <View style={[styles.inputBox, { backgroundColor: colors.gray100 }]}>
            <TextInput
              style={[styles.textInput, { color: colors.gray900 }]}
              placeholder="Type a message..."
              placeholderTextColor={colors.gray400}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={500}
            />
            {/* Mic button - always visible */}
            <TouchableOpacity
              style={[styles.micButton, { backgroundColor: isRecording ? COLORS.error : colors.gray200 }]}
              onPressIn={startRecording}
              onPressOut={stopRecording}
            >
              <Ionicons name={isRecording ? 'stop' : 'mic'} size={20} color={isRecording ? COLORS.white : colors.gray600} />
            </TouchableOpacity>
            
            {/* Send button - always visible */}
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: colors.primary }, (!inputText.trim() || isSending) && styles.sendButtonDisabled]}
              onPress={handleSend}
              disabled={!inputText.trim() || isSending}
            >
              {isSending ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="send" size={18} color={COLORS.white} />
              )}
            </TouchableOpacity>
          </View>
          
          {/* Recording indicator */}
          {isRecording && (
            <View style={styles.recordingIndicator}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>Recording... Release to send</Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Media Options Modal */}
      <Modal
        visible={showMediaOptions}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMediaOptions(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowMediaOptions(false)}>
          <View style={[styles.mediaOptionsSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHandle, { backgroundColor: colors.gray200 }]} />
            <Text style={[styles.sheetTitle, { color: colors.gray900 }]}>Send Media</Text>
            <View style={styles.mediaOptions}>
              <TouchableOpacity style={styles.mediaOption} onPress={() => handlePickImage(true)}>
                <View style={[styles.mediaOptionIcon, { backgroundColor: colors.primary + '15' }]}>
                  <Ionicons name="camera" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.mediaOptionText, { color: colors.gray700 }]}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mediaOption} onPress={() => handlePickImage(false)}>
                <View style={[styles.mediaOptionIcon, { backgroundColor: colors.primary + '15' }]}>
                  <Ionicons name="images" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.mediaOptionText, { color: colors.gray700 }]}>Photos</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mediaOption} onPress={handlePickVideo}>
                <View style={[styles.mediaOptionIcon, { backgroundColor: colors.primary + '15' }]}>
                  <Ionicons name="videocam" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.mediaOptionText, { color: colors.gray700 }]}>Video</Text>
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
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.sm,
  },
  headerAvatar: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    marginRight: spacing.sm,
  },
  messageImage: {
    width: wp(200),
    height: wp(150),
    borderRadius: wp(8),
    marginBottom: spacing.xs,
  },
  mediaMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  attachButton: {
    padding: spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  mediaOptionsSheet: {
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
  sheetTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.xl,
    textAlign: 'center',
  },
  mediaOptions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  mediaOption: {
    alignItems: 'center',
  },
  mediaOptionIcon: {
    width: wp(60),
    height: wp(60),
    borderRadius: wp(30),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  mediaOptionText: {
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  headerAvatarPlaceholder: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerAvatarText: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: COLORS.white,
  },
  headerName: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  headerStatus: {
    fontSize: fontSize.xs,
    color: COLORS.secondary,
  },
  callButton: {
    padding: spacing.sm,
    backgroundColor: COLORS.primary + '15',
    borderRadius: wp(20),
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: fontSize.md,
    marginTop: spacing.md,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: spacing.screen,
  },
  messagesContent: {
    paddingVertical: spacing.screen,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyText: {
    fontSize: fontSize.lg,
    marginTop: spacing.md,
  },
  emptySubtext: {
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: spacing.sm,
    borderRadius: borderRadius.xl,
    marginBottom: spacing.sm,
  },
  messageBubbleMe: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: wp(4),
  },
  messageBubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.white,
    borderBottomLeftRadius: wp(4),
    ...SHADOWS.light,
  },
  messageText: {
    fontSize: fontSize.md,
    lineHeight: hp(20),
  },
  messageTextMe: {
    color: COLORS.white,
  },
  messageTextOther: {
    color: COLORS.gray900,
  },
  messageTime: {
    fontSize: fontSize.caption,
    marginTop: hp(4),
  },
  messageTimeMe: {
    color: COLORS.white,
    opacity: 0.7,
    textAlign: 'right',
  },
  messageTimeOther: {
    color: COLORS.gray400,
  },
  inputContainer: {
    padding: spacing.screen,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  actionButton: {
    width: wp(44),
    height: wp(44),
    borderRadius: wp(22),
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.gray100,
    borderRadius: wp(24),
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  recordingDot: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    backgroundColor: COLORS.error,
  },
  recordingText: {
    fontSize: fontSize.sm,
    color: COLORS.error,
    fontWeight: '500',
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.lg,
    color: COLORS.gray900,
    maxHeight: hp(100),
    paddingVertical: hp(4),
  },
  sendButton: {
    backgroundColor: COLORS.primary,
    borderRadius: wp(20),
    padding: spacing.sm,
    marginLeft: spacing.xs,
  },
  micButton: {
    borderRadius: wp(20),
    padding: spacing.sm,
    marginLeft: spacing.sm,
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.gray300,
  },
});
