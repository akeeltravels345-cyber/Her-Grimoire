// Grimoire acquisition site: static build, no dependencies.
//   node site/build.mjs            -> writes site/dist
//   SITE_URL=https://example.com node site/build.mjs   (canonical URLs + sitemap)
import { mkdirSync, writeFileSync, copyFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { quizPage } from './pages-quiz.mjs';
import { hqPage } from './pages-hq.mjs';
import { libraryPages } from './pages-library.mjs';

const require = createRequire(import.meta.url);
const A = require('./static/astro.js');
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'dist');
const SITE = (process.env.SITE_URL || 'https://joingrimoire.vercel.app').replace(/\/$/, '');
const YEAR = 2027;
// Waitlist mode: every call to action collects an email instead of opening the app.
// Build with WAITLIST=false to send people straight into the app again.
export const WAITLIST = process.env.WAITLIST !== 'false';
const APP = 'https://grimoire-circle.vercel.app/';
// Real photographs, served from Unsplash (free licence). Never AI imagery.
const U = (id, w, h) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${h}&q=70`;
const PHOTO = {
  candles: '1613068431228-8cb6a1e92573', redCandles: '1508094189980-f310ae0fc605', book: '1773064525085-304ec4787e5a',
  oracle: '1583078415880-ada7e5ba9b18', tarotDark: '1671013033034-5ea58e9c5008', herbs: '1566792720002-d52fdf3d050a',
  amethyst: '1548357194-9e1aace4e94d', incense: '1626937526107-ca0be0eecccd', moon: '1511553677255-ba939e5537e0',
  hands: '1607851317356-9c760ea1d862', wheel: '1615829676042-f8f0a12315b1', altar: '1786118792456-3647d3b2b618',
  spread: '1728241189721-6a46979906fb', tealights: '1782715195035-f92c75ee977a',
};
const duo = (front, back, photo, alt) => `<div class="duo"><div class="duo-glow"></div><img class="duo-photo" loading="lazy" src="${U(PHOTO[photo], 360, 360)}" alt="" width="180" height="180"><div class="phone back"><img loading="lazy" src="/img/${back}.jpg" alt="" width="780" height="1600"></div><div class="phone front"><img loading="lazy" src="/img/${front}.jpg" alt="${alt}" width="780" height="1600"></div></div>`;
const scene = (photo, shot, alt) => `<div class="scene" style="background-image:url('${U(PHOTO[photo], 900, 1100)}')"><div class="phone"><img loading="lazy" src="/img/${shot}.jpg" alt="${alt}" width="780" height="1600"></div></div>`;

export function ctaBlock(via, { center = false } = {}) {
  const c = center ? ' center' : '';
  if (!WAITLIST) return `<a class="btn" data-app="${via}" href="${APP}">Begin your Grimoire</a>
  <p class="btn-note${c}">Free during early access. No card.</p>`;
  return `<form class="wait" data-wait="${via}" novalidate>
    <input class="field" type="email" placeholder="you@example.com" autocomplete="email" inputmode="email" aria-label="Email address">
    <button class="btn" type="submit">Join the waitlist</button>
    <p class="err" role="alert"></p>
  </form>
  <p class="btn-note${c}">Be first through the door when Grimoire opens. One email when it does. <a href="${APP}privacy-policy" style="color:inherit">Privacy</a></p>`;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const pages = [];

const HERO_FOR = [['/herbs', 'herbs'], ['/crystals', 'amethyst'], ['/moon', 'moon'], ['/full-moon', 'moon'], ['/new-moon', 'moon'], ['/planetary', 'wheel'], ['/candle', 'redCandles'], ['/workings', 'altar'], ['/wheel', 'tealights'], ['/library', 'book'], ['/book-of-shadows', 'book'], ['/waitlist', 'candles'], ['/signs', 'moon']];
function pageHero(path) {
  if (path === '/' || path === '/hq/' || path.startsWith('/quiz') || path.startsWith('/waitlist')) return '';
  const hit = HERO_FOR.find(([p]) => path.startsWith(p));
  const key = hit ? hit[1] : ['incense', 'oracle', 'spread', 'tarotDark'][path.length % 4];
  return `<div class="pagehero" style="background-image:url('${U(PHOTO[key], 1600, 520)}')"></div>`;
}
function shell({ path, title, desc, body, top = true, tool = false, schema, noindex = false, scripts = '' }) {
  const url = SITE + path;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="google-site-verification" content="-ae2Opr4gIk4m-ww4OG2iOAhgpbAbQZ5fNbx0Z5xlKM">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/img/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#140A2E">
<link rel="icon" href="/img/icon-192.png">
<link rel="apple-touch-icon" href="/img/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/g.css">
${schema ? `<script type="application/ld+json">${JSON.stringify(schema)}</script>` : ''}
</head>
<body${tool ? ' data-tool="1"' : ''}>
<div class="stars"></div>
${path === '/hq/' ? '' : `<nav class="top"><a class="logo" href="/"><img src="/img/icon-192.png" alt="" width="30" height="30">Grimoire</a>
<div class="navlinks"><a href="/library/">Library</a><a href="/moon-phase-today/">Moon today</a><a href="/planetary-hours/">Planetary hours</a><a href="/quiz/">Strength Test</a></div>
<div class="navright">${WAITLIST ? '<a class="btn small" href="/waitlist/">Join the waitlist</a>' : `<a class="btn small" data-app="nav" href="${APP}">Open Grimoire</a>`}
<details class="menu"><summary>Menu</summary><div class="menu-panel">
<b>Tonight</b><a href="/moon-phase-today/">Moon phase today</a><a href="/moon-sign-today/">Moon sign today</a><a href="/planetary-hours/">Planetary hours</a><a href="/moon-calendar-${YEAR}/">Moon calendar ${YEAR}</a>
<b>Library</b><a href="/library/">The whole library</a><a href="/herbs/">Herbs</a><a href="/crystals/">Crystals</a><a href="/candle-color-meanings/">Candle colors</a><a href="/workings/">Workings</a>
<b>Grimoire</b><a href="/quiz/">Practice Strength Test</a><a href="/waitlist/">Join the waitlist</a></div></details></div></nav>`}
${pageHero(path)}
${body}
<footer class="site">
  <div class="foot">
    <div class="foot-brand"><a class="logo" href="/"><img src="/img/icon-192.png" alt="" width="34" height="34">Grimoire</a><p>The app that houses your practice, keeps you consistent and shows you what your work brings to pass.</p><a class="btn small" href="/waitlist/">Join the waitlist</a></div>
    <div><b>Tonight</b><a href="/moon-phase-today/">Moon phase today</a><a href="/moon-sign-today/">Moon sign today</a><a href="/planetary-hours/">Planetary hours</a><a href="/planetary-days/">Planetary days</a><a href="/moon-calendar-${YEAR}/">Moon calendar ${YEAR}</a></div>
    <div><b>Library</b><a href="/library/">The whole library</a><a href="/herbs/">Herbs</a><a href="/crystals/">Crystals</a><a href="/candle-color-meanings/">Candle colors</a><a href="/workings/">Workings</a><a href="/full-moon-names/">Full moon names</a><a href="/wheel-of-the-year/">Wheel of the Year</a></div>
    <div><b>Rituals</b><a href="/new-moon-ritual/">New moon ritual</a><a href="/full-moon-ritual/">Full moon ritual</a><b style="margin-top:18px">Grimoire</b><a href="/quiz/">Practice Strength Test</a><a href="/book-of-shadows-app/">Book of shadows app</a></div>
  </div>
  <p class="foot-legal">Grimoire · <a href="https://grimoire-circle.vercel.app/privacy-policy">Privacy</a> · <a href="https://grimoire-circle.vercel.app/terms-of-service">Terms</a> · Photographs by the Unsplash community.</p>
</footer>
<script>window.G_WAITLIST=${WAITLIST};</script>
<script src="/astro.js"></script>
<script src="/g.js"></script>
${scripts}
</body>
</html>`;
}

