# FND Transformed site

## How publishing works now (December 24, 2026)

- This repository is linked to Netlify. Anything pushed to `main` goes live at fndtransformed.org within a minute. Netlify serves the prebuilt `dist/` folder; there is no build step on Netlify.
- To change the site: edit files in `src/`, run `python3 tools/build.py` (needs `pip install qrcode`), run `python3 tools/check2.py` (needs Playwright and Chrome), then commit `src/` and `dist/` together.
- Work in progress lives on the `phase-1` branch and is not live until merged into `main`.
- Fonts and the map library are hosted on the site itself. The only outside service a page calls is OpenStreetMap, for map pictures on the map page.
- Tools (Your path, Explain it, My episode plan, My counselor list) keep what people type in the browser's localStorage. Nothing is sent to a server.

Sections below that describe Netlify Drop or a CDN copy of Leaflet are out of date.


## What is in this folder

- `dist/` is the finished site. This is the only folder Netlify needs.
- `src/pages/` holds the words for each page. Edit these.
- `src/assets/` holds the styles, scripts, and the map data.
- `tools/build.py` rebuilds `dist/` and `preview/` after an edit: `python3 tools/build.py`
- `tools/make_data.py` holds the counselor list. Edit a row there and run it to rebuild `counselors.json`.

## Putting it live

1. Sign in to Netlify with alexdoudmd@gmail.com and open the fndtransformed project.
2. Go to Deploys and drag the `dist` folder onto the upload area.
3. After the first deploy, open Forms. You should see `group-signup` (existing) and `clinician-listing` (new).
   Add an email notification for `clinician-listing` to the FND Transformed inbox, the same way `group-signup` is set up.
4. Submit one test entry on /join and one on /clinicians and confirm both arrive.

A drag-and-drop deploy replaces the whole site, so the old holding page goes away. Netlify keeps the previous deploy and can roll back in one click.

## Read before publishing

These are drafts in your voice. Please check:

1. **Your name.** The home page and footer name you as Alex Doud, MD. The live site says "a neurologist." Change `src/pages/index.html` and the footer line in `tools/build.py` if you prefer that.
2. **Clinical wording** on What FND is, Why therapy helps, and For clinicians. Every factual claim is tied to a source listed at the foot of its page.
3. **The functional seizure line for therapists** on the clinicians page. It tells them to follow the plan the client's neurologist gave. Replace it with your own first-aid wording if you want something more specific.
4. **The map.** The 59 practices came from public websites and insurer directories. None has been contacted or has agreed to be listed. The page says so plainly. Clinician names and email addresses are left off.
5. **Four practices held back** because their details looked unreliable: Spokane Psychology & Neuropsychology (stale contact), Be Seen Counseling (three addresses), LifeSpan Counseling in Pullman (old listing), Illumination Counseling in Wenatchee (residential address).
6. **One pin placed by hand:** Downtown Counseling Group, 102 W Main St, Pullman. The geocoder put it in the town of Palouse.
7. **Workbook citation** on the clinicians page (*Taking Control of Your Seizures*, author list and publisher) was written from memory of the citation and should be confirmed.

## Adding a video

The Videos page is built but hidden (no links to it, and `robots: noindex`) until there is something to watch. When the first video is ready: in `src/pages/videos.html`, put the YouTube video id between the quotes in `data-youtube=""`, set `nav: videos`, remove the `robots` line, add `("videos", "Videos")` back to `NAV` in `tools/build.py`, then rebuild.

## What changed on /join

The wording, the form fields, the form name (`group-signup`), and the /thanks page are unchanged. The page now uses the shared header, footer, and styles. Each checkbox gained an `id` so its label is properly linked.
