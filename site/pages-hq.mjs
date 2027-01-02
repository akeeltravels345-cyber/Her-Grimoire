// /hq/: the growth scoreboard. Reads aggregate counts only (no emails, no
// personal data) through the growth_summary RPC, unlocked with a passcode.

// Cumulative signup milestones toward 25,000 by the end of June 2027.
export const MILESTONES = [
  ['2027-01-31', 400], ['2027-02-28', 1500], ['2027-03-31', 4000],
  ['2027-04-30', 9000], ['2027-05-31', 16000], ['2027-06-30', 25000],
];

export function hqPage(WAITLIST = false) {
  return {
    path: '/hq/', noindex: true, top: false,
    title: 'Grimoire HQ: growth scoreboard',
    desc: 'Private scoreboard.',
    body: `
<main class="hq">
  <p class="eyebrow">Grimoire HQ</p>
  <h1>The road to 25,000</h1>
  <div id="gate" class="card" style="max-width:380px;margin-top:20px">
    <p style="margin-bottom:12px;font-size:14px">Enter the scoreboard passcode.</p>
    <form id="gateForm"><input class="field" type="password" id="key" autocomplete="current-password" aria-label="Passcode">
    <div class="err" id="gateErr"></div><button class="btn small" type="submit">Open</button></form>
  </div>
  <div id="board" style="display:none"></div>
</main>`,
    scripts: `<script>
(function(){
  var MS=${JSON.stringify(MILESTONES)}, START=Date.UTC(2027,0,1), GOAL=25000, WL=${WAITLIST};
  function n(x){return (x||0).toLocaleString()}
  function pct(a,b){return b?Math.round(a/b*1000)/10+'%':'n/a'}
  function expected(now){var prevT=START,prevV=0;for(var i=0;i<MS.length;i++){var t=Date.parse(MS[i][0]+'T23:59:59Z');
    if(now<=t)return Math.round(prevV+(MS[i][1]-prevV)*(now-prevT)/(t-prevT));prevT=t;prevV=MS[i][1];}return GOAL;}
  function load(key){
    return fetch(GRIMOIRE.SB_URL+'/rest/v1/rpc/growth_summary',{method:'POST',headers:{apikey:GRIMOIRE.SB_KEY,Authorization:'Bearer '+GRIMOIRE.SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_key:key})})
      .then(function(r){return r.ok?r.json():null});
  }
  function render(d){
    var t=d.totals, now=Date.now(), exp=expected(now), su=WL?(t.leads+t.signups):t.signups, ahead=su>=exp;
    var week=WL?((d.last7.leads||0)+d.last7.signups):d.last7.signups, need=Math.max(0,GOAL-su), daysLeft=Math.max(1,Math.ceil((Date.parse('2027-06-30T23:59:59Z')-now)/86400000));
    var h='<div class="kpis">'+
      '<div class="kpi"><span>'+(WL?'On the waitlist':'Signups')+'</span><b>'+n(su)+'</b><small>of '+n(GOAL)+'</small></div>'+
      '<div class="kpi"><span>Should be at</span><b>'+n(exp)+'</b><small><span class="pill '+(ahead?'ok':'behind')+'">'+(ahead?'on pace':n(exp-su)+' behind')+'</span></small></div>'+
      '<div class="kpi"><span>Last 7 days</span><b>'+n(week)+'</b><small>need '+n(Math.ceil(need/daysLeft*7))+' a week from here</small></div>'+
      (WL?'<div class="kpi"><span>Came by invite</span><b>'+n(d.referred)+'</b><small>joined from a shared link</small></div></div>':'<div class="kpi"><span>Moon notes list</span><b>'+n(t.leads)+'</b><small>quiz emails</small></div></div>')+
      '<div class="track"><i style="width:'+Math.min(100,su/GOAL*100)+'%"></i><u style="left:'+Math.min(100,exp/GOAL*100)+'%"></u></div>'+
      '<p class="fine">Gold is where you are. The line is where the plan says you should be today.</p>';
    h+='<h2>The funnel, last 30 days</h2><div class="scroll"><table><thead><tr><th>Step</th><th>Count</th><th>Of previous</th></tr></thead><tbody>';
    var f=d.last30, rows=WL?[['Site visitors',f.visitors],['Joined the waitlist',f.leads]]:[['Site visitors',f.visitors],['Clicked through to the app',f.app_clicks],['Signed up (finished onboarding)',f.signups],['Secured with an email',f.secured]];
    rows.forEach(function(r,i){h+='<tr><td><b>'+r[0]+'</b></td><td>'+n(r[1])+'</td><td>'+(i?pct(r[1],rows[i-1][1]):'')+'</td></tr>'});
    h+='<tr><td><b>Quiz started</b></td><td>'+n(f.quiz_starts)+'</td><td></td></tr><tr><td><b>Quiz finished</b></td><td>'+n(f.quiz_completes)+'</td><td>'+pct(f.quiz_completes,f.quiz_starts)+'</td></tr><tr><td><b>Left an email</b></td><td>'+n(f.leads)+'</td><td>'+pct(f.leads,f.quiz_completes)+'</td></tr></tbody></table></div>';
    h+='<h2>Where they come from</h2><div class="scroll"><table><thead><tr><th>Source</th><th>Visitors</th><th>'+(WL?'Joined':'Signups')+'</th><th>Rate</th></tr></thead><tbody>';
    (d.by_source||[]).forEach(function(s){h+='<tr><td><b>'+(s.source||'unknown')+'</b></td><td>'+n(s.visitors)+'</td><td>'+n(WL?s.leads:s.signups)+'</td><td>'+pct(WL?s.leads:s.signups,s.visitors)+'</td></tr>'});
    h+='</tbody></table></div><h2>Best pages</h2><div class="scroll"><table><thead><tr><th>Page</th><th>Visitors</th><th>App clicks</th></tr></thead><tbody>';
    (d.by_path||[]).forEach(function(s){h+='<tr><td><b>'+s.path+'</b></td><td>'+n(s.visitors)+'</td><td>'+n(s.app_clicks)+'</td></tr>'});
    h+='</tbody></table></div><h2>By day</h2><div class="scroll"><table><thead><tr><th>Day</th><th>Visitors</th><th>App signups</th><th>Emails</th></tr></thead><tbody>';
    (d.by_day||[]).forEach(function(s){h+='<tr><td>'+s.day+'</td><td>'+n(s.visitors)+'</td><td>'+n(s.signups)+'</td><td>'+n(s.leads)+'</td></tr>'});
    h+='</tbody></table></div><h2>Milestones</h2><div class="scroll"><table><thead><tr><th>By</th><th>Signups</th><th></th></tr></thead><tbody>';
    MS.forEach(function(m){h+='<tr><td>'+m[0]+'</td><td>'+n(m[1])+'</td><td>'+(su>=m[1]?'<span class="pill ok">reached</span>':'')+'</td></tr>'});
    h+='</tbody></table></div><p class="fine">Accounts in the database: '+n(t.accounts)+' total, '+n(t.accounts_secured)+' with an email. '+(WL?'The site is in waitlist mode: the headline number is waitlist emails plus anyone who signed up in the app.':'Signups counted here are people who finished onboarding since tracking went live.')+'</p>';
    var b=document.getElementById('board'); b.innerHTML=h; b.style.display='block'; document.getElementById('gate').style.display='none';
  }
  function open(key,quiet){load(key).then(function(d){if(d&&d.totals){try{localStorage.setItem('g_hq',key)}catch(e){}render(d)}else if(!quiet){document.getElementById('gateErr').textContent='That passcode did not open the board.'}})}
  document.getElementById('gateForm').addEventListener('submit',function(e){e.preventDefault();open(document.getElementById('key').value.trim())});
  var saved=null;try{saved=localStorage.getItem('g_hq')}catch(e){} if(saved)open(saved,true);
})();
</script>`,
  };
}
