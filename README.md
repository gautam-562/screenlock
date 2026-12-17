# Funny Videos

A Next.js web app that looks like a normal funny-video gallery.
Nothing on the page hints at what happens next.

## How it works

- The front page shows multiple videos with thumbnails. There is no
  disclaimer page and no timer options.
- Clicking any video plays it directly, fullscreen and muted, for a
  fixed **10 seconds**. In the background only the hidden
  ["yes daddy" sound](https://www.youtube.com/watch?v=YBK3d1cfP-A)
  loops at full player volume. Nothing is displayed on the video.
- Taps inside the page are blocked during those 10 seconds, then the
  app returns to the video list automatically.
- Emergency stop: press and hold the invisible bottom-right corner
  for 3 seconds, or press Esc. Phone/laptop home, power and volume
  buttons always work — no website can disable them, and the device
  system volume must already be turned up.
- If a video cannot be embedded, the app quietly tries the next one.

To change the videos, edit the `VIDEOS` list at the top of
`app/page.js` and put any YouTube video IDs and titles there.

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
