// Sign-in message, small centred controls, icon-only buttons, one comment entry, fast + offline start.
const fs = require('fs');
const { makeCtx, run, wait, tester } = require('./harness');
const { ok, done } = tester();
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
const PREF = { done: true, ints: [], cats: {}, auth: {}, tags: {}, seen: {}, ts: 1 };
const boot = (ls, cfg = {}) => makeCtx(cfg, async () => J({}, 404), { ls });
(async () => {
  const html = fs.readFileSync(process.env.APP_HTML, 'utf8');
  // ----- sign-in -----
  const c = boot({ flowmedia_usd: JSON.stringify({ pref: PREF }) });
  ok('sign-in screen shows the Z logo (not F)', run(c, "S.ov='auth';authView()").includes("<div class='logo'>Z</div>") && !run(c, "authView()").includes("<div class='logo'>F</div>"));
  const m1 = run(c, "fbMsg({code:'permission-denied'})"), m2 = run(c, "fbMsg({message:'Missing or insufficient permissions.'})");
  ok('"Missing or insufficient permissions" becomes a clear instruction (publish the Firestore rules)', m1.includes('Publish') && m1.includes('firestore.rules') && m2 === m1);
  ok('other errors are unchanged', run(c, "fbMsg({code:'auth/email-already-in-use'})") === 'That email is already registered.');
  // ----- player controls -----
  const w = run(c, "S.media=[{id:1,title:'V',by:'a',type:'video',src:'https://cdn/v.mp4',v:1,d:1,g:0,cat:'general'}];PL={m:S.media[0],v:null,R:[240],t:0,q:'auto',bw:3000,dur:100};watchHTML(S.media[0])");
  ok('play/pause is exactly in the middle of the video; the others sit beside it; all are small', html.includes('.pb{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);min-width:34px;height:34px') && html.includes('.pb.big{min-width:48px;width:48px;height:48px}') && html.includes('data-act=pback]{left:calc(50% - 66px)}') && html.includes('data-act=pfwd]{left:calc(50% + 66px)}'));
  const acts = w.slice(w.indexOf("class='acts'"), w.indexOf("class='row' style='margin:4px 0 12px'"));
  ok('bottom buttons are icons only (no words) but keep a name for screen readers', !/>\s*(Comments|Download|Share|More)\s*</.test(acts.replace(/<svg[\s\S]*?<\/svg>/g, '')) && ['Comments', 'Download', 'Share', 'More'].every(x => acts.includes("aria-label='" + x + "'")));
  ok('the second comment box below the video is gone (the Comments button is the only entry)', !w.includes("id='pc'") && !w.includes("placeholder='Comment…'") && acts.includes("data-cmk='m1'"));
  // ----- fast start -----
  ok('web fonts no longer block the first paint', html.includes('rel="preload" as="style"') && !/<link href="https:\/\/fonts\.googleapis[^>]*rel="stylesheet">/.test(html) && html.includes("Inter,system-ui,sans-serif"));
  ok('the old lavender palette of the Auto theme is gone', !html.includes('#e9e0fd') && !html.includes('#1a1040'));
  const short = { id: 7, by: 'zed', txt: 'hello', vid: true, src: 'https://cdn/s.mp4', likes: 0, cm: 0, g: 0 };
  const s1 = boot({ flowmedia_usd: JSON.stringify({ pref: PREF, shorts: [short] }) });
  ok('the app opens straight on a video (Shorts) from what is already on the phone', run(s1, "S.ov") === 'shorts');
  const s2 = boot({ flowmedia_usd: JSON.stringify({ pref: PREF, shorts: [short], startShorts: false }) });
  ok('...unless it is switched off in Settings', run(s2, "S.ov") !== 'shorts' && run(s2, "settingsView()").includes('Open the app straight on Shorts') && run(s2, "settingsView()").includes('<b>Off</b>'));
  const s3 = boot({ flowmedia_usd: JSON.stringify({ pref: PREF }) });
  ok('with no video yet it opens Home as before', run(s3, "S.ov") !== 'shorts');
  const s4 = boot({ flowmedia_usd: JSON.stringify({ shorts: [short] }) });
  ok('the first-time interests screen still comes first', run(s4, "S.ov") === 'interests');
  run(s1, "S.startShorts=undefined"); require('./harness'); const tg = boot({ flowmedia_usd: JSON.stringify({ pref: PREF, shorts: [short] }) }); run(tg, "S.ov=null");
  // ----- offline start with the signed-in person's own data -----
  const mine = { pref: PREF, me: { name: 'Ana' }, downloads: [{ id: 5, name: 'My saved clip', key: 'k5', st: 'done', off: true, p: 100, size: 1000, m: { id: 5, title: 'My saved clip', by: 'x' } }] };
  const o = boot({ zyvo_uid: 'u1', flowmedia_fb_u1: JSON.stringify(mine) });
  ok('a returning person gets their own data at once, before any network answer', run(o, "S.fbuid") === 'u1' && run(o, "LSKEY") === 'flowmedia_fb_u1' && run(o, "S.downloads.some(d=>d.name==='My saved clip')"));
  ok('their offline downloads are listed and can be played with no connection', run(o, "dl()").includes('My saved clip') && run(o, "dl()").includes('data-dplay='));
  run(o, "S.me.name='Ana2';save()"); ok('changes keep saving to that person\u2019s own storage', JSON.parse(run(o, "localStorage.getItem('flowmedia_fb_u1')")).me.name === 'Ana2');
  ok('sign-out forgets the remembered person', html.includes("a==='fbout'){try{localStorage.removeItem('zyvo_uid')}catch(e){}"));
  ok('without internet the app does not nag with a Firebase error', html.includes("if(navigator.onLine!==false)toast('Couldn’t load Firebase"));
  // ----- search next to the bell, pinned header, pinned player -----
  const sh = boot({ flowmedia_usd: JSON.stringify({ pref: PREF }) }); run(sh, "S.ov=null;S.tab='home'");
  const hd = run(sh, "head('x')");
  ok('Search button sits right beside the bell, in the header', hd.indexOf('data-act="hsearch"') > 0 && hd.indexOf('data-act="hsearch"') < hd.indexOf('data-act="msgs"') && hd.indexOf('data-act="msgs"') - hd.indexOf('data-act="hsearch"') < 260);
  ok('the header stays on screen while the list is scrolled (sticky)', /header\.top,\.bh\{[^}]*position:sticky;top:0/.test(html));
  ok('tapping Search opens the search box inside that pinned header, and only one search box exists', (run(sh, "S.sopen=1;S.tab='home'"), true) && (run(sh, "home()").match(/id="q"/g) || []).length === 1 && run(sh, "home()").indexOf('class="hs"') < run(sh, "home()").indexOf('class="chips"') && run(sh, "home()").indexOf('class="hs"') < run(sh, "home()").indexOf('</header>'));
  ok('the box closes with the same button, clearing the search', (run(sh, "S.q='abc'"), run(sh, "head('x')").includes('aria-label="Search">') && run(sh, "head('x')").includes('<path')) && (run(sh, "S.sopen=0;S.q=''"), !run(sh, "head('x')").includes('class="hs"')));
  const bundle = run(sh, "S.media=[{id:1,title:'V',by:'a',type:'video',src:'https://cdn/v.mp4',v:1,d:1,g:0,cat:'general'}];PL={m:S.media[0],v:null,R:[240],t:0,q:'auto',bw:3000,dur:100};watchHTML(S.media[0])");
  ok('while watching, the video stays pinned at the top when you scroll the page below it', bundle.includes("id='stage' style='position:sticky;top:0;z-index:6;"));
  ok('the app shell is cached for offline opening (service worker v3)', fs.readFileSync(__dirname + '/../sw.js', 'utf8').includes('zyvoplay-shell-v3'));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
