# Advent Calendar Maker

A 24-door advent calendar you build in the browser and send as a single link. No server, no sign-up.

## Publish on GitHub Pages
1. Create a new public repo (e.g. `advent-calendar`) and upload `index.html`, `style.css`, `app.js` and `.nojekyll`.
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. After a minute your site is live at `https://<your-username>.github.io/advent-calendar/`.
4. Open it, fill in the doors, press **Send**, and copy the link.

## How it works
- Your work autosaves in your browser (localStorage).
- **Send** packs the calendar into the link itself (compressed, after the `#`). Nothing is uploaded.
- Each door opens on its date in December. Preview unlocks every door.
- If you change a door later, press **Send** again and share the new link.
- Photos are shrunk to fit; videos are added as links (YouTube/Vimeo play inside the door); voice notes are limited to 30 s.
- **Edit → Backup / reset** downloads or restores your calendar as a file.
