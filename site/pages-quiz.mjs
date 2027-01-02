// "Read my practice": seven questions, four profiles, email (optional), result.
// Answers score toward S (Scattered Keeper), M (Moon Chaser), U (Unwitnessed), Q (Quiet Devotee).

const QUESTIONS = [
  { id: 'lives', q: 'Where does your practice live right now?', o: [
    ['Notebooks, a notes app and a camera roll of screenshots', 'S'],
    ['Mostly in my head', 'U'],
    ['It changes every few months', 'M'],
    ['One journal that I keep up', 'Q']] },
  { id: 'newmoon', q: 'The new moon arrives. What usually happens?', o: [
    ['I notice two days later', 'M'],
    ['I do something, but I never write it down', 'U'],
    ['I work it, then lose track of the notes', 'S'],
    ['I am ready. It is my steadiest habit', 'Q']] },
  { id: 'signs', q: 'A sign shows up. What do you do with it?', o: [
    ['Feel it, then forget it by the weekend', 'U'],
    ['Screenshot it or scribble it somewhere', 'S'],
    ['Mean to log it when I next sit down, which is rare lately', 'M'],
    ['Record it the same day', 'Q']] },
  { id: 'rhythm', q: 'How often do you sit down to practice?', o: [
    ['In bursts, when life allows', 'M'],
    ['Often, but differently every time', 'S'],
    ['In small moments all day, nothing formal', 'U'],
    ['Most weeks, quietly', 'Q']] },
  { id: 'want', q: 'What do you most want from your practice this year?', o: [
    ['Consistency', 'M'],
    ['Proof that it works', 'U'],
    ['Order. Everything in one place', 'S'],
    ['Depth and better timing', 'Q']] },
  { id: 'years', q: 'How long have you practiced?', o: [
    ['I am just beginning', ''], ['One to two years', ''], ['Three to five years', ''], ['More than five years', '']] },
  { id: 'path', q: 'Which path feels closest to yours?', o: [
    ['Eclectic, my own way', ''], ['Wicca or pagan', ''], ['Hoodoo or rootwork', ''], ['Folk or ancestral', ''], ['Still finding it', '']] },
];

const PROFILES = {
  S: { name: 'The Scattered Keeper',
    read: 'Your work is real. It is also living in five places at once.',
    body: 'You do more than you give yourself credit for. The trouble is not effort. It is that last season\'s lessons are in a notebook you cannot find, so every working starts from zero instead of building on the last one.',
    strong: 'You actually do the work, and you keep records by instinct.',
    leak: 'Nothing compounds, because nothing is in one place to be read back.',
    begin: 'Choose the one working that matters most this cycle and write it in a single place: what you asked, what you used, the date and the moon. One complete record is worth ten scattered ones.' },
  M: { name: 'The Moon Chaser',
    read: 'You mean to work every moon. Life keeps getting there first.',
    body: 'Your practice has heart and no rhythm. You come back to it in bursts, feel the power of it, then lose the thread. The moons pass and you notice them in the rear view.',
    strong: 'When you do sit down, you are fully in it.',
    leak: 'No rhythm, so the work never gets a full cycle to land.',
    begin: 'Keep only two nights this cycle: the new moon to ask and the full moon to read back. Put both in your calendar tonight. Two kept nights will do more than ten intended ones.' },
  U: { name: 'The Unwitnessed',
    read: 'The signs are coming. You are the only one who never sees them add up.',
    body: 'Your practice is woven through your days and it answers you more often than you know. Because nothing is written down, each sign fades by the weekend, and you are left wondering whether any of it is working.',
    strong: 'You are sensitive and the work responds to you.',
    leak: 'No record, so your own proof stays invisible to you.',
    begin: 'For one cycle, log every sign the moment it arrives, however small, next to the ask it answers. At the full moon, read the list back. That is the night your doubt gets quieter.' },
  Q: { name: 'The Quiet Devotee',
    read: 'You are steady, private and further along than you say.',
    body: 'You already have what most witches are trying to build: a practice you return to. What you are ready for now is depth. Sharper timing, cleaner records, and a way to see a whole year of your own work at once.',
    strong: 'Consistency. Your practice is a habit, not a mood.',
    leak: 'You may be repeating what works without seeing why it works.',
    begin: 'Add timing to what you already do. Choose the planetary day that matches your ask this cycle, work it then, and note the day beside the result. After a few moons you will see your own pattern.' },
};

