// Create a Short page, AI Studio (cost shown first), Record, Video Editor, Send to Shorts.
const fs = require('fs');
const { makeCtx, run, click, wait, tester } = require('./harness');
const { ok, done } = tester();
const PREF = { done: true, ints: [], cats: {}, auth: {}, tags: {}, seen: {}, ts: 1 };
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
const mk = (cfg = {}, f) => { const c = makeCtx(cfg, f || (async () => J({}, 404)), { ls: { flowmedia_usd: JSON.stringify({ pref: PREF, startShorts: false }) } }); c.__w = []; c.__t = []; run(c, "sheet=(h,f)=>{__w.push(h);return {querySelector(){return null},remove(){}}};toast=m=>__t.push(m)"); return c };
const TOOLS = ['AI Script', 'AI Image', 'AI Video', 'AI Voice', 'AI Music', 'Video Editor', 'Add Effects', 'Auto Captions', 'Remove BG', 'Compress'];
(async () => {
  const html = fs.readFileSync(process.env.APP_HTML, 'utf8'), c = mk();
  // ---------- Create a Short page ----------
  const ns = html.slice(html.indexOf('function newShort(pre){'), html.indexOf('function replyLater'));
  ok('Create a Short page follows the design: title, subtitle, 9:16 preview, Video/Photo/Record tiles', ['Create a Short', 'Create amazing short videos with AI tools', "id='pv' class='pvbox'", "class='tiles'", "data-mode='video'", "data-mode='photo'", "data-z='cs:rec'"].every(x => ns.includes(x)));
  ok('...Effects, Caption & Hashtags with a 0/200 counter, Category, the two switches and the big Post Short button', ['Effects', 'Caption &amp; Hashtags', "maxlength='200'", '0/200', 'Category', 'Auto Add Subtitles (AI)', 'Add Background Music', 'Post Short'].every(x => ns.includes(x)));
  ok('the preview has the 9:16 badge, Change, play and full-screen buttons', ['9:16', "for='sv'>Change", "data-z='cs:play'", "data-z='cs:fs'"].every(x => html.includes(x)));
  ok('the five effects of the design exist (Normal, B&W, Warm, Cool, Vivid)', run(c, "['none','bw','warm','cool','vivid'].map(k=>FXN[k]).join()") === 'Normal,B&W,Warm,Cool,Vivid');
  run(c, "NS={sub:false}"); run(c, "csCost()");
  ok('no AI option chosen: the page says the Short costs nothing', run(c, "$('#cline').innerHTML").includes('Free'));
  run(c, "AICFG={tools:{captions:{connected:true,cost:2}}};NS={sub:true};csCost()");
  ok('Auto subtitles ON: the cost, your credits and what is left are shown BEFORE posting', ['2 credits', 'Your credits: <b>50</b>', 'After: <b>48</b>'].every(x => run(c, "$('#cline').innerHTML").includes(x)));
  ok('posting is allowed when the provider is connected and credits are enough', run(c, "csSubCheck()") === '');
  run(c, "AICFG={tools:{}}"); ok('...and refused with a clear message when no provider is connected', run(c, "csSubCheck()").includes('AI provider'));
  run(c, "AICFG={tools:{captions:{connected:true,cost:80}}}"); ok('...or when credits are not enough', run(c, "csSubCheck()").includes('Not enough credits'));
  // ---------- AI tools and costs ----------
  run(c, "AICFG={tools:{}}"); const g = run(c, "aiGrid()");
  ok('the AI tools grid has all 10 tools, each with its cost', TOOLS.every(x => g.includes(x)) && g.includes('1 credit') && g.includes('20 credits') && g.includes('Free'));
  ok('tools without a provider are marked "off"; editing tools are free and always on', g.includes('3 credits · off') && !g.includes('Free · off'));
  run(c, "AICFG={tools:{script:{connected:true,cost:2}}}");
  ok('costs and availability come from the server', run(c, "aiGrid()").includes('2 credits</em>') && run(c, "aiOn(aiTool('script'))") === true && run(c, "aiOn(aiTool('image'))") === false);
  // ---------- cost sheet ----------
  c.__w.length = 0; run(c, "AICFG={tools:{video:{connected:true,cost:20}}};aiAsk('video')");
  let s = c.__w[0];
  ok('before a job starts you see its cost, your credits and what remains', ['AI Video', 'Cost of this Job'.replace('Job', 'job'), '20 credits', 'Your credits', '>50<', 'After this job', '>30<'].every(x => s.includes(x)));
  ok('Run shows the price and is enabled (provider connected, enough credits)', s.includes('Run · 20 credits') && !/data-m='run' disabled/.test(s));
  c.__w.length = 0; run(c, "AICFG={tools:{}};aiAsk('video')"); s = c.__w[0];
  ok('no provider: the cost is still shown, Run is disabled and it says why', s.includes('20 credits') && /data-m='run' disabled/.test(s) && s.includes('none is connected yet'));
  c.__w.length = 0; run(c, "AICFG={tools:{video:{connected:true,cost:20}}};S.credits=5;aiAsk('video')"); s = c.__w[0];
  ok('too few credits: Run is disabled and "Buying credits: coming soon" is shown', /data-m='run' disabled/.test(s) && s.includes('Not enough credits') && s.includes('coming soon'));
  c.__w.length = 0; run(c, "S.credits=50;aiAsk('editor')");
  ok('local tools (Video Editor, Effects, Compress) are free and open your files to pick a video', c.__w[0].includes('Choose a video'));
  // ---------- running a job ----------
  const mkd = () => { c.__er = { textContent: '' }; c.__btn = { disabled: false, textContent: '' }; c.__d = { querySelector: q => ({ '#aierr': c.__er, '#aip': { value: 'a football ad' }, '[data-m=run]': c.__btn }[q] || null), remove() { c.__gone = 1 } }; c.__gone = 0 };
  const okc = mk({}, async (u, o) => u.includes('/api/ai/script') ? J({ ok: true, cost: 1, text: 'Scene 1: Hello' }) : u.includes('/api/ai/image') ? J({ ok: true, cost: 3, url: 'https://cdn/i.png' }) : J({ ok: false, error: 'The AI provider answered 502' }, 502));
  const E = s2 => run(okc, s2), mkd2 = () => { okc.__er = { textContent: '' }; okc.__btn = { disabled: false, textContent: '' }; okc.__d = { querySelector: q => ({ '#aierr': okc.__er, '#aip': { value: 'a football ad' }, '[data-m=run]': okc.__btn }[q] || null), remove() { okc.__gone = 1 } }; okc.__gone = 0 };
  E("AICFG={tools:{script:{connected:true,cost:1},image:{connected:true,cost:3},video:{connected:true,cost:20}}};S.credits=50"); mkd2();
  await E("aiRun(aiTool('script'),__d)");
  ok('a text job succeeds: credits go down by the price shown, and the text is offered', E("S.credits") === 49 && E("S.jobs[0].st") === 'done' && okc.__w.some(h => h.includes('Scene 1: Hello') && h.includes('Use as caption')));
  E("fetchBlob=async()=>({size:5,type:'image/png'});idbPut=async()=>{};"); mkd2();
  await E("aiRun(aiTool('image'),__d)");
  ok('an image job succeeds: credits 3 lower and the result is saved in My files with Send to Shorts', E("S.credits") === 46 && E("S.assets[0].from") === 'ai' && E("S.assets[0].type") === 'image' && okc.__w.some(h => h.includes('Saved:') && h.includes('Send to Shorts')));
  mkd2(); await E("aiRun(aiTool('video'),__d)");
  ok('a failed job costs nothing and says why', E("S.credits") === 46 && E("S.jobs[0].st") === 'fail' && okc.__er.textContent.includes('502') && okc.__btn.disabled === false);
  E("S.credits=1"); mkd2(); await E("aiRun(aiTool('image'),__d)");
  ok('a job that costs more than your credits never starts', okc.__er.textContent.includes('Not enough credits') && E("S.credits") === 1);
  // ---------- files, Send to Shorts ----------
  const store = {}, del = [], a = mk(); a.__store = store; a.__del = del;
  run(a, "window.indexedDB={};idbPut=async(k,b)=>{__store[k]=b};idbGet=async k=>__store[k];idbDel=async k=>{__del.push(k);delete __store[k]}");
  await run(a, "(async()=>{for(let i=0;i<62;i++)await assetAdd({size:1048576,type:'video/mp4'},{name:'clip'+i,dur:5})})()");
  ok('My files keeps the newest 60 and frees the oldest from the phone', run(a, "S.assets.length") === 60 && run(a, "S.assets[0].name") === 'clip61' && del.length === 2);
  ok('each file offers Edit and Send to Shorts', run(a, "filesList(false)").includes("data-z='as:edit:") && run(a, "filesList(false)").includes('Send to Shorts'));
  run(a, "var __L=null;nsLoad=b=>{__L=b};edClose=()=>{};recClose=()=>{}");
  await run(a, "toShorts(S.assets[0])");
  ok('Send to Shorts opens the Create a Short page with that video already loaded', run(a, "__L&&__L.type")==='video/mp4' && a.__t.some(x => x.includes('Ready to post')));
  await run(a, "assetDel(S.assets[0].id)"); ok('a file can be deleted from the phone', run(a, "S.assets.length") === 59);
  // ---------- Record screen ----------
  const rv = run(c, "recHTML('video')");
  ok('Record screen: Video / Audio / AI Studio tabs, AI tools, camera with REC and 1080P', ['Record', '🎥 Video', '🎙 Audio', '✨ AI Studio', 'AI Tools', 'REC', '00:00:00', '1080P', 'Tap to start recording'].every(x => rv.includes(x)));
  ok('...Beauty, Filter, Timer (3s/10s), HD Quality, Gallery, Settings, the record button and the internet hint', ['Beauty', 'Filter', 'Timer (3s/10s)', 'HD', 'Quality', 'Gallery', 'Settings', "aria-label='Record'", 'Make sure your internet is stable'].every(x => rv.includes(x)) && TOOLS.every(x => rv.includes(x)));
  ok('the Audio and AI Studio tabs have their own content', run(c, "recHTML('audio')").includes('Record audio') && run(c, "recHTML('studio')").includes('Your credits') && run(c, "recHTML('studio')").includes('My files'));
  run(c, "RC.tm=0"); run(c, "recAct('timer')"); const t1 = run(c, "RC.tm"); run(c, "recAct('timer')"); const t2 = run(c, "RC.tm"); run(c, "recAct('timer')");
  ok('Timer cycles off, 3 s, 10 s, off', t1 === 3 && t2 === 10 && run(c, "RC.tm") === 0);
  run(c, "RC.fx='none';recAct('filter')"); ok('Filter cycles through the effects', run(c, "RC.fx") === 'bw');
  run(c, "RC.beauty=true;RC.fx='bw'"); ok('Beauty and Filter are baked into what is recorded', run(c, "recFilter()").includes('grayscale') && run(c, "recFilter()").includes('blur(.4px)'));
  run(c, "RC.beauty=false;RC.fx='none'"); ok('no filter = plain video', run(c, "recFilter()") === 'none');
  run(c, "RC.t0=Date.now()-3725000;recTick()"); ok('the REC clock shows hours:minutes:seconds', run(c, "$('#rct').textContent") === '01:02:05' && run(c, "hms(59)") === '00:00:59');
  run(c, "RC.q=1080;recAct('hd')"); ok('HD toggles 1080p and 720p', run(c, "RC.q") === 720);
  ok('no recording support or no camera never crashes the app', run(c, "recMime()") === '' && (run(c, "RC.stream=null;recGo()"), c.__t.some(x => x.includes('camera is not ready'))));
  // ---------- video editor ----------
  const ed = run(c, "edHTML('editor')");
  ok('Video Editor: preview, Trim, Effects, Subtitles, Music, Quality and Save', ['Video Editor', 'Trim', 'Effects', 'Subtitles', 'Music', 'Quality', "data-z='ed:save'", "id='edv'"].every(x => ed.includes(x)));
  ok('Add Effects and Compress show only what they need', (run(c, "edHTML('effects')").match(/ hidden/g) || []).length > (ed.match(/ hidden/g) || []).length && run(c, "edHTML('compress')").includes('480p (smallest file)'));
  ok('subtitles appear only while their time is on', run(c, "cueAt([{t:'Hi',a:1,b:4}],2)") === 'Hi' && run(c, "cueAt([{t:'Hi',a:1,b:4}],4.5)") === '');
  run(c, "ED={subs:[],e:20,s:0,fx:'none',mus:null};$('#edst').value='Hello';$('#edv').currentTime=5;edAct('addsub')");
  ok('a subtitle can be added at the current time (3 seconds) and removed', run(c, "ED.subs[0].t") === 'Hello' && run(c, "ED.subs[0].a") === 5 && run(c, "ED.subs[0].b") === 8 && (run(c, "edAct('delsub','0')"), run(c, "ED.subs.length") === 0));
  run(c, "edAct('fx','bw');edAct('mus','chill')"); ok('effects and music are chosen in the editor', run(c, "ED.fx") === 'bw' && run(c, "ED.mus.k") === 'chill');
  const lines = []; c.__cx = { measureText: t => ({ width: String(t).length * 10 }), strokeText: () => {}, fillText: t => lines.push(t) };
  run(c, "drawSub(__cx,'aaaa bbbb cccc dddd eeee',200,400)"); ok('long subtitles wrap onto several lines inside the picture', lines.length >= 2);
  ok('saving is real-time re-encoding with the filter, subtitles and music baked in', html.includes('captureStream(30)') && html.includes('SYN_OUT=dest') && html.includes('drawSub(cx,sb,W,H)'));
  // ---------- one click handler for everything ----------
  c.__w.length = 0; click(c, { z: 'ait:script' }); ok('tapping a tool opens its cost sheet', c.__w[0] && c.__w[0].includes('AI Script'));
  click(c, { z: 'rtab:studio' }); ok('tabs switch screens', run(c, "RC.tab") === 'studio');
  click(c, { z: 'cs:studio' }); ok('the Create a Short page links to AI Studio', run(c, "RC.tab") === 'studio');
  ok('the new pages are full-screen and the record button animates', html.includes('.sheet.cs{top:0!important') && html.includes('.rec.isrec .recbtn i'));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
