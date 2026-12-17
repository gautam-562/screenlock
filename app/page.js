"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Background sound only (never displayed anywhere in the app):
// 6-second clip, looped for the 10-second playback.
// https://www.youtube.com/watch?v=YBK3d1cfP-A
const SOUND_VIDEO_ID = "YBK3d1cfP-A";

// Videos shown in the gallery. The clicked video plays fullscreen
// muted; only the background sound above is heard.
const VIDEOS = [
  { id: "AtrgzNZhnQQ", title: "CID Funny Memes 🤣 ACP, Daya & Abhijeet" },
  { id: "SQJStNE8Be8", title: "Michael Jackson Dance Compilation 🕺" },
  { id: "5qrfeqsW7gY", title: "Cat Boss — The Meow-Meow Dance 🐱" },
  { id: "NjcpKa3iDbA", title: "CID Cartoon Episode 2 — Funny Spoof" },
  { id: "zfvHAxtErWk", title: "Cute Funny Cat Dance Video 🤣" },
  { id: "DRsmU0W-uF4", title: "3 AI Cats Hook Step Dance 😎" },
];

const PLAY_SECONDS = 10; // one fixed option only
const HOLD_TO_STOP_MS = 3000;

export default function Page() {
  const [phase, setPhase] = useState("ready"); // ready | running
  const [soundReady, setSoundReady] = useState(false);
  const [error, setError] = useState("");

  const containerRef = useRef(null);
  const soundPlayerRef = useRef(null);
  const visualPlayerRef = useRef(null);
  const visualIndexRef = useRef(0);
  const visualFailuresRef = useRef(0);
  const runningRef = useRef(false);
  const wakeLockRef = useRef(null);
  const stopTimerRef = useRef(null);
  const holdTimerRef = useRef(null);
  const holdStartedRef = useRef(0);

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release();
    } catch {
      // Wake lock is best-effort only.
    }
    wakeLockRef.current = null;
  }, []);

  const stop = useCallback(async () => {
    runningRef.current = false;
    window.clearTimeout(stopTimerRef.current);
    for (const player of [soundPlayerRef.current, visualPlayerRef.current]) {
      try {
        player?.stopVideo();
      } catch {
        // Player may already be gone.
      }
    }
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(0);
    }
    await releaseWakeLock();
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Fullscreen exit is best-effort.
      }
    }
    setPhase("ready");
  }, [releaseWakeLock]);

  const playVisual = useCallback((index) => {
    const player = visualPlayerRef.current;
    if (!player?.loadVideoById) return;
    try {
      player.loadVideoById(VIDEOS[index].id);
      player.mute(); // clicked video is silent
      player.setVolume(0);
      player.playVideo();
    } catch {
      // Visual is best-effort.
    }
  }, []);

  // Load the YouTube IFrame API and build both players once:
  // one muted fullscreen video + one hidden sound-only player.
  useEffect(() => {
    let cancelled = false;

    function createPlayers() {
      if (cancelled || !window.YT?.Player) return;

      if (!visualPlayerRef.current) {
        visualPlayerRef.current = new window.YT.Player("yt-visual", {
          videoId: VIDEOS[0].id,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            mute: 1,
            loop: 1,
            playlist: VIDEOS[0].id,
          },
          events: {
            onReady: (event) => {
              event.target.mute();
              event.target.setVolume(0);
            },
            onStateChange: (event) => {
              if (
                event.data === window.YT.PlayerState.ENDED &&
                runningRef.current
              ) {
                event.target.seekTo(0, true);
                event.target.mute();
                event.target.playVideo();
              }
            },
            onError: () => {
              // If this video cannot be embedded, quietly try the next.
              visualFailuresRef.current += 1;
              if (runningRef.current && visualFailuresRef.current < VIDEOS.length) {
                const next = (visualIndexRef.current + 1) % VIDEOS.length;
                visualIndexRef.current = next;
                playVisual(next);
              }
            },
          },
        });
      }

      if (!soundPlayerRef.current) {
        soundPlayerRef.current = new window.YT.Player("yt-sound", {
          videoId: SOUND_VIDEO_ID,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            loop: 1,
            playlist: SOUND_VIDEO_ID,
          },
          events: {
            onReady: (event) => {
              event.target.setVolume(100);
              event.target.unMute();
              setSoundReady(true);
            },
            onStateChange: (event) => {
              if (
                event.data === window.YT.PlayerState.ENDED &&
                runningRef.current
              ) {
                event.target.seekTo(0, true);
                event.target.setVolume(100);
                event.target.unMute();
                event.target.playVideo();
              }
            },
            onError: () => {
              setError("Videos could not load. Check your internet and refresh.");
            },
          },
        });
      }
    }

    if (window.YT?.Player) {
      createPlayers();
    } else {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === "function") previous();
        createPlayers();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [playVisual]);

  // While playing, swallow keys and the context menu inside the page.
  // Escape is left alone: the browser/OS always keeps it, along with
  // the home, power and hardware volume buttons.
  useEffect(() => {
    if (phase !== "running") return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") event.preventDefault();
    };
    const onContextMenu = (event) => event.preventDefault();
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, [phase]);

  // Leaving fullscreen (Esc / swipe) stops everything.
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && runningRef.current) stop();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [stop]);

  // Clicking a video plays it directly — no other page in between.
  async function play(index) {
    setError("");
    const sound = soundPlayerRef.current;
    if (!sound?.playVideo) {
      setError("Videos are still loading. Wait a second and tap again.");
      return;
    }

    visualIndexRef.current = index;
    visualFailuresRef.current = 0;

    try {
      await containerRef.current?.requestFullscreen?.({
        navigationUI: "hide",
      });
    } catch {
      try {
        await containerRef.current?.requestFullscreen?.();
      } catch {
        // Some mobile browsers have no element fullscreen; the video
        // still fills the screen and plays.
      }
    }

    try {
      wakeLockRef.current = await navigator.wakeLock?.request("screen");
    } catch {
      wakeLockRef.current = null;
    }

    runningRef.current = true;
    setPhase("running");

    playVisual(index);

    sound.seekTo(0, true);
    sound.setVolume(100); // full player volume; system volume still applies
    sound.unMute();
    sound.playVideo();

    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);

    // Fixed 10 seconds, then back to the video list.
    window.clearTimeout(stopTimerRef.current);
    stopTimerRef.current = window.setTimeout(stop, PLAY_SECONDS * 1000);
  }

  // Invisible emergency stop: press and hold the bottom-right corner.
  function beginHoldToStop(event) {
    event.preventDefault();
    event.stopPropagation();
    holdStartedRef.current = Date.now();
    window.clearInterval(holdTimerRef.current);
    holdTimerRef.current = window.setInterval(() => {
      if (Date.now() - holdStartedRef.current >= HOLD_TO_STOP_MS) {
        window.clearInterval(holdTimerRef.current);
        stop();
      }
    }, 50);
  }

  function cancelHoldToStop() {
    window.clearInterval(holdTimerRef.current);
  }

  return (
    <main
      ref={containerRef}
      className={`stage ${phase === "running" ? "is-running" : ""}`}
      onContextMenu={
        phase === "running" ? (e) => e.preventDefault() : undefined
      }
    >
      {/* Clicked video (muted) fills the whole screen. */}
      <div className="video-wrap" aria-hidden={phase !== "running"}>
        <div id="yt-visual" />
      </div>

      {/* Sound-only player: hidden, never displayed. */}
      <div className="sound-wrap" aria-hidden="true">
        <div id="yt-sound" />
      </div>

      {phase !== "running" && (
        <section className="gallery">
          <header className="gallery-header">
            <h1>🎬 Funny Videos</h1>
            <p>Tap a video to watch</p>
          </header>

          <div className="grid">
            {VIDEOS.map((video, index) => (
              <button
                key={video.id}
                type="button"
                className="card"
                disabled={!soundReady}
                onClick={() => play(index)}
              >
                <span className="thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                  />
                  <span className="play-badge">▶</span>
                </span>
                <span className="card-title">{video.title}</span>
              </button>
            ))}
          </div>

          {!soundReady && !error && <p className="status">Loading videos…</p>}
          {error && <p className="status error">{error}</p>}
        </section>
      )}

      {phase === "running" && (
        <>
          {/* Transparent overlay: blocks every tap inside the page,
              displays nothing on the video. */}
          <div
            className="lock-overlay"
            onClick={(e) => e.preventDefault()}
            onTouchStart={(e) => e.preventDefault()}
          />
          <button
            type="button"
            className="emergency"
            aria-label="Stop"
            onPointerDown={beginHoldToStop}
            onPointerUp={cancelHoldToStop}
            onPointerLeave={cancelHoldToStop}
            onPointerCancel={cancelHoldToStop}
          />
        </>
      )}
    </main>
  );
}
