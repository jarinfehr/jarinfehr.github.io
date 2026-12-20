# Getting the site online (free)

**Your addresses once it's live**
- Home: `https://jarinfehr.github.io`
- Basecamp Archives: `https://jarinfehr.github.io/basecamparchives/`
- Shift Sync: `https://jarinfehr.github.io/shiftsync/`

Each new mini site gets its own name after the slash in the same way.

Everything runs on **GitHub Pages**, which is free. You don't need a server or a subscription.

## What's in this folder

```
index.html          the home page: the hallway with the doors
robots.txt          tells Google not to list the site
404.html            the "wrong door" page people see for a broken link
basecamparchives/   Basecamp Archives, the trips and memories site
  index.html        archive home: hero, "How it started", trip cards, Alberta map
  trip.html         one page that shows any trip
  trips.js          ← YOUR TRIPS. This is the only file you edit to add memories
  style.css, app.js the look and the logic (leave these alone)
  photos/           one folder per trip, e.g. photos/calgary/
```

`old-shift-sync-moved-page/` isn't part of the new site. It goes on the **old** Shift Sync at the end of Step 3.

The schedule app isn't in this folder. It keeps its own repo and plugs in at `/shiftsync/` (see step 3).

---

## Step 1: Create your personal GitHub account

1. Sign out of the business account, or use a private browser window.
2. Go to **github.com/signup** and use a **personal email**, not the business one.
3. Choose the username **`jarinfehr`**. Your web address becomes `jarinfehr.github.io`.

## Step 2: Put the home page and Basecamp online

1. On your new account, click **+ → New repository**.
2. Name it exactly **`jarinfehr.github.io`**. Make it **Public**, then click **Create**.
3. On the empty repo page, click **uploading an existing file**.
4. Drag in everything from this folder **except the `.claude` and `old-shift-sync-moved-page` folders**. That includes `index.html`, `404.html`, `robots.txt`, `SETUP.md` and the whole `basecamparchives` folder.
5. Click **Commit changes**.
6. Go to **Settings → Pages**. Under *Branch*, choose **main** and **/(root)**, then click **Save**.
7. Wait about a minute, then visit `https://jarinfehr.github.io`. The doors should be there.

## Step 3: Move Shift Sync to your personal account

Shift Sync lives at `thevinylhut.github.io/Shift-Sync/` today. Its new address will be `jarinfehr.github.io/shiftsync/`, and the door already links there.

You'll **copy** the app first and keep the old one running until everyone has switched. That way you can still send one last notification from the old site to tell people it moved.

What changes and what doesn't:
- **Your schedules and people don't change.** They're stored in Firebase, and the old and new copies both read the same data.
- **Notification permission has to be given again.** Browsers tie it to the exact web address, so everyone allows notifications once more on the new link. Nothing can carry it over.

### 3a. Make the copy
1. Signed in as **jarinfehr**, go to **github.com/new/import**.
2. For *The URL for your source repository*, paste `https://github.com/thevinylhut/Shift-Sync`. If GitHub asks you to sign in to read it, use the **business** account's username and a token (GitHub shows how).
3. Set *Repository name* to **`shiftsync`** (all lowercase, no hyphen) and choose **Public**. Click **Begin import**. This copies the full history.
4. In the new `shiftsync` repo, open **index.html** and click the ✏️ pencil. Search (Ctrl+F) for `/Shift-Sync/`. It's in the notification setup as `scope: "/Shift-Sync/"`. Change it to `scope: "/shiftsync/"`, then click **Commit changes**.
5. Go to **Settings → Pages**. Set *Branch* to **main** and **/(root)**, then click **Save**.

### 3b. Personal notification accounts (done)
Shift Sync's notifications now run on your **personal** accounts:
- **OneSignal:** a personal account with a Shift Sync app (App ID `d88edf72-4e65-4332-bdbe-fc5239ffd65b`). It's set to `https://jarinfehr.github.io`, with the service worker at `/shiftsync/`.
- **Cloudflare:** a personal worker at `https://shift-sync-notify.jarin-trent.workers.dev/`. It holds the OneSignal API key as a secret.
- **Firebase** still holds the schedule data on the original project. It already works on the new address.

The business OneSignal and Cloudflare keep serving the **old** site until step 3e.

### 3c. Test the new copy (done)
The schedule, people and admin sign-in work at `https://jarinfehr.github.io/shiftsync/`, and notifications arrive.

### 3d. Old site → "moved" page (done)
The business repo's `index.html` now holds the page from `old-shift-sync-moved-page/`. Anyone using the old link sees "Shift Sync has moved" and is forwarded to the new address after 8 seconds. No "we moved" notification was sent; everyone was set up again in person.

### 3e. Everyone re-allowed notifications (done)
Each phone opened the new link and allowed notifications. To add someone new later, have them open the new link (on an iPhone, add it to the Home Screen first) and allow notifications.

