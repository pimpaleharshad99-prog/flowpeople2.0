import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { academyService, formatDuration } from '../../services/academyService';

interface Props {
  lessonId: string;
  initialPositionSeconds?: number;
  onProgressSave?: (positionSeconds: number) => void;
  onEnded?: () => void;
}

export default function VideoPlayer({
  lessonId,
  initialPositionSeconds = 0,
  onProgressSave,
  onEnded,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [streamUrl, setStreamUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setPlaying(false);
    setStreamUrl('');

    academyService
      .getVideoStreamUrl(lessonId)
      .then((url) => {
        if (!active) return;
        setStreamUrl(url);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to authorize lesson video playback.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const vid = videoRef.current;
      if (vid && !vid.paused && onProgressSave) {
        onProgressSave(vid.currentTime);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [lessonId, onProgressSave]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) vid.play().catch(() => {});
    else vid.pause();
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setMuted(vid.muted);
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  };

  return (
    <div
      ref={containerRef}
      className="relative rounded-2xl overflow-hidden border border-[var(--fx-line)] bg-[#08090a] text-white"
    >
      {loading && (
        <div className="aspect-video flex items-center justify-center">
          <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
        </div>
      )}

      {!loading && error && (
        <div className="aspect-video flex flex-col items-center justify-center p-6 text-center space-y-2">
          <p className="text-sm font-medium text-red-300">{error}</p>
          <p className="text-xs text-[#9ca3af]">
            Ensure this lesson has a Drive video uploaded and your enrollment is active.
          </p>
        </div>
      )}

      {!loading && !error && streamUrl && (
        <>
          <video
            ref={videoRef}
            src={streamUrl}
            playsInline
            preload="metadata"
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            onClick={togglePlay}
            onLoadedMetadata={() => {
              const vid = videoRef.current;
              if (!vid) return;
              setDuration(vid.duration || 0);
              if (initialPositionSeconds > 3 && initialPositionSeconds < (vid.duration || 0) - 3) {
                vid.currentTime = initialPositionSeconds;
                setCurrentTime(initialPositionSeconds);
              }
            }}
            onTimeUpdate={() => {
              if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => {
              setPlaying(false);
              if (videoRef.current && onProgressSave) onProgressSave(videoRef.current.currentTime);
            }}
            onEnded={() => {
              setPlaying(false);
              if (videoRef.current && onProgressSave) onProgressSave(videoRef.current.duration || 0);
              onEnded?.();
            }}
            onError={() => setError('Video stream interrupted. Check Drive connection or retry.')}
            className="w-full aspect-video bg-black cursor-pointer"
          />

          {/* Custom Controls Bar */}
          <div className="bg-[#0d0f13]/95 border-t border-white/10 px-3 sm:px-4 py-2.5 flex items-center gap-3 text-xs">
            <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <span className="tabular-nums text-[11px] text-[#9ca3af] shrink-0">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>

            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={(e) => {
                const t = Number(e.target.value);
                if (videoRef.current) videoRef.current.currentTime = t;
                setCurrentTime(t);
              }}
              aria-label="Seek video"
              className="flex-1 accent-[#7c6cff] h-1.5 cursor-pointer"
            />

            <button type="button" onClick={cycleSpeed} className="px-2 py-0.5 rounded bg-white/10 font-medium">
              {speed}x
            </button>
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button type="button" onClick={toggleFullscreen} aria-label="Fullscreen">
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
