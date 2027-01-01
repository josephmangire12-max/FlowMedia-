// ZyvoPlay: name, red palette, controls inside the video, real offline downloads, auto-download.
const fs = require('fs');
const { makeCtx, run, click, wait, tester } = require('./harness');
const { ok, done } = tester();
const PREF = "S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()}";
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
const mk = (cfg = {}, f) => { const c = makeCtx(cfg, f || (async () => J({}, 404))); run(c, PREF); return c };
const MEDIA = "S.tab='home';S.media=[1,2,3].map(i=>({id:i,title:'Clip '+i,by:'Chan',type:'video',src:'https://cdn/c'+i+'.mp4',v:10,d:1,g:i,cat:'general',fid:'f'+i}))";
(async () => {
  const html = fs.readFileSync(process.env.APP_HTML, 'utf8');
  // ---------- name and colours ----------
  ok('app is called ZyvoPlay (title, header, logo letter); no FlowMedia left in the screens', html.includes('<title>ZyvoPlay</title>') && html.includes('<h1>ZyvoPlay</h1>') && html.includes('<div class="logo">Z</div>') && !html.includes('FlowMedia'));
  ok('dark theme: red on black', html.includes('--bg:#000;') && html.includes('--pri:#e11d2e;'));
  ok('light theme: red on white', /\[data-theme="light"\]\{--bg:#ffffff;/.test(html));
  ok('no blue or purple accents left', !['#2563eb', '#8b5cf6', '#7c3aed', '#6d28d9', '#0891b2', '#5ea8ff'].some(c => html.includes(c)));
  // ---------- controls inside the video ----------
  const c = mk(); run(c, MEDIA); const w = run(c, "PL={m:S.media[0],v:null,R:[240],t:0,q:'auto',bw:3000,dur:100};watchHTML(S.media[0])");
  const stage = w.slice(w.indexOf("id='stage'"), w.indexOf("<div style='padding:8px 14px 0'>"));
  ok('Back 10, Play/Pause, Forward 10 and Next video sit INSIDE the video area', ["data-act='pback'", "data-act='ptog'", "data-act='pfwd'", "data-act='pnext'"].every(x => stage.includes(x)) && stage.includes("class='pov'"));
  ok('they are coloured buttons drawn with shapes (no emoji or pictures) and not below the video', stage.includes("class='gs'") && stage.includes("class='gn'") && !/[⏪⏩⏸▶]/.test(stage) && !w.slice(w.indexOf("<div style='padding:8px 14px 0'>")).includes("data-act='ptog'"));
  ok('they stay hidden until the video is tapped (CSS), then show', html.includes('.pov{position:absolute;inset:0') && html.includes('opacity:0;pointer-events:none') && html.includes('.pov.show{opacity:1;pointer-events:auto}') && html.includes("povShow(!(po&&po.classList.contains('show')))"));
  ok('buttons are solid red (var(--pri)) round buttons', html.includes('.pb{min-width:46px;height:46px;padding:0 6px;border-radius:50%;background:var(--pri)'));
  run(c, "openPlayer(S.media[0])"); await wait(60); click(c, { act: 'pnext' }); await wait(60);
  ok('"next video" button opens the next video', run(c, "PL.m.id") !== 1);
  // ---------- real offline downloads ----------
  const store = {}, del = [], fetched = []; let failDirect = true;
  const mkd = (extra = {}) => {
    const d = mk({ proxyOnly: true, serverUrl: 'http://srv', ...extra }, async u => {
      fetched.push(u);
      if (u.startsWith('http://srv/api/dl')) return resp(2500);
      if (u.startsWith('https://cdn/') && failDirect) throw new TypeError('CORS');
      if (u.startsWith('https://cdn/')) return resp(1000);
      return J({}, 404);
    });
    function resp(n) { let sent = 0; return { ok: true, headers: { get: k => k === 'content-length' ? String(n) : 'video/mp4' }, body: { getReader: () => ({ read: async () => sent >= n ? { done: true } : (sent += 500, { done: false, value: { length: 500 } }) }) } } }
    d.Blob = class { constructor(p, o) { this.size = p.reduce((n, x) => n + x.length, 0); this.type = o && o.type } };
    d.window.indexedDB = {}; d.__store = store; d.__del = del; run(d, MEDIA); run(d, 'S.downloads=[]');
    run(d, "idbPut=async(k,b)=>{__store[k]=b};idbGet=async k=>__store[k];idbDel=async k=>{__del.push(k);delete __store[k]}");
    return d;
  };
  const d = mkd();
  await run(d, "fileDl(S.media[0])");
  const rec = run(d, "JSON.parse(JSON.stringify(S.downloads[0]))");
  ok('download falls back to the server when the file host blocks the browser (CORS)', fetched.some(u => u.startsWith('http://srv/api/dl?u=https%3A%2F%2Fcdn%2Fc1.mp4')));
  ok('the file is stored on the phone, listed as completed and offline', rec.st === 'done' && rec.off === true && rec.size === 2500 && store.f1 && store.f1.size === 2500 && run(d, "OFFU.f1") === 'blob:x');
  ok('it appears in the Download page with a Play button', run(d, "dl()").includes('✓ Completed') && run(d, "dl()").includes('data-dplay=') && run(d, "dl()").includes('Offline') && run(d, "dl()").includes('2 KB'));
  failDirect = false; await run(d, "fileDl(S.media[1])");
  ok('with a normal connection the file is read directly', fetched.includes('https://cdn/c2.mp4') && run(d, "S.downloads[1].size") === 1000);
  run(d, "S.downloads[1].off=false;S.downloads[1].st='done'"); const n0 = run(d, "S.downloads.length"); await run(d, "fileDl(S.media[0])");
  ok('the same video is not downloaded twice', run(d, "S.downloads.length") === n0);
  click(d, { dplay: rec.id }); await wait(60);
  ok('tapping Play opens it from the phone storage (works offline)', run(d, "PL&&PL.m.src") === 'blob:x' && run(d, "PL.m.title") === 'Clip 1');
  click(d, { rm: rec.id }); await wait(10);
  ok('deleting removes the stored file too', del.includes('f1') && !store.f1);
  // ---------- auto-download ----------
  const a = mkd(); run(a, "navigator.connection={type:'cellular'}");
  click(a, { act: 'adl' }); ok('Auto-download can be switched on in the Download page', run(a, "S.adl.on") === true && run(a, "adlBox()").includes('Wi‑Fi only') && run(a, "dl()").includes('Auto-download'));
  run(a, "learnLike(S.media[0])"); await wait(60);
  ok('Wi‑Fi only: nothing is downloaded on mobile data', run(a, "S.downloads.length") === 0);
  click(a, { act: 'adlw' }); run(a, "learnLike(S.media[0])"); await wait(90);
  ok('Wi‑Fi off: a liked video is downloaded by itself', run(a, "S.downloads.length") === 1 && run(a, "S.downloads[0].auto") === true && run(a, "S.downloads[0].off") === true);
  run(a, "toggleSave('m2')"); await wait(90);
  ok('a saved video is downloaded by itself too', run(a, "S.downloads.length") === 2);
  run(a, "S.adl.max=1;learnLike(S.media[2])"); await wait(90);
  ok('only the newest N automatic downloads are kept (storage never fills up)', run(a, "S.downloads.filter(z=>z.auto&&z.off).length") === 1 && run(a, "S.downloads[0].name") === 'Clip 3');
  run(a, 'S.adl.max=20'); click(a, { act: 'adlm' }); ok('"Keep last" cycles 10 / 20 / 50', run(a, "S.adl.max") === 50);
  const off = mk(); run(off, MEDIA); run(off, 'S.downloads=[]'); run(off, "S.adl={on:false,wifi:true,max:20};learnLike(S.media[0])");
  ok('with auto-download off, likes download nothing', run(off, "S.downloads.length") === 0);
  ok('the app shell is cached by a service worker so it opens offline', fs.existsSync(__dirname + '/../sw.js') && html.includes("serviceWorker.register('/sw.js')"));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
