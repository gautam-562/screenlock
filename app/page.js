"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Background SOUND only: "yes daddy meme template || doja cat ||
// copyright free meme" (6 seconds, looped)
// https://www.youtube.com/watch?v=YBK3d1cfP-A
const SOUND_VIDEO_ID = "YBK3d1cfP-A";

// Main VIDEO (always muted — only the sound above is heard).
const VISUALS = [
  {
    id: "AtrgzNZhnQQ",
    label: "🕵️ CID / ACP funny",
    title: "Cid funny memes | CID comedy scene",
    url: "https://www.youtube.com/shorts/AtrgzNZhnQQ",
  },
  {
    id: "SQJStNE8Be8",
    label: "🕺 Michael Jackson dance",
    title: "Michael Jackson Can Dance To Any Song #2 Compilation",
    url: "https://www.youtube.com/watch?v=SQJStNE8Be8",
  },
  {
    id: "5qrfeqsW7gY",
    label: "🐱 Cat Boss dance",
    title: "CAT BOSS — THE MEOW-MEOW DANCE!",
    url: "https://www.youtube.com/watch?v=5qrfeqsW7gY",
  },
];

const LOCK_SECONDS = 20;
const HOLD_TO_STOP_MS = 3000;

export default function Page() {
  const [phase, setPhase] = useState("ready"); // ready | running | done
  const [totalSeconds, setTotalSeconds] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);
  const [soundReady, setSoundReady] = useState(false);
  const [visualIndex, setVisualIndex] = useState(0);
  const [error, setError] = useState("");

  const containerRef = useRef(null);
  const soundPlayerRef = useRef(null);
  const visualPlayerRef = useRef(null);
  const visualIndexRef = useRef(0);
  const visualFailuresRef = useRef(0);
  const startedAtRef = useRef(0);
  const totalRef = useRef(60);
  const runningRef = useRef(false);
  const wakeLockRef = useRef(null);
  const holdTimerRef = useRef(null);
  const holdStartedRef = useRef(0);

  const locked = phase === "running" && elapsed < LOCK_SECONDS;
  const lockLeft = Math.max(0, Math.ceil(LOCK_SECONDS - elapsed));
  const totalLeft = Math.max(0, Math.ceil(totalSeconds - elapsed));
  const visual = VISUALS[visualIndex];

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release();
    } catch {
      // Wake lock is best-effort only.
    }
    wakeLockRef.current = null;
  }, []);

  const stop = useCallback(
    async (nextPhase = "done") => {
      runningRef.current = false;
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
      setHoldProgress(0);
      setPhase(nextPhase);
    },
    [releaseWakeLock]
  );

  const playVisual = useCallback((index, { load = false } = {}) => {
    const player = visualPlayerRef.current;
    if (!player?.playVideo) return;
    const id = VISUALS[index].id;
    try {
      if (load && player.loadVideoById) {
        player.loadVideoById(id);
      } else {
        player.seekTo(0, true);
      }
      player.mute(); // main video is silent — only YES DADDY sound plays
      player.setVolume(0);
      player.playVideo();
    } catch {
      // Visual is best-effort; the sound is the main event.
    }
  }, []);

  // Load the YouTube IFrame API and build both players once:
  // one muted fullscreen video + one small sound-only player.
  useEffect(() => {
    let cancelled = false;

    function createPlayers() {
      if (cancelled || !window.YT?.Player) return;

      if (!visualPlayerRef.current) {
        visualPlayerRef.current = new window.YT.Player("yt-visual", {
          videoId: VISUALS[visualIndexRef.current].id,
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
            playlist: VISUALS[visualIndexRef.current].id,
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
              // If this video cannot be embedded, quietly try the next one.
              visualFailuresRef.current += 1;
              if (visualFailuresRef.current < VISUALS.length) {
                const next =
                  (visualIndexRef.current + 1) % VISUALS.length;
                visualIndexRef.current = next;
                setVisualIndex(next);
                if (runningRef.current) playVisual(next, { load: true });
                else visualPlayerRef.current?.cueVideoById?.(VISUALS[next].id);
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
              // Loop the 6-second sound until the chosen total time is up.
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
              setError(
                "The sound clip could not load here. Check the internet connection and try again."
              );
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

  // Countdown / auto-stop timer.
  useEffect(() => {
    if (phase !== "running") return undefined;
    const id = window.setInterval(() => {
      const seconds = (Date.now() - startedAtRef.current) / 1000;
      setElapsed(seconds);
      if (seconds >= totalRef.current) {
        window.clearInterval(id);
        stop("done");
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, stop]);

  // While locked, swallow keys and the context menu inside the page.
  // Escape is deliberately left alone: the browser/OS always keeps it,
  // along with the home, power and hardware volume buttons.
  useEffect(() => {
    if (!locked) return undefined;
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
  }, [locked]);

  // Leaving fullscreen (Esc / swipe) is treated as "stop".
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && runningRef.current) {
        stop("done");
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [stop]);

  function chooseVisual(index) {
    visualIndexRef.current = index;
    visualFailuresRef.current = 0;
    setVisualIndex(index);
    try {
      visualPlayerRef.current?.cueVideoById?.(VISUALS[index].id);
      visualPlayerRef.current?.mute?.();
    } catch {
      // Player may not be ready yet; start() loads the choice anyway.
    }
  }

  async function start(seconds) {
    setError("");
    totalRef.current = seconds;
    setTotalSeconds(seconds);
    setElapsed(0);

    const sound = soundPlayerRef.current;
    if (!sound?.playVideo) {
      setError("The sound is still loading. Wait a second and tap again.");
      return;
    }

    // Browsers require this tap before loud audio + fullscreen are allowed.
    try {
      await containerRef.current?.requestFullscreen?.({
        navigationUI: "hide",
      });
    } catch {
      try {
        await containerRef.current?.requestFullscreen?.();
      } catch {
        // Some mobile browsers (notably iPhone Safari) have no element
        // fullscreen; the page still fills the screen and plays.
      }
    }

    try {
      wakeLockRef.current = await navigator.wakeLock?.request("screen");
    } catch {
      wakeLockRef.current = null;
    }

    runningRef.current = true;
    startedAtRef.current = Date.now();
    setPhase("running");

    // Main video: picture only, fully muted.
    playVisual(visualIndexRef.current, { load: true });

    // Background sound: YES DADDY only, full player volume, looped.
    sound.seekTo(0, true);
    sound.setVolume(100); // system volume still applies
    sound.unMute();
    sound.playVideo();

    if (navigator.vibrate) {
      navigator.vibrate([200, 100, 200, 100, 400]);
    }
  }

  function beginHoldToStop(event) {
    event.preventDefault();
    event.stopPropagation();
    holdStartedRef.current = Date.now();
    window.clearInterval(holdTimerRef.current);
    holdTimerRef.current = window.setInterval(() => {
      const progress = (Date.now() - holdStartedRef.current) / HOLD_TO_STOP_MS;
      setHoldProgress(Math.min(1, progress));
      if (progress >= 1) {
        window.clearInterval(holdTimerRef.current);
        stop("done");
      }
    }, 50);
  }

  function cancelHoldToStop() {
    window.clearInterval(holdTimerRef.current);
    setHoldProgress(0);
  }

  return (
    <main
      ref={containerRef}
      className={`stage ${phase === "running" ? "is-running" : ""}`}
      onContextMenu={locked ? (e) => e.preventDefault() : undefined}
    >
      {/* Main video (muted) fills the whole screen. */}
      <div className="video-wrap" aria-hidden={phase !== "running"}>
        <div id="yt-visual" />
      </div>

      {/* Sound-only player: hidden, never shown on the video. */}
      <div className="sound-wrap" aria-hidden="true">
        <div id="yt-sound" />
      </div>

      {phase !== "running" && (
        <section className="panel">
          <p className="kicker">WARNING: VERY LOUD</p>
          <h1>
            YES
            <span>DADDY!</span>
          </h1>
          <p className="lede">
            A good video plays fullscreen with <strong>no sound</strong> —
            in the background only the <strong>YES DADDY</strong> sound
            loops at full volume. Buttons inside this page are blocked for
            the first <strong>20 seconds</strong>.
          </p>

          <p className="picker-label">Choose the video:</p>
          <div className="visual-picker">
            {VISUALS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`visual-btn ${
                  index === visualIndex ? "selected" : ""
                }`}
                onClick={() => chooseVisual(index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="choices">
            <button
              type="button"
              className="start-btn"
              disabled={!soundReady}
              onClick={() => start(20)}
            >
              {soundReady ? "▶ 20 SECONDS" : "LOADING SOUND…"}
              <small>locked the whole time</small>
            </button>
            <button
              type="button"
              className="start-btn alt"
              disabled={!soundReady}
              onClick={() => start(60)}
            >
              {soundReady ? "▶ 1 MINUTE" : "LOADING SOUND…"}
              <small>sound loops 10 times · locked first 20s</small>
            </button>
          </div>

          {error && <p className="error">{error}</p>}

          <p className="fineprint">
            Turn your device volume up first — a web page cannot change your
            phone or laptop system volume, and it cannot disable the home,
            power or volume buttons. One tap is required to start because
            browsers block loud autoplay. Emergency stop while locked: hold
            the corner button for 3 seconds, or press Esc.
          </p>
          <p className="source">
            Video:{" "}
            <a href={visual.url} target="_blank" rel="noreferrer">
              {visual.title}
            </a>{" "}
            (muted) · Sound:{" "}
            <a
              href="https://www.youtube.com/watch?v=YBK3d1cfP-A"
              target="_blank"
              rel="noreferrer"
            >
              yes daddy meme template
            </a>
          </p>
        </section>
      )}

      {phase === "running" && (
        <>
          {/* This overlay swallows every tap/click inside the page. */}
          <div
            className="lock-overlay"
            onClick={(e) => e.preventDefault()}
            onTouchStart={(e) => e.preventDefault()}
          >
            {locked ? (
              <>
                <div className="count">{lockLeft}</div>
                <p className="lock-note">
                  🔒 Buttons locked · {totalLeft}s of sound left
                </p>
              </>
            ) : (
              <>
                <div className="count small">{totalLeft}</div>
                <p className="lock-note">Unlocked — still screaming…</p>
                <button
                  type="button"
                  className="stop-btn"
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    stop("done");
                  }}
                >
                  STOP
                </button>
              </>
            )}
          </div>

          {locked && (
            <button
              type="button"
              className="emergency"
              aria-label="Emergency stop: press and hold for 3 seconds"
              onPointerDown={beginHoldToStop}
              onPointerUp={cancelHoldToStop}
              onPointerLeave={cancelHoldToStop}
              onPointerCancel={cancelHoldToStop}
            >
              <span
                className="emergency-fill"
                style={{ width: `${holdProgress * 100}%` }}
              />
              <span className="emergency-label">hold 3s to stop</span>
            </button>
          )}
        </>
      )}

      {phase === "done" && (
        <div className="done-badge">Finished. Tap a time to go again.</div>
      )}
    </main>
  );
}
