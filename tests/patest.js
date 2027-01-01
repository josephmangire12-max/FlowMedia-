const fs=require('fs'),vm=require('vm');const src=fs.readFileSync(process.env.APP_JS,'utf8');
const cache={};const L={};
const el=()=>({insertAdjacentHTML(){},play(){return Promise.resolve()},pause(){},innerHTML:'',dataset:{},style:{},hidden:false,value:'',textContent:'',checked:true,files:[],classList:{toggle(){},add(){},remove(){}},append(){},remove(){},querySelector(){return null},querySelectorAll(){return[]},addEventListener(){},getBoundingClientRect(){return{left:0,top:0,width:400,height:800}}});
const doc={querySelector:s=>cache[s]||(cache[s]=el()),querySelectorAll:()=>[],addEventListener(t,f){(L[t]=L[t]||[]).push(f)},createElement:()=>el(),documentElement:{dataset:{}},head:{querySelector:()=>null,append(){}}};
const ctx={document:doc,window:{AudioContext:function(){}},localStorage:{getItem:()=>null,setItem(){}},matchMedia:()=>({matches:false}),structuredClone:x=>JSON.parse(JSON.stringify(x)),fetch:async()=>{throw 1},navigator:{},URL:class{constructor(u){const m=String(u).match(/^(https?:)\/\/([^/]+)/);if(!m)throw new Error('bad url');this.protocol=m[1];this.origin=m[0]}static createObjectURL(){return 'blob:x'}},AbortController:class{constructor(){this.signal={}}abort(){}},IntersectionObserver:function(){this.observe=()=>{}},location:{protocol:'file:'},setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,console,Math,Date,JSON,Promise,Set,Object,Array,String,Number};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);try{vm.runInContext("PAY_SOON=false;S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()}",ctx)}catch(e){}
const run=c=>vm.runInContext(c,ctx);
const click=(ds)=>{const t={dataset:ds,closest:()=>t,tagName:'BUTTON',matches:()=>true};(L.click||[]).forEach(f=>f({target:t,stopPropagation(){}}))};
const set=(id,v)=>run(`$('${id}').value=${JSON.stringify(v)}`);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ok=(n,v)=>console.log((v?'PASS':'FAIL').padEnd(5),n);
 run("S.me.name='Me'");
 // create flow
 run("S.ov='pacreate';PADR={sel:['Amina'],name:'',desc:'',rules:'',cat:'Business'}");
 set('#pan','Team Alpha');set('#pac','Business');set('#pad','Desc');set('#par','');
 click({act:'pacreate2'});
 ok('create blocked with <3 members, shows error',run("$('#paer2').textContent").includes('at least 2 more')&&run("S.pas.length")===2);
 click({pasel:'Kevin'});set('#pan','Team Alpha');
 click({act:'pacreate2'});
 ok('account created with 3 members',run("S.pas.length")===3&&run("S.pas[2].members.length")===3&&run("S.pas[2].members[0].role")==='owner'&&run("S.ov")==='pa');
 ok('owner can see settings',run("S.patab='about';paView().includes('Who can post')"));
 // chat
 run("S.patab='chat'");set('#pam','Hello team');click({act:'pasend'});
 ok('my message posted',run("S.pas[2].chat.length")===1&&run("S.pas[2].chat[0].me")===true);
 await wait(1700);
 ok('a member auto-replied (demo)',run("S.pas[2].chat.length")===2&&run("S.pas[2].chat[1].by")!=='');
 // pin & delete
 click({pin:String(run("S.pas[2].chat[0].id"))});ok('admin pinned message',run("S.pas[2].chat[0].pin")===true);
 click({pdel:String(run("S.pas[2].chat[1].id"))});ok('admin deleted a message',run("S.pas[2].chat.length")===1);
 // members
 set('#pamn','Brian');click({act:'paadd'});ok('member added (4)',run("S.pas[2].members.length")===4);
 click({pam:'rm:3'});ok('member removed (3)',run("S.pas[2].members.length")===3);
 click({pam:'rm:2'});ok('cannot go below 3 members',run("S.pas[2].members.length")===3);
 click({pam:'role:1'});ok('promoted to admin',run("S.pas[2].members[1].role")==='admin');
 // settings
 click({paset:'post:admins'});ok('post permission changed',run("S.pas[2].set.post")==='admins');
 click({paset:'post:all'});
 // text post
 run("S.patab='posts';PATY='text'");set('#pat','First post!');click({act:'papost'});
 ok('text post in account feed',run("S.posts.filter(p=>p.pa===S.pas[2].id).length")===1&&run("S.posts[0].author")==='Me'&&run("S.posts[0].by")==='Team Alpha');
 // product post
 run("PATY='product'");set('#pat','Great');set('#pati','Sneakers');set('#papr','25.5');click({act:'papost'});
 ok('product post',run("S.posts[0].type")==='product'&&run("S.posts[0].price")===25.5);
 // ad needs payment 0.99
 run("PATY='ad';S.wallet=2");set('#pati','Big sale');set('#pali','https://example.com');click({act:'papost'});
 ok('ad not published before payment',run("S.posts.filter(p=>p.type==='ad'&&p.pa===S.pas[2].id).length")===0&&run("CK&&CK.kind")==='ad');
 set('#cm','wallet');click({act:'ckpay'});
 ok('ad published after paying $0.99 from wallet',run("S.posts.filter(p=>p.type==='ad'&&p.pa===S.pas[2].id).length")===1&&Math.abs(run("S.wallet")-1.01)<1e-9);
 // join by code
 set('#pagc','FM-SAFI');click({act:'pagjoin'});
 ok('joined seeded account by invite code',run("!!S.pas[0].members.find(m=>m.me)")&&run("S.ov")==='pa');
 run("S.patab='chat'");ok('member can chat in open account',run("paView().includes('Message the group')"));
 run("S.patab='about'");ok('member does not see admin settings',!run("paView().includes('Who can post')"));
 ok('4 members incl. me before leaving',run("S.pas[0].members.length")===4);
 click({act:'paleave'});ok('member can leave when >3 members, 3 remain',!run("S.pas[0].members.find(m=>m.me)")&&run("S.pas[0].members.length")===3);
 run("S.pas[0].members.push({n:'',role:'member',me:true});S.pas[0].members.pop();");
 run("S.pas[1].members.push({n:'',role:'member',me:true});S.pas[1].members.shift();S.paId=S.pas[1].id;S.ov='pa'");
 ok('account with exactly 3 members',run("S.pas[1].members.length")===3);
 click({act:'paleave'});ok('leave blocked when it would drop below 3',!!run("S.pas[1].members.find(m=>m.me)"));
 // delete account two-step
 run("S.paId=S.pas[2].id;S.ov='pa';S.patab='about'");click({act:'padel'});ok('delete needs confirmation',run("S.pas.length")===3);
 click({act:'padel'});ok('account + its posts deleted',run("S.pas.length")===2&&run("S.posts.filter(p=>p.pa===3).length")===0);
 // posts page tabs
 run("S.tab='posts';S.pat='pa'");ok('Accounts tab renders',run("posts()").includes('Create a public account'));
 run("S.pat='feed'");ok('Feed tab has Accounts button',run("posts()").includes("data-pat='pa'"));
 // live home
 run("S.tab='home';S.filter='live'");ok('Live tab renders',run("home()").includes('Create Live'));
 click({act:'live'});console.log('      (live sheet opened without error)');
 process.exit(0);
})().catch(e=>{console.log('TEST ERROR',e.stack);process.exit(1)});
