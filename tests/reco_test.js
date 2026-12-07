// Categories, automatic classification, first-run interests screen, learning and ranking.
const { makeCtx, run, click, set, wait, tester } = require('./harness');
const { ok, done } = tester();
const noApi = async () => ({ ok: false, status: 404, json: async () => ({}) });
(async () => {
  const c = makeCtx({}, noApi), R = s => run(c, s);
  // ---------- automatic category ----------
  const cases = [['Football goal highlights from last night', 'sports'], ['Mapishi ya pilau na nyama tamu', 'food'], ['Vichekesho vya wiki hii prank', 'comedy'], ['New amapiano remix by DJ Sky', 'music'], ['Learn to dance #dance #choreo', 'dance'],
    ['How to fix your car engine', 'auto'], ['Trip to Zanzibar', 'travel'], ['Habari za leo uchaguzi bunge', 'news'], ['Mazoezi ya gym na diet', 'fitness'], ['Kanisa maombi sermon', 'faith'], ['DIY wood craft tutorial', 'diy'],
    ['Oddly satisfying slime ASMR', 'satisfying'], ['Maher_Zain_-_Rahmatun_Lil\u2019Alamin_(Official_Music_Video)(0).mp4', 'music'], ['#gaming', 'gaming'], ['Biashara ya mtaji mdogo na pesa', 'business']];
  const bad = cases.filter(([t, e]) => R(`classify(${JSON.stringify(t)}).cat`) !== e);
  ok('classifier: ' + (cases.length - bad.length) + '/' + cases.length + ' English + Swahili examples' + (bad.length ? ' (wrong: ' + bad.map(b => b[0].slice(0, 20)).join('; ') + ')' : ''), !bad.length);
  ok('whole-word rule: "party" is not Art', R("classify('We party all night long').cat") !== 'art');
  ok('nothing recognised -> General, and uploads fall back to "vlogs"', R("classify('xyzzy qwerty').cat")==='general'&&R("autoCat('xyzzy qwerty')")==='vlogs');
  ok('...or to the uploader\u2019s first interest', (R("S.pref=PFD();S.pref.ints=['music']"), R("autoCat('xyzzy qwerty')")) === 'music');
  ok('27 selectable categories (the 17 from the TikTok screens + 10 more), plus General', R("CATL.filter(c=>c[0]!=='general').length")===27&&['Animals','Comedy','Travel','Food','Sports','Beauty & Style','Art','Gaming','Science & Education','Dance','DIY','Auto','Music','Life Hacks','Oddly Satisfying','Outdoors','Fandom'].every(n=>R(`CATL.some(c=>c[1]==='${n.replace("'","\\'")}')`)));
  // ---------- first-run screen like TikTok's ----------
  const f = makeCtx({}, noApi), F = s => run(f, s);
  F("render()");
  ok('a new person is shown the interests screen first', F("S.ov")==='interests');
  const v0 = F("intView()");
  ok('screen text, 27 choices, "Continue (0/3)" disabled, Skip', v0.includes('What would you like to watch on FlowMedia?')&&(v0.match(/data-int=/g)||[]).length===27&&v0.includes('Continue (0/3)')&&v0.includes('disabled')&&v0.includes('Skip for now'));
  click(f, { int: 'comedy' }); click(f, { int: 'food' });
  ok('2 chosen -> "Continue (2/3)" still disabled', F("INTD.size")===2&&F("$('#intgo').textContent")==='Continue (2/3)'&&F("$('#intgo').disabled")===true);
  click(f, { int: 'music' });
  ok('3 chosen -> button enabled', F("$('#intgo').disabled")===false&&F("$('#intgo').textContent")==='Continue');
  click(f, { act: 'intgo' });
  ok('Continue saves interests, starts the feed learning with them, closes the screen', F("PF().done&&PF().ints.join()")==='comedy,food,music'&&F("PF().cats.comedy")===6&&F("S.ov")===null);
  F("render()"); ok('and it never comes back by itself', F("S.ov")===null);
  click(f, { act: 'myint' });
  ok('Settings > My interests reopens it in edit mode', F("S.ov")==='interests'&&F("S.intEdit")===true&&F("intView()").includes('Save'));
  click(f, { int: 'food' }); click(f, { int: 'travel' }); click(f, { act: 'intgo' });
  ok('editing swaps interests and their starting weight', F("PF().ints.join()")==='comedy,music,travel'&&F("PF().cats.food")===0&&F("PF().cats.travel")===6&&F("S.ov")==='settings');
  const k = makeCtx({}, noApi); run(k, "render()"); click(k, { act: 'intskip' });
  ok('Skip is allowed (feed starts neutral)', run(k, "PF().done&&PF().ints.length===0&&S.ov===null"));
  // ---------- learning + ranking ----------
  const g = makeCtx({}, noApi), G = s => run(g, s);
  G("S.pref=PFD();S.pref.done=true;const now=Date.now();S.shorts=[];['comedy','food','sports'].forEach(c=>{for(let i=1;i<=6;i++)S.shorts.push({id:c+i,by:'u_'+c+i,txt:'clip '+i,cat:c,likes:5,ts:now,src:'x',vid:true})})");
  ok('no history: nothing preferred', G("affin(S.shorts[0])")===G("affin(S.shorts[7])"));
  G("['comedy1','comedy2','comedy3'].forEach(id=>learnView(S.shorts.find(s=>s.id===id),60,0));learnLike(S.shorts.find(s=>s.id==='comedy1'));learnView(S.shorts.find(s=>s.id==='food1'),1,0)");
  ok('watching comedy for a long time + a like raises Comedy a lot', G("PF().cats.comedy")>20);
  ok('a quick skip never goes below zero', G("PF().cats.food")===0);
  ok('unseen comedy scores far above unseen food', G("affin(S.shorts.find(s=>s.id==='comedy5'))-affin(S.shorts.find(s=>s.id==='food5'))")>1.8);
  const top = JSON.parse(G("JSON.stringify(rankList(S.shorts).slice(0,3).map(s=>s.id))"));
  ok('the feed now starts with comedy you have not seen: ' + top.join(','), top.every(id => /^comedy[456]$/.test(id)));
  G("PF().ts=Date.now()-14*864e5;pfDecay()");
  ok('old behaviour fades (14 days = 1/4 of the weight)', G("PF().cats.comedy")<7&&G("PF().cats.comedy")>3);
  // keep watching: the rest of the open feed is re-ordered live
  G("PF().cats={};learnView(S.shorts.find(s=>s.id==='sports1'),90,100)");
  const mk = id => ({ dataset: { sid: id }, classList: { contains: c => c === 'sh' }, nextElementSibling: null, parentNode: null });
  const secs = ['food6', 'food1', 'comedy1', 'food2', 'sports2', 'comedy2', 'sports3'].map(mk), par = { children: secs, appendChild(n) { this.children = this.children.filter(x => x !== n); this.children.push(n); this.children.forEach((x, i) => { x.nextElementSibling = this.children[i + 1] || null }) } };
  secs.forEach(s => { s.parentNode = par }); par.appendChild(secs[0]); par.children = secs; secs.forEach((x, i) => { x.nextElementSibling = secs[i + 1] || null });
  g.__secs = secs; G("reorderAhead(__secs[0])");
  const order = par.children.map(s => s.dataset.sid);
  ok('while watching, upcoming videos are re-ordered toward what you watch: ' + order.slice(1, 4).join(','), /^sports/.test(order[1]) && /^sports/.test(order[2]));
  // Home: category filter, ordering hint, other-videos list
  G("S.pref=PFD();S.pref.done=true;setInterests(['food','music','sports']);S.media=[{id:101,title:'Comedy title',by:'a',type:'video',cat:'comedy',v:0,d:0,g:0},{id:102,title:'Food title',by:'b',type:'video',cat:'food',v:0,d:0,g:1},{id:103,title:'More comedy',by:'c',type:'video',cat:'comedy',v:0,d:0,g:2}]");
  ok('"For you" row lists your interests first', G("catChips()").indexOf('Food')<G("catChips()").indexOf('Animals')&&G("catChips()").includes('For you'));
  G("S.tab='home';S.filter='all';S.hcat='comedy'");
  ok('choosing a category filters Home to it', G("home()").includes('Comedy title')&&!G("home()").includes('Food title'));
  G("S.hcat=''");
  ok('cards show the category instead of "video"', G("thumb(S.media[0])").includes('Comedy'));
  ok('"Up next" prefers the same category', G("relList(S.media[0])[0].id")===103);
  // ---------- posts get a category automatically ----------
  const p = makeCtx({}, noApi), P = s => run(p, s);
  P("S.pref=PFD();S.pref.done=true;S.pt='text'"); set(p, '#np', 'Funny prank vichekesho kwa watu'); click(p, { act: 'post2' });
  ok('a text post is filed under Comedy by itself', P("S.posts[0]&&S.posts[0].cat")==='comedy');
  P("S.pt='product'"); set(p, '#np', 'New'); set(p, '#ptitle', 'Football boots size 42'); set(p, '#pprice', '25'); click(p, { act: 'post2' });
  ok('a product is filed by its name (Sports)', P("S.posts[0].type==='product'&&S.posts[0].cat")==='sports');
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
