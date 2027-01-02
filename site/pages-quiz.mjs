// The Practice Strength Test: twelve questions, a score out of 100, and a
// breakdown across the three things Grimoire exists to do:
//   K  Keep    is your practice housed somewhere you can find it again?
//   R  Rhythm  do you keep to your practice, on time?
//   P  Proof   can you see what your work has brought to pass?
// Every answer scores 3 (strong) down to 0. Four questions per area.

const AREAS = {
  K: { name: 'Records', full: 'Your records', blurb: 'Is it written down? Whether your rituals, messages and dreams are recorded somewhere you can find them again.' },
  R: { name: 'Consistency', full: 'Your consistency', blurb: 'Do you do it on time? The moons, the altar, the workings that were due.' },
  P: { name: 'Results', full: 'Your results', blurb: 'Can you see it working? What your work has brought to pass, and which workings deliver.' },
};

const QUESTIONS = [
  { id: 'lives', a: 'K', q: 'Where are your rituals written down? The steps, the words, the ingredients.', o: [
    'All in one place I can search', 'Across a couple of notebooks and apps', 'Scattered: notebooks, a notes app, screenshots', 'Nowhere. They are in my head'] },
  { id: 'message', a: 'K', q: 'A message comes through during ritual. What happens to it?', o: [
    'I write it down that night, where I can find it', 'I write it down somewhere', 'I mean to write it down', 'I trust myself to remember'] },
  { id: 'recall', a: 'K', q: 'Could you find the exact words and ingredients of a working you did six months ago?', o: [
    'Yes, in under a minute', 'Yes, with some digging', 'Parts of it', 'No'] },
  { id: 'dreams', a: 'K', q: 'You wake from a dream that feels important. Then what?', o: [
    'It is recorded before I get up', 'I usually write it down', 'Sometimes, if I have time', 'It is gone by noon'] },

  { id: 'moons', a: 'R', q: 'Think of the last three new moons. How many did you actually work?', o: [
    'All three', 'Two', 'One', 'None. They passed before I noticed'] },
  { id: 'altar', a: 'R', q: 'How is your altar tended?', o: [
    'Regularly, on a schedule', 'When I remember', 'When I start to feel guilty', 'It has been a while'] },
  { id: 'ontime', a: 'R', q: 'Your money work, love work and protection work. Are they done on time?', o: [
    'Yes, on a schedule', 'Mostly', 'I fall behind', 'Only when something goes wrong'] },
  { id: 'promises', a: 'R', q: 'The promises and offerings you have made in your practice:', o: [
    'I know each one, and when it is due', 'I know most of them', 'I know there are some', 'I have lost track'] },

  { id: 'passed', a: 'P', q: 'Do you know which of your workings have actually come to pass?', o: [
    'Yes, and it is written down', 'The big ones', 'Vaguely', 'No'] },
  { id: 'signs', a: 'P', q: 'A sign or confirmation arrives. What do you do with it?', o: [
    'Log it next to the ask it answers', 'Note it somewhere', 'Tell myself I will remember it', 'Feel it, then forget it'] },
  { id: 'best', a: 'P', q: 'Could you name the working that works best for you?', o: [
    'Yes, and I can show why', 'I have a hunch', 'I am not sure', 'No idea'] },
  { id: 'balance', a: 'P', q: 'Where does most of your energy go, and what gets neglected?', o: [
    'I know exactly, on both counts', 'I have a rough idea', 'I have never looked', 'Everything goes to one thing'] },
];

const GRADES = [
  { min: 85, code: 'rooted', name: 'Rooted', line: 'Your practice is held, kept and witnessed. That is rare.',
    body: 'You have already built what most practitioners are still reaching for. What is left for you is depth: sharper timing, and a view of a whole year of your own work at once.' },
  { min: 65, code: 'steady', name: 'Steady', line: 'The foundation is real. One part of it is carrying less than it should.',
    body: 'You do the work and most of it is held. But there is a gap, and it is costing you more than you think, because the strong parts of your practice cannot make up for the part that leaks.' },
  { min: 40, code: 'scattered', name: 'Scattered', line: 'You do the work. Your practice is not holding on to it.',
    body: 'The effort is there. What is missing is the container. Workings are done and then lost, moons are meant and then missed, and results arrive with nothing to tie them back to. So it feels like starting over every time.' },
  { min: 0, code: 'unanchored', name: 'Unanchored', line: 'The calling is real. Right now nothing is holding it.',
    body: 'This is not a measure of your gift. It is a measure of how much of it is being caught. At the moment almost all of it passes through: the messages, the dreams, the signs, the moons. That is the most fixable thing in witchcraft.' },
];

