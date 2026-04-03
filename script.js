// ══════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════
const USERS_KEY = 'pj_users';
const SESSION_KEY = 'pj_session';

let currentUser = null;
let editingJobId = null;
let deletingJobId = null;
let jobFilter = 'all';
let searchQuery = '';

let jobs = [
  {id:1,name:'Database Backup',url:'https://api.myapp.com/cron/backup',method:'POST',cron:'0 2 * * *',tz:'UTC',status:'ok',enabled:true,timeout:60,lastRun:'2 min ago',nextRun:'in 23h 58m',avgDuration:'4.2s',successRate:100,execHistory:[1,1,1,1,1,1,1,1,1,1,1,1,1,1]},
  {id:2,name:'Email Digest Send',url:'https://api.myapp.com/cron/email-digest',method:'GET',cron:'0 8 * * 1',tz:'Asia/Kolkata',status:'ok',enabled:true,timeout:30,lastRun:'3 days ago',nextRun:'in 4d 14h',avgDuration:'1.8s',successRate:98,execHistory:[1,1,1,0,1,1,1,1,1,1]},
  {id:3,name:'Cache Warm-up',url:'https://api.myapp.com/cache/warm',method:'GET',cron:'*/15 * * * *',tz:'UTC',status:'fail',enabled:true,timeout:10,lastRun:'8 min ago',nextRun:'in 7 min',avgDuration:'0.9s',successRate:72,execHistory:[1,1,0,1,0,1,0,0,1,1,0,1]},
  {id:4,name:'Report Generator',url:'https://reports.myapp.com/generate',method:'POST',cron:'0 0 * * *',tz:'America/New_York',status:'warn',enabled:true,timeout:120,lastRun:'1 hour ago',nextRun:'in 22h 58m',avgDuration:'38s',successRate:91,execHistory:[1,1,1,0,1,1,1,0,1,1]},
  {id:5,name:'Health Check Ping',url:'https://status.myapp.com/ping',method:'GET',cron:'*/5 * * * *',tz:'UTC',status:'paused',enabled:false,timeout:5,lastRun:'2 days ago',nextRun:'—',avgDuration:'0.2s',successRate:99,execHistory:[1,1,1,1,1,1,1,1,1,1,1,1]},
];

let execHistory = [
  {id:1,jobId:1,jobName:'Database Backup',time:'2025-04-02 02:00:12',duration:'4.1s',status:200,ok:true,response:'{"success":true,"records":1204}'},
  {id:2,jobId:3,jobName:'Cache Warm-up',time:'2025-04-02 01:45:03',duration:'12.3s',status:504,ok:false,response:'Gateway Timeout'},
  {id:3,jobId:4,jobName:'Report Generator',time:'2025-04-02 00:00:44',duration:'38.2s',status:200,ok:true,response:'{"report":"generated","rows":8820}'},
  {id:4,jobId:3,jobName:'Cache Warm-up',time:'2025-04-01 23:30:01',duration:'0.8s',status:200,ok:true,response:'OK'},
  {id:5,jobId:2,jobName:'Email Digest Send',time:'2025-03-30 08:00:05',duration:'1.9s',status:200,ok:true,response:'{"sent":142}'},
  {id:6,jobId:3,jobName:'Cache Warm-up',time:'2025-04-01 23:15:01',duration:'11.1s',status:503,ok:false,response:'Service Unavailable'},
  {id:7,jobId:1,jobName:'Database Backup',time:'2025-04-01 02:00:08',duration:'4.4s',status:200,ok:true,response:'{"success":true,"records":1198}'},
  {id:8,jobId:4,jobName:'Report Generator',time:'2025-04-01 00:00:51',duration:'41.0s',status:200,ok:true,response:'{"report":"generated","rows":8741}'},
];

let notifChannels = [
  {id:1,type:'email',name:'Admin Email',target:'admin@myapp.com',enabled:true},
  {id:2,type:'slack',name:'Dev Slack',target:'https://hooks.slack.com/...',enabled:true},
];

// ══════════════════════════════════════════════════
// USER STORAGE
// ══════════════════════════════════════════════════
function getUsers(){ try{ return JSON.parse(localStorage.getItem(USERS_KEY)||'[]') }catch(e){return []} }
function saveUsers(u){ localStorage.setItem(USERS_KEY,JSON.stringify(u)) }
function getSession(){ try{ return JSON.parse(localStorage.getItem(SESSION_KEY)||'null') }catch(e){return null} }
function saveSession(u){ localStorage.setItem(SESSION_KEY,JSON.stringify(u)) }
function clearSession(){ localStorage.removeItem(SESSION_KEY) }

// ══════════════════════════════════════════════════
// AUTH UI HELPERS
// ══════════════════════════════════════════════════
const authCards = ['login','register','forgot','reset-sent','reg-success'];
function showAuth(name){
  authCards.forEach(c=>{ const el=document.getElementById('card-'+c); if(el) el.style.display='none'; });
  const target = document.getElementById('card-'+name);
  if(target){ target.style.display='block'; target.style.animation='none'; target.offsetHeight; target.style.animation='fadeUp .4s ease both'; }
  clearErrors();
}

function clearErrors(){
  document.querySelectorAll('.f-err').forEach(e=>e.classList.remove('show'));
  document.querySelectorAll('.f-inp').forEach(e=>e.classList.remove('err'));
}

function showErr(id, msg){
  const errEl = document.getElementById(id+'-err');
  const inpEl = document.getElementById(id);
  if(errEl){ if(msg) errEl.textContent=msg; errEl.classList.add('show'); }
  if(inpEl) inpEl.classList.add('err');
}

function togglePwd(id, btn){
  const inp = document.getElementById(id);
  if(!inp) return;
  inp.type = inp.type==='password'?'text':'password';
  btn.textContent = inp.type==='password'?'👁':'🙈';
}

