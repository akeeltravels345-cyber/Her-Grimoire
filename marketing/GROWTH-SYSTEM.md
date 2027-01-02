# Grimoire Growth System

Goal: 25,000 signups by 30 June 2027. A signup is a person who finishes onboarding in the app.
Built 1 January 2027. This file is the map of what exists, how it runs, and what the numbers need to be.

## 1. What is live

| Piece | Where | What it does |
|---|---|---|
| Acquisition site | https://joingrimoire.vercel.app | Landing page, quiz, free tools. Every button carries the visitor's source into the app. |
| Quiz funnel | /quiz/ | "Read my practice": 7 questions, 4 profiles, optional email for moon notes, then a push into the app. |
| Free tools (search and share traffic) | /moon-phase-today/, /moon-calendar-2027/, /planetary-hours/, /planetary-days/, /candle-color-meanings/, /new-moon-ritual/, /full-moon-ritual/, /book-of-shadows-app/ | Pages people already search for. Each ends in one call to action. |
| Source tracking | Supabase tables `growth_events`, `growth_leads` | Anonymous funnel events and quiz emails. Browser can only insert; nothing can be read with the public key. |
| App tracking | `services/attribution.ts` | Remembers where a member came from and counts one anonymous signup when onboarding finishes. |
| Invite loop | Profile > Pass the book on | Each member has her own invite link. Invited signups show as source "invite". |
| Scoreboard | https://joingrimoire.vercel.app/hq/ | Signups against plan, funnel, sources, best pages. Passcode is in `site/.hq-passcode` (local file, not in git). |
| Content | Cosmic HQ, workspace Cosmic Caterpillar | 28 posts, 4 to 31 January, written and ready to film. |
| Email sequences | `marketing/emails/` | Welcome (6), new and full moon pair, winback (2), invite (1). Drafts. Not connected to a sender yet. |
| Weekly review | Scheduled task "Grimoire: weekly growth scorecard" | Every Monday: reads the scoreboard, reviews what posted, plans the next week. |

To change the site: edit `site/build.mjs` (or `pages-quiz.mjs`), run `node site/build.mjs`, then deploy `site/dist` to the Vercel project `joingrimoire`.

## 2. The links to use (tracked)

Put the matching link in each bio or post. The part after `utm_source=` is what shows on the scoreboard.

- Instagram bio: `https://joingrimoire.vercel.app/?utm_source=instagram&utm_medium=bio`
- TikTok bio: `https://joingrimoire.vercel.app/?utm_source=tiktok&utm_medium=bio`
- YouTube: `https://joingrimoire.vercel.app/?utm_source=youtube&utm_medium=bio`
- Threads: `https://joingrimoire.vercel.app/?utm_source=threads&utm_medium=bio`
- Facebook: `https://joingrimoire.vercel.app/?utm_source=facebook&utm_medium=bio`
- Pinterest pins: link each pin to the matching tool page with `?utm_source=pinterest`
- Email to your own list: `https://joingrimoire.vercel.app/quiz/?utm_source=email&utm_campaign=launch`
- A specific post or ad: add `&utm_campaign=name-of-post`

## 3. The honest math

These conversion rates are planning estimates, not measurements. The scoreboard replaces them with real numbers within two weeks of traffic.

- Site visitor to signup: assume 8 to 12% from social, 3 to 6% from search.
- So 25,000 signups needs roughly 250,000 site visitors in six months.
- Current reach: the best Instagram reel on record has about 4,500 views. Typical posts are under 1,000.

What each channel can plausibly carry by 30 June:

| Channel | Plausible signups | What it takes |
|---|---|---|
| Short video, daily (Instagram, TikTok, Shorts) | 3,000 to 6,000 | One post every day for six months, and two or three posts that travel. |
| Pinterest | 1,500 to 4,000 | 5 pins a day to the tool pages. Slow for 6 weeks, then steady. Witchcraft content is evergreen there. |
| Search (the tool pages) | 500 to 2,500 | Needs its own domain to rank well. Starts paying in month 3. |
| Your existing lists (course students, readings clients, Uncrossing Altar) | 200 to 1,000 | One launch email and one follow up. |
| Invite loop | adds 10 to 20% on top | Already built. Works harder once the invite email goes out. |
| Creator partners | 1,000 to 3,000 | 20 to 30 small witchcraft creators sharing their own quiz result. |
| Paid ads to the quiz | the remainder | See below. |

Organic alone, executed daily, realistically lands between 6,000 and 12,000. That is a real business, and it is not 25,000.