function add(p) { pages.push(p); }

const cta = (via, h = 'Your practice deserves a home', p = 'Every ritual, message and dream in one place. Reminders when the work is due. A record of what came to pass.') => `
<div class="cta-band">
  <h2>${h}</h2>
  <p>${p}</p>
  ${ctaBlock(via)}
  <a class="textlink" href="/quiz/">Or test the strength of your practice <span>→</span></a>
</div>`;

const more = (...keys) => {
  const all = {
    moon: ['/moon-phase-today/', 'Moon phase today', 'What the moon is doing tonight'],
    cal: [`/moon-calendar-${YEAR}/`, `Moon calendar ${YEAR}`, 'Every new and full moon this year'],
    hours: ['/planetary-hours/', 'Planetary hours', 'The hour you are standing in'],
    days: ['/planetary-days/', 'Planetary days', 'What each day of the week carries'],
    candles: ['/candle-color-meanings/', 'Candle color meanings', 'Which color for which working'],
    newmoon: ['/new-moon-ritual/', 'New moon ritual', 'A simple way to plant an intention'],
    fullmoon: ['/full-moon-ritual/', 'Full moon ritual', 'Read back what moved'],
    quiz: ['/quiz/', 'Practice Strength Test', 'Twelve questions, a score out of 100'],
  };
  return `<h2>Keep reading</h2><div class="more">${keys.map(k => `<a href="${all[k][0]}"><b>${all[k][1]}</b>${all[k][2]}</a>`).join('')}</div>`;
};

// ───────────────────────── HOME ─────────────────────────
const faq = [
  WAITLIST
    ? ['When does it open?', 'Soon. Grimoire is in its final testing now. Join the waitlist and you will get one email the moment the doors open, before anyone else hears about it. No ads, ever.']
    : ['What does it cost?', 'Grimoire is free to use during early access. There is no card to enter and no ads, ever. Membership opens later, and the women who are already keeping their book here will hear about it first.'],
  ['Is my practice private?', 'Yes. Your grimoire, intentions and signs are visible to you alone. Nothing posts anywhere and there are no followers. When the community opens, sharing there will be a separate choice you make, never a default.'],
  ['I practice Hoodoo. Is this respectful of a closed practice?', 'Yes, by design. Grimoire does not teach, sell or template anyone\'s tradition. It is the container. The contents are yours: your workings, your ancestors\' ways, your Psalms, written by you and readable by you alone.'],
  ['I\'m brand new. Will I be lost?', 'The opposite. Your first month is three small things: plant one intention at the new moon, do one small working, notice one sign. Grimoire walks you through each. Baby witches are very welcome here.'],
  ['Is this on my phone?', WAITLIST ? 'Yes. Grimoire works in the browser on any phone or computer, and the iPhone app is in testing now. App Store and Google Play versions are on the way.' : 'Grimoire works in the browser on any phone or computer from day one. The iPhone app is in testing now, and App Store and Google Play versions are on the way.'],
  ['Do I need to know astrology?', 'No. Grimoire keeps the moon, the planetary days and the turning of the seasons for you, and tells you in plain words what each is good for.'],
];