function checkStrength(val){
  const fill = document.getElementById('s-fill');
  const label = document.getElementById('s-label');
  let score=0;
  if(val.length>=8) score++;
  if(/[A-Z]/.test(val)) score++;
  if(/[0-9]/.test(val)) score++;
  if(/[^A-Za-z0-9]/.test(val)) score++;
  const configs=[
    {w:'0%',c:'var(--text3)',l:''},
    {w:'25%',c:'var(--error)',l:'Weak'},
    {w:'50%',c:'var(--warn)',l:'Fair'},
    {w:'75%',c:'var(--accent2)',l:'Good'},
    {w:'100%',c:'var(--success)',l:'Strong ✓'},
  ];
  const cfg = configs[score]||configs[0];
  fill.style.width=cfg.w; fill.style.background=cfg.c;
  label.textContent=cfg.l; label.style.color=cfg.c;
}

function setLoading(btnId, state){
  const btn = document.getElementById(btnId);
  if(btn) btn.classList.toggle('loading',state);
}

// ══════════════════════════════════════════════════
// AUTH ACTIONS
// ══════════════════════════════════════════════════
function oauthLogin(provider){
  setLoading('btn-login', false);
  // Simulate OAuth
  const mockUser = {
    id: Date.now(),
    firstName: provider==='Google'?'Google':'GitHub',
    lastName: 'User',
    email: provider.toLowerCase()+'@demo.com',
    password: '',
    plan: 'Pro',
    createdAt: new Date().toISOString()
  };
  const users = getUsers();
  const existing = users.find(u=>u.email===mockUser.email);
  if(!existing){ users.push(mockUser); saveUsers(users); }
  currentUser = existing || mockUser;
  saveSession(currentUser);
  toast(`✅ Signed in with ${provider}`, 'success');
  enterApp();
}

function doLogin(){
  clearErrors();
  const email = document.getElementById('l-email').value.trim();
  const pass = document.getElementById('l-pass').value;
  let valid = true;
  if(!email || !email.includes('@')){ showErr('l-email','Please enter a valid email'); valid=false; }
  if(!pass){ showErr('l-pass','Password is required'); valid=false; }
  if(!valid) return;
  setLoading('btn-login', true);
  setTimeout(()=>{
    const users = getUsers();
    const user = users.find(u=>u.email===email && u.password===pass);
    if(!user){
      setLoading('btn-login',false);
      showErr('l-pass','Invalid email or password');
      document.getElementById('l-email').classList.add('err');
      return;
    }
    currentUser = user;
    saveSession(user);
    setLoading('btn-login',false);
    toast('✅ Welcome back, '+user.firstName+'!','success');
    enterApp();
  },1200);
}

function doRegister(){
  clearErrors();
  const fname = document.getElementById('r-fname').value.trim();
  const email = document.getElementById('r-email').value.trim();
  const pass = document.getElementById('r-pass').value;
  const pass2 = document.getElementById('r-pass2').value;
  const agreed = document.getElementById('r-agree').checked;
  let valid = true;
  if(!fname){ showErr('r-fname','First name is required'); valid=false; }
  if(!email || !email.includes('@')){ showErr('r-email','Please enter a valid email'); valid=false; }
  if(pass.length < 8){ showErr('r-pass','Password must be at least 8 characters'); valid=false; }
  if(pass !== pass2){ showErr('r-pass2','Passwords do not match'); valid=false; }
  if(!agreed){ showErr('r-agree','You must agree to continue'); valid=false; }
  if(!valid) return;

  const users = getUsers();
  if(users.find(u=>u.email===email)){
    showErr('r-email','An account with this email already exists'); return;
  }
  setLoading('btn-register',true);
  setTimeout(()=>{
    const lname = document.getElementById('r-lname').value.trim();
    const newUser = { id:Date.now(), firstName:fname, lastName:lname, email, password:pass, plan:'Free', createdAt:new Date().toISOString() };
    users.push(newUser); saveUsers(users);
    currentUser = newUser;
    saveSession(newUser);
    setLoading('btn-register',false);
    document.getElementById('reg-name-display').textContent = fname;
    showAuth('reg-success');
  },1400);
}

function doForgot(){
  clearErrors();
  const email = document.getElementById('f-email').value.trim();
  if(!email || !email.includes('@')){ showErr('f-email','Please enter a valid email'); return; }
  setLoading('btn-forgot',true);
  setTimeout(()=>{
    setLoading('btn-forgot',false);
    document.getElementById('reset-email-display').textContent = email;
    showAuth('reset-sent');
  },1200);
}

function enterApp(){
  // Seed demo user if needed
  if(!currentUser){
    const demoUser = { id:1, firstName:'Arjun', lastName:'Joshi', email:'demo@pulsejob.com', password:'demo1234', plan:'Pro', createdAt:'2025-01-01' };
    const users = getUsers();
    if(!users.find(u=>u.email===demoUser.email)){ users.push(demoUser); saveUsers(users); }
    currentUser = demoUser;
    saveSession(demoUser);
  }
  document.getElementById('auth-screen').style.display='none';
  document.getElementById('app').style.display='flex';
  document.getElementById('app').classList.add('visible');
  updateUserUI();
  initDashboard();
}

function doLogout(){
  clearSession(); currentUser = null;
  document.getElementById('app').style.display='none';
  document.getElementById('auth-screen').style.display='flex';
  document.getElementById('l-email').value='';
  document.getElementById('l-pass').value='';
  showAuth('login');
  toast('👋 Signed out successfully','info');
}

