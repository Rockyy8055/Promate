import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Pressable } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

interface VideoPlayerProps {
  uri: string;
  style?: any;
  autoPlay?: boolean;
  showControls?: boolean;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ 
  uri, 
  style, 
  autoPlay = true,
  showControls = true 
}) => {
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  const player = useVideoPlayer(uri, (player) => {
    player.loop = false;
    player.muted = false;
    if (autoPlay) {
      player.play();
    }
  });

  useEffect(() => {
    // Listen for player status changes
    const subscription = player.addListener('statusChange', (status) => {
      if (status === 'readyToPlay') {
        setIsReady(true);
        setHasError(false);
      } else if (status === 'error') {
        setHasError(true);
        setIsReady(false);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [player]);

  if (!uri) {
    return <View style={[styles.placeholder, style]} />;
  }

  if (hasError) {
    return (
      <Pressable 
        style={[styles.placeholder, style, styles.errorContainer]}
        onPress={() => {
          setHasError(false);
          player.replay();
        }}
      >
        <Text style={styles.errorText}>Tap to retry</Text>
      </Pressable>
    );
  }

  return (
    <View style={style || styles.video}>
      {!isReady && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      )}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={showControls}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  video: {
    width: '100%',
    height: 300,
    backgroundColor: '#000',
  },
  placeholder: {
    width: '100%',
    height: 300,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  errorContainer: {
    backgroundColor: '#333',
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
  },
});
