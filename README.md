# Advent Calendar Maker

A 24-door advent calendar you build in the browser and send as a single link. No server, no sign-up.

## Publish on GitHub Pages
1. Create a new public repo (e.g. `advent-calendar`) and upload `index.html`, `style.css`, `app.js` and `.nojekyll`.
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. After a minute your site is live at `https://<your-username>.github.io/advent-calendar/`.
4. Open it, fill in the doors, press **Send**, and copy the link.

## How the link works
- Your work autosaves in your browser.
- **Send** with a small calendar (a few short messages): the calendar is packed inside the link. Nothing to upload.
- **Send** with photos / voice notes / lots of text: you get a **short link** like `https://you.github.io/advent-calendar/#f=abc123`.
  1. Press **Download calendar file** (`cal-abc123.json`).
  2. In your GitHub repo: **Add file → Upload files**, drop it next to `index.html`, **Commit changes**.
  3. Wait ~1 minute, then send the short link.
- If you change a door later, press Send again, upload the new file and share the new link.
- Each door opens on its date in December; Preview unlocks all doors.
- Videos are added as links (YouTube/Vimeo play inside the door); voice notes are limited to 20 s.