function updateUserUI(){
  if(!currentUser) return;
  const name = currentUser.firstName+' '+currentUser.lastName;
  const initials = (currentUser.firstName[0]||'')+(currentUser.lastName[0]||'').toUpperCase();
  document.getElementById('sb-name').textContent = name;
  document.getElementById('sb-avatar').textContent = initials || name.slice(0,2).toUpperCase();
}

// Check for existing session on load
window.addEventListener('load', ()=>{
  const session = getSession();
  if(session){ currentUser = session; enterApp(); }
  else{ showAuth('login'); }
});

// ══════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════
function showPage(name, el){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav').forEach(n=>n.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if(el) el.classList.add('active');
  const titles={dashboard:'Dashboard',jobs:'Cron Jobs',history:'Execution History',notifications:'Notifications',integrations:'Integrations',profile:'My Profile',settings:'Settings'};
  document.getElementById('page-title').textContent = titles[name]||name;
  closeUserMenu();

  if(name==='jobs') renderJobsTable('jobs-tbl', getFilteredJobs());
  if(name==='history') renderHistoryTable();
  if(name==='notifications') renderNotifications();
  if(name==='integrations') renderIntegrations();
  if(name==='profile') renderProfile();
  if(name==='settings') renderSettings();
}

// ══════════════════════════════════════════════════
// USER MENU
// ══════════════════════════════════════════════════
function toggleUserMenu(e){
  e.stopPropagation();
  document.getElementById('user-menu').classList.toggle('open');
}
function closeUserMenu(){ document.getElementById('user-menu').classList.remove('open'); }
document.addEventListener('click', closeUserMenu);

function copyApiKey(){
  const key = 'pj_'+Math.random().toString(36).substr(2,24);
  navigator.clipboard.writeText(key).catch(()=>{});
  toast('🔑 API key copied to clipboard','info');
  closeUserMenu();
}

// ══════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════
function statusBadge(s){
  const m={ok:['b-ok','Healthy'],fail:['b-fail','Failed'],warn:['b-warn','Warning'],paused:['b-paused','Paused']};
  const [c,l]=m[s]||['b-paused','Unknown'];
  return `<span class="badge ${c}">${l}</span>`;
}
function execBars(h){
  return `<div class="exec-bars">${h.map(v=>`<div class="exec-bar" style="height:${v?14:6}px;background:${v?'var(--success)':'var(--error)'}" title="${v?'Success':'Failed'}"></div>`).join('')}</div>`;
}
function hColor(r){ return r>=95?'var(--success)':r>=80?'var(--warn)':'var(--error)'; }
function getFilteredJobs(q=searchQuery){
  return jobs.filter(j=>{
    const ms = jobFilter==='all'||j.status===jobFilter;
    const mq = !q||j.name.toLowerCase().includes(q.toLowerCase())||j.url.toLowerCase().includes(q.toLowerCase());
    return ms&&mq;
  });
}

// ══════════════════════════════════════════════════
// RENDER
// ══════════════════════════════════════════════════
function renderJobsTable(containerId, data, compact=false){
  const el = document.getElementById(containerId);
  if(!el) return;
  if(!data.length){ el.innerHTML=`<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-title">No jobs found</div><div class="empty-desc">Create your first cron job to get started</div><button class="btn btn-primary" onclick="openJobModal()">+ New Job</button></div>`; return; }
  el.innerHTML=`<table class="tbl"><thead><tr>
    <th>Job</th><th>Schedule</th><th>Status</th>
    ${compact?'':'<th>Last Run</th><th>Next Run</th><th>Health</th><th>History</th>'}
    <th>Actions</th>
  </tr></thead><tbody>
  ${data.map(j=>`<tr>
    <td><div class="job-name">${j.name}</div><div class="job-url"><span class="method-tag">${j.method}</span> ${j.url}</div></td>
    <td><span class="cron-tag">${j.cron}</span><br/><span style="font-size:11px;color:var(--text3)">${j.tz}</span></td>
    <td>${statusBadge(j.status)}</td>
    ${compact?'':`<td>${j.lastRun}</td><td style="color:var(--text2)">${j.nextRun}</td>
    <td><div style="display:flex;align-items:center;gap:8px"><div class="health-bar"><div class="health-fill" style="width:${j.successRate}%;background:${hColor(j.successRate)}"></div></div><span style="font-size:12px;font-family:var(--mono);color:${hColor(j.successRate)}">${j.successRate}%</span></div></td>
    <td>${execBars(j.execHistory)}</td>`}
    <td><div style="display:flex;gap:4px">
      <button class="act-btn s" title="Run now" onclick="runJob(${j.id})">▶</button>
      ${j.enabled?`<button class="act-btn" title="Pause" onclick="toggleJob(${j.id})">⏸</button>`:`<button class="act-btn s" title="Enable" onclick="toggleJob(${j.id})" style="font-size:11px">▶▶</button>`}
      <button class="act-btn" title="Edit" onclick="editJob(${j.id})">✏️</button>
      <button class="act-btn d" title="Delete" onclick="promptDelete(${j.id})">🗑</button>
    </div></td>
  </tr>`).join('')}</tbody></table>`;
}

function renderHistoryTable(){
  const el = document.getElementById('hist-tbl');
  if(!el) return;
  el.innerHTML=`<table class="tbl"><thead><tr><th>Job</th><th>Time</th><th>Duration</th><th>Status</th><th>Response</th><th>Detail</th></tr></thead><tbody>
  ${execHistory.map(e=>`<tr>
    <td><div class="job-name">${e.jobName}</div></td>
    <td><span style="font-family:var(--mono);font-size:12px;color:var(--text2)">${e.time}</span></td>
    <td><span class="chip">${e.duration}</span></td>
    <td>${e.ok?`<span class="badge b-ok">HTTP ${e.status}</span>`:`<span class="badge b-fail">HTTP ${e.status}</span>`}</td>
    <td><span style="font-size:12px;font-family:var(--mono);color:var(--text2);max-width:160px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.response}</span></td>
    <td><button class="act-btn" onclick="showExecDetail(${e.id})">🔍</button></td>
  </tr>`).join('')}</tbody></table>`;
}

