# YES DADDY — 20 Second Lock

A Next.js web app that loops the 6-second YouTube clip
["yes daddy meme template || doja cat || copyright free meme"](https://www.youtube.com/watch?v=YBK3d1cfP-A)
at full player volume in fullscreen.

## How it works

- **20 SECONDS** — the clip loops for 20 seconds and every button/tap
  inside the page is blocked the whole time.
- **1 MINUTE** — the clip loops 10 times (60 seconds). Buttons inside
  the page are blocked for the first 20 seconds, then a STOP button
  appears while the sound keeps going.
- The screen is kept awake where the browser supports it, and phones
  that support vibration buzz at the start.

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
3 seconds, or press Esc (leaving fullscreen stops the sound).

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
"# screenlock" 
