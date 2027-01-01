const fs=require('fs');
const src=fs.readFileSync(process.env.APP_JS,'utf8');
const els={};
function El(){return {innerHTML:'',dataset:{},style:{},classList:{toggle(){},add(){}},append(){},remove(){},insertAdjacentHTML(){},querySelector(){return null},querySelectorAll(){return[]},addEventListener(){},scrollTop:0,files:[],value:'',textContent:''}}
global.document={querySelector:()=>El(),querySelectorAll:()=>[],addEventListener(){},createElement:()=>El(),documentElement:{dataset:{}}};
global.window={AudioContext:function(){}};
global.localStorage={getItem:()=>null,setItem(){}};
global.matchMedia=()=>({matches:false});
global.structuredClone=x=>JSON.parse(JSON.stringify(x));
global.setTimeout=()=>0;global.setInterval=()=>0;global.IntersectionObserver=function(){this.observe=()=>{}};
global.navigator={};global.URL={createObjectURL:()=>'blob:x'};
try{
 eval(src+`;PAY_SOON=false;S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()};
 ;for(const t of ['home','dl','posts','me']){S.tab=t;const h=({home,dl,posts,me})[t]();if(!h||h.includes('undefined'))console.log('WARN',t,h.includes('undefined'))}
 S.sq='dar';S.sales=[{t:'x',b:'A',amt:1,fee:.01,net:.99,d:'1'}];for(const o of ['shorts','user','chat','msgs','list','prem','creator','upload','wallet']){S.pu='Safi Space';S.chat='Safi Space';S.dm['Safi Space']=[{m:1,t:'hi'}];S.creator=S.creator||{name:'Me',cat:'Music',price:1.99};S.up={type:'video',plan:'free'};S.ov=o;const h=overlay();if(!h||h.includes('undefined'))console.log('WARN overlay',o)}
 S.ov=null;
 // non-creator dashboard, wallet tab, me, lib, settings, watch html
 S.creator=null;S.ov='creator';S.stab='ov';let a1=overlay();S.stab='wl';let a2=overlay();
 if(!a1.includes('Become a Creator')||!a2.includes('Wallet balance'))console.log('WARN studio non-creator');
 S.creator={name:'Me',cat:'Music',price:1.99};S.stab='wl';let a3=overlay();if(!a3.includes('Wallet balance')||!a3.includes('Withdraw'))console.log('WARN studio wallet tab');
 S.ov='lib';for(const k of ['dl','liked','posts']){S.libTab=k;if(overlay().includes('undefined'))console.log('WARN lib',k)}
 S.ov='settings';if(overlay().includes('undefined'))console.log('WARN settings');
 S.tab='me';const mh=me();if(mh.includes('undefined')||mh.includes('Wallet —'))console.log('WARN me');if((mh.match(/data-act=/g)||[]).length>8)console.log('too many buttons',(mh.match(/data-act=/g)||[]).length);console.log('profile buttons:',(mh.match(/data-act=/g)||[]).length);
 PL={m:S.media[0],v:undefined,R:RES,t:0,q:'auto',bw:3000,dur:100};const wh=watchHTML(S.media[0]);if(wh.includes('undefined'))console.log('WARN watch');console.log('upnext items',(wh.match(/data-watch=/g)||[]).length);PL=null;
 S.sq='dar';console.log(shortList().map(s=>s.id+':'+sScore(s,'dar')).join(' '));S.sq='';const pc=postCard(S.posts.find(p=>p.type==='product'));if(pc.includes('undefined'))console.log('WARN postCard');console.log('SMOKE_OK');`);
}catch(e){console.log('ERR',e.message)}