function renderNotifications(){
  const el = document.getElementById('notif-content');
  if(!el) return;
  const recentAlerts=[
    {icon:'🔴',color:'rgba(255,77,109,.12)',msg:'Cache Warm-up failed with HTTP 504',time:'8 min ago'},
    {icon:'🟡',color:'rgba(245,158,11,.12)',msg:'Report Generator took 38s (above threshold)',time:'1 hour ago'},
    {icon:'🟢',color:'rgba(0,229,160,.12)',msg:'Database Backup recovered successfully',time:'2 hours ago'},
  ];
  el.innerHTML=`
  <div class="sec-hdr"><div class="sec-title">Channels</div></div>
  ${notifChannels.map(c=>`<div class="nc">
    <div class="nc-icon" style="background:rgba(0,153,255,.1)">${c.type==='email'?'📧':c.type==='slack'?'💬':'🔗'}</div>
    <div style="flex:1"><div style="font-weight:700;font-size:14px">${c.name}</div><div style="font-size:12px;color:var(--text2);font-family:var(--mono)">${c.target}</div></div>
    <div class="toggle ${c.enabled?'on':''}" onclick="toggleNotif(${c.id},this)"></div>
    <button class="act-btn d" onclick="removeNotif(${c.id})">🗑</button>
  </div>`).join('')}
  ${notifChannels.length===0?`<div class="empty-state"><div class="empty-icon">🔕</div><div class="empty-title">No channels</div><div class="empty-desc">Add a notification channel to receive alerts</div><button class="btn btn-primary" onclick="openNotifModal()">+ Add Channel</button></div>`:''}
  <div style="margin-top:26px" class="sec-hdr"><div class="sec-title">Recent Alerts</div></div>
  <div class="chart-card"><div class="log-list">
  ${recentAlerts.map(a=>`<div class="log-item">
    <div style="width:32px;height:32px;border-radius:8px;background:${a.color};display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0">${a.icon}</div>
    <div class="log-body"><div class="log-title">${a.msg}</div></div>
    <div class="log-time">${a.time}</div>
  </div>`).join('')}
  </div></div>`;
}

function renderIntegrations(){
  const list=[
    {name:'Slack',icon:'💬',desc:'Post alerts to Slack channels',connected:true},
    {name:'Discord',icon:'🎮',desc:'Send notifications to Discord',connected:false},
    {name:'PagerDuty',icon:'🚨',desc:'Trigger incidents on failure',connected:false},
    {name:'Telegram',icon:'✈️',desc:'Send Telegram bot messages',connected:false},
    {name:'Datadog',icon:'📊',desc:'Push metrics to Datadog',connected:false},
    {name:'GitHub Actions',icon:'⚙️',desc:'Trigger workflows on failure',connected:false},
  ];
  document.getElementById('int-content').innerHTML=`<div class="int-grid">
  ${list.map(i=>`<div class="int-card">
    <div style="font-size:32px;margin-bottom:12px">${i.icon}</div>
    <div style="font-size:15px;font-weight:800;margin-bottom:4px">${i.name}</div>
    <div style="font-size:13px;color:var(--text2);margin-bottom:16px">${i.desc}</div>
    ${i.connected?`<span class="badge b-ok">Connected</span><button class="btn btn-ghost" style="font-size:12px;margin-left:8px" onclick="toast('Disconnected ${i.name}','info')">Disconnect</button>`:`<button class="btn btn-ghost" style="font-size:12px" onclick="connectIntegration('${i.name}')">Connect</button>`}
  </div>`).join('')}</div>`;
}

function connectIntegration(name){
  toast(`🔗 Connecting to ${name}…`,'info');
  setTimeout(()=>toast(`✅ ${name} connected`,'success'),1500);
}

function renderProfile(){
  if(!currentUser) return;
  const name = currentUser.firstName+' '+(currentUser.lastName||'');
  const initials = (currentUser.firstName[0]||'')+(currentUser.lastName?.[0]||'').toUpperCase();
  document.getElementById('profile-content').innerHTML=`
  <div class="profile-header">
    <div class="profile-avatar">${initials||name.slice(0,2).toUpperCase()}</div>
    <div>
      <div class="profile-name">${name}</div>
      <div class="profile-email">${currentUser.email}</div>
      <div class="plan-badge">⭐ ${currentUser.plan||'Free'} Plan</div>
    </div>
    <div style="margin-left:auto;display:flex;gap:10px">
      <button class="btn btn-ghost" onclick="openProfileModal()">✏️ Edit Profile</button>
      <button class="btn btn-ghost" onclick="openPwdModal()">🔑 Change Password</button>
    </div>
  </div>
  <div class="sg"><div class="sg-hdr">Account Details</div><div class="sg-body" style="padding:20px">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div><div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Full Name</div><div style="font-size:14px;font-weight:700">${name}</div></div>
      <div><div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Email</div><div style="font-size:14px;font-weight:700">${currentUser.email}</div></div>
      <div><div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Plan</div><div style="font-size:14px;font-weight:700">${currentUser.plan||'Free'}</div></div>
      <div><div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">Member Since</div><div style="font-size:14px;font-weight:700">${currentUser.createdAt?new Date(currentUser.createdAt).toLocaleDateString():'-'}</div></div>
    </div>
  </div></div>
  <div class="sg"><div class="sg-hdr">Usage Stats</div><div class="sg-body" style="padding:20px">
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
      ${[['Active Jobs',jobs.filter(j=>j.enabled).length+'/50'],['Executions This Month','1,248/10,000'],['API Calls Today','42/1,000']].map(([k,v])=>`<div style="background:var(--bg3);border:1px solid var(--border);border-radius:10px;padding:16px"><div style="font-size:11px;color:var(--text3);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">${k}</div><div style="font-size:20px;font-weight:800">${v}</div></div>`).join('')}
    </div>
  </div></div>`;
}

