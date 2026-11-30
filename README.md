# Advent Calendar Maker

A 24-door advent calendar you build in the browser and send as a single link. No server, no sign-up.

## Publish on GitHub Pages
1. Create a new public repo (e.g. `advent-calendar`) and upload `index.html`, `style.css`, `app.js` and `.nojekyll`.
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. After a minute your site is live at `https://<your-username>.github.io/advent-calendar/`.
4. Open it, fill in the doors, press **Send**, and copy the link.

## How the permanent link works
- Your calendar gets **one permanent link** like `https://you.github.io/advent-calendar/#f=k3j9x2m1q8ab`. It never changes.
- The calendar's content lives in a file named `cal-k3j9x2m1q8ab.json` in your repo.
- **First time:** press **Send → Download calendar file**, then in GitHub choose **Add file → Upload files**, drop it next to `index.html`, **Commit changes**. Wait ~1 minute, then send the link.
- **Later changes:** edit in the app (a gold dot appears on Send), press Send, download the file again and upload it with the same name. GitHub replaces the old file and the **same link** shows the new version (allow a minute or two).
- Use the same browser to edit. To edit from another device, use **Edit → Backup / reset → Download backup** and restore it there; the link stays the same.
- Each door opens on its date in December; Preview unlocks all doors.
- Videos are added as links (YouTube/Vimeo play inside the door); voice notes are limited to 20 s.
