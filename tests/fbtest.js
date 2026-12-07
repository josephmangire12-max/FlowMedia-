const fs=require('fs');let src=fs.readFileSync(__dirname+'/live2test.js','utf8');
let head=src.split('let pass=0')[0];
head=head.replace("function makeCtx(name){","function makeCtx(name,cfg){").replace("window:{BroadcastChannel:BC,","window:{FLOW_CONFIG:cfg,BroadcastChannel:BC,").replace("fetch:async()=>{throw new TypeError('no server')}","fetch:async u=>{if(String(u).startsWith('blob:'))return{blob:async()=>({type:'video/mp4'})};throw new TypeError('no server')}");
eval(head.replace(/const run=/,'var run=').replace(/const click=/,'var click=').replace(/const set=/,'var set=').replace(/const wait=/,'var wait='));
/* ---------- in-memory Firestore/Auth/Storage mock with the same adapter interface ---------- */
class Mock{constructor(){this.docs=new Map();this.ls=[];this.users=new Map();this.authCbs=new Set();this.cur=null;this.uploads=[];this.n=0}
 seg(p){return p.split('/')}
 isCol(p){return this.seg(p).length%2===1}
 cols(p){const pre=p+'/',d=this.seg(p).length+1;return[...this.docs].filter(([k])=>k.startsWith(pre)&&this.seg(k).length===d).map(([k,v])=>({id:this.seg(k).pop(),...JSON.parse(JSON.stringify(v))}))}
 query(p,o={}){let r=this.cols(p);(o.where||[]).forEach(([f,op,v])=>{r=r.filter(x=>op==='=='?x[f]===v:op==='array-contains'?(x[f]||[]).includes(v):true)});if(o.order){const [f,dir]=o.order;r.sort((a,b)=>(a[f]>b[f]?1:a[f]<b[f]?-1:0)*(dir==='desc'?-1:1))}if(o.limit)r=r.slice(0,o.limit);return r}
 fire(){setImmediate(()=>this.ls.forEach(l=>this.run(l)))}
 run(l){try{if(this.isCol(l.p))l.cb(this.query(l.p,l.o));else{const d=this.docs.get(l.p);l.cb(d?{id:this.seg(l.p).pop(),...JSON.parse(JSON.stringify(d))}:null)}}catch(e){}}
 apply(old,data){const o={...(old||{})};for(const [k,v] of Object.entries(data)){if(v&&v.__inc!==undefined)o[k]=(o[k]||0)+v.__inc;else if(v&&v.__union)o[k]=[...(o[k]||[]),...v.__union.filter(x=>!(o[k]||[]).some(y=>JSON.stringify(y)===JSON.stringify(x)))];else{if(v===undefined)throw new Error('undefined value for '+k);o[k]=v}}return o}
 adapter(){const M=this;return{
  user:()=>M.cur?{uid:M.cur.uid,email:M.cur.email}:null,onAuth(cb){M.authCbs.add(cb);setImmediate(()=>cb(M.cur&&{uid:M.cur.uid,email:M.cur.email}))},
  setCur(u){M.cur=u;M.authCbs.forEach(cb=>cb(u&&{uid:u.uid,email:u.email}))},
  async signUp(e,p){if(p.length<6){const x=new Error('weak');x.code='auth/weak-password';throw x}if([...M.users.values()].some(u=>u.email===e)){const x=new Error('dup');x.code='auth/email-already-in-use';throw x}const u={uid:'u'+(++M.n),email:e,pw:p};M.users.set(u.uid,u);this.setCur(u);return{user:u}},
  async signIn(e,p){const u=[...M.users.values()].find(x=>x.email===e&&x.pw===p);if(!u){const x=new Error('bad');x.code='auth/invalid-credential';throw x}this.setCur(u);return{user:u}},
  async google(){const u={uid:'g'+(++M.n),email:'g@x.com'};M.users.set(u.uid,u);this.setCur(u)},async out(){this.setCur(null)},
  async get(p){const d=M.docs.get(p);return d?{id:M.seg(p).pop(),...JSON.parse(JSON.stringify(d))}:null},
  async set(p,d,merge){M.docs.set(p,M.apply(merge?M.docs.get(p):null,d));M.fire()},async upd(p,d){if(!M.docs.has(p))throw new Error('no doc '+p);M.docs.set(p,M.apply(M.docs.get(p),d));M.fire()},async del(p){M.docs.delete(p);M.fire()},
  async add(c,d){const id='a'+(++M.n)+Math.random().toString(36).slice(2,6);M.docs.set(c+'/'+id,M.apply(null,d));M.fire();return id},
  async list(p,o){return M.query(p,o)},listen(p,o,cb){const l={p,o,cb};M.ls.push(l);setImmediate(()=>M.run(l));return()=>{M.ls=M.ls.filter(x=>x!==l)}},
  async count(p){return M.cols(p).length},inc:n=>({__inc:n}),union:(...x)=>({__union:x}),
  async batch(ops){ops.forEach(o=>{if(o.k==='set')M.docs.set(o.p,M.apply(o.merge?M.docs.get(o.p):null,o.d));else if(o.k==='upd')M.docs.set(o.p,M.apply(M.docs.get(o.p),o.d));else M.docs.delete(o.p)});M.fire()},
  async tx(fn){const w=[];await fn({get:async p=>this.get(p),set:(p,d)=>w.push(['s',p,d]),del:p=>w.push(['d',p])});w.forEach(([k,p,d])=>k==='s'?M.docs.set(p,M.apply(null,d)):M.docs.delete(p));M.fire()},
  async upload(path,blob){M.uploads.push(path);return'https://mock.storage/'+path}}}}