function renderSettings(){
  document.getElementById('settings-content').innerHTML=`
  <div class="sg"><div class="sg-hdr">Notifications</div><div class="sg-body">
    <div class="toggle-row"><div><div class="toggle-lbl">Email on Failure</div><div class="toggle-desc">Send email when any job fails</div></div><div class="toggle on" onclick="this.classList.toggle('on')"></div></div>
    <div class="toggle-row"><div><div class="toggle-lbl">Email on Recovery</div><div class="toggle-desc">Send email when job recovers</div></div><div class="toggle" onclick="this.classList.toggle('on')"></div></div>
    <div class="toggle-row"><div><div class="toggle-lbl">Weekly Digest</div><div class="toggle-desc">Weekly summary of execution stats</div></div><div class="toggle" onclick="this.classList.toggle('on')"></div></div>
    <div class="toggle-row"><div><div class="toggle-lbl">Slack Alerts</div><div class="toggle-desc">Push alerts to connected Slack channel</div></div><div class="toggle on" onclick="this.classList.toggle('on')"></div></div>
  </div></div>
  <div class="sg"><div class="sg-hdr">Execution Defaults</div><div class="sg-body" style="padding:20px">
    <div class="fm-grid">
      <div class="fm-row"><label>Default Timeout (s)</label><input class="fm-inp" type="number" value="30"/></div>
      <div class="fm-row"><label>Default Retries</label><input class="fm-inp" type="number" value="0"/></div>
      <div class="fm-row"><label>Default Timezone</label><select class="fm-sel"><option>UTC</option><option>Asia/Kolkata</option><option>America/New_York</option></select></div>
      <div class="fm-row"><label>Success Codes</label><input class="fm-inp" value="200,201,202,204"/></div>
    </div>
    <button class="btn btn-primary" onclick="toast('✅ Defaults saved','success')">Save Defaults</button>
  </div></div>
  <div class="sg"><div class="sg-hdr">API Access</div><div class="sg-body" style="padding:20px">
    <div style="font-size:13px;color:var(--text2);margin-bottom:14px">Use the API key below to integrate PulseJob with your own systems.</div>
    <div style="display:flex;gap:10px;align-items:center">
      <input class="fm-inp" type="password" value="pj_live_sk_••••••••••••••••••••••" id="api-key-inp" style="max-width:340px" readonly/>
      <button class="btn btn-ghost" onclick="togglePwd('api-key-inp',this)">👁</button>
      <button class="btn btn-ghost" onclick="copyApiKey()">📋 Copy</button>
      <button class="btn btn-ghost" onclick="toast('🔄 API key rotated','warn')">🔄 Rotate</button>
    </div>
  </div></div>
  <div class="sg"><div class="sg-hdr" style="color:var(--error)">Danger Zone</div><div class="sg-body" style="padding:20px;display:flex;gap:12px;flex-wrap:wrap">
    <button class="btn" style="background:rgba(255,77,109,.1);color:var(--error);border:1px solid rgba(255,77,109,.3)" onclick="pauseAllJobs()">⏸ Pause All Jobs</button>
    <button class="btn" style="background:rgba(255,77,109,.1);color:var(--error);border:1px solid rgba(255,77,109,.3)" onclick="toast('⚠️ Account deletion requires email confirmation','warn')">🗑 Delete Account</button>
  </div></div>`;
}

function renderActivityLog(){
  const items=[
    {color:'var(--success)',title:'Database Backup completed',meta:'HTTP 200 · 4.1s',time:'2 min ago'},
    {color:'var(--error)',title:'Cache Warm-up failed',meta:'HTTP 504 Gateway Timeout · 12.3s',time:'8 min ago'},
    {color:'var(--warn)',title:'Report Generator slow response',meta:'HTTP 200 · 38.2s (threshold: 30s)',time:'1 hour ago'},
    {color:'var(--success)',title:'Email Digest Send completed',meta:'HTTP 200 · 1.9s',time:'3 days ago'},
    {color:'#64748b',title:'Health Check Ping paused',meta:'Manual action',time:'2 days ago'},
  ];
  const el=document.getElementById('activity-log');
  if(el) el.innerHTML=items.map(i=>`<div class="log-item"><div class="log-dot" style="background:${i.color}"></div><div class="log-body"><div class="log-title">${i.title}</div><div class="log-meta">${i.meta}</div></div><div class="log-time">${i.time}</div></div>`).join('');
}

// ══════════════════════════════════════════════════
// JOB ACTIONS
// ══════════════════════════════════════════════════
function runJob(id){
  const j=jobs.find(j=>j.id===id);
  toast(`▶ Running "${j.name}"…`,'info');
  setTimeout(()=>{
    const ok=Math.random()>.25;
    j.lastRun='just now';
    j.status=ok?'ok':'fail';
    const newExec={id:Date.now(),jobId:j.id,jobName:j.name,time:new Date().toLocaleString(),duration:(Math.random()*10+0.5).toFixed(1)+'s',status:ok?200:500,ok,response:ok?'{"success":true}':'Internal Server Error'};
    execHistory.unshift(newExec);
    refreshAll();
    toast(ok?`✅ "${j.name}" succeeded (HTTP 200)`:`❌ "${j.name}" failed (HTTP 500)`,ok?'success':'error');
  },1500);
}

function triggerRunAll(){
  toast('▶ Triggering all enabled jobs…','info');
  setTimeout(()=>toast('✅ All jobs triggered','success'),1200);
}

