import { useCallback, useEffect, useRef, useState } from "react";

/**
 * v2 shared audio player state for Suno Studio.
 *
 * Playback semantics match v1 src/components/suno/GeneratedTracks.tsx exactly:
 *  - a SINGLE shared HTMLAudioElement (one track plays at a time; starting a
 *    new track pauses the previous one),
 *  - loading state while the new Audio buffers,
 *  - `onended` clears the playing track,
 *  - cleanup pauses/nulls the element on unmount.
 *
 * v2 adds seek / progress / volume readouts on top of that same single element
 * (the enhanced tokenized player the v2 task calls for) without changing the
 * one-track-at-a-time model.
 */
export function useV2AudioPlayer() {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount (parity with v1).
  useEffect(() => {
    return () => {
      try {
        audioRef.current?.pause();
        audioRef.current = null;
      } catch (err) {
        console.warn("Audio cleanup error:", err);
      }
    };
  }, []);

  const stopPlayback = useCallback(() => {
    try {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlayingTrackId(null);
      setLoadingTrackId(null);
      setCurrentTime(0);
      setDuration(0);
    } catch (err) {
      console.warn("Error stopping playback:", err);
    }
  }, []);

  const togglePlay = useCallback(
    (trackId: string, audioUrl: string) => {
      if (playingTrackId === trackId) {
        // Pause current track (parity with v1).
        audioRef.current?.pause();
        setPlayingTrackId(null);
      } else {
        // Stop any currently playing track.
        audioRef.current?.pause();
        setLoadingTrackId(trackId);
        setCurrentTime(0);
        setDuration(0);

        // Create new audio and play.
        const audio = new Audio(audioUrl);
        audio.volume = volume;
        audioRef.current = audio;

        audio.oncanplaythrough = () => {
          setLoadingTrackId(null);
        };

        audio.onloadedmetadata = () => {
          setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
        };

        audio.ontimeupdate = () => {
          setCurrentTime(audio.currentTime);
        };

        audio
          .play()
          .then(() => {
            setLoadingTrackId(null);
          })
          .catch((err) => {
            console.error("Failed to play audio:", err);
            setLoadingTrackId(null);
            setPlayingTrackId(null);
          });

        audio.onended = () => {
          setPlayingTrackId(null);
          setCurrentTime(0);
        };

        setPlayingTrackId(trackId);
      }
    },
    [playingTrackId, volume],
  );

  const seek = useCallback(
    (trackId: string, time: number) => {
      if (playingTrackId !== trackId || !audioRef.current) return;
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    },
    [playingTrackId],
  );

  const changeVolume = useCallback((next: number) => {
    setVolume(next);
    if (audioRef.current) {
      audioRef.current.volume = next;
    }
  }, []);

  return {
    playingTrackId,
    loadingTrackId,
    currentTime,
    duration,
    volume,
    togglePlay,
    stopPlayback,
    seek,
    changeVolume,
  };
}
