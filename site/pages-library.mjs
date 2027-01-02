// The reference library: about 160 pages generated from data, each one a real
// answer to something witches search for, each cross-linked to the others.
// Data lives in site/data/*.json. Add an entry there and rebuild: the page,
// the hub listings, the cross-links and the sitemap all follow.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(readFileSync(join(HERE, 'data', f), 'utf8'));

const PLANET_DAY = { Sun: 'Sunday', Moon: 'Monday', Mars: 'Tuesday', Mercury: 'Wednesday', Jupiter: 'Thursday', Venus: 'Friday', Saturn: 'Saturday' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const INTENTS = [
  { slug: 'money', name: 'Money and prosperity', planet: 'Jupiter', alt: 'Venus', phase: 'waxing-crescent', phaseText: 'the waxing moon, from new to full', candles: ['Green', 'Gold'],
    blurb: 'Money work is growth work. It goes best when the ask is specific, the moon is growing, and you pair the working with one real step in the world: the invoice sent, the application made, the price raised.',
    ask: 'I am paid in full for the March contract by the end of the month.',
    avoid: 'Asking for "more money" with no amount, no source and no date. Vague asks are hard to recognize when they arrive.' },
  { slug: 'love', name: 'Love and relationships', planet: 'Venus', alt: 'Moon', phase: 'waxing-gibbous', phaseText: 'the waxing moon, and Fridays', candles: ['Pink', 'Red'],
    blurb: 'Love work is best aimed at yourself and at the kind of love you want, never at bending one named person. Work to be ready, to be seen, and to recognize what is right when it arrives.',
    ask: 'I am open to a partner who is kind, steady and ready, and I recognize them when we meet.',
    avoid: 'Working on a specific person\'s will. It tends to tangle, and most traditions warn against it.' },
  { slug: 'protection', name: 'Protection', planet: 'Mars', alt: 'Saturn', phase: 'full-moon', phaseText: 'any phase when it is needed, with extra strength at the full moon', candles: ['Black', 'White'],
    blurb: 'Protection is upkeep, not an emergency measure. A little done regularly at the door, the bed and the body holds better than one large working done in fear.',
    ask: 'My home and everyone in it are guarded. Only what is good for us crosses this door.',
    avoid: 'Working from panic. Ground first, then protect.' },
  { slug: 'cleansing', name: 'Cleansing', planet: 'Moon', alt: 'Saturn', phase: 'waning-gibbous', phaseText: 'the waning moon, and before any other working', candles: ['White', 'Blue'],
    blurb: 'Cleansing clears the ground before you build. Do it before a new moon ask, after a hard week, when you move, and whenever a room or a tool feels heavy.',
    ask: 'This space is clear. What does not belong here leaves now.',
    avoid: 'Cleansing without following it with a blessing or a protection. An empty room fills with whatever comes next.' },
  { slug: 'banishing', name: 'Banishing and release', planet: 'Saturn', alt: 'Mars', phase: 'last-quarter', phaseText: 'the waning moon, strongest from last quarter to dark', candles: ['Black', 'White'],
    blurb: 'Banishing removes: a habit, a tie, a presence, a pattern. Be exact about what is going, and decide beforehand what will fill the space it leaves.',
    ask: 'The habit of checking his page is gone from my life. My attention is mine.',
    avoid: 'Banishing a person when what you need gone is your own attachment. Name the real thing.' },
  { slug: 'luck', name: 'Luck and open roads', planet: 'Jupiter', alt: 'Mercury', phase: 'first-quarter', phaseText: 'the waxing moon, especially around first quarter', candles: ['Green', 'Orange'],
    blurb: 'Luck work widens the door. It does not replace showing up: it makes the showing up count for more. Use it before interviews, launches, journeys and any moment where timing matters.',
    ask: 'The right doors open for me this month and I walk through them.',
    avoid: 'Leaning on luck for something you have not prepared for.' },
  { slug: 'healing', name: 'Emotional healing', planet: 'Moon', alt: 'Sun', phase: 'waning-crescent', phaseText: 'the waning moon to let go, then the waxing moon to rebuild', candles: ['Blue', 'Pink'],
    blurb: 'Healing work here means the heart and the spirit: grief, heartbreak, old shame, exhaustion. It is gentle, slow and repeated. It sits alongside proper care, never in place of it.',
    ask: 'I am at peace with how it ended. I carry the lesson and I set down the weight.',
    avoid: 'Using a working in place of medical or mental health care. Do both.' },
  { slug: 'dreams', name: 'Dreams and intuition', planet: 'Moon', alt: 'Mercury', phase: 'full-moon', phaseText: 'the full moon, and Mondays', candles: ['Purple', 'Silver'],
    blurb: 'Intuition is a sense, and like any sense it sharpens with use and with records. The single most effective practice is writing down dreams and hunches the moment they come, then checking them later.',
    ask: 'I remember my dreams on waking and I understand what they show me.',
    avoid: 'Asking for a sign and then refusing every sign that is not the one you wanted.' },
  { slug: 'confidence', name: 'Confidence and courage', planet: 'Sun', alt: 'Mars', phase: 'waxing-gibbous', phaseText: 'the waxing moon, and Sundays', candles: ['Gold', 'Yellow'],
    blurb: 'Confidence work is about being seen as you are and standing in it. Work it before you speak, perform, ask for something, or walk into a room that used to make you smaller.',
    ask: 'I speak clearly in Thursday\'s meeting and I am heard.',
    avoid: 'Borrowing a loud kind of confidence that is not yours. Ask for your own.' },
  { slug: 'work', name: 'Career and success', planet: 'Sun', alt: 'Mercury', phase: 'first-quarter', phaseText: 'the waxing moon, with Sundays for recognition and Wednesdays for applications', candles: ['Orange', 'Gold'],
    blurb: 'Success work favors the specific: this role, this client, this launch. Time it with the practical step. Send the application in the hour you light the candle.',
    ask: 'I am offered the senior role at a salary that reflects my work.',
    avoid: 'Working for a title when what you want is the feeling you think the title will bring.' },
];

const PHASE_EXTRA = {
  'new-moon': ['The sky is dark and the cycle begins. Energy is low and inward, which is exactly right for deciding what you want.', ['Write one intention for the cycle, in one sentence.', 'Cleanse your space and your tools.', 'Start a new page in your book.']],
  'waxing-crescent': ['The first sliver of light returns. This is the moment between wanting and doing, and it rewards the first real step.', ['Take one practical action toward your ask within three days.', 'Gather what the working needs.', 'Speak the intention aloud each morning.']],
  'first-quarter': ['Half the moon is lit and the first obstacle usually shows up. This phase is for decisions and effort.', ['Name what is in the way, and act on it.', 'Work for courage, luck and open roads.', 'Recommit to the ask in writing.']],
  'waxing-gibbous': ['The moon is nearly full and the work is nearly ripe. This is the phase for patience and small corrections.', ['Adjust your wording or your method if something feels off.', 'Feed the working: relight, restate, tend.', 'Write down early signs as they come.']],
  'full-moon': ['The moon is fully lit and everything is easier to see, including what you would rather not. Power is at its height.', ['Read back everything since the new moon.', 'Charge water, tools and jewelry in the moonlight.', 'Give thanks for what moved.']],
  'waning-gibbous': ['The light begins to pull back. This is the phase of gratitude and of passing on what you learned.', ['Share, teach, or give something away.', 'Write what the cycle taught you.', 'Begin to let go of what did not serve the ask.']],
  'last-quarter': ['Half the moon again, now shrinking. The energy turns to clearing, cutting and forgiving.', ['Banish one habit, tie or pattern.', 'Clean the house with intention.', 'Finish what is unfinished.']],
  'waning-crescent': ['The last thin light before the dark. The body wants rest and the practice wants quiet.', ['Rest, and do less on purpose.', 'Clear the altar.', 'Think about what you will ask next, without writing it yet.']],
};

const CANDLE_EXTRA = {
  White: { planet: 'Moon', intents: ['cleansing', 'healing', 'protection'] },
  Black: { planet: 'Saturn', intents: ['protection', 'banishing'] },
  Red: { planet: 'Mars', intents: ['love', 'confidence', 'protection'] },
  Pink: { planet: 'Venus', intents: ['love', 'healing'] },
  Green: { planet: 'Venus', intents: ['money', 'luck'] },
  Gold: { planet: 'Sun', intents: ['money', 'confidence', 'work'] },
  Yellow: { planet: 'Mercury', intents: ['confidence', 'work'] },
  Orange: { planet: 'Mercury', intents: ['luck', 'work'] },
  Blue: { planet: 'Jupiter', intents: ['healing', 'cleansing'] },
  Purple: { planet: 'Jupiter', intents: ['dreams', 'confidence'] },
  Brown: { planet: 'Saturn', intents: ['protection', 'work'] },
  Silver: { planet: 'Moon', intents: ['dreams', 'cleansing'] },
};

const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function libraryPages({ A, YEAR, cta, PLANET, DAYS, CANDLES, SITE }) {
  const herbs = load('herbs.json'), crystals = load('crystals.json'), signs = load('signs.json'),
    fullmoons = load('fullmoons.json'), sabbats = load('sabbats.json');
  const pages = [];
  const things = [...herbs.map(h => ({ ...h, kind: 'herbs' })), ...crystals.map(c => ({ ...c, kind: 'crystals' }))];
  const thingBy = Object.fromEntries(things.map(t => [t.slug, t]));
  const tlink = t => `<a href="/${t.kind}/${t.slug}/">${t.name}</a>`;
  const intentBy = Object.fromEntries(INTENTS.map(i => [i.slug, i]));
  const ilink = k => `<a href="/workings/${k}/">${intentBy[k].name.toLowerCase()}</a>`;
  const dlink = day => `<a href="/planetary-days/${day.toLowerCase()}/">${day}</a>`;
  const clink = c => `<a href="/candle-color-meanings/${c.toLowerCase()}/">${c.toLowerCase()}</a>`;
  const hlink = p => `<a href="/planetary-hours/hour-of-${p.toLowerCase()}/">hour of ${p === 'Sun' || p === 'Moon' ? 'the ' + p : p}</a>`;
  const crumbs = (trail) => ({
    html: `<p class="crumbs"><a href="/">Grimoire</a>${trail.map(([n, u]) => ` <span>/</span> ${u ? `<a href="${u}">${n}</a>` : n}`).join('')}</p>`,
    schema: { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [['Grimoire', '/'], ...trail].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(u ? { item: SITE + u } : {}) })) },
  });
  const grid = items => `<div class="more">${items.map(([u, b, s]) => `<a href="${u}"><b>${b}</b>${s}</a>`).join('')}</div>`;
  const add = ({ path, title, desc, eyebrow, h1, lede, body, trail, via, ctaH, ctaP, scripts }) => {
    const c = crumbs(trail);
    pages.push({ path, tool: true, title, desc, schema: c.schema, scripts, pin: { eyebrow, h1, lede },
      body: `<main class="wrap tool">${c.html}<p class="eyebrow">${eyebrow}</p><h1>${h1}</h1><p class="lede">${lede}</p>${body}${cta(via || slugify(path), ctaH, ctaP)}</main>` });
  };

  // ── Herbs and crystals ────────────────────────────────────────────────
  for (const t of things) {
    const isHerb = t.kind === 'herbs';
    const label = isHerb ? 'Herbs and plants' : 'Crystals and stones';
    const pairs = t.pairs.with.map(s => thingBy[s]).filter(Boolean);
    add({
      path: `/${t.kind}/${t.slug}/`, trail: [[label, `/${t.kind}/`], [t.name]],
      title: `${t.name} magical properties: meaning, uses and correspondences`,
      desc: `${t.name} in witchcraft: ${t.intents.map(i => intentBy[i].name.toLowerCase()).join(', ')}. Planet ${t.planet}, element ${t.element}, how to use it and what to pair it with.`,
      eyebrow: label, h1: `${t.name}: magical properties and uses`, lede: t.summary,
      body: `
  <div class="scroll"><table><tbody>
    <tr><td><b>Planet</b></td><td>${PLANET[t.planet][0]} ${t.planet}</td></tr>
    <tr><td><b>Element</b></td><td>${t.element}</td></tr>
    <tr><td><b>Best day</b></td><td>${dlink(PLANET_DAY[t.planet])}, or in the ${hlink(t.planet)}</td></tr>
    <tr><td><b>Worked for</b></td><td>${t.intents.map(i => cap(ilink(i).replace('>' + intentBy[i].name.toLowerCase(), '>' + intentBy[i].name))).join(', ')}</td></tr>
    <tr><td><b>Candle</b></td><td>${cap(t.pairs.candle)}: see ${clink(t.pairs.candle)} candle meaning</td></tr>
    ${t.aka ? `<tr><td><b>Also called</b></td><td>${t.aka}</td></tr>` : ''}
  </tbody></table></div>
  <h2>What ${t.name.toLowerCase()} is used for</h2>${list(t.uses)}
  <h2>How to work with ${t.name.toLowerCase()}</h2>${list(t.how)}
  <h2>What to pair it with</h2>
  <p>${t.name} works well alongside ${pairs.map(tlink).join(pairs.length > 2 ? ', ' : ' and ')}. For timing, choose ${dlink(t.pairs.day)} and a ${clink(t.pairs.candle)} candle.</p>
  ${t.caution ? `<h2>Care and safety</h2><p>${t.caution}</p>` : ''}
  <p class="fine">These are correspondences for magical practice, drawn from common Western folk tradition. They are not medical advice. ${isHerb ? 'Do not eat, drink or apply any plant to your skin on the strength of this page.' : 'Stones are tools for focus, not treatment.'} Your own records will teach you what answers you best.</p>`,
      ctaH: `You will reach for ${t.name.toLowerCase()} again. Will you remember what it did?`,
      ctaP: 'Write down what you used, the day and what you asked for. Grimoire ties it to what came to pass, so next time you know instead of guessing.',
    });
  }
  for (const [kind, label, arr, intro] of [
    ['herbs', 'Herbs and plants', herbs, 'The kitchen cupboard is the oldest apothecary a witch has. These are the common herbs, what each is worked for, and how to use them safely.'],
    ['crystals', 'Crystals and stones', crystals, 'What each stone is traditionally worked for, its planet and element, and how to keep it. Start with one and learn it well.']]) {
    add({
      path: `/${kind}/`, trail: [[label]],
      title: kind === 'herbs' ? 'Magical herbs list: properties and uses of 30 common herbs' : 'Crystal meanings: magical properties of 20 common stones',
      desc: `${intro} A clear reference with planets, elements and pairings.`,
      eyebrow: 'The library', h1: kind === 'herbs' ? 'Magical herbs and their uses' : 'Crystal meanings and uses', lede: intro,
      body: `<div class="scroll"><table><thead><tr><th>${kind === 'herbs' ? 'Herb' : 'Stone'}</th><th>Planet</th><th>Worked for</th></tr></thead><tbody>
      ${arr.map(t => `<tr><td><b><a href="/${kind}/${t.slug}/">${t.name}</a></b></td><td>${t.planet}</td><td>${t.intents.map(i => intentBy[i].name).join(', ')}</td></tr>`).join('')}
      </tbody></table></div>`,
      ctaH: 'A chart tells you what should work. Your record tells you what did.', ctaP: 'Grimoire keeps every working with what you used and what came of it. That is the reference no website can give you.',
    });
  }

  // ── Workings by intention ─────────────────────────────────────────────
  for (const it of INTENTS) {
    const hs = things.filter(h => h.kind === 'herbs' && h.intents.includes(it.slug)), cs = things.filter(c => c.kind === 'crystals' && c.intents.includes(it.slug));
    const day = PLANET_DAY[it.planet], altDay = PLANET_DAY[it.alt];
    add({
      path: `/workings/${it.slug}/`, trail: [['Workings', '/workings/'], [it.name]],
      title: `${it.name} spells: best day, moon phase, candle color, herbs and crystals`,
      desc: `Planning a working for ${it.name.toLowerCase()}? The best day and hour, moon phase, candle colors, herbs and crystals, and how to word the ask.`,
      eyebrow: 'Workings by intention', h1: `${it.name}: when and what to work with`, lede: it.blurb,
      body: `
  <div class="scroll"><table><tbody>
    <tr><td><b>Best day</b></td><td>${dlink(day)} (${it.planet}), or ${dlink(altDay)} (${it.alt})</td></tr>
    <tr><td><b>Best hour</b></td><td>The ${hlink(it.planet)}. <a href="/planetary-hours/">Find it for today</a></td></tr>
    <tr><td><b>Moon</b></td><td>Work in <a href="/moon-phases/${it.phase}/">${it.phaseText}</a></td></tr>
    <tr><td><b>Candle</b></td><td>${it.candles.map(c => cap(clink(c))).join(' or ')}</td></tr>
  </tbody></table></div>
  <h2>Herbs for ${it.name.toLowerCase()}</h2><p>${hs.map(tlink).join(', ')}.</p>
  <h2>Crystals for ${it.name.toLowerCase()}</h2><p>${cs.length ? cs.map(tlink).join(', ') + '.' : 'Clear quartz stands in for any intention.'}</p>
  <h2>How to word it</h2>
  <p>Write the ask in one sentence, present tense, specific enough that you would know if it arrived. For example:</p>
  <p class="serif-i" style="font-size:20px;color:var(--ink)">"${it.ask}"</p>
  <h2>A simple working</h2>
  <ol><li>Cleanse the space and yourself. Tidy, open a window, wash your hands.</li>
  <li>Write the ask. Read it aloud once.</li>
  <li>Light a ${it.candles[0].toLowerCase()} candle on a ${day}, with one herb or stone from the lists above beside it. Stay with the flame.</li>
  <li>Name one practical step you will take in the next three days, and write it down.</li>
  <li>Record the date, the moon and what you used. Then log every sign until it comes to pass.</li></ol>
  <h2>What to avoid</h2><p>${it.avoid}</p>
  <p class="fine">Traditions differ on all of this. Treat it as the common Western set, and trust what your own path and your own records tell you.</p>`,
      ctaH: 'You did the working. Do not lose the result.', ctaP: 'Grimoire holds the ask, the ritual and every sign in one place, and you mark the day it comes to pass.',
    });
  }
  add({
    path: '/workings/', trail: [['Workings']],
    title: 'Spell correspondences by intention: day, moon, candle, herbs and crystals',
    desc: 'Choose an intention and see the best day, hour, moon phase, candle color, herbs and crystals to work with. Ten intentions, clearly laid out.',
    eyebrow: 'The library', h1: 'Workings by intention', lede: 'Start from what you are asking for. Each page gathers the timing and the allies that suit it.',
    body: grid(INTENTS.map(i => [`/workings/${i.slug}/`, i.name, `${PLANET_DAY[i.planet]} · ${i.candles.join(' or ').toLowerCase()} candle`])),
    ctaH: 'Stop asking for everything at once', ctaP: 'Grimoire opens every month with one question: what do you want this month to bring? Then it helps you stay with it.',
  });

  // ── Candle colors ─────────────────────────────────────────────────────
  for (const c of CANDLES) {
    const name = c[0], ex = CANDLE_EXTRA[name], day = PLANET_DAY[ex.planet];
    const ps = things.filter(t => t.pairs.candle === name);
    add({
      path: `/candle-color-meanings/${name.toLowerCase()}/`, trail: [['Candle colors', '/candle-color-meanings/'], [name]],
      title: `${name} candle meaning: what a ${name.toLowerCase()} candle is used for in witchcraft`,
      desc: `${name} candle meaning in candle magic: ${c[2].toLowerCase()}. The best day to burn it, what to pair it with, and a simple working.`,
      eyebrow: 'Candle magic', h1: `${name} candle meaning`, lede: `A ${name.toLowerCase()} candle is worked for ${c[2].toLowerCase()}. ${c[3]}`,
      body: `
  <div class="scroll"><table><tbody>
    <tr><td><b>Work it for</b></td><td>${c[2]}</td></tr>
    <tr><td><b>Planet and day</b></td><td>${ex.planet}, ${dlink(day)}</td></tr>
    <tr><td><b>Intentions</b></td><td>${ex.intents.map(i => cap(ilink(i))).join(', ')}</td></tr>
  </tbody></table></div>
  <h2>When to burn a ${name.toLowerCase()} candle</h2>
  <p>Burn it on a ${day}, or in the ${hlink(ex.planet)} on any day. For something you want to grow, work while the moon is waxing. For something you want gone, work while she is waning. <a href="/moon-phase-today/">Check tonight's moon</a>.</p>
  ${ps.length ? `<h2>What to pair with a ${name.toLowerCase()} candle</h2><p>${ps.map(tlink).join(', ')}.</p>` : ''}
  <h2>A simple ${name.toLowerCase()} candle working</h2>
  <ol><li>Write your ask in one sentence, in the present tense.</li><li>Hold the candle and read the sentence aloud once.</li>
  <li>Light it and stay with it for a few minutes. Never leave a flame unattended.</li>
  <li>Write down the date, the moon phase and what you asked.</li><li>Over the following weeks, write down every sign.</li></ol>
  <p class="fine">Color meanings vary between traditions. If white is all you have, white will do.</p>`,
      ctaH: 'Which candle work actually delivered for you?', ctaP: 'Log the color, the day and the ask. Grimoire tracks the signs until it comes to pass, so you know exactly what to light again.',
    });
  }

  // ── Planetary days and hours ──────────────────────────────────────────
  for (const d of DAYS) {
    const [day, planet, text, allies] = d, ps = things.filter(t => t.planet === planet);
    const its = INTENTS.filter(i => i.planet === planet || i.alt === planet);
    const pn = planet === 'Sun' || planet === 'Moon' ? 'the ' + planet : planet;
    add({
      path: `/planetary-days/${day.toLowerCase()}/`, trail: [['Planetary days', '/planetary-days/'], [day]],
      title: `${day} magic: what to work on the day of ${pn}`,
      desc: `${day} is ruled by ${pn}. What kind of spells and rituals suit ${day}, with candle colors, herbs and crystals.`,
      eyebrow: 'Planetary days', h1: `${day}: day of ${pn}`, lede: text,
      body: `
  <h2>What to work on a ${day}</h2><p>${its.length ? `${day} suits ${its.map(i => ilink(i.slug)).join(', ')}.` : ''} Traditional allies: ${allies}.</p>
  <h2>Herbs and stones of ${pn}</h2><p>${ps.map(tlink).join(', ')}.</p>
  <h2>The best hour on a ${day}</h2>
  <p>The first hour after sunrise on a ${day} belongs to ${pn}, and so does the eighth. Those are the strongest windows of the day for ${planet} work. <a href="/planetary-hours/">See today's hours for your location</a>, or read about the ${hlink(planet)}.</p>
  <h2>If you cannot wait for ${day}</h2>
  <p>Work in the ${hlink(planet)} on whatever day it is. The hour carries the same temper as the day, in a smaller measure.</p>`,
      ctaH: 'Stop looking up the day every time', ctaP: 'Grimoire opens on the ruling planet of the day and what it favors, right beside the rituals you have scheduled.',
    });
    add({
      path: `/planetary-hours/hour-of-${planet.toLowerCase()}/`, trail: [['Planetary hours', '/planetary-hours/'], [`Hour of ${pn}`]],
      title: `Hour of ${pn}: meaning and what to do in the ${planet} hour`,
      desc: `What the planetary hour of ${pn} is good for, when it falls, and which workings, herbs and crystals suit it.`,
      eyebrow: 'Planetary hours', h1: `The hour of ${pn}`, lede: `The hour of ${pn} is for ${PLANET[planet][1].toLowerCase()}. It comes round several times every day, so you never have to wait long.`,
      body: `
  <div class="card live" id="nextHour"><div class="glyph">${PLANET[planet][0]}</div><div class="big">Hour of ${pn}</div><p class="meta">Finding the next one</p></div>
  <h2>What to do in the hour of ${pn}</h2><p>${its.length ? `Use it for ${its.map(i => ilink(i.slug)).join(', ')}.` : ''} ${PLANET[planet][1]}. Light the candle, send the message, make the ask or begin the task inside the hour.</p>
  <h2>When it falls</h2>
  <p>On ${dlink(day)} it is the first hour after sunrise. On every other day it still appears, following the Chaldean order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon. Planetary hours are measured from sunrise to sunset, so their length changes with the season. <a href="/planetary-hours/">See today's full table</a>.</p>
  <h2>Allies of ${pn}</h2><p>Colors: ${PLANET[planet][3].toLowerCase()}. Herbs and stones: ${ps.map(tlink).join(', ')}.</p>`,
      ctaH: 'Stop doing the math before every ritual', ctaP: 'Grimoire shows the planetary hours for where you are, beside your rituals, so you work in the right window without looking anything up.',
      scripts: `<script>(function(){var r=GAstro.planetaryHours(new Date()),n=new Date(),h=r.hours.filter(function(x){return x.planet==='${planet}'&&x.end>n})[0];
function t(d){return d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}
if(h)document.querySelector('#nextHour .meta').innerHTML=(h.current?'It is the hour of ${pn} now, until '+t(h.end):'Next today: '+t(h.start)+' to '+t(h.end))+'<br>Based on a 6am sunrise. <a href="/planetary-hours/">Get exact times for your location</a>';
else document.querySelector('#nextHour .meta').innerHTML='No more today. <a href="/planetary-hours/">See tomorrow\\'s hours</a>';})();</script>`,
    });
  }

  // ── Moon phases ───────────────────────────────────────────────────────
  for (const p of A.PHASES) {
    const slug = slugify(p.name), ex = PHASE_EXTRA[slug];
    const its = INTENTS.filter(i => i.phase === slug);
    add({
      path: `/moon-phases/${slug}/`, trail: [['Moon phases', '/moon-phase-today/'], [p.name]],
      title: `${p.name} meaning: rituals and spells for the ${p.name.toLowerCase()}`,
      desc: `What the ${p.name.toLowerCase()} means in witchcraft and what to do during it. ${p.work}`,
      eyebrow: 'Moon phases', h1: `${p.glyph} ${p.name}: meaning and what to work`, lede: ex[0],
      body: `
  <h2>The work of this phase</h2><p>${p.work}</p>${list(ex[1])}
  ${its.length ? `<h2>Workings that suit it</h2><p>${its.map(i => cap(ilink(i.slug))).join(', ')}.</p>` : ''}
  <h2>Where it sits in the cycle</h2>
  <p>A lunar cycle runs about twenty nine and a half days. The phases in order: ${A.PHASES.map(x => x.name === p.name ? `<b>${x.name}</b>` : `<a href="/moon-phases/${slugify(x.name)}/">${x.name}</a>`).join(', ')}.</p>
  <p><a href="/moon-phase-today/">See what phase the moon is in tonight</a>, or the <a href="/moon-calendar-${YEAR}/">full ${YEAR} calendar</a>.</p>`,
      ctaH: 'The new moon should never surprise you again', ctaP: 'Grimoire tracks the moon, reminds you before she turns, and opens each month by asking what you want it to bring.',
    });
  }

  // ── Moon in the signs + moon sign today ───────────────────────────────
  const phases = A.phasesInYear(YEAR);
  const fmName = {}; const seen = {};
  for (const p of phases.filter(x => x.full)) { const m = p.at.getUTCMonth(); seen[m] = (seen[m] || 0) + 1; fmName[p.at.getTime()] = seen[m] > 1 ? null : fullmoons[m]; }
  const evSlug = p => `${p.full ? 'full' : 'new'}-moon-${MONTHS[p.at.getUTCMonth()].toLowerCase()}-${p.at.getUTCDate()}-${YEAR}`;
  const evDate = p => `${MONTHS[p.at.getUTCMonth()]} ${p.at.getUTCDate()}, ${YEAR}`;
  const evSign = p => A.signOf(A.moonLongitude(p.at));
  const signBy = Object.fromEntries(signs.map(s => [s.name, s]));

  for (const s of signs) {
    const news = phases.filter(p => !p.full && evSign(p) === s.name), fulls = phases.filter(p => p.full && evSign(p) === s.name);
    const evl = a => a.length ? a.map(p => `<a href="/moon-calendar-${YEAR}/${evSlug(p)}/">${evDate(p)}</a>`).join(' and ') : `none in ${YEAR}`;
    add({
      path: `/moon-signs/${s.slug}/`, trail: [['Moon signs', '/moon-sign-today/'], [`Moon in ${s.name}`]],
      title: `Moon in ${s.name}: meaning, rituals and what to work`,
      desc: `What to do when the moon is in ${s.name}: the mood, the workings it favors, and the new moon and full moon in ${s.name} for ${YEAR}.`,
      eyebrow: 'Moon signs', h1: `${s.glyph} Moon in ${s.name}`, lede: s.moonIn.mood,
      body: `
  <div class="scroll"><table><tbody><tr><td><b>Element</b></td><td>${s.element}</td></tr><tr><td><b>Quality</b></td><td>${s.modality}</td></tr>
  <tr><td><b>Ruler</b></td><td>${s.ruler}. Works well on ${dlink(PLANET_DAY[s.ruler])}</td></tr></tbody></table></div>
  <h2>What to work when the moon is in ${s.name}</h2>${list(s.moonIn.workFor)}
  <h2>Better left for another moon</h2>${list(s.moonIn.rest)}
  <h2>New moon in ${s.name}</h2><p>${s.newMoon.theme}</p><p>Intentions that suit it:</p>${list(s.newMoon.asks.map(a => `<span class="serif-i">"${a}"</span>`))}
  <p>In ${YEAR}: ${evl(news)}.</p>
  <h2>Full moon in ${s.name}</h2><p>${s.fullMoon.theme}</p><p>To release or review:</p>${list(s.fullMoon.release)}
  <p>In ${YEAR}: ${evl(fulls)}.</p>
  <p>The moon spends about two and a half days in each sign. <a href="/moon-sign-today/">See which sign she is in right now</a>.</p>`,
      ctaH: 'Know what the moon is doing before you light anything', ctaP: 'Grimoire shows the moon and the alignments ahead, and keeps a record of what you did under each one.',
    });
  }
  add({
    path: '/moon-sign-today/', trail: [['Moon sign today']],
    title: 'What sign is the moon in today? Moon sign right now',
    desc: 'See which zodiac sign the moon is in right now, when she changes sign next, and what that moon is good for in your practice.',
    eyebrow: 'The moon, right now', h1: 'What sign is the moon in today?', lede: 'The moon changes sign about every two and a half days, and each sign colors the mood and favors different work.',
    body: `<div class="card live" id="msLive"><div class="glyph">🌙</div><div class="big">Reading the sky</div></div>
  <h2>The moon through the signs</h2>${grid(signs.map(s => [`/moon-signs/${s.slug}/`, `${s.glyph} Moon in ${s.name}`, `${s.element} · ${s.moonIn.workFor[0]}`]))}
  <p class="fine" style="margin-top:16px">Signs here are tropical, the zodiac used in Western astrology. Within an hour or so of a sign change, check a precise ephemeris if the exact minute matters to you.</p>`,
    ctaH: 'Check the sky in one glance', ctaP: 'Grimoire shows the moon, the planetary day and the alignments ahead in plain words, every time you open it.',
    scripts: `<script>(function(){var S=${JSON.stringify(Object.fromEntries(signs.map(s => [s.name, [s.glyph, s.slug, s.moonIn.mood]])))},m=GAstro.moonSign(),s=S[m.sign],ph=GAstro.moonNow();
document.getElementById('msLive').innerHTML='<div class="glyph">'+s[0]+'</div><div class="big">Moon in '+m.sign+'</div><div class="meta">'+ph.phase.glyph+' '+ph.phase.name+' · enters '+m.next+' '+m.changesAt.toLocaleString(undefined,{weekday:'long',hour:'numeric',minute:'2-digit'})+'</div><p class="work">'+s[2]+'</p><p style="margin-top:14px"><a href="/moon-signs/'+s[1]+'/">What to work under a '+m.sign+' moon</a></p>';})();</script>`,
  });

  // ── Every new and full moon of the year ───────────────────────────────
  const equinox = Date.UTC(YEAR, 8, 23);
  const harvest = phases.filter(p => p.full).sort((a, b) => Math.abs(a.at - equinox) - Math.abs(b.at - equinox))[0];
  for (const p of phases) {
    const sign = signBy[evSign(p)], fm = p.full ? fmName[p.at.getTime()] : null, when = evDate(p);
    const isHarvest = p === harvest;
    const nameBit = p.full ? (fm ? `${fm.name}${isHarvest ? ' (Harvest Moon)' : ''}` : 'Blue Moon') : 'New Moon';
    const idx = phases.indexOf(p), prev = phases[idx - 1], next = phases[idx + 1];
    const t = p.at.getTime();
    add({
      path: `/moon-calendar-${YEAR}/${evSlug(p)}/`, trail: [[`Moon calendar ${YEAR}`, `/moon-calendar-${YEAR}/`], [`${p.full ? 'Full' : 'New'} moon, ${when}`]],
      title: p.full ? `Full moon ${when}: ${nameBit} in ${sign.name}, time and ritual` : `New moon ${when} in ${sign.name}: time, meaning and ritual`,
      desc: `The ${p.full ? 'full' : 'new'} moon of ${when} falls in ${sign.name}. Exact time, what it means, and how to work it${p.full && fm ? `. The ${fm.name}` : ''}.`,
      eyebrow: p.full ? 'Full moon' : 'New moon', h1: `${p.full ? '🌕' : '🌑'} ${p.full ? `Full ${nameBit}` : 'New Moon'} in ${sign.name}: ${when}`,
      lede: p.full ? sign.fullMoon.theme : sign.newMoon.theme,
      body: `
  <div class="scroll"><table><tbody>
    <tr><td><b>Exact time</b></td><td><span data-local="${t}">${p.at.toUTCString().replace('GMT', 'UTC')}</span><br><span class="fine">${p.at.toISOString().slice(0, 16).replace('T', ' ')} UTC</span></td></tr>
    <tr><td><b>Sign</b></td><td><a href="/moon-signs/${sign.slug}/">${sign.glyph} ${sign.name}</a> (${sign.element})</td></tr>
    ${p.full && fm ? `<tr><td><b>Name</b></td><td><a href="/full-moon-names/${fm.slug}/">${fm.name}</a>${isHarvest ? `. This is the ${YEAR} Harvest Moon, the full moon nearest the September equinox` : ''}</td></tr>` : ''}
  </tbody></table></div>
  ${p.full
    ? `<h2>What this full moon is for</h2><p>The full moon is the night for witnessing: reading back what has moved since the new moon, giving thanks, and seeing clearly what is in the way. In ${sign.name}, that light falls here:</p>${list(sign.fullMoon.release)}
       ${fm ? `<h2>The ${fm.name}</h2><p>${fm.season}</p>${list(fm.workings)}` : ''}
       <h2>How to work it</h2><p>Follow the <a href="/full-moon-ritual/">simple full moon ritual</a>: read back, name what moved, give thanks, charge, release.</p>`
    : `<h2>What this new moon is for</h2><p>The new moon is the night for asking: one clear intention, planted in the dark and given a month to grow. Intentions that suit a ${sign.name} new moon:</p>${list(sign.newMoon.asks.map(a => `<span class="serif-i">"${a}"</span>`))}
       <h2>How to work it</h2><p>Follow the <a href="/new-moon-ritual/">simple new moon ritual</a>: clear the space, write one sentence, light a candle, name one step. Working within a day either side of the exact time is fine.</p>
       <h2>What a ${sign.name} moon favors</h2>${list(sign.moonIn.workFor)}`}
  <h2>Before and after</h2>
  <div class="more">${prev ? `<a href="/moon-calendar-${YEAR}/${evSlug(prev)}/"><b>Before</b>${prev.full ? 'Full' : 'New'} moon, ${evDate(prev)}</a>` : ''}${next ? `<a href="/moon-calendar-${YEAR}/${evSlug(next)}/"><b>Next</b>${next.full ? 'Full' : 'New'} moon, ${evDate(next)}</a>` : ''}</div>`,
      ctaH: p.full ? 'At the full moon, have proof to read back' : 'Write your intention where you will find it again',
      ctaP: p.full ? 'Grimoire ties every sign to the ask it answers. When the moon is full, you read your own record instead of guessing.' : 'Grimoire opens each month by asking what you want it to bring, then keeps your ask and every sign together.',
    });
  }

  // ── Full moon names ───────────────────────────────────────────────────
  for (const fm of fullmoons) {
    const ev = phases.find(p => p.full && p.at.getUTCMonth() === fm.month - 1 && fmName[p.at.getTime()] === fm);
    add({
      path: `/full-moon-names/${fm.slug}/`, trail: [['Full moon names', '/full-moon-names/'], [fm.name]],
      title: `${fm.name}: meaning, date in ${YEAR} and rituals for the ${MONTHS[fm.month - 1]} full moon`,
      desc: `The ${fm.name} is the full moon of ${MONTHS[fm.month - 1]}. Where the name comes from, when it falls in ${YEAR}, and simple ways to work with it.`,
      eyebrow: `${MONTHS[fm.month - 1]}'s full moon`, h1: `🌕 The ${fm.name}`, lede: fm.season,
      body: `
  ${ev ? `<p><b>In ${YEAR}:</b> <a href="/moon-calendar-${YEAR}/${evSlug(ev)}/">${evDate(ev)}</a>, in ${evSign(ev)}${ev === harvest ? '. It is also this year\'s Harvest Moon' : ''}.</p>` : ''}
  <h2>Where the name comes from</h2><p>${fm.origin}</p><p>Also called: ${fm.otherNames.join(', ')}.</p>
  <h2>Themes</h2>${list(fm.themes.map(cap))}
  <h2>Ways to work with the ${fm.name}</h2>${list(fm.workings)}
  <p>For the steps of the night itself, see the <a href="/full-moon-ritual/">simple full moon ritual</a>.</p>`,
      ctaH: 'At the full moon, have proof to read back', ctaP: 'Grimoire ties every sign to the ask it answers. When the moon is full, you read your own record instead of guessing.',
    });
  }
  add({
    path: '/full-moon-names/', trail: [['Full moon names']],
    title: `Full moon names by month and their meanings (${YEAR} dates)`,
    desc: `The traditional name of each month's full moon, from the Wolf Moon to the Cold Moon, with ${YEAR} dates and what each one is for.`,
    eyebrow: 'The library', h1: 'Full moon names and meanings', lede: 'Each month\'s full moon carries a traditional name that marks the season it rises in.',
    body: `<div class="scroll"><table><thead><tr><th>Month</th><th>Name</th><th>${YEAR}</th></tr></thead><tbody>${fullmoons.map(fm => {
      const ev = phases.find(p => p.full && p.at.getUTCMonth() === fm.month - 1);
      return `<tr><td>${MONTHS[fm.month - 1]}</td><td><b><a href="/full-moon-names/${fm.slug}/">${fm.name}</a></b></td><td>${ev ? `${MONTHS[ev.at.getUTCMonth()]} ${ev.at.getUTCDate()}` : ''}</td></tr>`; }).join('')}</tbody></table></div>`,
    ctaH: 'Never count days to the next moon again', ctaP: 'Grimoire shows your next new and full moon on your Home page and reminds you before they arrive.',
  });

  // ── Wheel of the year ─────────────────────────────────────────────────
  const sdate = s => { const d = new Date(s.date2027 + 'T12:00:00Z'); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${YEAR}`; };
  for (const s of sabbats) {
    const i = sabbats.indexOf(s), next = sabbats[(i + 1) % sabbats.length];
    add({
      path: `/wheel-of-the-year/${s.slug}/`, trail: [['Wheel of the Year', '/wheel-of-the-year/'], [s.name]],
      title: `${s.name} ${YEAR}: date, meaning and simple ways to celebrate`,
      desc: `${s.name} falls on ${sdate(s)} in the Northern Hemisphere. What it marks, its themes, and simple ways for a solitary witch to keep the day.`,
      eyebrow: 'Wheel of the Year', h1: `${s.name}: ${sdate(s)}`, lede: s.meaning,
      body: `
  <div class="scroll"><table><tbody>
    <tr><td><b>Date</b></td><td>${sdate(s)} (Northern Hemisphere)</td></tr>
    ${s.aka ? `<tr><td><b>Also called</b></td><td>${s.aka}</td></tr>` : ''}
    <tr><td><b>Colors</b></td><td>${s.colors}</td></tr><tr><td><b>Plants</b></td><td>${s.herbs}. Seasonal and symbolic, not for eating.</td></tr>
  </tbody></table></div>
  <h2>Themes</h2>${list(s.themes.map(cap))}
  <h2>Simple ways to mark ${s.name}</h2>${list(s.observe)}
  <h2>Where it comes from</h2><p>${s.history}</p>
  <h2>In the Southern Hemisphere</h2><p>${s.southern}</p>
  <p>Next on the wheel: <a href="/wheel-of-the-year/${next.slug}/">${next.name}</a>.</p>`,
      ctaH: 'Do not let another sabbat pass unmarked', ctaP: 'Grimoire marks the solstices, equinoxes and moons ahead, and keeps what you did at each one.',
    });
  }
  add({
    path: '/wheel-of-the-year/', trail: [['Wheel of the Year']],
    title: `Wheel of the Year ${YEAR}: sabbat dates and meanings`,
    desc: `All eight sabbats for ${YEAR} with dates: Imbolc, Ostara, Beltane, Litha, Lughnasadh, Mabon, Samhain and Yule, and how to mark each one simply.`,
    eyebrow: 'The library', h1: `The Wheel of the Year, ${YEAR}`, lede: 'Eight seasonal festivals: two solstices, two equinoxes, and the four days that fall between them. Keep all of them, some of them, or none. The seasons turn either way.',
    body: `<div class="scroll"><table><thead><tr><th>Sabbat</th><th>Date</th><th>Themes</th></tr></thead><tbody>${sabbats.map(s => `<tr><td><b><a href="/wheel-of-the-year/${s.slug}/">${s.name}</a></b></td><td>${sdate(s).replace(', ' + YEAR, '')}</td><td>${s.themes.join(', ')}</td></tr>`).join('')}</tbody></table></div>
  <p class="fine">Dates are for the Northern Hemisphere. The eight-fold wheel is a modern arrangement that draws on older seasonal festivals.</p>`,
    ctaH: 'Do not let another sabbat pass unmarked', ctaP: 'Grimoire marks the solstices, equinoxes and moons ahead, and keeps what you did at each one.',
  });

  // ── Library hub ───────────────────────────────────────────────────────
  add({
    path: '/library/', trail: [['Library']],
    title: 'The Grimoire library: correspondences, moon dates and timing for witches',
    desc: 'A free reference library for practicing witches: herbs, crystals, candle colors, moon phases and signs, planetary days and hours, and the Wheel of the Year.',
    eyebrow: 'Grimoire', h1: 'The library', lede: 'A working reference, kept plain. Look something up, then write down what it did for you. That second part is the practice.',
    body: `<h2>The sky</h2>${grid([
      ['/moon-phase-today/', 'Moon phase today', 'What the moon is doing tonight'], ['/moon-sign-today/', 'Moon sign today', 'Which sign she is in right now'],
      [`/moon-calendar-${YEAR}/`, `Moon calendar ${YEAR}`, 'Every new and full moon'], ['/full-moon-names/', 'Full moon names', 'Wolf Moon to Cold Moon'],
      ['/planetary-hours/', 'Planetary hours', 'The hour you are standing in'], ['/planetary-days/', 'Planetary days', 'What each weekday carries'],
      ['/wheel-of-the-year/', 'Wheel of the Year', `The eight sabbats, ${YEAR} dates`]])}
  <h2>The allies</h2>${grid([['/herbs/', 'Herbs and plants', `${herbs.length} common herbs and their uses`], ['/crystals/', 'Crystals and stones', `${crystals.length} stones and their meanings`],
      ['/candle-color-meanings/', 'Candle colors', 'Which color for which working'], ['/workings/', 'Workings by intention', 'Money, love, protection and more']])}
  <h2>The practice</h2>${grid([['/new-moon-ritual/', 'New moon ritual', 'Plant one intention'], ['/full-moon-ritual/', 'Full moon ritual', 'Read back what moved'],
      ['/quiz/', 'Practice Strength Test', 'Twelve questions, a score out of 100'], ['/book-of-shadows-app/', 'Book of shadows app', 'What Grimoire keeps for you']])}`,
    ctaH: 'The best reference is your own record', ctaP: 'Grimoire keeps what you used, when you used it and what came of it. That is the book that makes you better.',
  });

  return pages;
}