function toggleJob(id){
  const j=jobs.find(j=>j.id===id);
  j.enabled=!j.enabled;
  j.status=j.enabled?'ok':'paused';
  refreshAll();
  toast(j.enabled?`▶ "${j.name}" enabled`:`⏸ "${j.name}" paused`,'info');
}

function promptDelete(id){
  deletingJobId=id;
  const j=jobs.find(j=>j.id===id);
  document.getElementById('del-job-name').textContent='"'+j.name+'"';
  document.getElementById('del-modal').classList.add('open');
}

function confirmDelete(){
  const j=jobs.find(j=>j.id===deletingJobId);
  jobs=jobs.filter(j=>j.id!==deletingJobId);
  closeModal('del-modal');
  refreshAll();
  toast(`🗑 "${j.name}" deleted`,'info');
}

function pauseAllJobs(){
  jobs.forEach(j=>{j.enabled=false;j.status='paused';});
  refreshAll();
  toast('⏸ All jobs paused','warn');
}

function filterJobs(q){
  searchQuery=q;
  if(document.getElementById('page-jobs').classList.contains('active')) renderJobsTable('jobs-tbl',getFilteredJobs());
  if(document.getElementById('page-dashboard').classList.contains('active')) renderJobsTable('dash-jobs-tbl',getFilteredJobs().slice(0,4),true);
}

function filterStatus(s,el){
  jobFilter=s;
  document.querySelectorAll('.fpill').forEach(p=>p.classList.remove('active'));
  el.classList.add('active');
  renderJobsTable('jobs-tbl',getFilteredJobs());
}

function exportJobs(){
  const csv=['Name,URL,Method,Cron,Status,Success Rate'].concat(jobs.map(j=>`${j.name},${j.url},${j.method},${j.cron},${j.status},${j.successRate}%`)).join('\n');
  download('pulsejob-jobs.csv','text/csv',csv);
  toast('⬇ Jobs exported as CSV','success');
}

function exportHistory(){
  const csv=['Job,Time,Duration,Status,Response'].concat(execHistory.map(e=>`${e.jobName},${e.time},${e.duration},HTTP ${e.status},${e.response}`)).join('\n');
  download('pulsejob-history.csv','text/csv',csv);
  toast('⬇ History exported as CSV','success');
}

function download(filename,type,content){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=filename; a.click();
}

// ══════════════════════════════════════════════════
// JOB MODAL
// ══════════════════════════════════════════════════
const cronDesc={'*/5 * * * *':'Every 5 minutes','*/15 * * * *':'Every 15 minutes','*/30 * * * *':'Every 30 minutes','0 * * * *':'Every hour','0 2 * * *':'Daily at 2:00 AM','0 8 * * *':'Daily at 8:00 AM','0 0 * * *':'Daily at midnight','0 8 * * 1':'Every Monday at 8:00 AM','0 0 * * 0':'Every Sunday at midnight','0 0 1 * *':'First of every month'};

function openJobModal(){
  editingJobId=null;
  document.getElementById('jm-title').textContent='Create New Job';
  document.getElementById('jf-name').value='';
  document.getElementById('jf-url').value='';
  document.getElementById('jf-cron').value='';
  document.getElementById('jf-method').value='GET';
  document.getElementById('jf-tz').value='UTC';
  document.getElementById('jf-enable').className='toggle on';
  document.getElementById('cron-preview').textContent='💡 Enter a cron expression';
  switchTab('basic');
  document.getElementById('job-modal').classList.add('open');
}

document.getElementById('jf-cron')?.addEventListener('input', function(){
  document.getElementById('cron-preview').textContent = cronDesc[this.value.trim()]?`✅ ${cronDesc[this.value.trim()]}`:'💡 Cron expression (e.g. */5 * * * * = every 5 min)';
});

function editJob(id){
  editingJobId=id;
  const j=jobs.find(j=>j.id===id);
  document.getElementById('jm-title').textContent='Edit Job';
  document.getElementById('jf-name').value=j.name;
  document.getElementById('jf-url').value=j.url;
  document.getElementById('jf-cron').value=j.cron;
  document.getElementById('jf-method').value=j.method;
  document.getElementById('jf-tz').value=j.tz;
  document.getElementById('jf-enable').className='toggle'+(j.enabled?' on':'');
  switchTab('basic');
  document.getElementById('job-modal').classList.add('open');
}

function saveJob(){
  const name=document.getElementById('jf-name').value.trim();
  const url=document.getElementById('jf-url').value.trim();
  const cron=document.getElementById('jf-cron').value.trim();
  if(!name){ toast('Please enter a job name','error'); return; }
  if(!url){ toast('Please enter a URL','error'); return; }
  if(!cron){ toast('Please enter a cron expression','error'); return; }
  const enabled=document.getElementById('jf-enable').classList.contains('on');
  if(editingJobId){
    const j=jobs.find(j=>j.id===editingJobId);
    Object.assign(j,{name,url,cron,method:document.getElementById('jf-method').value,tz:document.getElementById('jf-tz').value,enabled,status:enabled?j.status:'paused'});
    toast(`✅ "${name}" updated`,'success');
  } else {
    jobs.push({id:Date.now(),name,url,method:document.getElementById('jf-method').value,cron,tz:document.getElementById('jf-tz').value,status:enabled?'ok':'paused',enabled,timeout:30,lastRun:'Never',nextRun:'Calculating…',avgDuration:'—',successRate:100,execHistory:[]});
    toast(`✅ "${name}" created`,'success');
  }
  closeModal('job-modal');
  refreshAll();
}

function switchTab(t){
  ['basic','adv','alrt'].forEach(x=>{
    document.getElementById('form-'+x).style.display=x===t?'block':'none';
    document.getElementById('tab-'+x).classList.toggle('active',x===t);
  });
}

