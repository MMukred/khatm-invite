# RSVP setup (Google Sheet)

The site is static (GitHub Pages), so the RSVP form needs a tiny free backend.
This repo uses a Google Apps Script that writes to your own Google Sheet.
Responses stay private in your Google account; the website can only add/update
a row, never read the sheet.

Takes about 5 minutes.

## 1. Create the sheet

1. Go to <https://sheets.new>.
2. Name it something like **RSVP – مجلس ختم القرآن**.
3. Set the timezone to the venue's timezone: **File → Settings → Time zone**
   (for example `Asia/Kuala_Lumpur` for +08:00).

## 2. Add the script

1. In the sheet, open **Extensions → Apps Script**.
2. Delete the default `function myFunction() {}` code.
3. Paste the whole contents of [`apps-script/Code.gs`](../apps-script/Code.gs).
4. Click **Save** (💾).
5. Optional: choose `setupSheet` in the function dropdown and click **Run**
   once to create the formatted `RSVP` tab immediately.
   Google will ask for authorization: **Review permissions → choose account →
   Advanced → Go to … (unsafe) → Allow**. This is normal for your own script.

## 3. Deploy it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear icon → **Web app**.
3. Fill in:
   - **Description:** `RSVP`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
     (must be "Anyone", not "Anyone with a Google account", because guests are
     not signed in)
4. Click **Deploy**, then copy the **Web app URL**. It ends with `/exec`, like:

   ```text
   https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec
   ```

## 4. Connect the website

Open `index.html` and find this line near the bottom:

```js
const RSVP_ENDPOINT = 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';
```

Replace the placeholder with your `/exec` URL:

```js
const RSVP_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec';
```

Save, commit, and push:

```bash
git add index.html
git commit -m "Connect RSVP endpoint"
git push
```

GitHub Pages redeploys in about a minute.

## 5. Test it

1. Open the live site.
2. Submit a test RSVP (for example name `اختبار`).
3. Check the `RSVP` tab in the sheet — a row should appear within a few seconds.
4. Change the answer and submit again with the same browser; the row should be
   updated, not duplicated.
5. Delete the test row from the sheet.

## Viewing responses

Open the Google Sheet. The visible columns are:

| وقت الإرسال | الاسم | الحضور | عدد الحضور | آخر تحديث |
| --- | --- | --- | --- | --- |

Columns **F (المعرّف)** and **G (المصدر)** are hidden helper columns; you can
unhide them if you ever need to debug. Each guest's browser keeps a random id
locally, so editing an answer updates their existing row instead of adding a
duplicate.

## If you change `Code.gs` later

1. **Deploy → Manage deployments**.
2. Click the pencil (Edit) on the existing deployment.
3. Set **Version → New version**, then **Deploy**.
4. The URL stays the same.

## Notes

- The form posts with `text/plain` to avoid CORS preflight; if a browser blocks
  reading the Apps Script redirect, the page retries with an opaque request and
  the script upserts by guest id, so the row is still written once.
- The endpoint URL is visible in the page source. It only accepts
  `name`, `attending`, `count`, `id`, and `source`, and can only write to your
  sheet. It cannot read the sheet or access your Google account.
- If you receive spam, you can change the deployment URL, or add a shared
  passphrase in `Code.gs` and in the page's payload.
- To stop accepting responses, create a new deployment version that returns
  `{ ok: false }` from `doPost`, or temporarily replace the endpoint in
  `index.html` with the placeholder.
