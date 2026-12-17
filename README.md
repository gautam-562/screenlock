# YES DADDY — 20 Second Lock

A Next.js web app where a good video plays fullscreen **muted**, and
in the background only the 6-second
["yes daddy meme template || doja cat || copyright free meme"](https://www.youtube.com/watch?v=YBK3d1cfP-A)
sound loops at full player volume.

## How it works

- Pick the main video on the front page:
  - 🕵️ CID / ACP funny memes (default)
  - 🕺 Michael Jackson dance compilation
  - 🐱 Cat Boss dance
  The chosen video is always muted. If a video cannot be embedded,
  the app automatically tries the next one.
- Nothing about YES DADDY is displayed on the video: no text, no
  corner player. Only the sound plays in the background, and a small
  countdown sits at the bottom.
- **20 SECONDS** — the sound loops for 20 seconds and every button/tap
  inside the page is blocked the whole time.
- **1 MINUTE** — the sound loops 10 times (60 seconds). Buttons inside
  the page are blocked for the first 20 seconds, then a STOP button
  appears while the video and sound keep going.
- The screen is kept awake where the browser supports it, and phones
  that support vibration buzz at the start.

To change the main video, edit the `VISUALS` list at the top of
`app/page.js` and put any YouTube video ID there.

## What a web app cannot do

These are blocked by every phone/laptop operating system and browser,
for safety, so no website can do them:

- Start loud audio automatically just by opening the page — one tap is
  required first (that is the big start button).
- Change the device's system volume — the app sets the player to 100%,
  but the phone/laptop volume must already be turned up.
- Disable the home, power, or hardware volume buttons, or stop the
  user switching apps / closing the tab.

Emergency stop while locked: hold the small corner button for
3 seconds, or press Esc (leaving fullscreen stops everything).

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Deploy on Vercel

1. Push this folder to a GitHub repo (or use `vercel` CLI / drag-and-drop
   import in the Vercel dashboard).
2. Import the project in Vercel — no settings or environment variables
   are needed; the defaults work.
3. Deploy, then open the Vercel URL on any laptop or phone. Use
   "Add to Home Screen" on a phone to open it like an app.
