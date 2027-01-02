# Canadian Tuxedo Party

Event website for the **Canadian Tuxedo Party** on **Saturday, May 30, 2026**.

**Live site:** [canadian-tuxedo-party.vercel.app](https://canadian-tuxedo-party.vercel.app)

## Quick start

```bash
npm install
npm run dev      # the whole site with working votes, photos and poll, at http://localhost:3000
npm test
```

`npm run dev` needs no Vercel account. Storage is in memory and clears when you stop it. The host code is `host`.

Check the live site after a deploy (this only reads):

```bash
python scripts/smoke-test.py
```

## Plan the next party

```bash
npm run set-date -- 2027-05-29
```

This moves the day on every page, in the countdown, in the voting deadline and in the invite text, and prints what is left to do by hand: the posters, the sunset time, and clearing last time's votes and photos.

Until the party ends, the site is an invitation. Afterwards it hides the schedule, details, dress code and directions by itself, and becomes a photo gallery with the final vote and a poll for the next date. Anything marked `data-before-party` follows that rule.

The poll offers the coming Saturdays in `POLL_MONTHS` (`js/config.js`), so its dates never go stale.

## What's included

- Hero with poster, countdown, QR code, and post-party mode
- **At the Party** hub — gallery, games, votes, and the TV page
- **The runway**: contestants add a photo with their number, and guests tap a look to vote
- **The TV** (`slideshow.html`): photos as they arrive, a scan-to-vote card with the time left, and a countdown to the winner when voting closes
- Photo gallery, where the host can take any photo down, with optional approval before photos show
- Best Dressed vote **by contestant number** (closes 9 PM party night, one vote per name and phone, shows the winner or a tie)
- Printable contestant number tags
- Next-party poll saved to Blob
- **Host dashboard** — checklist, system status, live vote tally, quick links
- **Poll results dashboard** — date rankings and feedback
- PWA support, offline caching, and printable QR sign

## Deploy

```bash
git push origin main
npx vercel deploy --prod --yes
```

## Environment variables (Vercel)

| Variable | Purpose |
|----------|---------|
| `BLOB_READ_WRITE_TOKEN` | Auto-set when Vercel Blob is connected |
| `GALLERY_ADMIN_CODE` | Host admin code — gallery moderation, poll results, host dashboard |
| `GALLERY_MODERATION` | Optional. `on` holds new photos until a host approves them |
| `VOTE_CLOSE_TIME` | Optional ISO datetime for vote cutoff (default: May 30, 2026 at 9:00 PM PT) |
| `VOTE_MAX_NUMBER` | Optional max contestant number (default: 99) |

Gallery uploads support photos and videos up to **5 GB** via direct-to-Blob client uploads (multipart for files over 100 MB).

Set admin code:

```bash
npx vercel env add GALLERY_ADMIN_CODE production
```

## Host pages

| Page | URL |
|------|-----|
| Host dashboard | [/host.html](https://canadian-tuxedo-party.vercel.app/host.html) |
| Gallery admin | [/admin.html](https://canadian-tuxedo-party.vercel.app/admin.html) |
| Poll results | [/poll-results.html](https://canadian-tuxedo-party.vercel.app/poll-results.html) |
| Print QR sign | [/qr.html](https://canadian-tuxedo-party.vercel.app/qr.html) |
| Print number tags | [/numbers.html](https://canadian-tuxedo-party.vercel.app/numbers.html) |
| Photo slideshow (TV) | [/slideshow.html](https://canadian-tuxedo-party.vercel.app/slideshow.html) |

## Party-night checklist

1. Set `GALLERY_ADMIN_CODE` in Vercel and redeploy
2. Print QR sign from [qr.html](https://canadian-tuxedo-party.vercel.app/qr.html) → post at Woodlawn entrance
3. Print number tags from [numbers.html](https://canadian-tuxedo-party.vercel.app/numbers.html) → hand out at the door
4. Test gallery upload + vote by number on a phone over **cellular**
5. Open [slideshow.html](https://canadian-tuxedo-party.vercel.app/slideshow.html) on the TV
6. Open [name-that-canadian.html](https://canadian-tuxedo-party.vercel.app/name-that-canadian.html) full-screen on the TV
7. Use [host.html](https://canadian-tuxedo-party.vercel.app/host.html) during the party

## Custom domain

1. Vercel → **Settings → Domains** → add your domain
2. Update DNS per Vercel instructions
3. Change `SITE_URL` and `SHARE_MESSAGE` in `js/config.js`, regenerate `assets/qr-code.png`, and redeploy

## Customize

- Party day: `npm run set-date -- YYYY-MM-DD`
- Party start time: `js/config.js` → `PARTY_DATE`
- Party end (post-party mode): `js/config.js` → `PARTY_END`
- Vote close time: `js/config.js` → `VOTE_CLOSE_TIME` (and matching env var on Vercel)
- Max contestant number: `js/config.js` → `VOTE_MAX_NUMBER`
- Default tag count: `js/config.js` → `VOTE_TAG_COUNT`
- Site URL / QR / Open Graph: `js/config.js` → `SITE_URL`
- Guest invite text: `js/config.js` → `SHARE_MESSAGE`

## How it is built

Plain HTML, CSS and JavaScript with no build step, plus Vercel functions in `api/` that store JSON and files in Vercel Blob. `api/_lib/store.js` is the only file that talks to Blob; tests and the local server swap it for `scripts/memory-store.mjs`. Large uploads go straight to Blob using `js/vendor/blob-client.js`, which `npm run vendor` rebuilds after the package is updated.
