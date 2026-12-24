# FND Transformed site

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

In `src/pages/videos.html` and `src/pages/find-a-counselor.html`, put the YouTube video id between the quotes in `data-youtube=""`, then rebuild. The player replaces the "Coming soon" tile.

## What changed on /join

The wording, the form fields, the form name (`group-signup`), and the /thanks page are unchanged. The page now uses the shared header, footer, and styles. Each checkbox gained an `id` so its label is properly linked.