### 3f. Clean up
- The business Cloudflare worker is deleted and the business OneSignal app is disabled (done).
- The personal relay now only accepts requests from `https://jarinfehr.github.io` (done).
- Firebase stays on the business Google account (project `shift-sync-14e93`). The business Workspace only allows `@shopthevinylhut.com` members, so sign in with the business account to open the Firebase console.
- Keep the old repo with its "moved" page as long as anyone might still have the old link. It costs nothing.

## Step 4: Add memories (anytime)

Everything is done right on the site, from your phone or computer. No code to edit.

1. Open `https://jarinfehr.github.io/basecamparchives/` and tap **Admin** at the very bottom of the page.
2. Type your admin passcode (the one you saved in Cloudflare as `ADMIN_PASSWORD`). You stay signed in on that device for 30 days.
3. Tap **Edit archives** (or **Edit this trip** on a trip page). From there you can:
   - **Add a trip**, or **edit**, **reorder** (↑ ↓), **notify** about and **delete** trips.
   - **Archive name** is free text: "Basecamp One", "City Limits", anything. The **Trip name** goes under it.
   - **First day / Last day** give the day count on the card ("4 days") and are used for sorting. If **When** is left empty it fills in from the dates.
   - **Who went:** type a name and tap **Add**; tap **×** on a name to remove it.
   - **Photos and videos:** tap **+ Add photos or videos** and pick them from your phone. Photos are shrunk automatically; videos can be up to 24 MB (about 30–60 seconds). For longer videos, upload to YouTube as *Unlisted* and use **+ YouTube or Vimeo link**.
   - **Arrange:** drag the small thumbnails into order (on a phone, press and hold one first). **Captions, cover and remove** folds open for captions, **★** for the cover, ← → to nudge, and **✕** to remove.
   - **Pin on the map:** search for the place (for example "Jasper") and pick it from the list, or tap the map. The province or state and country fill in by themselves, and you can drag the pin to fine-tune it.
   - **Archive heading and header photo:** the big title, the line under it, and an optional header photo.
   - **Archive settings:** the default sort, whether cards show the day count, and your home town (for the "furthest" and "closest" sorts).
4. Tap **Save**. Changes show for everyone right away. After adding a new trip you're asked whether to send a notification.
5. **Sign out** from the floating Admin bar, or at the top of the **Edit the archives** panel.

**Notifications.** Visitors tap **Get notified** on the archive page (on iPhone, they first add the site to the Home Screen with Share → Add to Home Screen, then tap it from that icon). The admin can send a notification with a title, a short preview and the trip's cover photo; tapping it opens the trip. These are the browser's own notifications sent by the `basecamp-api` worker, so no OneSignal account is involved. Shift Sync's notifications are separate and unchanged.

**Updates pages.** Each site keeps its own release notes, written for visitors (no admin details):
- Basecamp Archives: `jarinfehr.github.io/basecamparchives/updates.html`, linked from the Basecamp footers. New releases go at the top of the list in `basecamparchives/updates.html`; change the version in the footers of `basecamparchives/index.html` and `trip.html` to match.
- Home page and whole site: `jarinfehr.github.io/updates/`, linked from the home page footer. It also links to each site's own notes (the `SITES` list in `updates/index.html`).

**Logo.** `basecamparchives/logo.png` is the full Basecamp Archives logo, used for link previews. The menu, tab icon and Home Screen icons are drawn from the same mountain.

**The globe.** The archive's "Where we've been" globe is painted in the Basecamp colours and shows a pin for every trip. Hovering over a province, state or country (on a computer) highlights it in tan; clicking or tapping it opens a cut-out of just that place, with its trips. There's also a button for each place you've been, and **← Back to the globe** returns to the spinning earth. Tapping a pin opens a little card that links to that trip. The **⛶ button** (top right of the map) makes it fill the screen, where it moves with one finger or a plain mouse wheel; tap it again or press Esc to go back. The buttons in the bottom-left corner switch between the **Basecamp** look, an **Outdoors** map with mountains, trails and terrain (OpenTopoMap) and **Satellite** photos (Sentinel-2 cloudless by EOX). The map remembers your choice, and the Admin pin map has the same buttons. Provinces and states are shown for Canada, the US and Australia; other countries open as a whole.

**Where it's stored.** Trips, photos, videos and the list of notification sign-ups live in your personal Cloudflare account (worker `basecamp-api`, storage `basecamp-archives`), free up to about 1 GB (roughly 3,000 photos, or fewer if you add many videos). The passcode is the `ADMIN_PASSWORD` secret on that worker; change it there anytime under **Settings → Variables and Secrets**.

**Forgot the passcode?** In Cloudflare, open the `basecamp-api` worker, go to **Settings → Variables and Secrets**, edit `ADMIN_PASSWORD`, type a new one and deploy.

## Privacy

The site is public to anyone who has the link, but it isn't listed on Google. Every page has a "noindex" tag, and `robots.txt` asks search engines to stay away. Only share the link with people you want to see it.

## Optional later

- **A custom domain**, like `basecamparchives.ca`, costs about $15–20 a year from a registrar such as Porkbun or Namecheap. Add it in **Settings → Pages → Custom domain**.
- **New doors.** The third door says "Coming soon". When you have a new mini site, it gets its own folder (or its own repo) and the door gets a link.