add({
  path: '/', top: false,
  title: 'Grimoire: the app that holds your witchcraft practice',
  desc: 'Your workings, rituals, moon cycles and signs in one sacred, private place. Six moons from now, read it back and see that the work works. ' + (WAITLIST ? 'Join the waitlist.' : 'Free during early access.'),
  schema: [{
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Grimoire',
    applicationCategory: 'LifestyleApplication', operatingSystem: 'Web, iOS',
    description: 'A private digital grimoire and book of shadows: monthly intentions, rituals, planetary timing, a journal and sign tracking.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }, {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }],
  body: `
<header class="hero2">
  <div class="hero2-text">
    <p class="eyebrow">Grimoire · For the witch who practices alone</p>
    <h1>Your practice deserves a home. <em>Your work deserves proof.</em></h1>
    <p class="sub">Grimoire is the app that houses every ritual you do, reminds you when the work is due, and shows you what your work has brought to pass.</p>
    ${ctaBlock('hero')}
    <a class="textlink" href="/quiz/">Or find out how strong your practice is <span>→</span></a>
  </div>
  <div class="hero2-art">
    <div class="arch"><img src="${U(PHOTO.hands, 900, 1200)}" alt="Hands holding a lit candle in the dark" width="450" height="600"></div>
    <div class="phone float"><img src="/img/app-home.jpg" alt="Grimoire Home: today's planet, the moon and your intention for the month" width="780" height="1600"></div>
    <a class="moonline" data-moon href="/moon-phase-today/"><span>🌙</span><span>Tonight's moon</span></a>
  </div>
</header>

<section class="promises">
  <div><i>I</i><b>Record it all</b><span>Every ritual, message and dream in one place you can search.</span></div>
  <div><i>II</i><b>Stay consistent</b><span>A schedule and reminders, so the work gets done on time.</span></div>
  <div><i>III</i><b>See what works</b><span>What you asked, what you did, and what came to pass.</span></div>
</section>

<section class="vibe" aria-label="The practice">
  ${[['altar', 'Candles and a moon altar laid out for a working'], ['herbs', 'Fresh lavender, chamomile and herbs on a wooden table'], ['oracle', 'Oracle cards, amethyst and tealights on a dark cloth'], ['moon', 'Full moon rising over the trees'], ['book', 'A leather book with a quill and dried leaves'], ['incense', 'Incense smoke rising beside crystals and cards'], ['tealights', 'Tealights burning on a dark table']]
    .map(([k, alt]) => `<img loading="lazy" src="${U(PHOTO[k], 520, 680)}" alt="${alt}" width="260" height="340">`).join('')}
</section>

<section class="wrap">
  <p class="eyebrow center" style="margin-bottom:10px">You know this feeling</p>
  <h2 class="sec-title">You do the work. So why does it feel like starting over every time?</h2>
  <div class="pains">
    ${[
      'Your rituals live in three notebooks, a notes app and a camera roll of screenshots. On the night you need one, you cannot find it.',
      'A message came through in ritual. You wrote it down somewhere. You have no idea where.',
      'The new moon was three days ago. You meant to work it.',
      'Your money work was due last week. Your altar is waiting. Life got busy.',
      'You made a promise in your practice, and now you cannot remember exactly what you promised.',
      'You woke from a dream that mattered. By noon it was gone.',
      'You have practiced for years, and you could not say which of your workings actually delivered.',
    ].map(x => `<div class="pain"><span>✧</span><p>${x}</p></div>`).join('\n    ')}
  </div>
  <div class="cost">
    <p class="eyebrow">What scattered really costs you</p>
    <h3>What you do not write down, you lose.</h3>
    <ul>
      <li><b>The dream that warned you.</b> Gone by breakfast.</li>
      <li><b>The sign you asked for.</b> It came, and you had nowhere to put it.</li>
      <li><b>The ritual that worked.</b> You cannot repeat it, because you never wrote down what you did.</li>
      <li><b>The result that arrived.</b> You never tied it back to the work that called it in.</li>
    </ul>
    <p class="cost-end">Your magic has been working this whole time. <em>You have no record of it.</em> So you doubt yourself, start from zero, and ask again for what you already moved.</p>
  </div>
</section>

<section class="wrap wide">
  <div class="testband">
    <div class="testband-art" style="background-image:url('${U(PHOTO.wheel, 900, 1100)}')">
      <div class="scorecard" aria-hidden="true">
        <div class="dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="arc demo"/></svg><div class="dial-num"><b>?</b><span>out of 100</span></div></div>
        <div class="bars mini"><div class="bar"><div class="bar-top"><b>Records</b></div><div class="bar-track"><i style="width:62%"></i></div></div><div class="bar weak"><div class="bar-top"><b>Consistency</b></div><div class="bar-track"><i style="width:34%"></i></div></div><div class="bar"><div class="bar-top"><b>Results</b></div><div class="bar-track"><i style="width:48%"></i></div></div></div>
      </div>
    </div>
    <div class="testband-text">
      <p class="eyebrow">The Practice Strength Test</p>
      <h2>How strong is your practice, <em>really?</em></h2>
      <p>Twelve honest questions. One score out of 100, and a clear look at where your practice holds and where it leaks.</p>
      <ul>
        <li><b>Records</b>Is everything written down where you can find it again?</li>
        <li><b>Consistency</b>Do the moons, your altar and your workings get done on time?</li>
        <li><b>Results</b>Can you see what your work has brought to pass?</li>
      </ul>
      <div class="testband-cta"><a class="btn" href="/quiz/">Test my practice</a><span>2 minutes. Only you see your answers.</span></div>
    </div>
  </div>
</section>

<section class="wrap wide">
  <p class="eyebrow center" style="margin-bottom:10px">What Grimoire does</p>
  <h2 class="sec-title">One app. Three things your practice has been missing.</h2>
  <div class="frows">
    <div class="frow">${duo('app-library', 'app-journal', 'book', 'Grimoire library of rituals, with the journal behind it')}
      <div class="ftext"><span class="kill"><i>I</i> A home for your practice</span>
      <h3>Everything you have ever worked, in one place.</h3>
      <p class="tr">Every ritual, written once and kept: the words, the ingredients, the timing. Every message that came through, every dream, every promise, dated and stamped with the moon. Found again in seconds.</p>
      <ul><li>A searchable library of your rituals and workings</li><li>A journal for channelings, dreams, signs and revelations</li><li>Private to you. No followers, no feed.</li></ul></div></div>
    <div class="frow flip">${duo('app-schedule', 'app-planets', 'moon', 'Grimoire schedule of upcoming rituals, with planetary timing behind it')}
      <div class="ftext"><span class="kill"><i>II</i> A practice you stay consistent with</span>
      <h3>Grounded, even when life gets busy.</h3>
      <p class="tr">Put your rituals on a schedule and Grimoire reminds you before they are due. Money work, love work, altar tending, the new moon: done on time, not remembered three days late.</p>
      <ul><li>Schedule any ritual, once or repeating</li><li>Reminders before each one is due</li><li>New moons, full moons and planetary hours, tracked for you</li></ul></div></div>
    <div class="frow">${duo('app-results', 'app-home', 'tealights', 'Grimoire results: each ask with its signs and what came to pass')}
      <div class="ftext"><span class="kill"><i>III</i> Proof that your work works</span>
      <h3>See what your work has brought to pass.</h3>
      <p class="tr">Every ask is tied to the working behind it and the signs along the way. When it comes to pass, you mark it. In time you stop wondering whether it works, because you can read the answer in your own record.</p>
      <ul><li>Each ask, followed from spoken to came to pass</li><li>Signs logged against the ask they answer</li><li>See which workings delivered for you</li></ul></div></div>
  </div>
</section>

<section class="wrap wide sp" id="journal">
  <div class="jrow">
    <div class="jtext">
      <p class="eyebrow">The Journal</p>
      <h2>Spirit speaks in small moments. <em>Catch every one.</em></h2>
      <p class="jlede">The dream at 4am. The stranger who said exactly what you needed. The knowing that arrived in the middle of a ritual. Each has its own page in your journal, so it is written in seconds and found again in years.</p>
      <div class="jtypes">
        <div><b>Dreams</b><span>Written while they are still warm, before the day takes them.</span></div>
        <div><b>Encounters</b><span>The meeting, the animal, the song, the sign that crossed your path.</span></div>
        <div><b>Insights</b><span>Messages and revelations, in the words they came in.</span></div>
        <div><b>Reflections</b><span>What the work is teaching you, in your own hand.</span></div>
      </div>
      <p class="jnote">Every entry is stamped with the date, the moon phase and the planetary hour. Add your own entry types and moods.</p>
    </div>
    <div class="jart"><div class="duo-glow"></div><div class="phone"><img loading="lazy" src="/img/app-journal.jpg" alt="The Grimoire journal: a prompt for tonight and entries sorted by type" width="780" height="1600"></div>
      <img class="duo-photo" loading="lazy" src="${U(PHOTO.book, 360, 360)}" alt="" width="180" height="180"></div>
  </div>
</section>

<section class="wrap wide sp" id="begin">
  <p class="eyebrow center" style="margin-bottom:10px">The monthly rhythm</p>
  <h2 class="sec-title">Every month opens with intention<br>and closes with the truth.</h2>
  <p class="sec-sub">Most practices drift because nothing marks the start or the end. Grimoire gives every month a beginning, a middle and a reckoning.</p>
  <div class="month">
    <div class="mcard"><span class="mphase">The month opens</span><h3>Set your intention</h3>
      <blockquote>What do you want this month to bring?</blockquote>
      <p>You name what you are calling in and choose the work that will carry it. The whole month now has a direction.</p></div>
    <div class="mcard mid"><span class="mphase">Through the month</span><h3>Tend it</h3>
      <blockquote>Any movement this moon?</blockquote>
      <p>Your rituals come due, your reminders arrive, and the signs you notice are logged against what you asked for.</p></div>
    <div class="mcard"><span class="mphase">The month closes</span><h3>Reflect and close the cycle</h3>
      <blockquote>What did this moon teach you?</blockquote>
      <p>Grimoire shows you how you tended it: days tended, rituals done, signs received, what came to pass. You write one line and close the chapter.</p></div>
  </div>
  <p class="mfoot">Each closed month is kept as a chapter, so a year from now you can read your practice like a book.</p>
  <div class="center" style="margin-top:38px">${ctaBlock('steps', { center: true })}</div>
</section>

<section class="wrap sp">
  <h2 class="sec-title" style="margin-bottom:30px">Questions you might have</h2>
  ${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n  ')}
</section>

<section class="closing" style="background-image:url('${U(PHOTO.redCandles, 1800, 1200)}')">
  <div class="closing-in">
    <p class="eyebrow">${WAITLIST ? 'Doors open soon' : 'Begin tonight'}</p>
    <h2>Your magic is already working.<br><em>Start keeping the proof.</em></h2>
    <p>${WAITLIST ? 'Join the waitlist and be one of the first in when Grimoire opens.' : 'Open your Grimoire tonight and write the first page.'}</p>
    ${ctaBlock('final', { center: true })}
  </div>
</section>`,
});

// ───────────────────────── MOON PHASE TODAY ─────────────────────────
add({
  path: '/moon-phase-today/', tool: true,
  title: 'Moon phase today: what the moon is doing tonight and what to work',
  desc: 'See tonight\'s moon phase, how lit it is, the next new and full moon, and what each phase is good for in a witchcraft practice.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">The moon, tonight</p>
  <h1>What moon phase is it today?</h1>
  <p class="lede">The moon sets the rhythm of the work: plant when she is dark, build as she grows, witness when she is full, release as she wanes.</p>
  <div class="card live" id="moonLive"><div class="glyph">🌙</div><div class="big">Reading the sky</div></div>
  <h2>What each phase is for</h2>
  <div class="scroll"><table><thead><tr><th>Phase</th><th>The work</th></tr></thead><tbody id="phaseRows">
  ${A.PHASES.map(p => `<tr><td><b>${p.glyph} <a href="/moon-phases/${p.name.toLowerCase().replace(/ /g, '-')}/">${p.name}</a></b></td><td>${p.work}</td></tr>`).join('')}
  </tbody></table></div>
  <h2>Why witches keep the moon</h2>
  <p>A lunar cycle is about twenty nine and a half days, from one new moon to the next. Working with it gives a practice a shape: one ask per cycle, planted in the dark, tended as the light grows, read back at the full moon, and cleared before the next one begins.</p>
  <p>You do not have to do something at every phase. Most solitary witches keep two nights: the new moon for asking and the full moon for witnessing. The rest is noticing.</p>
  ${cta('moon-today', 'The new moon should never surprise you again', 'Grimoire tracks the moon, reminds you before she turns, and opens each month by asking what you want it to bring.')}
  ${more('cal', 'newmoon', 'fullmoon', 'hours')}
</main>`,
  scripts: `<script>
(function(){var m=GAstro.moonNow(),f=function(d){return d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})};
document.getElementById('moonLive').innerHTML='<div class="glyph">'+m.phase.glyph+'</div><div class="big">'+m.phase.name+'</div>'+
'<div class="meta">'+Math.round(m.illumination*100)+'% lit · day '+(Math.floor(m.age)+1)+' of the cycle</div>'+
'<p class="work">'+m.phase.work+'</p><div class="meta" style="margin-top:16px">Next new moon: '+f(m.nextNew)+' · Next full moon: '+f(m.nextFull)+'</div>';
var rows=document.querySelectorAll('#phaseRows tr');if(rows[m.index])rows[m.index].className='now';})();
</script>`,
});

// ───────────────────────── MOON CALENDAR ─────────────────────────
const MONTH_NAMES = ['Wolf Moon', 'Snow Moon', 'Worm Moon', 'Pink Moon', 'Flower Moon', 'Strawberry Moon', 'Buck Moon', 'Sturgeon Moon', 'Corn Moon', 'Hunter\'s Moon', 'Beaver Moon', 'Cold Moon'];
const phases = A.phasesInYear(YEAR);
const fmtUTC = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', timeZone: 'UTC' });
const timeUTC = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
const fullsByMonth = {};
const calRows = phases.map(p => {
  let name = 'New Moon';
  if (p.full) {
    const m = p.at.getUTCMonth();
    fullsByMonth[m] = (fullsByMonth[m] || 0) + 1;
    name = fullsByMonth[m] > 1 ? 'Blue Moon' : MONTH_NAMES[m];
  }
  const slug = `${p.full ? 'full' : 'new'}-moon-${p.at.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }).toLowerCase()}-${p.at.getUTCDate()}-${YEAR}`;
  return `<tr data-t="${p.at.getTime()}"><td>${p.full ? '🌕' : '🌑'}</td><td><b><a href="/moon-calendar-${YEAR}/${slug}/">${fmtUTC(p.at)}</a></b></td><td>${timeUTC(p.at)} UTC</td><td>${p.full ? 'Full ' + name : name}</td></tr>`;
}).join('');

add({
  path: `/moon-calendar-${YEAR}/`, tool: true,
  title: `Moon calendar ${YEAR}: every new moon and full moon date`,
  desc: `All new moon and full moon dates for ${YEAR} with times in UTC and traditional full moon names. Plan your intentions and rituals for the year.`,
  body: `
