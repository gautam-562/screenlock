import "./globals.css";

export const metadata = {
  title: "YES DADDY — 20 Second Lock",
  description:
    "A loud fullscreen meme loop. Buttons inside the page are blocked for the first 20 seconds.",
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#120016",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
