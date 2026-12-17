"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// "yes daddy meme template || doja cat || copyright free meme" (6 seconds)
// https://www.youtube.com/watch?v=YBK3d1cfP-A
const VIDEO_ID = "YBK3d1cfP-A";
const LOCK_SECONDS = 20;
const HOLD_TO_STOP_MS = 3000;

export default function Page() {
  const [phase, setPhase] = useState("ready"); // ready | running | done
  const [totalSeconds, setTotalSeconds] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);
  const [error, setError] = useState("");

  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const startedAtRef = useRef(0);
  const totalRef = useRef(60);
  const runningRef = useRef(false);
  const wakeLockRef = useRef(null);
  const holdTimerRef = useRef(null);
  const holdStartedRef = useRef(0);

  const locked = phase === "running" && elapsed < LOCK_SECONDS;
  const lockLeft = Math.max(0, Math.ceil(LOCK_SECONDS - elapsed));
  const totalLeft = Math.max(0, Math.ceil(totalSeconds - elapsed));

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
      try {
        playerRef.current?.stopVideo();
      } catch {
        // Player may already be gone.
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

  // Load the YouTube IFrame API and build the player once.
  useEffect(() => {
    let cancelled = false;

    function createPlayer() {
      if (cancelled || playerRef.current || !window.YT?.Player) return;
      playerRef.current = new window.YT.Player("yt-player", {
        videoId: VIDEO_ID,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          loop: 1,
          playlist: VIDEO_ID,
        },
        events: {
          onReady: (event) => {
            event.target.setVolume(100);
            event.target.unMute();
            setPlayerReady(true);
          },
          onStateChange: (event) => {
            // Loop the 6-second clip until the chosen total time is up.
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
              "The YouTube clip could not load here. Check the internet connection and try again."
            );
          },
        },
      });
    }

    if (window.YT?.Player) {
      createPlayer();
    } else {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === "function") previous();
        createPlayer();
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
  }, []);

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

  async function start(seconds) {
    setError("");
    totalRef.current = seconds;
    setTotalSeconds(seconds);
    setElapsed(0);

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

    const player = playerRef.current;
    if (!player?.playVideo) {
      setError("The clip is still loading. Wait a second and tap again.");
      return;
    }

    runningRef.current = true;
    startedAtRef.current = Date.now();
    setPhase("running");

    player.seekTo(0, true);
    player.setVolume(100); // full player volume; system volume still applies
    player.unMute();
    player.playVideo();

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
      <div className="video-wrap" aria-hidden={phase !== "running"}>
        <div id="yt-player" />
      </div>

      {phase !== "running" && (
        <section className="panel">
          <p className="kicker">WARNING: VERY LOUD</p>
          <h1>
            YES
            <span>DADDY!</span>
          </h1>
          <p className="lede">
            The 6-second clip loops at full player volume in fullscreen.
            Every button inside this page is blocked for the first{" "}
            <strong>20 seconds</strong>.
          </p>

          <div className="choices">
            <button
              type="button"
              className="start-btn"
              disabled={!playerReady}
              onClick={() => start(20)}
            >
              {playerReady ? "▶ 20 SECONDS" : "LOADING CLIP…"}
              <small>locked the whole time</small>
            </button>
            <button
              type="button"
              className="start-btn alt"
              disabled={!playerReady}
              onClick={() => start(60)}
            >
              {playerReady ? "▶ 1 MINUTE" : "LOADING CLIP…"}
              <small>clip loops 10 times · locked first 20s</small>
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
            Clip:{" "}
            <a
              href="https://www.youtube.com/watch?v=YBK3d1cfP-A"
              target="_blank"
              rel="noreferrer"
            >
              yes daddy meme template || doja cat || copyright free meme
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
            <div className="scream">YES DADDY!</div>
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