<main class="wrap tool">
  <p class="eyebrow">The year in moons</p>
  <h1>New moon and full moon dates for ${YEAR}</h1>
  <p class="lede">Every dark moon to plant in and every full moon to read back by. Times are in UTC, so the date can fall a day earlier or later where you live.</p>
  <div class="scroll"><table><thead><tr><th></th><th>Date</th><th>Time</th><th>Moon</th></tr></thead><tbody id="cal">${calRows}</tbody></table></div>
  <h2>How to use this calendar</h2>
  <p>Pick one ask per cycle. Write it on or just after the new moon, do one working for it in the two weeks the light is growing, and sit down at the full moon to read back what has stirred. The names beside each full moon are the traditional North American names for that month's moon.</p>
  ${cta('moon-calendar', 'Never count days to the next moon again', 'Grimoire shows your next new and full moon on your Home page and reminds you before they arrive.')}
  ${more('moon', 'newmoon', 'fullmoon', 'days')}
</main>`,
  scripts: `<script>(function(){var n=Date.now(),r=[].slice.call(document.querySelectorAll('#cal tr'));for(var i=0;i<r.length;i++){if(+r[i].dataset.t>n){r[i].className='now';break;}}})();</script>`,
});

// ───────────────────────── PLANETARY HOURS ─────────────────────────
const PLANET = {
  Sun: ['☉', 'Success, confidence, health, being seen', 'Sunday', 'Gold, yellow'],
  Moon: ['☽', 'Intuition, dreams, home, emotional healing', 'Monday', 'White, silver'],
  Mars: ['♂', 'Courage, protection, cutting ties, action', 'Tuesday', 'Red'],
  Mercury: ['☿', 'Communication, study, travel, contracts', 'Wednesday', 'Orange, mixed colors'],
  Jupiter: ['♃', 'Money, growth, luck, legal matters', 'Thursday', 'Royal blue, purple'],
  Venus: ['♀', 'Love, beauty, friendship, pleasure', 'Friday', 'Green, pink'],
  Saturn: ['♄', 'Banishing, boundaries, endings, discipline', 'Saturday', 'Black, deep indigo'],
};

add({
  path: '/planetary-hours/', tool: true,
  title: 'Planetary hours today: free calculator for your location',
  desc: 'Find the current planetary hour where you are. A free planetary hours calculator using true sunrise and sunset, with what each planet\'s hour is good for.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">Timing the work</p>
  <h1>Planetary hours today</h1>
  <p class="lede">Each day and each hour belongs to one of the seven classical planets. Working in the right hour is the oldest timing trick there is.</p>
  <div class="card live" id="hourLive"><div class="glyph">🪐</div><div class="big">Finding your hour</div>
    <p class="meta">Hours run from your sunrise to your sunset.</p></div>
  <p class="center" style="margin-top:14px"><button class="btn ghost" id="locBtn" type="button">Use my location for exact hours</button></p>
  <p class="fine center" id="locNote">Your location is used on this page only to find your sunrise and sunset. It is never sent or stored.</p>
  <h2>Today's hours at a glance</h2>
  <p class="fine" style="margin-bottom:12px">Tap a planet to find its hours today.</p>
  <div class="pchips" id="pChips">${Object.entries(PLANET).map(([k, v]) => `<button type="button" data-p="${k}">${v[0]} ${k}</button>`).join('')}</div>
  <p class="pnext" id="pNext"></p>
  <div class="hgrid"><div><h3>Day</h3><div class="hcol" id="hDay"></div></div><div><h3>Night</h3><div class="hcol" id="hNight"></div></div></div>
  <h2>How planetary hours work</h2>
  <p>The time between sunrise and sunset is divided into twelve equal day hours, and sunset to the next sunrise into twelve night hours. So an hour is rarely sixty minutes: summer day hours are long, winter day hours are short.</p>
  <p>The first hour after sunrise belongs to the planet that rules the day. After that the hours follow the Chaldean order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, and round again.</p>
  <h2>What each planet rules</h2>
  <div class="scroll"><table><thead><tr><th>Planet</th><th>Day</th><th>Work it for</th></tr></thead><tbody>
  ${Object.entries(PLANET).map(([k, v]) => `<tr><td><b>${v[0]} <a href="/planetary-hours/hour-of-${k.toLowerCase()}/">${k}</a></b></td><td><a href="/planetary-days/${v[2].toLowerCase()}/">${v[2]}</a></td><td>${v[1]}</td></tr>`).join('')}
  </tbody></table></div>
  ${cta('planetary-hours', 'Stop doing the math before every ritual', 'Grimoire shows the planetary hours for where you are, beside your rituals, so you work in the right window without looking anything up.')}
  ${more('days', 'moon', 'candles', 'newmoon')}
</main>`,
  scripts: `<script>
(function(){var P=${JSON.stringify(Object.fromEntries(Object.entries(PLANET).map(([k, v]) => [k, [v[0], v[1]]])))};
function t(d){return d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}
function draw(lat,lon){var r=GAstro.planetaryHours(new Date(),lat,lon),c=r.hours.filter(function(h){return h.current})[0];
document.getElementById('hourLive').innerHTML='<div class="glyph">'+(c?P[c.planet][0]:'🪐')+'</div><div class="big">Hour of '+(c?c.planet:r.ruler)+'</div>'+
'<div class="meta">'+(c?t(c.start)+' to '+t(c.end)+' · ':'')+'Day of '+r.ruler+'</div><p class="work">'+(c?P[c.planet][1]:'')+'</p>'+
'<div class="meta" style="margin-top:14px">'+(r.approx?'Using a 6am sunrise and 6pm sunset. Share your location for exact hours.':'Sunrise '+t(r.sunrise)+' · Sunset '+t(r.sunset))+'</div>';
var row=function(h){return '<div class="hrow'+(h.current?' now':'')+'" data-p="'+h.planet+'"><span>'+t(h.start)+'</span><b>'+P[h.planet][0]+' '+h.planet+'</b></div>'};
document.getElementById('hDay').innerHTML=r.hours.filter(function(h){return h.type==='day'}).map(row).join('');
document.getElementById('hNight').innerHTML=r.hours.filter(function(h){return h.type!=='day'}).map(row).join('');
last=r;pick(sel);}
var last=null,sel=null;
function pick(p){sel=p;[].forEach.call(document.querySelectorAll('#pChips button'),function(b){b.classList.toggle('on',b.dataset.p===p)});
[].forEach.call(document.querySelectorAll('.hrow'),function(e){e.classList.toggle('hit',!!p&&e.dataset.p===p);e.classList.toggle('dim',!!p&&e.dataset.p!==p)});
var n=document.getElementById('pNext');if(!p||!last){n.textContent='';return;}
var now=new Date(),hs=last.hours.filter(function(h){return h.planet===p}),nx=hs.filter(function(h){return h.end>now})[0];
n.innerHTML=nx?(nx.current?'<b>The hour of '+p+' is now</b>, until '+t(nx.end)+'. ':'<b>Next hour of '+p+':</b> '+t(nx.start)+' to '+t(nx.end)+'. ')+P[p][1]:'No more hours of '+p+' today.';}
document.getElementById('pChips').addEventListener('click',function(e){var b=e.target.closest('button');if(b)pick(sel===b.dataset.p?null:b.dataset.p)});
draw();
document.getElementById('locBtn').addEventListener('click',function(){if(!navigator.geolocation)return;var b=this;b.textContent='Finding you';
navigator.geolocation.getCurrentPosition(function(p){draw(p.coords.latitude,p.coords.longitude);b.style.display='none';GRIMOIRE.track('tool_view',{located:true});},
function(){b.textContent='Location not shared. Using 6am and 6pm.'},{maximumAge:3600000,timeout:10000});});})();
</script>`,
});

