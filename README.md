# دعوة مجلس ختم القرآن الكريم — الحافظة نسيبة مصطفى جحاف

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

Guests can also leave a congratulation on the page («شاركونا التهنئة»). Messages
appear on the wall immediately, and the organizer can delete any message from
the private admin page (`admin.html`) or directly in the Google Sheet.

RSVP answers and congratulations are stored in a **private Google Sheet** owned
by the organizer.

---

## Before you share the link

1. The RSVP form and the congratulations wall use the Apps Script endpoint in
   `RSVP_ENDPOINT`. To publish the latest `apps-script/Code.gs`, open the Google
   Sheet → **Extensions → Apps Script**, paste `Code.gs`, then
   **Deploy → Manage deployments → Edit (✏️) → Version: New version → Deploy**.
   Do not create a new deployment: the `/exec` URL stays the same. Open the
   `/exec` link to confirm it returns
   `{"ok":true,"service":"khatm-rsvp","congrats":true}`.
2. Set the admin key used for deleting messages: in the Apps Script editor run
   `setAdminKey()` once and enter a long random key (16+ characters), or add
   `ADMIN_KEY` under **Project Settings → Script properties**. If Script
   Properties are not picked up, paste the key into `ADMIN_KEY_OVERRIDE` at the
   top of `Code.gs` **in the Apps Script editor only**, save, and deploy a new
   version (keep it empty in this repository). Keep the key private — anyone
   who has it can delete messages.
3. Publish the Cloudflare Worker (see
   [Public URL](#public-url--wwwatharmynusayba)) and open
   `https://www.athar.my/nusayba/` on a phone: check the envelope opening and
   that the nasheed starts and can be muted with the speaker button.
4. Leave a test RSVP and a test congratulation from the live site: confirm the
   RSVP row appears in the `RSVP` tab and the message appears on the wall. Open
   `https://www.athar.my/nusayba/admin.html`, enter the key, and delete the test
   message. Delete the test RSVP row in the sheet.
5. Check the event details in `EVENT` at the top of the script in
   `index.html`:

   ```js
   const EVENT = {
     weekday: 'الجمعة',
     dateLabel: '1 يناير 2027م',
     hijriLabel: '23 رجب 1448هـ',
     timeLabel: 'الحضور 4:30 عصرًا',
     timeKnown: true,
     startsAt: '2027-01-01T16:30:00+08:00',
     place: 'الجالية اليمنية',
     mapsUrl: ''
   };
   ```

   `startsAt` drives the countdown and the "add to calendar" link. Use the venue
   timezone offset (`+08:00` in the current design). The displayed time is the
   arrival time `الحضور 4:30 عصرًا` (`2027-01-01T16:30:00+08:00`, with the event
   itself starting at 5:00 PM); the calendar link adds a two-hour event starting
   at 4:30 PM. To change the time later, update `timeLabel` and
   `startsAt` together (and set `timeKnown: false` while the time is unconfirmed).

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

The congratulations wall loads from the same endpoint (`?action=congrats`). If
the deployed script is still the older RSVP-only version, the wall shows «قسم
التهاني قيد التجهيز» and keeps posting disabled, so a guestbook entry can never
be mistaken for an RSVP.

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
├── admin.html            # private page for deleting wall messages (noindex)
├── cloudflare/
│   └── worker.js         # serves /nusayba via Cloudflare → GitHub Pages
├── assets/
│   ├── logo.png          # navy + gold logo (ivory sections)
│   ├── logo-light.png    # cream + gold logo (navy sections)
│   ├── favicon.svg
│   ├── og.jpg            # link preview image
│   └── nasheed.mp3       # «ربيع القلب» (trimmed, normalized)
├── apps-script/
│   └── Code.gs           # Google Sheets endpoint: RSVP + congratulations wall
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

## Congratulations wall

- Guests write a name and a message (up to 300 characters; the name up to 80) in
  the «شاركونا التهنئة» section. The entry is posted to the same Apps Script
  endpoint with `action: "congrats"` and appears on the wall immediately,
  newest first, without reloading the page.
- Messages live in the `Congrats` tab of the organizer's Google Sheet (created
  automatically on first use, with the id column hidden). They are public: the
  endpoint returns the newest messages to anyone who opens the page. Do not
  leave anything in that tab that should stay private.
- Each message carries a random id generated in the browser. Retries are
  idempotent: if the same id arrives twice (for example after a flaky
  connection), the script returns the existing message instead of adding a
  duplicate.
- The script cleans whitespace and control characters, rejects values that
  begin with `= + - @` (so Sheets never evaluates guest input as a formula),
  caps the lengths, and ignores a hidden honeypot field.
- All guest text is rendered with `textContent`, never as HTML.
- **Deleting messages** — either:
  - open `https://www.athar.my/nusayba/admin.html`, enter the admin key, and
    press «حذف» then «تأكيد الحذف؟» next to a message; it disappears from the
    site immediately; or
  - delete the row in the `Congrats` tab in the Google Sheet.
- The admin key is stored in the `ADMIN_KEY` script property and checked on the
  server (`adminList` / `deleteCongrats` actions) with a constant-time
  comparison. The admin page keeps it only in `sessionStorage` for the open tab,
  and it is never present in the public page source. A wrong key shows «مفتاح
  الإدارة غير صحيح»; if `ADMIN_KEY` has not been set, the page says so and
  refuses to continue.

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
  default. The public page can add or update an RSVP row and add a
  congratulation message, but it cannot read the RSVP tab.
- Congratulations messages are public by design: anyone opening the page can
  read the newest messages from the `Congrats` tab through the endpoint.
- The Google Apps Script endpoint URL is visible in the page source. It only
  accepts the RSVP and congratulations actions described above and cannot
  access anything else in the Google account. Deleting a message requires the
  private `ADMIN_KEY`, which is never sent to the public page.
- The site loads Google Fonts. No analytics, no trackers, no cookies.

## Credits

- Invitation design: original Claude artifact by the organizer.
- Brand: [أكاديمية أثر / Athar Academy](https://github.com/MMukred/athar-frontend).
- Nasheed: «ربيع القلب» — كلمات نورة الزهراني، إنشاد عبد الله السفلي
  ([YouTube](https://www.youtube.com/watch?v=FSsgKVPdiV4)).
