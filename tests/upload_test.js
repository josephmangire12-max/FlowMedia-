// Videos go through the videos API: listing split (shorts / normal), uploading with progress, relay fallback, errors.
const { makeCtx, run, click, set, wait, tester } = require('./harness');
const { ok, done } = tester();
const LIST = [
  { id: 'l1', name: 'Football_Edits_Tutorial(0).mp4', stream_url: 'https://cdn/l1.mp4', thumbnail_url: 't1' },
  { id: 'l2', name: 'Maher_Zain_-_Rahmatun_(Official_Music_Video)(0).mp4', stream_url: 'https://cdn/l2.mp4', thumbnail_url: 't2' },
  { id: 'l3', name: 'African_Funny_Moments_Fails(0).mp4', stream_url: 'https://cdn/l3.mp4', thumbnail_url: 't3' },
  { id: 's1', name: 'FM-S__comedy__Alice__prank time.mp4', stream_url: 'https://cdn/s1.mp4', thumbnail_url: 'ts1' },
  { id: 'v1', name: 'FM-V__movies__Bob__My short film.mp4', stream_url: 'https://cdn/v1.mp4', thumbnail_url: 'tv1' },
  { id: 'p1', name: 'FM-P__general__Carol__post video.mp4', stream_url: 'https://cdn/p1.mp4', thumbnail_url: '' },
  { id: 's2', name: 'FM-S__food__Dave__pilau recipe #food.mp4', stream_url: 'https://cdn/s2.mp4', thumbnail_url: 'ts2' }];