// ───────────────────────── PLANETARY DAYS ─────────────────────────
const DAYS = [
  ['Sunday', 'Sun', 'Success, vitality, confidence, recognition. A day to be seen and to bless what is growing.', 'Gold or yellow candle, sunflower, frankincense, citrine'],
  ['Monday', 'Moon', 'Intuition, dreams, home, family, emotional healing. A day for baths, divination and tending the inner life.', 'White or silver candle, jasmine, moonstone, water'],
  ['Tuesday', 'Mars', 'Courage, protection, strength, cutting what has to go. A day to act, defend and begin hard things.', 'Red candle, black pepper, ginger, iron'],
  ['Wednesday', 'Mercury', 'Words, study, messages, travel, deals. A day to write, ask, apply and speak.', 'Orange candle, lavender, mint, agate'],
  ['Thursday', 'Jupiter', 'Money, expansion, luck, opportunity, justice. The classic day for prosperity work.', 'Royal blue or purple candle, cinnamon, bay leaf, amethyst'],
  ['Friday', 'Venus', 'Love, beauty, friendship, self worth, pleasure. A day for sweetness and for tending the heart.', 'Green or pink candle, rose, honey, rose quartz'],
  ['Saturday', 'Saturn', 'Banishing, boundaries, endings, protection, discipline. A day to close doors and clean house.', 'Black candle, salt, cypress, obsidian'],
];
add({
  path: '/planetary-days/', tool: true,
  title: 'Planetary days of the week: what to work on each day',
  desc: 'Which planet rules each day of the week and what kind of working it favors. Sunday to Saturday correspondences for candles, herbs and intentions.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">The week, as the old workers kept it</p>
  <h1>Planetary days of the week</h1>
  <p class="lede">Every day of the week is named for a planet and carries its temper. Match the working to the day and you are rowing with the current.</p>
  <div class="card live" id="dayLive"><div class="glyph">🪐</div><div class="big">Today</div></div>
  <h2>The seven days</h2>
  ${DAYS.map(d => `<h3 id="${d[0].toLowerCase()}">${PLANET[d[1]][0]} <a href="/planetary-days/${d[0].toLowerCase()}/">${d[0]}</a>: day of ${d[1] === 'Sun' || d[1] === 'Moon' ? 'the ' + d[1] : d[1]}</h3><p>${d[2]}</p><p style="font-size:13.5px;color:var(--muted)">Traditional allies: ${d[3]}.</p>`).join('\n  ')}
  <h2>How to use the days</h2>
  <p>You do not need to wait for the perfect day to do a working that is needed now. Think of the day as an extra hand. If the ask is about money, Thursday helps. If it is about love, Friday helps. If something needs to end, Saturday helps.</p>
  <p>Correspondences differ between traditions and between teachers. Treat these as the common Western planetary set, and trust what your own path and your own records tell you.</p>
  ${cta('planetary-days', 'Stop looking up the day every time', 'Grimoire opens on the ruling planet of the day and what it favors, right beside the rituals you have scheduled.')}
  ${more('hours', 'candles', 'moon', 'quiz')}
</main>`,
  scripts: `<script>(function(){var D=${JSON.stringify(DAYS.map(d => [d[0], d[1], d[2]]))},G=${JSON.stringify(Object.fromEntries(Object.entries(PLANET).map(([k, v]) => [k, v[0]])))},d=D[new Date().getDay()];
document.getElementById('dayLive').innerHTML='<div class="glyph">'+G[d[1]]+'</div><div class="big">'+d[0]+' · day of '+d[1]+'</div><p class="work">'+d[2]+'</p>';})();</script>`,
});

// ───────────────────────── CANDLE COLORS ─────────────────────────
const CANDLES = [
  ['White', '#F4F1EA', 'Cleansing, clarity, peace, blessing', 'The all purpose candle. Stands in for any color when it is all you have.'],
  ['Black', '#1b1b1f', 'Protection, banishing, absorbing negativity, endings', 'Not a harmful color. Black takes in what you want gone.'],
  ['Red', '#C0302B', 'Passion, courage, strength, vitality', 'Fast and hot. Use it when something needs energy now.'],
  ['Pink', '#E79AB3', 'Self love, friendship, gentleness, reconciliation', 'Softer than red. For tenderness and mending.'],
  ['Green', '#3E8E5A', 'Money, growth, luck, health', 'The steady prosperity color. Slow, rooted increase.'],
  ['Gold', '#D8B45A', 'Success, recognition, confidence, abundance', 'For being seen and for wins that arrive in public.'],
  ['Yellow', '#E6CF4F', 'Clarity, focus, study, joy, communication', 'Good before exams, interviews and hard conversations.'],
  ['Orange', '#E08A3C', 'Opportunity, creativity, opening roads, momentum', 'For unsticking what has stalled.'],
  ['Blue', '#3F6FB5', 'Healing, calm, truth, protection of the home', 'Cooling. For peace after conflict.'],
  ['Purple', '#7B4FA8', 'Spiritual power, intuition, wisdom, command', 'For psychic work and for taking your authority back.'],
  ['Brown', '#7A5A43', 'Grounding, stability, home, justice matters', 'Earthy and practical. For housing and steady ground.'],
  ['Silver', '#BFC3CC', 'Intuition, dreams, the moon, reflection', 'For moon work and for sending something back.'],
];
add({
  path: '/candle-color-meanings/', tool: true,
  title: 'Candle color meanings: which candle for which working',
  desc: 'A clear guide to candle color meanings in witchcraft: white, black, red, pink, green, gold, yellow, orange, blue, purple, brown and silver, and when to use each.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">Candle magic, plainly</p>
  <h1>Candle color meanings</h1>
  <p class="lede">A candle is the simplest working there is: one flame, one ask. The color is how you tell the flame what kind of ask it is.</p>
  <div class="scroll"><table><thead><tr><th>Color</th><th>Work it for</th><th>Good to know</th></tr></thead><tbody>
  ${CANDLES.map(c => `<tr><td><b><span class="swatch" style="background:${c[1]}"></span><a href="/candle-color-meanings/${c[0].toLowerCase()}/">${c[0]}</a></b></td><td>${c[2]}</td><td>${c[3]}</td></tr>`).join('')}
  </tbody></table></div>
  <h2>How to choose</h2>
  <p>Start from the ask, not the shelf. Say what you want in one sentence, then pick the color whose meaning sits closest. If you are torn between two, choose the one that matches how you want to feel when it arrives.</p>
  <p>If you only have white, use white. Intention and attention do more than the wax does.</p>
  <h2>A simple candle working</h2>
  <ol>
    <li>Write the ask in one sentence, in the present tense.</li>
    <li>Hold the candle and read the sentence aloud once.</li>
    <li>Light it, and stay with it for a few minutes. Never leave a flame unattended.</li>
    <li>Write down the date, the moon phase and what you asked.</li>
    <li>Over the next weeks, write down every sign. That record is the part most people skip.</li>
  </ol>
  <p>Meanings vary between traditions. This is the common set, and your own records will teach you which colors answer you best.</p>
  ${cta('candle-colors', 'Which candle work actually delivered for you?', 'Log the color, the day and the ask. Grimoire tracks the signs until it comes to pass, so you know exactly what to light again.')}
  ${more('days', 'hours', 'newmoon', 'quiz')}
</main>`,
});