export function quizPage(WAITLIST = false, ctaBlock = null) {
  const steps = QUESTIONS.map((q, i) => `
  <div class="q-step" data-step="${i + 1}">
    <p class="eyebrow">Question ${i + 1} of ${QUESTIONS.length}</p>
    <h2>${q.q}</h2>
    ${q.o.map((o, j) => `<button class="q-opt" type="button" data-q="${q.id}" data-v="${j}" data-p="${o[1]}">${o[0]}</button>`).join('\n    ')}
    ${i > 0 ? '<button class="q-back" type="button">Back</button>' : ''}
  </div>`).join('');

  return {
    path: '/quiz/', tool: false,
    title: 'Read my practice: a 2 minute quiz for solitary witches',
    desc: 'Seven questions. Find out where your witchcraft practice is strong, where it is leaking power, and which working to begin with this cycle.',
    body: `
<main class="q-wrap">
  <div class="q-bar"><i id="qBar"></i></div>

  <div class="q-step on" data-step="0">
    <p class="eyebrow">Read my practice</p>
    <h1>Where is your practice strong, and where is it leaking power?</h1>
    <p style="font-family:var(--serif);font-style:italic;font-size:19px;margin-bottom:26px">Seven questions, answered honestly. You will get a reading of your practice and the one working to begin with this cycle.</p>
    <button class="btn" type="button" id="qStart">Begin the reading</button>
    <p class="btn-note">Takes 2 minutes. Free.</p>
  </div>
  ${steps}
  <div class="q-step" data-step="email">
    <p class="eyebrow">Your reading is ready</p>
    <h2>${WAITLIST ? 'Join the waitlist and see your reading' : 'Want a note before each new moon?'}</h2>
    <p style="margin-bottom:18px">${WAITLIST ? 'Grimoire opens soon. Leave your email and you will get one message the moment the doors open. Your reading is on the next page either way.' : 'Leave your email and Grimoire will send you a short note when the moon is about to turn, so your ask is written before she goes dark. Your reading is on the next page either way.'}</p>
    <form id="qForm" novalidate>
      <input class="field" type="email" id="qEmail" placeholder="you@example.com" autocomplete="email" inputmode="email" aria-label="Email address">
      <div class="err" id="qErr" role="alert"></div>
      <button class="btn" type="submit">${WAITLIST ? 'Join and show my reading' : 'Show my reading'}</button>
    </form>
    <button class="q-back" type="button" id="qSkip">Skip, just show my reading</button>
    <p class="fine">${WAITLIST ? 'One email when Grimoire opens.' : 'Moon notes only, from Grimoire.'} No sharing, and you can unsubscribe any time. <a href="https://grimoire-circle.vercel.app/privacy-policy" style="color:var(--muted)">Privacy</a></p>
  </div>

  <div class="q-step result" data-step="result">
    <p class="eyebrow">Your practice reading</p>
    <div class="name" id="rName"></div>
    <p class="read" id="rRead"></p>
    <p id="rBody"></p>
    <h3>Where you are strong</h3><p id="rStrong"></p>
    <h3>Where the power leaks</h3><p id="rLeak"></p>
    <h3>Begin with this, this cycle</h3><p id="rBegin"></p>
    <div class="cta-band" style="margin-top:34px">
      <h2 style="font-size:26px;margin:0 0 8px">Do it where you will find it again</h2>
      <p>Grimoire holds the ask, the working and the signs together, and keeps the moon for you.</p>
      <div id="rCta">${WAITLIST && ctaBlock ? ctaBlock('quiz-result') : `<a class="btn" id="rApp" data-app="quiz-result" href="https://grimoire-circle.vercel.app/">Begin my Grimoire</a>
      <p class="btn-note">Free during early access. No card.</p>`}</div>
    </div>
    <div class="share-row">
      <button class="btn ghost" type="button" id="rShare">Send this quiz to a witch you know</button>
      <button class="q-back" type="button" id="rAgain">Take it again</button>
    </div>
  </div>
</main>`,
    scripts: `<script>
(function(){
  var P=${JSON.stringify(PROFILES)}, N=${QUESTIONS.length}, answers={}, score={S:0,M:0,U:0,Q:0}, hist=[], started=false, joined=false;
  var steps=[].slice.call(document.querySelectorAll('.q-step')), bar=document.getElementById('qBar');
  function show(key){steps.forEach(function(s){s.classList.toggle('on',s.dataset.step===String(key))});
    var n=key==='email'?N:key==='result'?N:+key; bar.style.width=(key==='result'?100:Math.round(n/(N+1)*100))+'%'; window.scrollTo(0,0);}
  function winner(){var best='S',o=['Q','S','M','U'];o.forEach(function(k){if(score[k]>score[best])best=k});return best;}
  function result(code){var p=P[code]||P.S;
    document.getElementById('rName').textContent=p.name; document.getElementById('rRead').textContent=p.read;
    document.getElementById('rBody').textContent=p.body; document.getElementById('rStrong').textContent=p.strong;
    document.getElementById('rLeak').textContent=p.leak; document.getElementById('rBegin').textContent=p.begin;
    var ra=document.getElementById('rApp'); if(ra)ra.href=GRIMOIRE.appLink({via:'quiz-result',profile:code});
    if(joined){var wf=document.querySelector('#rCta form[data-wait]'); if(wf)GRIMOIRE.waitDone(wf);}
    try{history.replaceState(null,'','?r='+code)}catch(e){}
    show('result');}
  document.getElementById('qStart').addEventListener('click',function(){started=true;GRIMOIRE.track('quiz_start');show(1)});
  document.querySelectorAll('.q-opt').forEach(function(b){b.addEventListener('click',function(){
    var step=+b.closest('.q-step').dataset.step, prev=answers[b.dataset.q];
    if(prev&&prev.p)score[prev.p]--;
    answers[b.dataset.q]={v:+b.dataset.v,p:b.dataset.p,t:b.textContent}; if(b.dataset.p)score[b.dataset.p]++;
    hist.push(step);
    if(step<N)show(step+1); else {GRIMOIRE.track('quiz_complete',{profile:winner()});show('email');}
  })});
  document.querySelectorAll('.q-step .q-back').forEach(function(b){if(b.id)return;b.addEventListener('click',function(){
    var step=+b.closest('.q-step').dataset.step; show(step-1);})});
  function flat(){var o={};Object.keys(answers).forEach(function(k){o[k]=answers[k].t});return o;}
  document.getElementById('qForm').addEventListener('submit',function(e){e.preventDefault();
    var em=document.getElementById('qEmail').value.trim(), err=document.getElementById('qErr'), code=winner();
    if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$/.test(em)){err.textContent='That email does not look right. Check it, or skip below.';return;}
    err.textContent=''; var btn=this.querySelector('button'); btn.disabled=true; btn.textContent='One moment';
    GRIMOIRE.lead(em,code,flat()).then(function(){joined=true;try{localStorage.setItem('g_joined','1')}catch(e){}GRIMOIRE.track('lead',{profile:code,via:'quiz'});result(code);});
  });
  document.getElementById('qSkip').addEventListener('click',function(){result(winner())});
  document.getElementById('rAgain').addEventListener('click',function(){answers={};score={S:0,M:0,U:0,Q:0};try{history.replaceState(null,'','/quiz/')}catch(e){}show(1)});
  document.getElementById('rShare').addEventListener('click',function(){
    var url=location.origin+'/quiz/?utm_source=share&utm_medium=quiz', b=this;
    GRIMOIRE.track('invite_share',{via:'quiz'});
    if(navigator.share){navigator.share({title:'Read my practice',text:'A 2 minute reading of your practice. I thought of you.',url:url}).catch(function(){});}
    else if(navigator.clipboard){navigator.clipboard.writeText(url).then(function(){b.textContent='Link copied'});}
  });
  var r=new URLSearchParams(location.search).get('r'); if(r&&P[r])result(r);
})();
</script>`,
  };
}
