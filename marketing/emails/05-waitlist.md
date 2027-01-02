# Waitlist emails

Drafts only. Nothing sends until Akeel picks a sender and says "send it".
The waitlist lives in the Supabase table `growth_leads` (profile `waitlist`, or a quiz profile code for people who joined through the quiz).

Merge tags: `{{app_link}}`, `{{invite_link}}`, `{{unsubscribe}}`.

---

## 1. You are on the list (send at once)

**Subject:** You are on the list
**Preview:** One email when the doors open. That is the whole deal.

You are in.

Grimoire is the app that holds your whole craft in one sacred, private place: your intentions, your workings, the moon, and every sign along the way. It opens soon, and you will hear from me the moment it does, before anyone else.

Until then, two things you can use tonight:

- What the moon is doing right now: https://joingrimoire.vercel.app/moon-phase-today/
- The library, free and open: https://joingrimoire.vercel.app/library/

Know a witch who would want in? This is your link: {{invite_link}}

Akeel
Grimoire

{{unsubscribe}}

---

## 2. The doors are open (send on opening day)

**Subject:** The doors are open
**Preview:** Your book is waiting. Two minutes to plant the first intention.

You asked to be first. You are.

Grimoire is open. Your book is waiting, and it begins with one question: what are you calling in?

Open your Grimoire: {{app_link}}

It takes two minutes to plant your first intention. Everything you write is yours alone.

Akeel
Grimoire

{{unsubscribe}}

---

## 3. Nudge (send 3 days after opening, only to people who have not opened the app)

**Subject:** Your page is still blank
**Preview:** The moon will not wait, but the book will.

The doors opened three days ago and your first page is still blank.

No pressure. The book will wait. But the moon keeps moving, and the work you do this cycle is the work you will read back in six.

Begin here: {{app_link}}

Akeel
Grimoire

{{unsubscribe}}
