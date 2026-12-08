# One-minute demo video

The source of the 60-second Land Check video for the ROSPIN presentation, also usable as an offline fallback demo (#56). The first cut shows the deployed app with dataset v4: a flood zone near Pechea, the "No data is never low risk" rule, our Sentinel-1 flood maps for 2024 and 2016, summer vegetation, an address search with EGMS ground movement, and the PDF report. `storyboard.md` now holds the script for a second cut on the screens from #130 to #140; the capture and compose files still make the first cut until they are redone.

Only the source is in git. Screenshots, frames, audio and the video itself are ignored (`.gitignore`).

| File | What it does |
|---|---|
| `storyboard.md` | The plan: scenes, timings on the 96 BPM beat grid, captions and the data rules the video follows |
| `share-copy.txt` | The text to post with the video |
| `capture.js` | Signs in to the app with Playwright and takes the screenshots in `shots/`, with the click positions in `shots/meta.json` |
| `capture-pechea.js` | Takes the two Pechea village shots again (05a, 05b) |
| `music.py` | Writes the soundtrack, `music.wav`: 96 BPM in D major, with the click, whoosh and typing effects on the same grid |
| `compose.html` | Draws any moment of the video with `window.render(t)`, from the screenshots, the captions and the fonts |
| `render.js` | Opens `compose.html` in Chromium and saves every frame, or a few stills |

## Rules the video follows

- Every number on screen comes from the app. No "safe", no risk score.
- The account shown is the placeholder `analyst@insurer.example`. The capture script replaces the real account's email on screen before each screenshot.
- The app's address, the account and the password are read from environment variables. Never write them into these files.

## Render it again

Needs Node 22 with Playwright and Chromium, Python 3 with NumPy, and ffmpeg. Run everything from this folder.

```bash
# 1. Fonts, from the web app's own dependencies (run npm ci in web/ first)
mkdir -p fonts
cp ../../web/node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin{,-ext}-{400,500,600,700}-normal.woff2 fonts/
cp ../../web/node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-{400,500}-normal.woff2 fonts/

# 2. Screenshots of the deployed app. Use a test account, never a personal one.
#    LC_INSECURE=1 accepts a self-signed certificate.
mkdir -p shots
LC_BASE_URL=https://… LC_EMAIL=… LC_PASS=… node capture.js shots/
LC_BASE_URL=https://… LC_EMAIL=… LC_PASS=… node capture-pechea.js shots/

# 3. The soundtrack
python3 music.py music.wav

# 4. A few stills to check the captions, then all 1800 frames (30 fps)
mkdir -p stills frames
node render.js stills stills 5 12 26.5 44.2
node render.js frames frames

# 5. The poster: the frame at 26.5 s becomes frame 0, so it is the thumbnail everywhere
ffmpeg -y -framerate 30 -i frames/f%05d.jpg -i music.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -r 30 \
  -c:a aac -b:a 192k -shortest -movflags +faststart render.mp4
ffmpeg -y -ss 26.5 -i render.mp4 -frames:v 1 -q:v 1 poster.jpg
cp poster.jpg frames/f00000.jpg

# 6. The final video
ffmpeg -y -framerate 30 -i frames/f%05d.jpg -i music.wav -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -r 30 \
  -c:a aac -b:a 192k -shortest -movflags +faststart land-check-demo.mp4
```

The result is 1920 × 1080 at 30 fps, 60 s, about 40 MB.

## Changing the captions

The captions are in `compose.html`, with their start and end times. Keep each one on screen long enough to read (about 0.3 s a word), and keep the times on the beat grid in `storyboard.md` so the cuts stay on the music. Check a change with a few stills (step 4) before rendering every frame.

The click positions in `capture.js` are map coordinates, turned into screen positions for zoom 11 around the pilot centre. If the app's start view changes, check them against fresh screenshots.