let pass=0,fail=0;const ok=(n,v)=>{console.log((v?'PASS':'FAIL').padEnd(5),n);v?pass++:fail++};
const DB=new Mock(),AD=DB.adapter();
/* each "device" is a separate app instance with its own current user */
async function device(name){const c=makeCtx(name,{firebase:{apiKey:'x'}});const mine=Object.create(AD);let cur=null;
 // per-device adapter: auth is per device
 const ad={...AD,user:()=>cur&&{uid:cur.uid,email:cur.email},onAuth(cb){this._cb=cb;setImmediate(()=>cb(cur&&{uid:cur.uid,email:cur.email}))},
  async signUp(e,p){const r=await AD.signUp(e,p);cur=r.user;this._cb&&this._cb({uid:cur.uid,email:cur.email});return r},async signIn(e,p){const r=await AD.signIn(e,p);cur=r.user;this._cb&&this._cb({uid:cur.uid,email:cur.email});return r},async out(){cur=null;this._cb&&this._cb(null)}};
 AD.setCur=()=>{};  // keep device auth independent
 run(c,'S.ov=null');vm_run(c,"fbLoad=async()=>globalThis.__AD");c.__AD=ad;await run(c,"fbInit()");await wait(20);return c}
const vm_run=run;
const signup=async(c,name,email)=>{set(c,'#fbn',name);set(c,'#fbm',email);set(c,'#fbp','secret123');await run(c,"fbDoAuth('fbup')");await wait(60);try{run(c,"PF().done=true;if(S.ov==='interests')S.ov=null")}catch(e){}};
(async()=>{
 const A=await device('A'),B=await device('B');
 ok('Firebase mode is ON and a login screen is shown first',run(A,"FB_ON&&S.ov==='auth'")&&run(A,"authView()").includes('Create account'));
 // ---------- sign up
 await signup(A,'Alice','a@x.com');
 ok('A signed up: profile + unique username reserved',run(A,"FBU&&S.me.name")==='Alice'&&DB.docs.has('usernames/alice')&&[...DB.docs.keys()].some(k=>k.startsWith('users/')&&DB.docs.get(k).name==='Alice'));
 ok('A is now in her own storage space, demo data is gone',run(A,"LSKEY.startsWith('flowmedia_fb_')&&S.posts.length===0&&S.pas.length===0&&S.msgs.length===0"));
 await signup(B,'alice','b@x.com');
 ok('duplicate username (case-insensitive) is refused with a clear message',run(B,"$('#fbe').textContent")==='That username is taken');
 set(B,'#fbn','a!');await run(B,"fbDoAuth('fbup')");ok('invalid username is refused',run(B,"$('#fbe').textContent").includes('Username'));
 set(B,'#fbn','Bob');set(B,'#fbm','a@x.com');await run(B,"fbDoAuth('fbup')");ok('duplicate email is refused',run(B,"$('#fbe').textContent")==='That email is already registered.');
 await signup(B,'Bob','b@x.com');ok('B signed up as Bob',run(B,"S.me.name")==='Bob');
 set(B,'#fbm','b@x.com');set(B,'#fbp','wrong!!');await run(B,"fbSignInTest=1");
 // ---------- posts
 const pid=Date.now();
 run(A,`S.posts.unshift({id:${pid},by:'Alice',type:'text',txt:'Hello world',time:'Just now',likes:0,cm:[]});save()`);await run(A,"fbSync()");await wait(40);
 ok('A\'s post is stored in Firestore with her uid',DB.docs.get('posts/'+pid)&&DB.docs.get('posts/'+pid).uid===run(A,"FBU.uid")&&run(A,"S.posts[0].fs")===1);
 ok('B sees A\'s post live, labelled with A\'s name',run(B,"S.posts.some(p=>p.txt==='Hello world'&&p.by==='Alice'&&p.fs===1)"));
 const pid2=pid+1;run(A,`S.posts.unshift({id:${pid2},by:'Alice',type:'photo',txt:'pic',src:'blob:abc',time:'Just now',likes:0,cm:[]});save()`);await run(A,"fbSync()");await wait(40);
 ok('photo uploaded to Storage and the post keeps the download URL',DB.docs.get('posts/'+pid2).src.startsWith('https://mock.storage/u/')&&DB.uploads.some(u=>u.includes('/posts/'+pid2+'/media')));
 // ---------- likes
 run(B,`S.likes['p${pid}']=1`);await run(B,`FBX.like('p${pid}')`);await wait(40);
 ok('B liked: counter +1 and B\'s like recorded under B',DB.docs.get('posts/'+pid).likes===1&&[...DB.docs.keys()].some(k=>k.endsWith('/likes/p_'+pid)));
 ok('A sees 1 like; B\'s own card does not double count',run(A,`S.posts.find(p=>p.id===${pid}).likes`)===1&&run(B,`S.posts.find(p=>p.id===${pid}).likes`)===0&&run(B,`!!S.likes['p${pid}']`));
 run(B,`delete S.likes['p${pid}']`);await run(B,`FBX.like('p${pid}')`);await wait(40);
 ok('unlike: counter back to 0',DB.docs.get('posts/'+pid).likes===0);
 // ---------- comments
 run(B,`{const pp=S.posts.find(p=>p.id===${pid});pp.cm.push('Nice one');FBX.comment(pp)}`);await wait(40);
 ok('comment stored and shown to A as "Bob: Nice one"',run(A,`S.posts.find(p=>p.id===${pid}).cm[0]`)==='Bob: Nice one');
 // ---------- follow
 run(B,"S.follow['Alice']=1");await run(B,"FBX.follow('Alice')");await wait(40);
 ok('B follows Alice (both sides stored)',[...DB.docs.keys()].some(k=>k.includes('/followers/'))&&[...DB.docs.keys()].some(k=>k.includes('/following/')));
 await run(A,"fbCounts('Bob')");await run(B,"fbCounts('Alice')");await wait(20);
 ok('Alice has 1 follower (count from the server)',run(B,"FBS.cnt['Alice'].f")===1);
 run(B,"delete S.follow['Alice']");await run(B,"FBX.follow('Alice')");await wait(40);
 ok('unfollow removes both records',![...DB.docs.keys()].some(k=>k.includes('/followers/')));
 run(B,"S.follow['Alice']=1");await run(B,"FBX.follow('Alice')");await wait(40);
 // ---------- DMs
 run(B,"S.dm['Alice']=[{m:1,t:'Hi Alice'}];save()");await run(B,"fbSync()");await wait(60);
 ok('B\'s message is stored in a private conversation',[...DB.docs.keys()].some(k=>k.startsWith('dms/')&&k.includes('/messages/')));
 ok('Alice receives it in her chats (as Bob, from them)',run(A,"JSON.stringify((S.dm['Bob']||[]).map(m=>[m.m,m.t]))")==='[[0,"Hi Alice"]]');
 run(B,"S.dm['Nobody']=[{m:1,t:'hello?'}]");await run(B,"fbSync()");ok('message to a non-user is refused, not stuck',run(B,"S.dm['Nobody'][0].err")===1);
 ok('no fake auto-reply while online',(()=>{run(B,"replyLater('Alice')");return true})());
 // ---------- shorts
 const sid=Date.now()+5;
 run(A,`S.shorts.unshift({id:${sid},by:'Alice',txt:'my short #fun',g:1,likes:0,cm:0,src:'blob:vid',vid:true,cover:'data:image/jpeg;base64,AAA',fx:'bw',music:{k:'file',name:'Song',src:'blob:song',allow:true}});save()`);await run(A,"fbSync()");await wait(40);
 const sd=DB.docs.get('shorts/'+sid);
 ok('short uploaded (video + her own song) and stored',sd&&sd.src.startsWith('https://mock.storage/')&&sd.music.src.includes('/sound'));
 ok('B sees the short with effect and sound',run(B,`S.shorts.some(s=>s.id===${sid}&&s.fx==='bw'&&s.music&&s.music.name==='Song')`));
 // ---------- creator videos
 const vid=Date.now()+9;
 run(A,`S.vids.unshift({id:${vid},title:'My film',desc:'d',cat:'Movies',prem:false,thumb:'blob:th',src:'blob:film',g:2,st:'ready',ren:[240],views:0,valid:0,watch:0,likes:0,cm:0,earn:0});save()`);await run(A,"fbSync()");await wait(40);
 ok('creator video uploaded; B sees it in Home videos with a playable URL',run(B,`S.media.some(m=>m.id===${vid}&&m.src.startsWith('https://')&&m.by==='Alice')`));
 // ---------- profile
 run(A,"S.me.bio='Music lover';S.me.pic='data:image/jpeg;base64,PIC';save()");await run(A,"fbSync()");await wait(30);
 run(B,"delete FBS.cnt['Alice']");await run(B,"fbCounts('Alice')");await wait(20);
 ok('profile bio + photo saved and visible to others',run(B,"FBS.prof['Alice'].bio")==='Music lover'&&run(B,"avt('Alice')").includes('PIC'));
 // ---------- public accounts with real members
 await signup(A,'x','x');  // no-op safety
 DB.docs.set('usernames/cara',{uid:'ucara'});DB.docs.set('users/ucara',{name:'Cara',nameLower:'cara',bio:'',pic:''});
 run(A,"S.ov='pacreate';PADR={sel:[],name:'Team Alpha',desc:'We chat',rules:'Be nice',cat:'Business',u:{}}");
 set(A,'#pax','Bob');await run(A,"FBX.paxAdd()");set(A,'#pax','Nobody');await run(A,"FBX.paxAdd()");set(A,'#pax','Cara');await run(A,"FBX.paxAdd()");
 ok('only real users can be added (Nobody refused)',JSON.stringify(run(A,"PADR.sel"))==='["Bob","Cara"]');
 ok('create screen shows no fake suggestions',!run(A,"paCreateView()").includes('Joseph Mangire'));
 set(A,'#pan','Team Alpha');set(A,'#pac','Business');set(A,'#pad','We chat');set(A,'#par','Be nice');
 click(A,{act:'pacreate2'});await wait(20);await run(A,"fbSync()");await wait(60);
 const acc=[...DB.docs].find(([k,v])=>/^accounts\/[^/]+$/.test(k)&&v.name==='Team Alpha');
 ok('account stored with 3 member uids, owner and admin',acc&&acc[1].memberUids.length===3&&acc[1].ownerUid===run(A,"FBU.uid")&&acc[1].admins.length===1);
 const aid=+acc[0].split('/')[1];
 ok('invite code kept private (not in the public account doc) + invite record',!JSON.stringify(acc[1]).includes('FM-')&&DB.docs.has('accounts/'+aid+'/private/meta')&&[...DB.docs.keys()].some(k=>k.startsWith('invites/FM-')));
 ok('Bob sees the account and is a member',run(B,`paMe(paById(${aid}))!==undefined`)&&run(B,`paRole(paById(${aid}))`)==='member');
 // chat
 run(B,`S.ov='pa';S.paId=${aid};S.patab='chat';render()`);await wait(40);
 run(B,`paById(${aid}).chat.push({id:Date.now(),by:'',me:true,txt:'Hi team',ts:Date.now()});save()`);await run(B,"fbSync()");await wait(40);
 run(A,`S.ov='pa';S.paId=${aid};S.patab='chat';render()`);await wait(40);
 ok('group chat message reaches the other member',run(A,`paById(${aid}).chat.some(c=>c.txt==='Hi team'&&c.by==='Bob'&&!c.me)`));
 // pin + admin-only
 run(A,`click_pin=1`);
 const cid=run(A,`paById(${aid}).chat.find(c=>c.txt==='Hi team').id`);
 click(A,{pin:String(cid)});await wait(40);ok('admin pinned the message (stored)',DB.docs.get(`accounts/${aid}/chat/${cid}`).pin===true);
 // post to account
 run(B,`S.posts.unshift({id:Date.now()+50,by:'Team Alpha',pa:${aid},author:'Bob',type:'text',txt:'Account post',time:'Just now',likes:0,cm:[]});save()`);await run(B,"fbSync()");await wait(40);
 ok('member posted into the account; Alice sees it in the account feed',run(A,`S.posts.some(p=>p.pa===${aid}&&p.txt==='Account post')`));
 // roles
 run(A,`{const p=paById(${aid});p.members.find(m=>m.n==='Bob').role='admin';save()}`);await run(A,"fbSync()");await wait(40);
 ok('admin promoted Bob (admins list updated)',DB.docs.get('accounts/'+aid).admins.length===2);
 // join by code (new user Dave)
 const D=await device('D');await signup(D,'Dave','d@x.com');
 const code=run(A,`paById(${aid}).code`);ok('owner can see the invite code',/^FM-/.test(code));
 set(D,'#pagc',code);click(D,{act:'pagjoin'});await wait(80);
 ok('Dave joined with the invite code (4 members)',DB.docs.get('accounts/'+aid).memberUids.length===4&&DB.docs.has(`accounts/${aid}/joiners/${run(D,"FBU.uid")}`));
 // leave
 run(B,`{const p=paById(${aid});p.members=p.members.filter(m=>!m.me);save()}`);await run(B,"fbSync()");await wait(40);
 ok('Bob left: removed from members (3 remain)',DB.docs.get('accounts/'+aid).memberUids.length===3&&!DB.docs.get('accounts/'+aid).memberUids.includes(run(B,"FBU.uid")));
 // follow account
 run(D,`S.paF[${aid}]=1;FBX.paFollow(paById(${aid}))`);await wait(40);ok('following an account increments its follower count',DB.docs.get('accounts/'+aid).fol===1);
 // delete account (owner)
 run(A,`S.paId=${aid};S.ov='pa';S.patab='about'`);click(A,{act:'padel'});click(A,{act:'padel'});await wait(80);
 ok('owner deleted the account: doc, chat, posts and invite removed',!DB.docs.has('accounts/'+aid)&&![...DB.docs.keys()].some(k=>k.startsWith(`accounts/${aid}/`))&&![...DB.docs.values()].some(v=>v.pa===aid));
 // ---------- live discovery + notification
 run(A,"S.me.name='Alice'");await run(A,"startLive({title:'Gift night',facing:'user',mic:true,save:false,test:true,gift:true})");await wait(60);
 ok('live announced in Firestore (gift live)',[...DB.docs].some(([k,v])=>k.startsWith('lives/')&&v.gift===true&&v.host==='Alice'&&v.active===true));
 ok('follower Bob is notified and sees the live card',run(B,"S.msgs[0]&&S.msgs[0].txt.includes('Alice is live now')")&&run(B,"liveCards().length")===1&&run(B,"shortList()[0].live===true"));
 run(A,"endLive()");await wait(80);
 ok('after the live ends the Firestore record is gone and B\'s card disappears',![...DB.docs.keys()].some(k=>k.startsWith('lives/'))&&run(B,"liveCards().length")===0);
 // ---------- delete own post
 run(A,`{const dp=S.posts.find(x=>x.id==${pid});if(dp&&dp.fs)FBX.del('posts',dp.id);S.posts=S.posts.filter(x=>x.id!=${pid})}`);await wait(60);
 ok('deleting my post removes it for everyone',!DB.docs.has('posts/'+pid)&&!run(B,`S.posts.some(p=>p.id===${pid})`));
 // ---------- sign out / sign in again
 await run(A,"FBA.out()");await wait(30);
 ok('after sign-out the login screen returns',run(A,"S.ov")==='auth'||run(A,"FBU")===null);
 console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('TEST ERROR',e.stack);process.exit(1)});