const FIX = {
  K: { head: 'Your weakest point: your records',
    cost: 'Messages received and lost. Workings you cannot repeat because the recipe is gone. Dreams that mattered, forgotten by noon. Nothing builds, because nothing is in one place to be read back.',
    first: 'Start tonight: write one complete record of the working that matters most this cycle. What you asked, what you used, the date and the moon. One full record is worth ten scattered ones.',
    grimoire: 'Grimoire is the one place: a searchable library for every ritual, and a journal for the messages, dreams and signs, each stamped with the date and the moon.' },
  R: { head: 'Your weakest point: consistency',
    cost: 'New moons noticed three days late. Money work that was due last week. An altar that waits. Promises you meant to keep. Work that is never given a full cycle cannot land.',
    first: 'Start tonight: put two nights in your calendar for this cycle. The new moon to ask and the full moon to read back. Two kept nights do more than ten intended ones.',
    grimoire: 'Grimoire keeps you consistent: schedule any ritual, get a reminder before it is due, and see the new moon, the full moon and the planetary hours without doing the math.' },
  P: { head: 'Your weakest point: your results',
    cost: 'Your work answers you, and you are the only one who never sees it add up. Without a record, every result looks like coincidence, and doubt fills the space where your evidence should be.',
    first: 'Start tonight: for one cycle, write down every sign the moment it arrives, next to the ask it answers. At the full moon, read the list back. That is the night the doubt gets quieter.',
    grimoire: 'Grimoire ties every ask to the working behind it and the signs along the way, so when it comes to pass you can see exactly what brought it.' },
};