// ───────────────────────── NEW MOON RITUAL ─────────────────────────
add({
  path: '/new-moon-ritual/', tool: true,
  title: 'New moon ritual: a simple way to set an intention that holds',
  desc: 'A simple new moon ritual for beginners and solitary witches: what you need, the steps, how to word your intention, and how to track the signs after.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">The dark moon</p>
  <h1>A simple new moon ritual</h1>
  <p class="lede">The new moon is the quiet start of the cycle. It is the night for asking: one clear intention, planted in the dark, given a month to grow.</p>
  <a class="moonline" data-moon href="/moon-phase-today/" style="margin-top:18px"><span>🌙</span><span>Tonight's moon</span></a>
  <h2>What you need</h2>
  <ul><li>A candle. White works for anything.</li><li>Something to write on and with.</li><li>Ten quiet minutes.</li></ul>
  <h2>The ritual</h2>
  <ol>
    <li><b>Clear the space.</b> Tidy the surface, open a window, wash your hands. Cleansing can be that plain.</li>
    <li><b>Get honest.</b> Ask yourself what you are calling in this cycle. One thing. The moon is a month long, and so is the ask.</li>
    <li><b>Write it in one sentence.</b> Present tense, in your own words, specific enough that you would know if it arrived.</li>
    <li><b>Light the candle and read it aloud once.</b> Sit with it for a few minutes. Stay with the flame while it burns.</li>
    <li><b>Name one small step.</b> Write the first real thing you will do for this ask in the next three days.</li>
    <li><b>Close.</b> Say thank you, put the candle out safely, and keep what you wrote somewhere you will find it.</li>
  </ol>
  <h2>How to word an intention</h2>
  <p>Vague asks get vague answers. "More money" is a wish. "I am paid in full for the March contract" is an intention. Write the version you could put a date on.</p>
  <h2>The part that makes it work: the record</h2>
  <p>Most new moon rituals end when the candle goes out. The practice only begins there. For the next two weeks, write down every sign, nudge and small movement toward what you asked for. At the full moon, read it all back. That is how you learn what your work actually does.</p>
  <h2>When is the next new moon?</h2>
  <p>See <a href="/moon-calendar-${YEAR}/">every new moon in ${YEAR}</a>, or check <a href="/moon-phase-today/">tonight's phase</a>. Working within a day either side of the exact new moon is fine.</p>
  ${cta('new-moon-ritual', 'Write your intention where you will find it again', 'Grimoire opens each month by asking what you want it to bring, then keeps your ask and every sign together.')}
  ${more('fullmoon', 'cal', 'candles', 'quiz')}
</main>`,
});

// ───────────────────────── FULL MOON RITUAL ─────────────────────────
add({
  path: '/full-moon-ritual/', tool: true,
  title: 'Full moon ritual: read back what moved, release what did not',
  desc: 'A simple full moon ritual for solitary witches: witness what has moved since the new moon, give thanks, charge, and release what the cycle showed you.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">The bright moon</p>
  <h1>A simple full moon ritual</h1>
  <p class="lede">The full moon is the night for witnessing. The light is at its height, and so is your ability to see what has moved since you asked.</p>
  <a class="moonline" data-moon href="/moon-phase-today/" style="margin-top:18px"><span>🌙</span><span>Tonight's moon</span></a>
  <h2>What you need</h2>
  <ul><li>What you wrote at the new moon, if you wrote something.</li><li>A candle and a glass of water.</li><li>Fifteen quiet minutes, by a window if you can.</li></ul>
  <h2>The ritual</h2>
  <ol>
    <li><b>Read back.</b> Read your new moon ask aloud. Then read every sign and note you have kept since.</li>
    <li><b>Name what moved.</b> Write down what has shifted, however small. A message, a dream, a door, a change in you.</li>
    <li><b>Give thanks.</b> Say it plainly, to whoever and whatever you work with.</li>
    <li><b>Charge.</b> Set your water, tools or jewelry in the moonlight. Ask the light to strengthen what is already growing.</li>
    <li><b>Release.</b> Write what the cycle showed you is in the way. You will work on letting it go as the moon wanes.</li>
    <li><b>Close.</b> Put the candle out safely. Drink the water, or keep it for the altar.</li>
  </ol>
  <h2>If nothing seems to have moved</h2>
  <p>Look again at the ask. Was it specific? Did you take the step you named? Sometimes the answer is quiet, and sometimes the honest reading is that the ask needs rewording. Both are worth writing down. A practice grows from records, not from perfect results.</p>
  <h2>When is the next full moon?</h2>
  <p>See <a href="/moon-calendar-${YEAR}/">every full moon in ${YEAR}</a> with its traditional name, or check <a href="/moon-phase-today/">tonight's phase</a>.</p>
  ${cta('full-moon-ritual', 'At the full moon, have proof to read back', 'Grimoire ties every sign to the ask it answers. When the moon is full, you read your own record instead of guessing.')}
  ${more('newmoon', 'cal', 'moon', 'quiz')}
</main>`,
});

