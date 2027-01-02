# Grimoire email sequences

Drafts only. Nothing in this folder has been sent or loaded into an email tool.
Voice and rules come from `../BRAND-FOUNDATION.md` and `../../docs/marketing-strategy.md`.
All emails are signed "Akeel".

## Map

| File | Sequence | Who gets it | Trigger and timing | Emails |
|---|---|---|---|---|
| `01-welcome-sequence.md` | Welcome | Everyone who completes the "Read my practice" quiz | Quiz completion. Day 0, 1, 3, 6, 10, 14 | 6 |
| `02-new-moon-monthly.md` | New moon monthly pair | Whole list, after the welcome sequence ends | A: two days before each new moon. B: day of each full moon. Repeats every cycle | 2 per cycle |
| `03-winback.md` | Winback | Took the quiz, never opened the app | Day 21 and day 35 after the quiz. Exit as soon as she opens the app | 2 |
| `04-invite-a-witch.md` | Invite a witch | Active members | Once per member, when she becomes active | 1 |

## Subject lines

Welcome
1. Day 0: Your practice reading: {{profile_name}}
2. Day 1: What are you calling in?
3. Day 3: One candle is enough
4. Day 6: Did you catch that?
5. Day 10: Spoken, then came to pass
6. Day 14: Read it back

New moon monthly
- A: The moon goes dark on {{new_moon_date}}
- B: Full moon on {{full_moon_date}}: read back what moved

Winback
- Day 21: Your reading is still here
- Day 35: One sentence, whenever you are ready

Invite a witch
- Who do you know that practises?

## The welcome arc

Day 0 reading, day 1 plant one intention, day 3 do one small working, day 6 notice and log one sign, day 10 follow the sign from spoken to came to pass, day 14 read it back.

Day 0 carries four profile paragraphs. Show only the one that matches her result: The Scattered Keeper, The Moon Chaser, The Unwitnessed, The Quiet Devotee.

## Merge tags

| Tag | Meaning | Used in |
|---|---|---|
| `{{app_link}}` | The live web app | 01, 02, 03 (every call to action) |
| `{{result_link}}` | Her quiz result page | 01 (day 0), 03 (day 21) |
| `{{profile_name}}` | Her quiz profile, for example "The Moon Chaser". Always present, since the quiz is how she joined | 01 (day 0), 03 (day 21) |
| `{{new_moon_date}}` | Date of the coming new moon, written out, for example "Thursday 7 January" | 02 (email A) |
| `{{full_moon_date}}` | Date of the coming full moon, written out | 02 (email B) |
| `{{invite_link}}` | Her link for passing the book on | 04 |
| `{{unsubscribe}}` | Unsubscribe link, in the footer of every email | all |

No first name tag is used anywhere, so a missing name cannot break an email.

## Decisions to confirm before loading

- Overlap: hold the new moon pair until a subscriber finishes the welcome sequence, so she never gets two emails in one day. The day 14 email tells her the moon emails are coming.
- Winback audience: the welcome sequence assumes she is using the app. Suggested rule: everyone gets the welcome sequence, and anyone who still has not opened the app by day 21 also gets the winback pair.
- "Active" for the invite email is not defined yet. Suggested rule: she has planted an intention and made at least one journal or ritual entry in the last 30 days.
- The day 35 winback email says she will still hear from us near the new moon. If you would prefer to drop non-openers from the moon emails, change that line.
- Two details of the app are described from the brief rather than checked on screen: that an intention can be read back with its date, and that a sign can be marked first as spoken and later as came to pass. Worth a quick look before sending.

## Rules these drafts follow

- No em dashes or en dashes. Periods, commas, colons.
- No testimonials, numbers, ratings or user counts. No timers. Urgency comes from the moon only.
- No prices, trials or paid plans.
- Only live features are mentioned: monthly intention, working and standing rituals with templates, planetary hours and alignments, the journal for whispers, dreams and signs, and sign tracking from spoken to came to pass. The Circle, lunar ceremonies and effectiveness stats are not mentioned.
- Workings stay generic (candle, written intention, journal). The app is the container. Her tradition is hers, and nothing here teaches or templates Hoodoo content.
- "Workings" and "rituals" throughout. "Spells" is not used.
- Every email ends with a plain footer line carrying `{{unsubscribe}}`.
