// Black by default, 7-minute shorts, whole library first / shrink late, smarter search, AI + web search.
const fs = require('fs');
const { makeCtx, run, click, set, wait, tester } = require('./harness');
const { ok, done } = tester();
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
const lib = n => Array.from({ length: n }, (_, i) => ({ id: 'l' + i, name: 'Library_Clip_' + i + '(0).mp4', stream_url: 'https://cdn/l' + i + '.mp4', thumbnail_url: '' }));
const PREF = "S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()}";
(async () => {
  // ---------- black look ----------
  const html = fs.readFileSync(process.env.APP_HTML, 'utf8');
  ok('the page starts in the dark theme (html data-theme="dark") with a black status bar', html.includes('<html lang="en" data-theme="dark">') && html.includes('<meta name="theme-color" content="#000000">'));
  ok('the dark palette is black (#000 background, near-black cards)', /:root\{--bg:#000;--card:#0f0f12;/.test(html));
  const t0 = makeCtx({}, async () => J({}, 404)); const T = s => run(t0, s);
  T(PREF);
  ok('default theme is Dark (not "follow the phone")', T("S.theme=undefined;applyTheme();document.documentElement.dataset.theme") === 'dark' && T("settingsView()").includes("class='on' data-th='dark'"));
  ok('Light and Auto are still available if someone wants them', T("S.theme='light';applyTheme();document.documentElement.dataset.theme") === 'light' && T("S.theme='auto';applyTheme();document.documentElement.dataset.theme") === undefined && T("settingsView()").includes("data-th='light'") && T("settingsView()").includes("data-th='auto'"));
  // ---------- 7 minute shorts ----------
  ok('short limit is 7 minutes (420 s), files up to 500 MB', T("SHORT_MAX") === 420 && html.includes('Shorts can be up to 7 minutes') && html.includes('max 500 MB for shorts'));
  // ---------- pull as many videos as possible, shrink only when the community is big ----------
  const CFG = { proxyOnly: true, serverUrl: 'http://srv' };   // default settings: maxApiVideos 1000, startReducingAfter 200, min 20
  const mk = async n => { const c = makeCtx(CFG, async u => u.includes('/api/videos') ? J({ videos: lib(n) }) : J({}, 404)); run(c, PREF); await wait(200); return c };
  const c = await mk(300), C = s => run(c, s);
  ok('all 300 library videos are in the app (nothing hidden while the app is small)', C("S.media.filter(m=>m.api&&!m.u).length") === 300 && C("apiQuota()") === 1000);
  C("for(let i=0;i<150;i++)S.media.push({id:5000+i,title:'u'+i,by:'u',type:'video',v:0,d:0,g:0})");
  ok('150 community videos: still no reduction (starts after 200)', C("apiQuota()") === 1000);
  C("for(let i=0;i<150;i++)S.media.push({id:6000+i,title:'u'+i,by:'u',type:'video',v:0,d:0,g:0})");
  ok('300 community videos: reduction has begun (1000 - 2x100 = 800)', C("apiQuota()") === 800);
  C("for(let i=0;i<1500;i++)S.media.push({id:9000+i,title:'u'+i,by:'u',type:'video',v:0,d:0,g:0})");
  ok('a very big community: never fewer than 20 library videos', C("apiQuota()") === 20 && C("syncApi();S.media.filter(m=>m.api&&!m.u).length") === 20);
  ok('shorts from people count toward the community too (demo shorts do not)', (C("S.media=S.media.filter(m=>m.api);S.shorts=[];for(let i=0;i<250;i++)S.shorts.push({id:'x'+i,by:'u',txt:'s',vid:true,src:'https://cdn/x'+i+'.mp4'})"), C("communityCount()")) === 250 && C("apiQuota()") === 1000 - 2 * 50);
  // ---------- Home shows 30 at a time ----------
  const d = await mk(300), D = s => run(d, s);
  D("S.tab='home';S.filter='all';S.hmax=30;S.q=''");
  const cards = s => (s.match(/data-play=/g) || []).length;
  ok('Home draws 30 cards and a "Show more (270 more)" button', cards(D("home()")) === 30 && D("home()").includes('Show more (270 more)'));
  click(d, { act: 'hmore' });
  ok('"Show more" adds 30', cards(D("home()")) === 60 && D("home()").includes('Show more (240 more)'));
  click(d, { f: 'videos' });
  ok('changing the filter starts again from 30', D("S.hmax") === 30);
  // ---------- smarter search ----------
  const s = makeCtx({}, async () => J({}, 404)), S_ = x => run(s, x); S_(PREF);
  S_("S.tab='home';S.filter='all';S.media=[{id:1,title:'Mpira wa miguu fainali',by:'a',type:'video',cat:'sports',v:0,d:0,g:0},{id:2,title:'Pilau recipe',by:'b',type:'video',cat:'food',v:0,d:0,g:1},{id:3,title:'Random clip',by:'c',type:'video',cat:'general',v:0,d:0,g:2}];S.shorts=[{id:'s1',by:'z',txt:'pilau in 60 seconds',vid:true,g:0,likes:0,cm:0}]");
  S_("S.q='football'"); ok('"football" finds the Swahili football video by its category (and not "food")', S_("home()").includes('Mpira wa miguu') && !S_("home()").includes('Pilau recipe'));
  S_("S.q='pilau'"); ok('"pilau" finds the video by its title, and offers the matching short', S_("home()").includes('Pilau recipe') && !S_("home()").includes('Mpira') && S_("home()").includes('1 matching short'));
  click(s, { act: 'sqopen' }); ok('opening matching shorts shows the Shorts feed filtered to the search', S_("S.ov") === 'shorts' && S_("S.sq") === 'pilau');
  // ---------- AI + web search ----------
  const AIJ = { configured: true, answer: 'Football videos and news', results: [{ type: 'video', title: 'Football highlights', url: 'https://cdn/fb.mp4', thumbnail: 'https://cdn/fb.jpg', source: 'Hifadhi' }, { type: 'web', title: 'Match report', url: 'https://news.example.com/a', snippet: 'A long report', source: 'News Example' }, { type: 'web', title: 'evil', url: 'javascript:alert(1)' }] };
  const a = makeCtx({ aiSearch: true }, async u => u.includes('/api/search') ? J(AIJ) : J({}, 404)), A = x => run(a, x); A(PREF);
  A("S.tab='home';S.filter='all';S.media=[];S.q='football'");
  ok('with AI search connected, Home shows a "Search with AI" button', A("home()").includes('Search with AI: \u201cfootball\u201d'));
  click(a, { act: 'aisearch' }); await wait(100);
  const hh = A("home()");
  ok('AI results appear: answer, a playable video, a web link that opens safely, and unsafe links are dropped', hh.includes('AI results') && hh.includes('Football videos and news') && hh.includes("data-play='ai_0'") && hh.includes("href='https://news.example.com/a'") && hh.includes('rel=\'noopener noreferrer\'') && !hh.includes('javascript:'));
  click(a, { play: 'ai_0' }); await wait(20);
  ok('tapping the AI video plays it in the watch page', A("PL&&PL.m.src") === 'https://cdn/fb.mp4');
  const n = makeCtx({ aiSearch: true }, async u => u.includes('/api/search') ? J({ configured: false, results: [] }) : J({}, 404)); run(n, PREF); run(n, "S.q='x'"); click(n, { act: 'aisearch' }); await wait(80);
  ok('if the server has no AI endpoint yet, a clear message is shown (nothing breaks)', run(n, "home()").includes('AI search is not set up on the server yet'));
  const off = makeCtx({}, async () => J({}, 404)); run(off, PREF); run(off, "S.q='x';S.tab='home'");
  ok('without server support the AI button is hidden', run(off, "aiBar()") === '' && !run(off, "home()").includes('Search with AI'));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
