# دعوة مجلس ختم القرآن الكريم — نسيبة جحاف

A static, mobile-first Arabic invitation site for **مجلس ختم القرآن الكريم**
(من أكاديمية أثر), with a simple RSVP form:

- نعم / لا — هل ستحضر؟
- الاسم
- عدد الحضور

The design is a faithful port of the Claude artifact
([original invitation](https://claude.ai/artifact/Si1eyFYCTaBGBydfF3wnfP?sk=eYudbHWWeZL0y9LMB2XzGQ)):
navy + gold + ivory, Amiri / Amiri Quran / Tajawal, the arch cover, countdown,
map / Waze / calendar / share actions, and the RSVP card.

RSVP answers are stored in a **private Google Sheet** owned by the organizer.
See [SETUP-RSVP.md](SETUP-RSVP.md) — it takes about 5 minutes.

---

## Before you share the link

1. Complete [SETUP-RSVP.md](SETUP-RSVP.md) and paste the Apps Script `/exec`
   URL into `RSVP_ENDPOINT` in `index.html`.
2. Commit and push that change.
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

The RSVP form cannot send until `RSVP_ENDPOINT` is configured.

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

### Custom domain — nusayba.athar.my

This repo includes a `CNAME` file for `nusayba.athar.my`. In **Cloudflare →
DNS → Records** for `athar.my`, add:

| Type | Name | Target | Proxy status |
| --- | --- | --- | --- |
| CNAME | `nusayba` | `mmukred.github.io` | **DNS only** (grey cloud) |

Then, in the repository: **Settings → Pages → Custom domain**, enter
`nusayba.athar.my` and click **Save**. Wait for the DNS check to pass, then
enable **Enforce HTTPS** (the certificate can take a few minutes).

The site will be live at:

```text
https://nusayba.athar.my/
```

If you use a different domain, update the `CNAME` file and the two absolute URLs
in the `<head>` of `index.html` (`og:url` and `og:image`). Do not enable the
Cloudflare proxy for this record; GitHub Pages must see the CNAME directly to
issue its HTTPS certificate.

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
├── CNAME                 # nusayba.athar.my (GitHub Pages custom domain)
├── assets/
│   ├── logo.png          # navy + gold logo (ivory sections)
│   ├── logo-light.png    # cream + gold logo (navy sections)
│   ├── favicon.svg
│   └── og.jpg            # link preview image
├── apps-script/
│   └── Code.gs           # Google Sheets RSVP endpoint
├── SETUP-RSVP.md         # 5-minute RSVP setup guide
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

## Privacy

- The invitation page is public to anyone with the link (GitHub Pages), but it is
  marked `noindex, nofollow` so search engines do not list it. `robots.txt`
  allows fetching so WhatsApp and other apps can build the link preview.
- RSVP data lives only in the organizer's Google Sheet, which is private by
  default. The public page can add/update a row but cannot read the sheet.
- The Google Apps Script endpoint URL is visible in the page source. It only
  accepts the RSVP fields and cannot access anything else in the Google account.
- The site loads Google Fonts. No analytics, no trackers, no cookies.

## Credits

- Invitation design: original Claude artifact by the organizer.
- Brand: [أكاديمية أثر / Athar Academy](https://github.com/MMukred/athar-frontend).