The gap is closed by paid traffic to the quiz. If a signup costs $1 to $3 through ads (an estimate to be tested with $300 first), the remaining 13,000 to 19,000 signups cost somewhere between $13,000 and $57,000. That spend only makes sense once membership is switched on and the first cohort shows what a member is worth. So the order matters:

1. January and February: organic only. Prove the funnel converts. Get the first 1,500.
2. March: turn on payments (RevenueCat in the apps, or Dodo on the web). Run a $300 ad test on the quiz.
3. April to June: scale the ad that pays for itself. Scale nothing that does not.

## 4. Milestones on the scoreboard

| By | Signups |
|---|---|
| 31 January | 400 |
| 28 February | 1,500 |
| 31 March | 4,000 |
| 30 April | 9,000 |
| 31 May | 16,000 |
| 30 June | 25,000 |

## 5. Weekly rhythm

- Daily: one post from Cosmic HQ goes out with the tracked bio link in place.
- Monday: the weekly scorecard runs. Read it. Double down on the source with the best visitor to signup rate, not the most views.
- Two days before each new moon: moon notes email to the list (once a sender is connected).
- Monthly: refresh the tool pages for the season, add two new tool pages from what people searched.

## 6. Waiting on Akeel

1. Put the tracked links from section 2 into each bio.
2. Register the handles and the domain: joingrimoire on Instagram and TikTok, joingrimoire.com. Search traffic needs the domain.
3. Film the January posts.
4. Choose an email sender (Resend, Kit or similar) so the quiz emails receive the welcome sequence.
5. Decide when payments go on, and the ad budget if any.
6. Send a launch email to your existing lists when ready. Nothing has been sent to anyone.
7. Still open from before: run `supabase/delete-account.sql`, and fix the app's planetary hours to use real sunrise and sunset (the website tool already does).


## Update, 1 January 2027: waitlist mode, SEO library, planetary hours

### Waitlist mode (on)
Every button on the site now collects an email instead of opening the app. `/waitlist/` is the short page to link from bios.
The quiz still works; its email step is now the waitlist join. After joining, each person gets her own share link (`?ref=`), and the scoreboard counts how many joined by invite.
The scoreboard headline number is now waitlist emails plus app signups.
To switch back to "open the app": `WAITLIST=false node site/build.mjs`, then deploy.
The app itself is still reachable at grimoire-circle.vercel.app for anyone who has the link. The site simply no longer sends people there.
Emails for the list are drafted in `marketing/emails/05-waitlist.md`. Nothing sends yet.

### SEO library (live)
170 pages, 158 of them generated from data in `site/data/*.json` by `site/pages-library.mjs`:
herbs (30), crystals (20), candle colors (12), workings by intention (10), moon phases (8), moon in each sign (12), moon sign today (live), every 2027 new and full moon (25), full moon names (12), planetary days (7) and hours (7), Wheel of the Year (8), plus hub pages and `/library/`.
Every page is cross-linked to the others and ends in the waitlist form.
Google Search Console: property `https://joingrimoire.vercel.app/` verified (meta tag) and `sitemap.xml` submitted (169 URLs) on 1 January 2027.
Weekly publisher: scheduled task `grimoire-library-weekly` (Wednesdays 10am) adds 3 herbs and 2 crystals, rebuilds, redraws pins, deploys, and logs to `marketing/scorecards/library-log.md`.

### Pinterest (ready, not posted)
`python3 site/pins.py` draws one 1000x1500 pin per library page into `site/pins/` (served at `/pins/<name>.jpg`) and writes `marketing/pinterest/pins.csv` (title, image URL, board, description, tracked link, keywords) for Pinterest bulk upload.
Akeel needs to create the Pinterest business account and boards, then upload the CSV. Check the column names against Pinterest's current bulk template first.

### When the real domain is bought
1. Add it to the Vercel project `joingrimoire`.
2. Rebuild with `SITE_URL=https://joingrimoire.com node site/build.mjs`, rerun `python3 site/pins.py`, rebuild, deploy.
3. Update `SITE_URL` in `constants/featureFlags.ts` (invite links) and redeploy the app.
4. Add the new domain as a second Search Console property and submit its sitemap.
Do this early. Search rankings earned on the vercel.app address do not carry over by themselves.

### Honest expectations for search
New pages on a new address take weeks to be indexed and months to rank. Expect little search traffic before March. The library is also what the Pinterest pins and social posts link to, so it earns its keep before Google notices it.

### Planetary hours in the app (fixed)
Hours were built on a fixed 6am to 8pm day. They now use real sunrise and sunset, worked out from the principal city of the phone's time zone (no permission needed), or from exact location on the web if she taps "Use my exact location". Live on both web domains and sent to TestFlight builds over the air.
