# Store screenshots

The store wants 1–5 screenshots, **1280×800** (or 640×400), PNG or JPEG. Real ones from your Chrome, dark or light,
same theme for all five. Close tabs with private things (mail, banking) before shooting.

## Screenshot build (recommended)
`./build-demo.sh` makes `dist/atrium-demo/`, a copy of Atrium that lays out a demo sidebar by itself:
four Spaces, five Favorites (two open), Pinned folders, a tab tree, a split-view pair (Chrome 155+) and a
YouTube tab for the player.
1. Chrome → profile icon (top right) → **Add** → **Continue without an account**: a new, empty profile.
2. In that profile: `chrome://extensions` → Developer mode → **Load unpacked** → `arc-spaces/dist/atrium-demo`.
3. Wait a few seconds: the tabs open and the sidebar fills in. Open the sidebar (⌥⇧Space), close the setup page.
4. Shoot (below). Afterwards remove the profile (profile menu → Manage profiles → ⋯ → Delete).

## The five shots (in store order)
Drawn by `screenshots/compose.html` (one section each: `#sidebar`, `#video`, `#command`, `#peek`, `#focus`) around real
window shots from `screenshots/raw/` (not in git).
1. **Sidebar** — close-up with Favorites, Pinned, the tab tree, a split pair and the player.
2. **Video** — the mini window over another app. Drawn (`promo/pip.css`), so nobody else's video is in it.
3. **Command Bar** — a question typed after an @ name.
4. **Peek** — a link open in the card over a page.
5. **Focus** — a paused site's card, the tomato running, “N tabs hidden”.

Don't use a raw shot that shows an address, e.g. the New Tab list with an open mailbox.

To render one again: headless Chrome, `--headless=new --window-size=1280,800 --force-device-scale-factor=1
--allow-file-access-from-files --screenshot=out.png "file://…/compose.html#video"`.

## Making them exactly 1280×800
1. Set the Chrome window to 1280×800:
   `osascript -e 'tell application "Google Chrome" to set bounds of front window to {0, 25, 1280, 825}'`
2. Take the window: ⌘⇧4, then Space, then click the Chrome window (hold ⌥ while clicking to drop the shadow).
3. On a Retina screen the file is 2560×1600; bring it down:
   `sips -z 800 1280 ~/Desktop/Screenshot*.png --out ~/Desktop/atrium-1.png` (one file at a time)
4. Check: `sips -g pixelWidth -g pixelHeight ~/Desktop/atrium-1.png` → 1280 × 800.

Promo images: `store/promo/tile-440x280.png` (small tile, required) and `store/promo/marquee-1400x560.png`
(marquee). Source: `store/promo/promo.html#tile` and `#marquee`, rendered like the screenshots at 440×280 and 1400×560.