const J = (o, st = 200) => ({ ok: st < 300, status: st, json: async () => o });
function server(state = {}) {
  state.calls = [];
  return async (u, o) => {
    state.calls.push([o && o.method || 'GET', u, o && o.body]);
    if (u.includes('/api/videos?id=')) return J({ videos: [{ id: 'f9', stream_url: 'https://cdn/f9.mp4', thumbnail_url: 'tf9' }] });
    if (u.includes('/api/videos')) return J({ videos: LIST });
    if (u.endsWith('/api/upload/prepare')) return state.prepare ? state.prepare() : J({ upload_url: 'https://store/x', mime_type: 'video/mp4', complete_url: 'http://api/complete/f1', relay_url: '/api/upload/relay/tok' });
    if (u.endsWith('/api/upload/complete')) return state.complete ? state.complete() : J({ file: { id: 'f1', name: 'x.mp4', stream_url: 'https://cdn/f1.mp4', thumbnail_url: 'https://cdn/f1.jpg' } });
    return J({}, 404);
  };
}
const CFG = { proxyOnly: true, serverUrl: 'http://srv', firstLimit: 5, fetchLimit: 5, maxApiVideos: 10, startReducingAfter: 0, minApiVideos: 3, reducePerCommunityVideo: 2 };
const boot = (state, opts) => { const c = makeCtx(CFG, server(state), opts); run(c, "S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()}"); return c };
(async () => {
  // ---------- names (where a video is filed) ----------
  const c0 = makeCtx({}, server());
  ok('name: short / video / post + category + author + title', run(c0, "mkName('S','comedy','Alice','my title','mp4')") === 'FM-S__comedy__Alice__my title.mp4');
  ok('name is cleaned (no "__", slashes, newlines)', run(c0, "mkName('V','nope','Ali__ce','A/B__C\\nD','mp4')") === 'FM-V__general__Ali_ce__A B_C D.mp4');
  ok('name can be read back', JSON.stringify(run(c0, "parseName('FM-S__comedy__Ali_ce__A B_C.mp4')")) === '{"k":"S","cat":"comedy","author":"Ali_ce","text":"A B_C"}' && run(c0, "parseName('Normal video.mp4')") === null);
  ok('uploads are OFF without the server (no key in the browser)', run(c0, "UP_ON") === false);
  ok('short limit is 7 minutes', run(c0, "SHORT_MAX") === 420 && require('fs').readFileSync(process.env.APP_JS, 'utf8').includes('Shorts can be up to 7 minutes'));
  // ---------- listing: shorts and normal videos each in their own place ----------
  const st = {}, c = boot(st); await wait(150);
  const R = s => run(c, s);
  ok('uploads are ON with the server', R("UP_ON") === true);
  ok('shorts (FM-S) go to the Shorts feed with author, caption, category and thumbnail', R("S.shorts.filter(s=>s.api).map(s=>[s.id,s.by,s.txt,s.cat,s.cover].join('|')).sort().join(';')") === 'api_s1|Alice|prank time|comedy|ts1;api_s2|Dave|pilau recipe #food|food|ts2');
  ok('normal videos stay in Home; a community video shows its author and title', R("S.media.some(m=>m.id==='api_v1'&&m.by==='Bob'&&m.title==='My short film'&&m.cat==='movies'&&m.u===1)"));
  ok('library videos are filed by their names (football->Sports, music->Music, funny->Comedy)', R("['l1','l2','l3'].map(i=>S.media.find(m=>m.id==='api_'+i).cat).join()") === 'sports,music,comedy');
  ok('no mix-up: shorts are not in Home, videos not in Shorts, post media hidden', !R("S.media.some(m=>/s1|s2|p1/.test(m.id))") && !R("S.shorts.some(s=>/l1|v1|p1/.test(s.id))"));
  R("S.shorts.unshift({id:5,by:'Alice',fid:'s1',txt:'mine',vid:true,src:'blob:x'});syncApi()");
  ok('my own copy replaces the listed one (no duplicate)', R("S.shorts.filter(s=>s.txt==='prank time').length") === 0 && R("S.shorts.some(s=>s.fid==='s1')"));
  R("for(let i=0;i<10;i++)S.media.push({id:1000+i,title:'u'+i,by:'u',type:'video',v:0,d:0,g:0});syncApi()");
  ok('API library shrinks as the community grows (min 3), community videos stay', R("S.media.filter(m=>m.api&&!m.u).length") === 3 && R("S.media.some(m=>m.id==='api_v1')"));
  // ---------- uploading ----------
  const s2 = {}, u = boot(s2); await wait(100); const U = s => run(u, s);
  u.__p = []; const r = await U("apiUpload('blob:abc',{kind:'short',cat:'comedy',title:'my title',author:'Alice',onProgress:p=>__p.push(p)})");
  const prep = JSON.parse(s2.calls.find(x => x[1].endsWith('/api/upload/prepare'))[2]);
  ok('1) asks the server for permission with the right name, size and type', prep.name === 'FM-S__comedy__Alice__my title.mp4' && prep.size_bytes === 1000 && prep.mime_type === 'video/mp4');
  ok('2) the file goes straight to the storage URL (no key), with progress', u._puts[0].url === 'https://store/x' && u._puts[0].headers['content-type'] === 'video/mp4' && u.__p.includes(50) && u.__p.includes(100));
  ok('3) the server finishes the upload and returns the playable URL', r.id === 'f1' && r.url === 'https://cdn/f1.mp4');
  const s3 = {}, u3 = boot(s3, { xhr: x => x.u === 'https://store/x' ? { fail: true } : {} }); await wait(100);
  await run(u3, "apiUpload('blob:abc',{kind:'video',cat:'movies',title:'t',author:'a'})");
  ok('if direct storage is blocked, it retries through our server', u3._puts.length === 2 && u3._puts[1].url === 'http://srv/api/upload/relay/tok');
  const s4 = { prepare: () => J({ error: 'Too many uploads' }, 429) }, u4 = boot(s4); await wait(100);
  let msg = ''; try { await run(u4, "apiUpload('blob:abc',{kind:'short',title:'t',author:'a'})") } catch (e) { msg = e.message }
  ok('a refusal shows the server\u2019s real message', msg === 'Too many uploads');
  const s5 = { complete: () => J({ file: { id: 'f9' } }) }, u5 = boot(s5); await wait(100);
  const r5 = await run(u5, "apiUpload('blob:abc',{kind:'video',title:'t',author:'a'})");
  ok('if the URL is not ready yet it is looked up by id', r5.id === 'f9' && r5.url === 'https://cdn/f9.mp4');
  // ---------- posting a short end to end ----------
  const s6 = {}, p = boot(s6); await wait(100);
  run(p, "NS={fx:'none',mus:null,src:'blob:vid',vid:true,ct:0,ot:'',busy:0}"); set(p, '#scap', 'Funny prank vichekesho'); set(p, '#scs', 'auto');
  click(p, { act: 'postshort2' }); await wait(300);
  const sh = JSON.parse(run(p, "JSON.stringify(S.shorts.find(s=>s.fid==='f1')||null)"));
  ok('short: uploaded, stored by the API, category chosen automatically', sh && sh.src === 'https://cdn/f1.mp4' && sh.up === 1 && sh.cat === 'comedy' && sh.vid === true);
  const s7 = { prepare: () => J({ error: 'Server busy' }, 503) }, q = boot(s7); await wait(100);
  run(q, "NS={fx:'none',mus:null,src:'blob:vid',vid:true,ct:0,ot:'',busy:0}"); set(q, '#scap', 'x'); const before = run(q, "S.shorts.length");
  click(q, { act: 'postshort2' }); await wait(300);
  ok('short: on failure nothing is posted, the message is shown and the button works again', run(q, "S.shorts.length") === before && run(q, "$('#serr').textContent").includes('Server busy') && run(q, "$('#spost').disabled") === false);
  run(p, "NS={fx:'none',mus:null,src:'blob:vid',vid:true,ct:0,ot:'',busy:0}"); set(p, '#scap', 'x'); set(p, '#scs', 'dance'); click(p, { act: 'postshort2' }); await wait(300);
  ok('short: a manually chosen category wins over auto', run(p, "S.shorts[0].cat") === 'dance');
  // ---------- creator video ----------
  const s8 = {}, v = boot(s8); await wait(100);
  run(v, "S.vids.unshift({id:77,title:'Film',cat:'movies',prem:false,src:'blob:film',g:1,st:'up',p:0,ren:[],views:0,valid:0,watch:0,likes:0,cm:0,earn:0});procUp(S.vids[0])"); await wait(150);
  ok('creator video: stored through the API (FM-V + category), ready to play from the URL', run(v, "S.vids[0].src") === 'https://cdn/f1.mp4' && run(v, "S.vids[0].fid") === 'f1' && JSON.parse(s8.calls.find(x => x[1].endsWith('/api/upload/prepare'))[2]).name === 'FM-V__movies__' + 'User__Film.mp4');
  const s9 = { prepare: () => J({ error: 'No space' }, 507) }, w = boot(s9); await wait(100);
  run(w, "S.vids.unshift({id:78,title:'Film2',cat:'movies',src:'blob:film',g:1,st:'up',p:0,ren:[],views:0,valid:0,watch:0,likes:0,cm:0,earn:0});procUp(S.vids[0])"); await wait(150);
  ok('creator video: failure is shown, not hidden', run(w, "S.vids[0].st") === 'fail' && run(w, "S.vids[0].stage").includes('No space'));
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
