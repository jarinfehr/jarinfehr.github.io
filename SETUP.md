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

### 3c. Test the new copy
Open `https://jarinfehr.github.io/shiftsync/`. Check that the schedule and people load and that admin sign-in works. Notifications on the new link won't work until step 3e. That's expected.

### 3d. Tell everyone, from the old site
From the **old** Shift Sync, send one last notification. Something like: *"Shift Sync has a new home: jarinfehr.github.io/shiftsync — open it and turn notifications back on."*

### 3e. Switch notifications over
1. Nothing to change in OneSignal. The new site already uses your personal OneSignal app.
2. **Old site → "moved" page:** in the **business** account's `Shift-Sync` repo, open **index.html** and click the ✏️ pencil. Select everything and delete it. Paste in the contents of `old-shift-sync-moved-page/index.html` from this folder, then commit. Anyone using an old bookmark or notification now lands on a page that sends them to the new address.
3. Open the new link yourself and allow notifications. Ask everyone else to do the same.

### 3f. Clean up (a few weeks later)
- Delete the business Cloudflare worker (`shift-sync-notify` on the business account) and the business OneSignal app.
- In the personal worker's code, you can remove `https://thevinylhut.github.io` from `ALLOWED_ORIGINS`.
- Keep the old repo with its "moved" page as long as anyone might still have the old link. It costs nothing.

## Step 4: Add memories (anytime)

**Add photos**
1. Shrink them first. Phone photos are 3–6 MB each. Drop them into **squoosh.app** or **tinypng.com** and aim for about 1600px wide. The page loads faster and you stay well under GitHub's limits.
2. In your `jarinfehr.github.io` repo, open `basecamparchives/photos/`, click **Add file → Upload files**, and upload into a folder named after the trip, for example `calgary`.

**Add the words**
1. Open `basecamparchives/trips.js` on GitHub and click the ✏️ pencil.
2. Fill in `story`, `notes` and `photos` for the trip, like this:

```js
story: [
  "First paragraph of what happened...",
  "Second paragraph..."
],
notes: [
  "Best meal: ...",
  "Wilson's quote of the trip: ..."
],
photos: [
  { src: "photos/calgary/tower.jpg", caption: "Top of the Calgary Tower" },
  { src: "photos/calgary/dinner.jpg", caption: "" }
],
cover: "photos/calgary/tower.jpg",
```

3. Click **Commit changes**. The site updates in about a minute.

**Who went** is a list of names you can change anytime:

```js
crew: ["Me", "Wilson"],                  // just the two of you
crew: ["Me", "Wilson", "Mom", "Dad"],    // add people
crew: [],                                // or leave it empty
```

Each name shows as a little badge with its first letter, on the trip card and the trip page.

**New trip?** Copy a whole `{ ... }` block in `trips.js`, paste it at the end of the list (with a comma between blocks), and change the words. It shows up automatically on the archive home, in the cards and on the map. For the map pin, find the place on Google Maps, right-click it, and copy the two numbers into `lat` and `lon`.

Watch the punctuation: every `"text"` needs both quote marks, and items in a list are separated by commas. If a page goes blank after an edit, a missing comma or quote is almost always the cause.

## Privacy

The site is public to anyone who has the link, but it isn't listed on Google. Every page has a "noindex" tag, and `robots.txt` asks search engines to stay away. Only share the link with people you want to see it.

## Optional later

- **A custom domain**, like `basecamparchives.ca`, costs about $15–20 a year from a registrar such as Porkbun or Namecheap. Add it in **Settings → Pages → Custom domain**.
- **New doors.** The third door says "Coming soon". When you have a new mini site, it gets its own folder (or its own repo) and the door gets a link.
