# دعوة مجلس ختم القرآن الكريم — نسيبة جحاف

A static, mobile-first Arabic invitation site for **مجلس ختم القرآن الكريم**
(من أكاديمية أثر), with a simple RSVP form:

- نعم / لا — هل ستحضر؟
- الاسم
- عدد الحضور

The design is a faithful port of the Claude artifact
([original invitation](https://claude.ai/artifact/Si1eyFYCTaBGBydfF3wnfP?sk=eYudbHWWeZL0y9LMB2XzGQ)):
navy + gold + ivory, Amiri / Amiri Quran / Tajawal, the envelope cover, countdown,
map / Waze / calendar / share actions, and the RSVP card.

The cover is a sealed envelope: the wax seal breaks, the flap opens, and the
invitation card rises out while the nasheed «ربيع القلب» plays softly. Guests can
mute it with the button at the bottom of the page.

RSVP answers are stored in a **private Google Sheet** owned by the organizer.

---

## Before you share the link

1. RSVP is wired to the Apps Script endpoint in `RSVP_ENDPOINT`. If you ever
   deploy a new script, update that URL and open the `/exec` link to confirm it
   returns `{"ok":true,"service":"khatm-rsvp"}`.
2. Publish the Cloudflare Worker (see
   [Public URL](#public-url--wwwatharmynusayba)) and open
   `https://www.athar.my/nusayba/` on a phone: check the envelope opening and
   that the nasheed starts and can be muted with the speaker button.
3. Submit a test RSVP from the live site and confirm the row appears in the
   sheet. Delete the test row.
4. Check the event details in `EVENT` at the top of the script in
   `index.html`:

   ```js
   const EVENT = {
     weekday: 'الجمعة',
     dateLabel: '1 يناير 2027م',
     hijriLabel: '23 رجب 1448هـ',
     timeLabel: 'يُعلن قريبًا',
     timeKnown: false,
     startsAt: '2027-01-01T00:00:00+08:00',
     place: 'الجالية اليمنية',
     mapsUrl: ''
   };
   ```

   `startsAt` drives the countdown and the "add to calendar" link. Use the venue
   timezone offset (`+08:00` in the current design). When the time is confirmed,
   set `timeLabel` (for example `بعد صلاة العصر – 4:30 مساءً`), set
   `timeKnown: true`, and put the matching time in `startsAt`. Until then the
   calendar link adds an all-day event, avoiding a misleading midnight time.

## Preview locally

Open `index.html` directly, or serve the folder:

```bash
npx serve .
# or
python -m http.server 8080
```

The RSVP form posts to the endpoint in `RSVP_ENDPOINT`; if it is missing or
invalid, the form refuses to submit and shows an error instead of pretending to
succeed. Local preview can be opened directly or served; the cover animation and
audio work on any static server.

## Deploy to GitHub Pages

The repo is already initialized and committed. Create an **empty** repository on
GitHub named `khatm-invite` (no README, no .gitignore), then:

```bash
cd khatm-invite
git remote add origin https://github.com/MMukred/khatm-invite.git
git push -u origin main
```

Then, in the repository: **Settings → Pages → Build and deployment**:

- **Source:** Deploy from a branch
- **Branch:** `main`
- **Folder:** `/ (root)`
- **Save**

Pages publishes the files at:

```text
https://mmukred.github.io/khatm-invite/
```

Leave the custom domain empty. If **Settings → Pages → Custom domain** still
shows `nusayba.athar.my`, remove it — the public invitation is served under the
Athar domain by a Cloudflare Worker instead.

### Public URL — www.athar.my/nusayba/

GitHub Pages can only serve a custom domain at its root, so `athar.my/nusayba`
is a small Cloudflare Worker that proxies requests to GitHub Pages while the
address bar keeps the `athar.my` URL.

1. Cloudflare → `athar.my` → **Workers & Pages → Create → Worker**. Name it
   `athar-nusayba` and deploy.
2. Open **Edit code**, replace everything with `cloudflare/worker.js`, and
   deploy.
3. Worker → **Settings → Domains & Routes → Add → Route**:
   - Zone: `athar.my`
   - Route: `www.athar.my/nusayba*`

   A path Route takes precedence over the main `www.athar.my` site. If another
   Worker already holds a route for `www.athar.my/nusayba*`, remove that old
   route first.
4. Make sure **Settings → Pages → Custom domain** in the GitHub repository is
   empty. If it still shows `nusayba.athar.my`, remove it — otherwise GitHub
   Pages redirects away from `github.io` and the Worker shows a 502 page.
5. Open:

   ```text
   https://www.athar.my/nusayba/
   ```

`/nusayba` without the trailing slash redirects to `/nusayba/`. No DNS record is
needed for `nusayba`: the Worker route on the existing proxied `www.athar.my`
hostname intercepts the path. Do not add a DNS-only CNAME for `nusayba`.

The link-preview URLs in the `<head>` of `index.html` (`og:url`, `og:image`,
`canonical`) point to `https://www.athar.my/nusayba/`, so WhatsApp fetches the
image through the same Worker.

### Updating the site

```bash
git add -A
git commit -m "Update invitation"
git push
```

Pages redeploys automatically in about a minute.

## Project structure

```text
khatm-invite/
├── index.html            # the whole invitation (HTML + CSS + JS)
├── cloudflare/
│   └── worker.js         # serves /nusayba via Cloudflare → GitHub Pages
├── assets/
│   ├── logo.png          # navy + gold logo (ivory sections)
│   ├── logo-light.png    # cream + gold logo (navy sections)
│   ├── favicon.svg
│   ├── og.jpg            # link preview image
│   └── nasheed.mp3       # «ربيع القلب» (trimmed, normalized)
├── apps-script/
│   └── Code.gs           # Google Sheets RSVP endpoint
├── README.md
├── robots.txt            # allows link previews; noindex keeps it out of search
└── .nojekyll             # serve files as-is on GitHub Pages
```

## RSVP behavior

- The form posts JSON as `text/plain` to the Apps Script web app (no CORS
  preflight).
- Each browser gets a random guest id in `localStorage`, so a guest who changes
  their answer updates their row instead of creating a duplicate.
- `Code.gs` validates the name (max 80), count (1–20, or 0 for "not attending"),
  and blocks values that Sheets could treat as formulas.
- A hidden honeypot field silently ignores bots.
- If the endpoint is not configured, the page refuses to submit and tells the
  guest to contact the organizers instead of pretending to succeed.

## Nasheed

`assets/nasheed.mp3` is «ربيع القلب» — كلمات نورة الزهراني، إنشاد عبد الله السفلي
([original video](https://www.youtube.com/watch?v=FSsgKVPdiV4)). The artist's
description permits publishing and use. The file is trimmed of leading/trailing
silence, normalized to about -16 LUFS with a short fade-out, and encoded at
128 kbps. The footer credits the track and links to the video.

The track starts only after the guest taps «افتح الدعوة» (a user gesture, so
browsers allow playback). The fixed speaker button pauses/resumes it, and the
guest's choice is remembered in `localStorage` (`khatm-sound`). If the audio file
is missing, the button hides itself and the invitation works normally.

## Privacy

- The invitation page is public to anyone with the link. It is served through
  the Athar domain by a stateless Cloudflare Worker that proxies GitHub Pages,
  and marked `noindex, nofollow` so search engines do not list it. `robots.txt`
  allows fetching so WhatsApp and other apps can build the link preview.
- The Worker stores nothing; it only forwards `GET`/`HEAD` requests for
  `/nusayba/*`.
- RSVP data lives only in the organizer's Google Sheet, which is private by
  default. The public page can add/update a row but cannot read the sheet.
- The Google Apps Script endpoint URL is visible in the page source. It only
  accepts the RSVP fields and cannot access anything else in the Google account.
- The site loads Google Fonts. No analytics, no trackers, no cookies.

## Credits

- Invitation design: original Claude artifact by the organizer.
- Brand: [أكاديمية أثر / Athar Academy](https://github.com/MMukred/athar-frontend).
- Nasheed: «ربيع القلب» — كلمات نورة الزهراني، إنشاد عبد الله السفلي
  ([YouTube](https://www.youtube.com/watch?v=FSsgKVPdiV4)).