// ───────────────────────── BOOK OF SHADOWS APP ─────────────────────────
add({
  path: '/book-of-shadows-app/', tool: true,
  title: 'Book of shadows app: a private digital grimoire for your practice',
  desc: 'Grimoire is a digital book of shadows app for solitary witches: rituals, monthly intentions, moon phases, planetary hours, a journal and sign tracking. Private by design.',
  body: `
<main class="wrap tool">
  <p class="eyebrow">Book of shadows app</p>
  <h1>The book of shadows you will actually keep up with</h1>
  <p class="lede">You have started a book of shadows before. Maybe three. Beautiful first pages, then life got busy and the entries stopped. Grimoire is the one that stays with you, because it is on your phone at the moment something happens.</p>
  <div class="hero-shot" style="margin-top:34px"><div class="phone"><img src="/img/app-library.jpg" alt="Grimoire library: your rituals kept in a digital book of shadows" width="780" height="1600"></div></div>
  <h2>Why most books of shadows go quiet</h2>
  <ul>
    <li><b>The book is at home.</b> The sign happens on the bus, the dream at 4am, the message in the middle of a ritual.</li>
    <li><b>Nothing reminds you.</b> The new moon passes, the altar waits, the money work slides another week.</li>
    <li><b>Nothing connects.</b> The ask is on one page, the result is months later on another, and you never tie them together.</li>
  </ul>
  <h2>What Grimoire does instead</h2>
  <h3>It houses your whole practice</h3>
  <p>Every ritual written once and kept: the words, the ingredients, the timing. A journal with its own pages for dreams, encounters, insights and reflections, each stamped with the date, the moon phase and the planetary hour.</p>
  <h3>It keeps you consistent</h3>
  <p>Put your rituals on a schedule and Grimoire reminds you before they are due. The moon, the planetary day and the hours are tracked for you, so you stop looking them up.</p>
  <h3>It shows you what your work brings to pass</h3>
  <p>Every ask is tied to the working behind it and the signs along the way. When it arrives, you mark it. Over time you can read, in your own record, which work delivers for you.</p>
  <h3>It gives every month a beginning and an end</h3>
  <p>Each month opens with one question: what do you want this month to bring? It closes with a look at how you tended it and one line on what it taught you. Every closed month is kept as a chapter.</p>
  <h2>Paper or digital?</h2>
  <p>Keep your paper book. It is beautiful and it is yours. Use Grimoire for the daily record, the reminders and the proof, and keep the paper book for what you want to hold in your hands. Many witches keep both.</p>
  <h2>Private, and yours</h2>
  <p>Your book is visible to you alone. No followers, no feed. Grimoire does not teach, sell or template any tradition. It is the container, and what goes in it is yours.</p>
  ${cta('bos-app', WAITLIST ? 'Start the book you will not abandon' : 'Begin your book tonight', WAITLIST ? 'Join the waitlist and be one of the first in when Grimoire opens.' : 'Two minutes to set your first intention, in a book that is yours alone.')}
  ${more('quiz', 'newmoon', 'candles', 'hours')}
</main>`,
});

