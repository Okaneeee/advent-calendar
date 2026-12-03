"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  // Trim tiny container/AAC frame-padding overshoots (e.g. 0.54s -> 0.50s, 7.05s -> 7s)
  const clean = Math.floor(seconds * 10 + 0.001) / 10;
  if (clean < 1 || (clean < 10 && Math.abs(clean - Math.round(clean)) >= 0.01)) {
    const mins = Math.floor(clean / 60);
    const rem = clean % 60;
    const whole = Math.floor(rem);
    const hundredths = Math.round((rem - whole) * 100);
    return `${mins}:${String(whole).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
  }
  const totalSecs = Math.round(clean);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function CustomAudioPlayer({
  src,
  label,
}: {
  src: string;
  label: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      await el.play().catch(() => {});
      setPlaying(true);
    }
  };

  const replay = async () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    await el.play().catch(() => {});
    setPlaying(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el) return;
    const next = Number(e.target.value);
    el.currentTime = next;
    setCurrentTime(next);
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="w-full max-w-lg rounded-2xl border border-amber-400/25 bg-gradient-to-b from-[#0d193d] to-[#070d22] p-5 shadow-inner"
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
      />

      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-200/90">
          {label}
        </span>
        {/* Animated waveform bars */}
        <div className="flex h-4 items-end gap-1" aria-hidden="true">
          {[0.5, 0.9, 0.65, 1, 0.7].map((h, idx) => (
            <span
              key={idx}
              className={`w-1 rounded-full transition-all duration-200 ${
                playing ? "animate-pulse bg-[#f5c451]" : "bg-blue-400/40"
              }`}
              style={{
                height: playing ? `${Math.round(h * 16)}px` : "5px",
                animationDelay: `${idx * 110}ms`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative mb-4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-[#f5c451] transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.05}
          value={currentTime}
          onChange={handleSeek}
          aria-label="Position audio"
          className="absolute inset-0 h-2 w-full cursor-pointer opacity-0"
        />
        <div className="mt-1.5 flex justify-between text-[11px] font-medium tabular-nums text-slate-400">
          <span>{formatTime(currentTime)}</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#f5c451] to-amber-500 text-slate-950 shadow-md transition hover:scale-105 active:scale-95"
            aria-label={playing ? "Pause" : "Lecture"}
          >
            {playing ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={replay}
            title="Rejouer depuis le début"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-blue-400/30 bg-blue-950/60 text-blue-200 transition hover:bg-blue-900/70 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="text-slate-300 transition hover:text-white"
            aria-label={muted ? "Activer le son" : "Couper le son"}
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            aria-label="Volume"
            className="h-1.5 w-20 cursor-pointer accent-[#f5c451]"
          />
        </div>
      </div>
    </div>
  );
}

export function CustomVideoPlayer({ src }: { src: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const togglePlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      await el.play().catch(() => {});
      setPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = videoRef.current;
    if (!el) return;
    const next = Number(e.target.value);
    el.currentTime = next;
    setCurrentTime(next);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className={`group relative flex w-full flex-col overflow-hidden bg-black ${
        isFullscreen
          ? "h-screen w-screen"
          : "rounded-2xl border border-amber-400/25"
      }`}
    >
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <video
          ref={videoRef}
          src={src}
          playsInline
          disablePictureInPicture
          onClick={togglePlay}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => setPlaying(false)}
          className={`w-full cursor-pointer object-contain ${
            isFullscreen ? "h-full" : "max-h-[420px]"
          }`}
        />

        {/* Center Play Overlay when paused */}
        {!playing && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Lire la vidéo"
            className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full border border-amber-300/60 bg-[#071029]/85 text-[#f5c451] shadow-xl backdrop-blur-sm transition hover:scale-110"
          >
            <Play className="ml-1 h-7 w-7 fill-current" />
          </button>
        )}
      </div>

      {/* Custom Bottom Controls */}
      <div className="flex flex-col gap-2 border-t border-blue-500/20 bg-[#071029]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="relative flex items-center">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-[#f5c451]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.05}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Position vidéo"
            className="absolute inset-0 h-2 w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-200">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/30 text-white transition hover:bg-blue-600/50"
              aria-label={playing ? "Pause" : "Lecture"}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <span className="font-medium tabular-nums text-slate-300">
              {formatTime(currentTime)} / {formatDuration(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="text-slate-300 transition hover:text-white"
                aria-label={muted ? "Activer le son" : "Couper le son"}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                aria-label="Volume vidéo"
                className="hidden h-1.5 w-16 cursor-pointer accent-[#f5c451] sm:block"
              />
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="text-slate-300 transition hover:text-white"
              aria-label="Plein écran"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