// ══════════════════════════════════════════════════
// EXEC DETAIL
// ══════════════════════════════════════════════════
function showExecDetail(id){
  const e=execHistory.find(h=>h.id===id);
  document.getElementById('exec-modal-body').innerHTML=`
  <div class="det-row"><div class="det-key">Job</div><div class="det-val" style="font-family:var(--font);font-weight:700">${e.jobName}</div></div>
  <div class="det-row"><div class="det-key">Execution Time</div><div class="det-val">${e.time}</div></div>
  <div class="det-row"><div class="det-key">Duration</div><div class="det-val">${e.duration}</div></div>
  <div class="det-row"><div class="det-key">HTTP Status</div><div class="det-val">${e.ok?`<span class="badge b-ok">HTTP ${e.status}</span>`:`<span class="badge b-fail">HTTP ${e.status}</span>`}</div></div>
  <div style="margin-top:14px"><div style="font-size:12px;font-weight:700;color:var(--text2);letter-spacing:.8px;text-transform:uppercase;margin-bottom:8px">Response Body</div><div class="resp-box">${e.response}</div></div>`;
  document.getElementById('exec-modal').classList.add('open');
}

// ══════════════════════════════════════════════════
// NOTIFICATIONS
// ══════════════════════════════════════════════════
function openNotifModal(){
  updateNotifForm();
  document.getElementById('notif-modal').classList.add('open');
}
function updateNotifForm(){
  const type=document.getElementById('nt-type').value;
  const ph={email:'admin@company.com',slack:'https://hooks.slack.com/...',discord:'https://discord.com/api/webhooks/...',telegram:'Bot token or chat ID',webhook:'https://your-endpoint.com/hook'};
  document.getElementById('nt-extra').innerHTML=`<div class="fm-row"><label>Target / Endpoint</label><input class="fm-inp" id="nt-target" type="text" placeholder="${ph[type]||'Enter value'}"/></div>`;
}
function saveNotif(){
  const type=document.getElementById('nt-type').value;
  const name=document.getElementById('nt-name').value.trim();
  const target=document.getElementById('nt-target')?.value||'';
  if(!name){ toast('Please enter a channel name','error'); return; }
  notifChannels.push({id:Date.now(),type,name,target,enabled:true});
  closeModal('notif-modal');
  renderNotifications();
  toast('✅ Notification channel added','success');
}
function removeNotif(id){
  notifChannels=notifChannels.filter(c=>c.id!==id);
  renderNotifications();
  toast('Channel removed','info');
}
function toggleNotif(id,el){
  const c=notifChannels.find(c=>c.id===id);
  if(c){ c.enabled=!c.enabled; el.classList.toggle('on',c.enabled); }
}

// ══════════════════════════════════════════════════
// PROFILE / PASSWORD MODALS
// ══════════════════════════════════════════════════
function openProfileModal(){
  if(!currentUser) return;
  document.getElementById('pm-fname').value=currentUser.firstName||'';
  document.getElementById('pm-lname').value=currentUser.lastName||'';
  document.getElementById('pm-email').value=currentUser.email||'';
  document.getElementById('profile-modal').classList.add('open');
}
function saveProfile(){
  if(!currentUser) return;
  currentUser.firstName=document.getElementById('pm-fname').value.trim()||currentUser.firstName;
  currentUser.lastName=document.getElementById('pm-lname').value.trim();
  currentUser.email=document.getElementById('pm-email').value.trim()||currentUser.email;
  saveSession(currentUser);
  // update stored user
  const users=getUsers();
  const idx=users.findIndex(u=>u.id===currentUser.id);
  if(idx>-1){ users[idx]=currentUser; saveUsers(users); }
  updateUserUI();
  closeModal('profile-modal');
  renderProfile();
  toast('✅ Profile updated','success');
}
function openPwdModal(){ document.getElementById('pwd-modal').classList.add('open'); }
function savePassword(){
  const cur=document.getElementById('pwd-cur').value;
  const nw=document.getElementById('pwd-new').value;
  const conf=document.getElementById('pwd-conf').value;
  if(!cur){ toast('Enter your current password','error'); return; }
  if(currentUser.password && cur!==currentUser.password){ toast('Current password is incorrect','error'); return; }
  if(nw.length<8){ toast('New password must be at least 8 characters','error'); return; }
  if(nw!==conf){ toast('Passwords do not match','error'); return; }
  currentUser.password=nw;
  saveSession(currentUser);
  const users=getUsers();
  const idx=users.findIndex(u=>u.id===currentUser.id);
  if(idx>-1){ users[idx]=currentUser; saveUsers(users); }
  closeModal('pwd-modal');
  document.getElementById('pwd-cur').value='';
  document.getElementById('pwd-new').value='';
  document.getElementById('pwd-conf').value='';
  toast('✅ Password updated','success');
}

// ══════════════════════════════════════════════════
// MODALS UTILS
// ══════════════════════════════════════════════════
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(o=>{
  o.addEventListener('click',e=>{ if(e.target===o) o.classList.remove('open'); });
});

