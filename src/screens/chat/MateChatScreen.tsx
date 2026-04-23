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
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Audio from 'expo-av';
import { COLORS, SHADOWS } from '../../config/theme';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../stores/authStore';
import { wp, hp, spacing, borderRadius, fontSize } from '../../utils/responsive';
import { sendMateMessage, Message, MATE_BOT_ID, getDirectMessages } from '../../services/api';

declare global {
  interface Console {
    log: (...args: any[]) => void;
  }
}

export const MateChatScreen: React.FC = ({ navigation }: any) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadChatHistory();
  }, []);

  const loadChatHistory = async () => {
    setIsLoading(true);
    const result = await getDirectMessages(MATE_BOT_ID);
    if (result.success && result.data) {
      setMessages(result.data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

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
    if (!recording) return;

    setIsRecording(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        // For Mate, we'll transcribe the voice message as text
        // For now, just send as a voice message indicator
        const voiceMessageId = `user-${Date.now()}`;
        const voiceMessage: Message = {
          id: voiceMessageId,
          sender_id: user?.id || '',
          receiver_id: MATE_BOT_ID,
          message: '🎤 Voice message',
          message_type: 'audio',
          is_read: true,
          created_at: new Date().toISOString(),
        };
        setMessages(prev => [...prev, voiceMessage]);

        // Get AI response
        const result = await sendMateMessage('I sent a voice message');
        if (result.success && result.response) {
          const botMessageId = `bot-${Date.now()}`;
          const botMessage: Message = {
            id: botMessageId,
            sender_id: MATE_BOT_ID,
            receiver_id: user?.id || '',
            message: result.response,
            message_type: 'text',
            is_read: true,
            created_at: new Date().toISOString(),
          };
          setMessages(prev => [...prev, botMessage]);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send voice message');
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() || isSending) {
      console.log('[MateChat] Cannot send - empty or sending');
      return;
    }

    setIsSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const messageText = inputText.trim();
    setInputText('');

    console.log('[MateChat] Sending message:', messageText);

    // Add user message immediately for UI
    const userMessageId = `user-${Date.now()}`;
    const userMessage: Message = {
      id: userMessageId,
      sender_id: user?.id || '',
      receiver_id: MATE_BOT_ID,
      message: messageText,
      message_type: 'text',
      is_read: true,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);

    // Get AI response
    const result = await sendMateMessage(messageText);
    console.log('[MateChat] API result:', JSON.stringify(result).slice(0, 500));
    
    if (result.success && result.response) {
      // Add bot response to UI immediately
      const botMessageId = `bot-${Date.now()}`;
      const botMessage: Message = {
        id: botMessageId,
        sender_id: MATE_BOT_ID,
        receiver_id: user?.id || '',
        message: result.response,
        message_type: 'text',
        is_read: true,
        created_at: new Date().toISOString(),
      };
      console.log('[MateChat] Adding bot response to UI');
      setMessages(prev => [...prev, botMessage]);
      
      // If DB messages were saved, replace temp IDs with real ones
      if (result.userMessage && result.botMessage) {
        console.log('[MateChat] DB messages saved, updating IDs');
        setMessages(prev => prev.map(m => {
          if (m.id === userMessageId) return { ...m, id: result.userMessage!.id };
          if (m.id === botMessageId) return { ...m, id: result.botMessage!.id };
          return m;
        }));
      }
    } else {
      // Show error but keep user message
      console.log('[MateChat] Error:', result.error);
      Alert.alert('Error', result.error || 'Failed to get response from Mate');
    }
    setIsSending(false);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const isMyMessage = (msg: Message) => msg.sender_id === user?.id;

  const quickQuestions = [
    'What is Promate?',
    'How to use?',
    'Features',
    'Get tips',
  ];

  const handleQuickQuestion = (question: string) => {
    setInputText(question);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.gray200 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.gray700} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.botAvatar}>
            <Ionicons name="sparkles" size={24} color="#000" />
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={[styles.headerName, { color: colors.gray900 }]}>Mate</Text>
              <View style={styles.botBadge}>
                <Text style={styles.botBadgeText}>AI</Text>
              </View>
            </View>
            <Text style={[styles.headerStatus, { color: '#FFD700' }]}>Your assistant</Text>
          </View>
        </View>
      </View>

      {/* Messages */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.gray500 }]}>Loading chat...</Text>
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
            <View style={styles.welcomeContainer}>
              <View style={styles.welcomeIcon}>
                <Ionicons name="sparkles" size={48} color="#FFD700" />
              </View>
              <Text style={[styles.welcomeTitle, { color: colors.gray900 }]}>Hey there! I'm Mate</Text>
              <Text style={[styles.welcomeText, { color: colors.gray600 }]}>
                Your Promate assistant. I can help you discover features, get tips, and answer questions about the app.
              </Text>
              <View style={styles.quickQuestions}>
                {quickQuestions.map((q, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.quickButton, { backgroundColor: colors.gray100 }]}
                    onPress={() => handleQuickQuestion(q)}
                  >
                    <Text style={[styles.quickButtonText, { color: colors.gray700 }]}>{q}</Text>
                  </TouchableOpacity>
                ))}
              </View>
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
                <Text
                  style={[
                    styles.messageText,
                    isMyMessage(message) ? styles.messageTextMe : [styles.messageTextOther, { color: colors.gray900 }],
                  ]}
                >
                  {message.message}
                </Text>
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
          <View style={[styles.inputBox, { backgroundColor: colors.gray100 }]}>
            <TextInput
              style={[styles.textInput, { color: colors.gray900 }]}
              placeholder="Ask Mate anything..."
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
          {isRecording && (
            <View style={styles.recordingIndicator}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>Recording... Release to send</Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
    borderBottomWidth: 1,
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
  botAvatar: {
    width: wp(40),
    height: wp(40),
    borderRadius: wp(20),
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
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
  headerName: {
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  headerStatus: {
    fontSize: fontSize.xs,
    marginTop: hp(2),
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
  welcomeContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  welcomeIcon: {
    width: wp(80),
    height: wp(80),
    borderRadius: wp(40),
    backgroundColor: '#FFD700' + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  welcomeTitle: {
    fontSize: fontSize.h3,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  welcomeText: {
    fontSize: fontSize.md,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  quickQuestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  quickButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  quickButtonText: {
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  messageBubble: {
    maxWidth: '80%',
    padding: spacing.md,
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
    lineHeight: hp(22),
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
    borderTopWidth: 1,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: wp(24),
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.sm,
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.lg,
    color: COLORS.gray900,
    maxHeight: hp(100),
    paddingVertical: hp(4),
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
  sendButton: {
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
