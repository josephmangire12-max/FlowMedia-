// Hiding header, share links, calm start (fast video), lazy thumbnails, payments "coming soon", upload message.
const fs = require('fs');
const { makeCtx, run, click, wait, tester } = require('./harness');
const { ok, done } = tester();
const PREF = { done: true, ints: [], cats: {}, auth: {}, tags: {}, seen: {}, ts: 1 };
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
const mk = (cfg = {}, extra = {}, f) => makeCtx(cfg, f || (async () => J({}, 404)), { ls: { flowmedia_usd: JSON.stringify({ pref: PREF, startShorts: false }) }, ...extra });
const MEDIA = "S.tab='home';S.media=[1,2,3].map(i=>({id:i,title:'Clip '+i,by:'Chan',type:'video',src:'https://cdn/c'+i+'.mp4',v:10,d:1,g:i,cat:'general',fid:'f'+i}))";
(async () => {
  const html = fs.readFileSync(process.env.APP_HTML, 'utf8'), c = mk(); run(c, MEDIA);
  // ----- header that hides -----
  ok('header hides when you scroll down and comes back when you scroll up', run(c, "hdrHide(200,100,false)") === true && run(c, "hdrHide(200,260,false)") === false && run(c, "hdrHide(40,10,false)") === false);
  ok('...and stays while the search box is open', run(c, "hdrHide(300,100,true)") === false && html.includes('#main.hh>header.top{transform:translateY(-115%)}') && html.includes("mn.classList.toggle('hh',hdrHide(y,last,S.sopen||S.q))"));
  // ----- share links -----
  const s = mk({ serverUrl: 'https://zyvo.up.railway.app/' }); run(s, MEDIA);
  ok('every uploaded video has its own link: https://DOMAIN/v/<id>', run(s, "shareUrl({fid:'abc123'})") === 'https://zyvo.up.railway.app/v/abc123' && run(s, "shareUrl({id:5})") === '');
  run(s, "SHARED='f2'");
  ok('opening a shared link plays that video', run(s, "openShared()") === true && run(s, "PL.m.fid") === 'f2' && run(s, "SHARED") === null);
  run(s, "PL=null;S.shorts=[{id:'api_s9',rid:'s9',by:'z',txt:'hi',vid:true,src:'https://cdn/s9.mp4',likes:0,cm:0,g:0},{id:7,by:'q',txt:'x',vid:true,src:'https://cdn/x.mp4',likes:0,cm:0,g:0}];SHARED='s9'");
  ok('a shared short opens on the Shorts feed, as the first video', run(s, "openShared()") === true && run(s, "S.ov") === 'shorts' && run(s, "String(shortList()[0].id)") === 'api_s9');
  run(s, "SHARED='nope'"); ok('a link whose video is not loaded yet waits (the list may still be arriving)', run(s, "openShared()") === false && run(s, "SHARED") === 'nope');
  ok('Share, More > Copy link and Shorts share all send the video link', html.includes("shareTxt(PL.m.title,shareUrl(PL.m))") && html.includes("shareTxt(s.txt,shareUrl(s))") && html.includes("shareTxt(t,shareUrl(it))"));
  const w = []; s.__w = w; run(s, "sheet=(h,f)=>{__w.push(h)}"); run(s, "linkSheet({fid:'f9',title:'My clip'})");
  ok('after an upload the person gets the link, Copy/Share buttons and a message to upload and share more', w[0].includes('https://zyvo.up.railway.app/v/f9') && w[0].includes('Copy link') && w[0].includes('Upload more videos and share your links'));
  ok('the upload form carries the same encouragement', html.includes('<div class="note" style="margin:8px 0">🚀 ${PUSH}</div>'));
  // ----- calm start: nothing heavy competes with the first video -----
  const seen = [];
  const a = mk({ proxyOnly: true, serverUrl: 'http://srv', firstLimit: 24, fetchLimit: 500 }, {}, async u => { seen.push(u); return J(u.includes('/api/videos') ? { videos: [{ id: 'a1', name: 'Clip.mp4', stream_url: 'https://cdn/a.mp4', thumbnail_url: '' }] } : {}, u.includes('/api/videos') ? 200 : 404) });
  await wait(300);
  ok('the first small list loads at once', seen.some(u => u.includes('limit=24')));
  ok('the big list (500) waits until a video is playing (or a few seconds pass)', !seen.some(u => u.includes('limit=500')));
  (a._L.playing || []).forEach(f => f({})); await wait(300);
  ok('...and then loads in the background', seen.some(u => u.includes('limit=500')));
  const q = []; run(a, "CALM=false"); run(a, "__q=[]".replace('__q', 'var __q')); a.__fn = () => q.push(1); run(a, "whenCalm(__fn,60000)");
  ok('other background jobs (Firebase, view counts) are queued the same way', q.length === 0 && (run(a, "calmGo()"), q.length === 1));
  ok('returning people: Firebase starts after the first video, not before it', html.includes('loadApi();if(S.fbuid)whenCalm(fbInit,6000);else fbInit();'));
  ok('next Short only gets a light preload until the current one plays, and only one video downloads at full speed', html.includes("v.preload=en.intersectionRatio>=.6?'auto':'metadata'") && html.includes("nv.preload='auto'"));
  ok('the poster picture of a short comes from its thumbnail', html.includes("poster='${esc(s.cover||s.img||'')}'"));
  const th = run(c, "thumb({img:'https://cdn/a.jpg',title:'T',g:1,cat:'general',type:'video'})"), th2 = run(c, "thumb({title:'T',g:1,cat:'general',type:'video'})");
  ok('list pictures load lazily (only when near the screen) and a missing picture never breaks the card', th.includes('<img class="ti" loading="lazy" decoding="async"') && !th.includes('url(') && th2.includes('class="tt"'));
  // ----- payments: coming soon -----
  const p = mk({}, { paySoon: true }); run(p, MEDIA); const pw = []; p.__w = pw; run(p, "sheet=(h,f)=>{__w.push(h)}");
  ok('payments are "coming soon" by default', run(p, "PAY_SOON") === true && run(mk({ paymentsOpen: true }, { paySoon: true }), "PAY_SOON") === false);
  run(p, "paySheet('basic')"); run(p, "checkout({kind:'ad',p:{}})"); run(p, "checkout2({amt:1,title:'x'})");
  ok('paid plans, ad payments and live fees all show "Coming soon" with the encouragement', pw.length === 3 && pw.every(x => x.includes('Coming soon') && x.includes('Upload more videos')));
  click(p, { coin: '100' }); click(p, { passd: '1' }); click(p, { ltype: 'gift' });
  ok('coins, daily pass and Gift live also say "Coming soon" (nothing is charged or added)', pw.length === 6 && run(p, "S.coins") === 150 && run(p, "S.pass") === 0 && run(p, "LTYPE") === 'std');
  ok('the wallet tab says payments and withdrawals are coming soon', run(p, "walletBody()").includes('Coming soon') && !run(p, "walletBody()").includes('Payment card'));
  click(p, { plan: 'free' }); ok('the Free plan still works', run(p, "S.plan") === 'free');
  ok('the Live sheet offers Live stream and Broadcast', html.includes("data-ltype='std'>Live stream</button><button data-ltype='bc'>Broadcast</button>"));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