export function quizPage(WAITLIST = false, ctaBlock = null) {
  const N = QUESTIONS.length;
  const steps = QUESTIONS.map((q, i) => `
  <div class="q-step" data-step="${i + 1}">
    <p class="eyebrow">Question ${i + 1} of ${N} · ${AREAS[q.a].name}</p>
    <h2>${q.q}</h2>
    ${q.o.map((o, j) => `<button class="q-opt" type="button" data-q="${q.id}" data-a="${q.a}" data-s="${3 - j}">${o}</button>`).join('\n    ')}
    ${i > 0 ? '<button class="q-back" type="button">Back</button>' : ''}
  </div>`).join('');

  return {
    path: '/quiz/', tool: false,
    title: 'The Practice Strength Test: how strong is your witchcraft practice?',
    desc: 'Twelve honest questions. Get a score out of 100 and see exactly where your practice holds and where it leaks: your records, your consistency and your results.',
    body: `
<main class="q-wrap">
  <div class="q-bar"><i id="qBar"></i></div>

  <div class="q-step on" data-step="0">
    <p class="eyebrow">The Practice Strength Test</p>
    <h1>How strong is your practice, really?</h1>
    <p class="q-lede">Twelve honest questions. You get a score out of 100, and you see exactly where your practice holds and where it leaks.</p>
    <div class="q-areas">
      ${Object.values(AREAS).map(a => `<div><b>${a.name}</b><span>${a.blurb}</span></div>`).join('')}
    </div>
    <button class="btn" type="button" id="qStart">Test my practice</button>
    <p class="btn-note">Takes 2 minutes. Nobody sees your answers but you.</p>
  </div>
  ${steps}
  <div class="q-step" data-step="email">
    <p class="eyebrow">Your score is ready</p>
    <h2>${WAITLIST ? 'Where should we send word when Grimoire opens?' : 'Want a note before each new moon?'}</h2>
    <p style="margin-bottom:18px">${WAITLIST ? 'Grimoire is the app built to fix what this test measures. Leave your email and you will hear the moment the doors open. Your score is on the next page either way.' : 'Leave your email and Grimoire will send you a short note when the moon is about to turn. Your score is on the next page either way.'}</p>
    <form id="qForm" novalidate>
      <input class="field" type="email" id="qEmail" placeholder="you@example.com" autocomplete="email" inputmode="email" aria-label="Email address">
      <div class="err" id="qErr" role="alert"></div>
      <button class="btn" type="submit">${WAITLIST ? 'Join the waitlist and show my score' : 'Show my score'}</button>
    </form>
    <button class="q-back" type="button" id="qSkip">Skip, just show my score</button>
    <p class="fine">${WAITLIST ? 'One email when Grimoire opens.' : 'Moon notes only, from Grimoire.'} No sharing, and you can unsubscribe any time. <a href="https://grimoire-circle.vercel.app/privacy-policy" style="color:var(--muted)">Privacy</a></p>
  </div>

  <div class="q-step result" data-step="result">
    <p class="eyebrow">Your practice strength</p>
    <div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="track"/><circle cx="60" cy="60" r="52" class="arc" id="rArc"/></svg>
      <div class="dial-num"><b id="rScore">0</b><span>out of 100</span></div></div>
    <div class="name" id="rName"></div>
    <p class="read" id="rRead"></p>
    <p id="rBody"></p>
    <div class="bars" id="rBars"></div>
    <div class="fixcard">
      <h3 id="rFixHead"></h3>
      <p id="rCost"></p>
      <p id="rFirst" class="first"></p>
    </div>
    <div class="cta-band" style="margin-top:30px">
      <h2 style="font-size:26px;margin:0 0 8px">This is what Grimoire is for</h2>
      <p id="rGrimoire"></p>
      <div id="rCta">${WAITLIST && ctaBlock ? ctaBlock('quiz-result') : `<a class="btn" id="rApp" data-app="quiz-result" href="https://grimoire-circle.vercel.app/">Begin my Grimoire</a>
      <p class="btn-note">Free during early access. No card.</p>`}</div>
    </div>
    <div class="share-row">
      <button class="btn ghost" type="button" id="rShare">Send this test to a witch you know</button>
      <button class="q-back" type="button" id="rAgain">Take it again</button>
    </div>
  </div>
</main>`,
    scripts: `<script>
(function(){
  var AREAS=${JSON.stringify(AREAS)}, GRADES=${JSON.stringify(GRADES)}, FIX=${JSON.stringify(FIX)}, N=${N}, answers={}, started=false, joined=false;
  var steps=[].slice.call(document.querySelectorAll('.q-step')), bar=document.getElementById('qBar');
  function show(key){steps.forEach(function(s){s.classList.toggle('on',s.dataset.step===String(key))});
    var n=key==='email'?N:key==='result'?N:+key; bar.style.width=(key==='result'?100:Math.round(n/(N+1)*100))+'%'; window.scrollTo(0,0);}
  function tally(){var t={K:0,R:0,P:0};Object.keys(answers).forEach(function(k){t[answers[k].a]+=answers[k].s});return t;}
  function pct(v){return Math.round(v/12*100)}
  function grade(score){for(var i=0;i<GRADES.length;i++)if(score>=GRADES[i].min)return GRADES[i];return GRADES[GRADES.length-1];}
  function result(t){
    var score=Math.round((t.K+t.R+t.P)/36*100), g=grade(score), weak='K';
    ['K','R','P'].forEach(function(k){if(t[k]<t[weak])weak=k});
    document.getElementById('rName').textContent=g.name; document.getElementById('rRead').textContent=g.line;
    document.getElementById('rBody').textContent=g.body;
    document.getElementById('rBars').innerHTML=['K','R','P'].map(function(k){return '<div class="bar'+(k===weak?' weak':'')+'"><div class="bar-top"><b>'+AREAS[k].full+'</b><span>'+pct(t[k])+'</span></div><div class="bar-track"><i style="width:'+Math.max(4,pct(t[k]))+'%"></i></div></div>'}).join('');
    var f=FIX[weak];
    document.getElementById('rFixHead').textContent=score>=85?'Where to go deeper: '+AREAS[weak].name.toLowerCase():f.head;
    document.getElementById('rCost').textContent=f.cost; document.getElementById('rFirst').textContent=f.first;
    document.getElementById('rGrimoire').textContent=f.grimoire;
    var ra=document.getElementById('rApp'); if(ra)ra.href=GRIMOIRE.appLink({via:'quiz-result',profile:g.code});
    if(joined){var wf=document.querySelector('#rCta form[data-wait]'); if(wf)GRIMOIRE.waitDone(wf);}
    try{history.replaceState(null,'','?r='+t.K+'-'+t.R+'-'+t.P)}catch(e){}
    show('result');
    var arc=document.getElementById('rArc'), C=2*Math.PI*52, num=document.getElementById('rScore');
    arc.style.strokeDasharray=C; arc.style.strokeDashoffset=C;
    requestAnimationFrame(function(){requestAnimationFrame(function(){arc.style.strokeDashoffset=C*(1-score/100)})});
    var n=0, step=Math.max(1,Math.round(score/40)), iv=setInterval(function(){n=Math.min(score,n+step);num.textContent=n;if(n>=score)clearInterval(iv)},25);
  }
  function code(){var t=tally();return grade(Math.round((t.K+t.R+t.P)/36*100)).code}
  document.getElementById('qStart').addEventListener('click',function(){started=true;GRIMOIRE.track('quiz_start');show(1)});
  document.querySelectorAll('.q-opt').forEach(function(b){b.addEventListener('click',function(){
    var step=+b.closest('.q-step').dataset.step;
    answers[b.dataset.q]={a:b.dataset.a,s:+b.dataset.s,t:b.textContent};
    if(step<N)show(step+1); else {var t=tally();GRIMOIRE.track('quiz_complete',{profile:code(),score:Math.round((t.K+t.R+t.P)/36*100),k:t.K,r:t.R,p:t.P});show('email');}
  })});
  document.querySelectorAll('.q-step .q-back').forEach(function(b){if(b.id)return;b.addEventListener('click',function(){
    var step=+b.closest('.q-step').dataset.step; show(step-1);})});
  function flat(){var o={};Object.keys(answers).forEach(function(k){o[k]=answers[k].t});var t=tally();o._score=Math.round((t.K+t.R+t.P)/36*100);o._keep=t.K;o._rhythm=t.R;o._proof=t.P;return o;}
  document.getElementById('qForm').addEventListener('submit',function(e){e.preventDefault();
    var em=document.getElementById('qEmail').value.trim(), err=document.getElementById('qErr'), c=code();
    if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$/.test(em)){err.textContent='That email does not look right. Check it, or skip below.';return;}
    err.textContent=''; var btn=this.querySelector('button'); btn.disabled=true; btn.textContent='One moment';
    GRIMOIRE.lead(em,c,flat()).then(function(){joined=true;try{localStorage.setItem('g_joined','1')}catch(e){}GRIMOIRE.track('lead',{profile:c,via:'quiz'});result(tally());});
  });
  document.getElementById('qSkip').addEventListener('click',function(){result(tally())});
  document.getElementById('rAgain').addEventListener('click',function(){answers={};try{history.replaceState(null,'','/quiz/')}catch(e){}show(1)});
  document.getElementById('rShare').addEventListener('click',function(){
    var url=location.origin+'/quiz/?utm_source=share&utm_medium=quiz', b=this;
    GRIMOIRE.track('invite_share',{via:'quiz'});
    if(navigator.share){navigator.share({title:'The Practice Strength Test',text:'How strong is your practice, really? Two minutes. I thought of you.',url:url}).catch(function(){});}
    else if(navigator.clipboard){navigator.clipboard.writeText(url).then(function(){b.textContent='Link copied'});}
  });
  var r=(new URLSearchParams(location.search).get('r')||'').split('-').map(Number);
  if(r.length===3&&r.every(function(x){return x>=0&&x<=12}))result({K:r[0],R:r[1],P:r[2]});
})();
</script>`,
  };
}