add({
  path: '/waitlist/', top: false,
  title: 'Join the Grimoire waitlist',
  desc: 'Grimoire is the app that holds your witchcraft practice. Join the waitlist and be first through the door when it opens.',
  body: `
<header class="hero2 wl">
  <div class="hero2-text">
    <p class="eyebrow">Grimoire · The waitlist</p>
    <h1>Stop losing your own magic. <em>Be first in.</em></h1>
    <p class="sub">Grimoire is the app that houses every ritual, dream and sign, reminds you when the work is due, and shows you what your work has brought to pass. Doors open soon.</p>
    ${ctaBlock('waitlist-page')}
  </div>
  <div class="hero2-art">
    <div class="arch"><img src="${U(PHOTO.candles, 900, 1200)}" alt="Candles burning on an altar" width="450" height="600"></div>
    <div class="phone float"><img src="/img/app-results.jpg" alt="Grimoire results: each ask with its signs and what came to pass" width="780" height="1600"></div>
  </div>
</header>
<section class="promises">
  <div><i>I</i><b>Record it all</b><span>Every ritual, message and dream in one place you can search.</span></div>
  <div><i>II</i><b>Stay consistent</b><span>A schedule and reminders, so the work gets done on time.</span></div>
  <div><i>III</i><b>See what works</b><span>What you asked, what you did, and what came to pass.</span></div>
</section>
<section class="wrap sp" style="margin-top:70px">
  <h2 class="sec-title">What joining gets you</h2>
  <div class="pains">
    <div class="pain"><span>✦</span><p><b>First through the door.</b> You hear the moment Grimoire opens, before anyone else.</p></div>
    <div class="pain"><span>✦</span><p><b>One email, not a flood.</b> We write when the doors open. That is the promise.</p></div>
    <div class="pain"><span>✦</span><p><b>Your score while you wait.</b> Take the Practice Strength Test now and see where your practice holds and where it leaks.</p></div>
  </div>
  <div class="center" style="margin-top:30px"><a class="btn ghost" href="/quiz/">Test my practice</a></div>
</section>`,
});
add(quizPage(WAITLIST, ctaBlock));
for (const p of libraryPages({ A, YEAR, cta, PLANET, DAYS, CANDLES, SITE })) add(p);
add(hqPage(WAITLIST));

// ───────────────────────── WRITE ─────────────────────────
rmSync(OUT, { recursive: true, force: true });
for (const p of pages) {
  const dir = join(OUT, p.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), shell(p));
}
for (const f of readdirSync(join(HERE, 'static'))) copyFileSync(join(HERE, 'static', f), join(OUT, f));
mkdirSync(join(OUT, 'img'), { recursive: true });
const IMG = join(HERE, 'img');
if (existsSync(IMG)) for (const f of readdirSync(IMG)) copyFileSync(join(IMG, f), join(OUT, 'img', f));

const indexable = pages.filter(p => !p.noindex);
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map(p => `  <url><loc>${SITE}${p.path}</loc></url>`).join('\n')}
</urlset>\n`);
// Pinterest: one pin per library page. `python3 site/pins.py` draws them from this list.
const PINS = join(HERE, 'pins');
writeFileSync(join(HERE, 'data', 'pins-manifest.json'), JSON.stringify(pages.filter(p => p.pin).map(p => ({ path: p.path, title: p.title, desc: p.desc, ...p.pin })), null, 1));
if (existsSync(PINS)) { mkdirSync(join(OUT, 'pins'), { recursive: true }); for (const f of readdirSync(PINS)) copyFileSync(join(PINS, f), join(OUT, 'pins', f)); }
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /hq/\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(join(OUT, 'vercel.json'), JSON.stringify({ buildCommand: null, framework: null, trailingSlash: true }, null, 2));
console.log(`Built ${pages.length} pages for ${SITE}`);