// ══════════════════════════════════════════════════
// TOAST
// ══════════════════════════════════════════════════
function toast(msg,type='info'){
  const icons={success:'✅',error:'❌',info:'ℹ️',warn:'⚠️'};
  const el=document.createElement('div');
  el.className=`toast ${type}`;
  el.innerHTML=`<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(()=>{ el.style.transition='opacity .3s'; el.style.opacity='0'; setTimeout(()=>el.remove(),300); },3500);
}

// ══════════════════════════════════════════════════
// REFRESH
// ══════════════════════════════════════════════════
function refreshAll(){
  const failCount=jobs.filter(j=>j.status==='fail'||j.status==='warn').length;
  document.getElementById('st-total').textContent=jobs.length;
  document.getElementById('st-fail').textContent=jobs.filter(j=>j.status==='fail').length;
  document.getElementById('jobs-count').textContent=jobs.filter(j=>j.enabled).length;
  const badge=document.getElementById('alert-badge');
  badge.textContent=failCount; badge.style.display=failCount?'':'none';
  if(document.getElementById('page-dashboard').classList.contains('active')){
    renderJobsTable('dash-jobs-tbl',jobs.slice(0,4),true);
    renderActivityLog();
    setTimeout(()=>{drawTimeline();drawDonut();},50);
  }
  if(document.getElementById('page-jobs').classList.contains('active')) renderJobsTable('jobs-tbl',getFilteredJobs());
  if(document.getElementById('page-history').classList.contains('active')) renderHistoryTable();
}

// ══════════════════════════════════════════════════
// CHARTS
// ══════════════════════════════════════════════════
function drawTimeline(){
  const c=document.getElementById('timelineChart'); if(!c) return;
  const ctx=c.getContext('2d');
  const W=c.offsetWidth||600; const H=130;
  c.width=W; c.height=H;
  const labels=['20','21','22','23','24','25','26','27','28','29','30','31','1','2'];
  const succ=[18,22,20,25,19,28,30,22,24,26,20,29,35,38];
  const fail=[0,1,0,0,2,0,1,0,0,1,3,0,1,2];
  const max=Math.max(...succ.map((s,i)=>s+fail[i]));
  const pad={l:32,r:10,t:10,b:24};
  const bw=(W-pad.l-pad.r)/labels.length;
  ctx.clearRect(0,0,W,H);
  ctx.strokeStyle='rgba(30,45,69,.6)'; ctx.lineWidth=1;
  for(let i=0;i<4;i++){ const y=pad.t+(H-pad.t-pad.b)*i/3; ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(W-pad.r,y); ctx.stroke(); }
  labels.forEach((_,i)=>{
    const x=pad.l+i*bw+bw*.15; const bW=bw*.7;
    const aH=H-pad.t-pad.b;
    const sH=(succ[i]/max)*aH; const fH=(fail[i]/max)*aH;
    ctx.fillStyle='rgba(0,229,160,.8)'; rRect(ctx,x,H-pad.b-sH,bW,sH,3); ctx.fill();
    if(fail[i]>0){ ctx.fillStyle='rgba(255,77,109,.8)'; rRect(ctx,x,H-pad.b-sH-fH,bW,fH,3); ctx.fill(); }
    if(i%2===0){ ctx.fillStyle='rgba(136,153,180,.55)'; ctx.font='9px Syne,sans-serif'; ctx.textAlign='center'; ctx.fillText(labels[i],x+bW/2,H-pad.b+14); }
  });
}
function rRect(ctx,x,y,w,h,r){ if(h<=0)return; r=Math.min(r,h/2,w/2); ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.arcTo(x+w,y,x+w,y+r,r); ctx.lineTo(x+w,y+h-r); ctx.arcTo(x+w,y+h,x+w-r,y+h,r); ctx.lineTo(x+r,y+h); ctx.arcTo(x,y+h,x,y+h-r,r); ctx.lineTo(x,y+r); ctx.arcTo(x,y,x+r,y,r); ctx.closePath(); }
function drawDonut(){
  const c=document.getElementById('donutChart'); if(!c) return;
  const ctx=c.getContext('2d');
  const data=[
    {label:'Healthy',val:jobs.filter(j=>j.status==='ok').length,color:'#00e5a0'},
    {label:'Failed',val:jobs.filter(j=>j.status==='fail').length,color:'#ff4d6d'},
    {label:'Warning',val:jobs.filter(j=>j.status==='warn').length,color:'#f59e0b'},
    {label:'Paused',val:jobs.filter(j=>j.status==='paused').length,color:'#64748b'},
  ].filter(d=>d.val>0);
  const total=data.reduce((a,d)=>a+d.val,0);
  const cx=65,cy=65,r=55,inner=34;
  let start=-Math.PI/2;
  ctx.clearRect(0,0,130,130);
  data.forEach(d=>{ const angle=(d.val/total)*Math.PI*2; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,start,start+angle); ctx.closePath(); ctx.fillStyle=d.color; ctx.fill(); start+=angle; });
  ctx.beginPath(); ctx.arc(cx,cy,inner,0,Math.PI*2); ctx.fillStyle='#0d1320'; ctx.fill();
  ctx.fillStyle='#e2e8f0'; ctx.font='bold 20px Syne,sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(total,cx,cy-8);
  ctx.fillStyle='#8899b4'; ctx.font='10px Syne,sans-serif'; ctx.fillText('JOBS',cx,cy+10);
  const leg=document.getElementById('donut-legend');
  if(leg) leg.innerHTML=data.map(d=>`<div style="display:flex;align-items:center;gap:8px"><div style="width:10px;height:10px;border-radius:3px;background:${d.color};flex-shrink:0"></div><span style="font-size:12px;font-weight:700;color:var(--text2)">${d.label}</span><span style="font-size:12px;font-family:var(--mono);margin-left:auto;color:var(--text)">${d.val}</span></div>`).join('');
}

// ══════════════════════════════════════════════════
// INIT DASHBOARD
// ══════════════════════════════════════════════════
function initDashboard(){
  renderJobsTable('dash-jobs-tbl',jobs.slice(0,4),true);
  renderActivityLog();
  setTimeout(()=>{ drawTimeline(); drawDonut(); },120);
  // Live exec counter
  let execs=142;
  setInterval(()=>{ if(Math.random()>.7){ execs++; const el=document.getElementById('st-execs'); if(el) el.textContent=execs; } },4000);
}

window.addEventListener('resize',()=>{ drawTimeline(); drawDonut(); });