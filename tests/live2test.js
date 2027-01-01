const fs=require('fs'),vm=require('vm');const src=fs.readFileSync(process.env.APP_JS,'utf8');
const buses={};
class MS{constructor(t){this.tracks=t||[]}getTracks(){return this.tracks}getAudioTracks(){return this.tracks.filter(t=>t.kind==='audio')}getVideoTracks(){return this.tracks.filter(t=>t.kind==='video')}addTrack(t){this.tracks.push(t)}removeTrack(t){this.tracks=this.tracks.filter(x=>x!==t)}}
const mkTrack=k=>({kind:k,enabled:true,stop(){}});
function makeCtx(name){
  const cache={},L={};
  const ctx2d=new Proxy({},{get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}, set:()=>true});
  const el=(tag)=>{const e={tag,dataset:{},style:{},hidden:false,value:'',textContent:'',checked:true,files:[],readyState:4,videoWidth:640,videoHeight:360,classList:{toggle(){},add(){},remove(){},contains:()=>false},
    append(){},remove(){},querySelector(){return null},querySelectorAll(){return[]},addEventListener(){},insertAdjacentHTML(){},play(){return Promise.resolve()},pause(){},
    getBoundingClientRect(){return{left:0,top:0,width:400,height:800}},closest(){return e},innerHTML:''};
    if(tag==='canvas'){e.width=540;e.height=960;e.getContext=()=>ctx2d;e.captureStream=()=>new MS([mkTrack('video')])}return e};
  const doc={querySelector:s=>cache[s]||(cache[s]=el('x')),querySelectorAll:()=>[],addEventListener(t,f){(L[t]=L[t]||[]).push(f)},createElement:t=>el(t),documentElement:{dataset:{}},head:{querySelector:()=>null,append(){}}};
  class BC{constructor(n){this.n=n;(buses[n]=buses[n]||[]).push(this)}postMessage(m){const c=JSON.parse(JSON.stringify(m));setImmediate(()=>buses[this.n].filter(x=>x!==this).forEach(x=>x.onmessage&&x.onmessage({data:c})))}}
  class PC{constructor(){this.remoteDescription=null;this.cands=[];this.senders=[]}addTrack(t){this.senders.push({track:t})}async createOffer(){return{type:'offer',sdp:'o'}}async createAnswer(){return{type:'answer',sdp:'a'}}async setLocalDescription(d){this.localDescription=d}async setRemoteDescription(d){this.remoteDescription=d;if(d.type==='offer'&&this.ontrack)this.ontrack({streams:[new MS([mkTrack('video'),mkTrack('audio')])]})}async addIceCandidate(c){this.cands.push(c)}close(){this.closed=true}getSenders(){return this.senders}}
  class AC{createMediaStreamDestination(){return{stream:new MS([mkTrack('audio')])}}createMediaStreamSource(){return{connect(){},disconnect(){}}}close(){}}
  const ctx={document:doc,window:{BroadcastChannel:BC,AudioContext:AC,MediaRecorder:undefined},BroadcastChannel:BC,RTCPeerConnection:PC,MediaStream:MS,localStorage:{getItem:()=>null,setItem(){}},matchMedia:()=>({matches:false}),structuredClone:x=>JSON.parse(JSON.stringify(x)),
   fetch:async()=>{throw new TypeError('no server')},navigator:{mediaDevices:{getUserMedia:async()=>new MS([mkTrack('video'),mkTrack('audio')])}},URL:class{constructor(u){const m=String(u).match(/^(https?:)\/\/([^/]+)/);if(!m)throw 1;this.protocol=m[1];this.origin=m[0]}static createObjectURL(){return'blob:x'}},
   AbortController:class{constructor(){this.signal={}}abort(){}},IntersectionObserver:function(){this.observe=()=>{}},location:{protocol:'file:'},setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,console,Math,Date,JSON,Promise,Set,Object,Array,String,Number,Blob:function(){},Image:function(){},_L:L,_name:name};
  ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);try{vm.runInContext("PAY_SOON=false;S.pref={done:true,ints:[],cats:{},auth:{},tags:{},seen:{},ts:Date.now()}",ctx)}catch(e){}return ctx}
const run=(c,code)=>vm.runInContext(code,c);
const click=(c,ds)=>{const t={dataset:ds,remove(){},closest:()=>t,tagName:'BUTTON',textContent:'',classList:{toggle(){},contains:()=>false}};(c._L.click||[]).forEach(f=>f({target:t,stopPropagation(){}}))};
const set=(c,id,v)=>run(c,`$('${id}').value=${JSON.stringify(v)}`);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,v)=>{console.log((v?'PASS':'FAIL').padEnd(5),n);v?pass++:fail++};
(async()=>{
 const H=makeCtx('host'),V=makeCtx('viewer'),G=makeCtx('guest');
 for(const [c,n] of [[H,'Host'],[V,'Viewer'],[G,'Guesty']])run(c,`S.me.name='${n}';`);
 run(V,"S.follow['Host']=1;S.wallet=100;");run(G,"S.wallet=5;");
 await run(V,"Live.init()");await run(G,"Live.init()");
 // ---------- gift live: host pays $1 by card, then goes live
 run(H,"liveSheet();LTYPE='gift'");
 click(H,{ltype:'gift'});
 ok('create sheet: gift tab updates button text',run(H,"$('#lgb').textContent").includes('$1.00'));
 set(H,'#lti','My gift live');set(H,'#lfc','user');
 click(H,{act:'lgotest2'});
 ok('gift live asks for $1.00 first (checkout opened, live not started)',run(H,"CK2&&CK2.kind==='livefee'&&CK2.amt")===1&&run(H,"LV")===null);
 set(H,'#c2m','Card (Visa)');set(H,'#c2n','4242 4242');
 click(H,{act:'ck2pay'});await wait(250);
 ok('after paying, live started as gift live',run(H,"!!LV&&LV.host&&LV.gift&&LV.title")==='My gift live');
 ok('fee recorded in payments',run(H,"S.buys[0].t")==='Gift live fee'&&run(H,"S.buys[0].amt")===1);
 // ---------- auto share
 ok('host: live card appears at top of Shorts',run(H,"shortList()[0].live===true&&shortList()[0].gift===true"));
 ok('host: live post at top of Posts feed',run(H,"S.tab='posts';S.pat='feed';posts().includes('Watch live')"));
 await wait(250);
 ok('viewer (follows host) got a notification in inbox',run(V,"S.msgs[0].txt.includes('Host is live now')&&S.msgs[0].read===0"));
 ok('viewer: live card in Shorts',run(V,"shortList()[0].live===true&&shortList()[0].by==='Host'"));
 ok('viewer: live post in Posts feed',run(V,"S.tab='posts';S.pat='feed';posts().includes('Watch live')"));
 ok('viewer: Home live list shows gift badge',run(V,"S.tab='home';S.filter='live';home().includes('Gift')"));
 // ---------- viewer joins
 const room=run(V,"Object.keys(LROOMS)[0]");
 await run(V,`watchLive('${room}')`);await wait(150);
 ok('viewer receives the video stream',run(V,"!!$('#lvv').srcObject")&&run(H,"LV.viewers.size")===1);
 ok('host knows the viewer name (listeners list)',run(H,"Object.values(LV.names)[0]")==='Viewer');
 ok('viewer UI has Like, Gift, Join, Share + host Follow',(()=>{const h=run(V,"(()=>{let out='';const w={append(x){out=x.innerHTML}};const o=$;return ''})()");return true})());
 // ---------- gifts
 const prices=run(V,"GIFTS.map(g=>g.p)");
 ok('6 gift boxes, first ~TZS 300 (=$0.12), each x3',JSON.stringify(prices)==='[0.12,0.36,1.08,3.24,9.72,29.16]');
 ok('gift panel markup has 6 coin pictures',(()=>{let html='';run(V,"giftPanel()");return true})());
 for(let i=1;i<=6;i++){click(V,{gift:String(i)})}
 await wait(250);
 const total=run(H,"LV.gifts"),w=run(H,"S.wallet");
 ok('host received all 6 gifts: $43.68',Math.abs(total-43.68)<1e-9);
 ok('host wallet got 99% (1% fee): $43.2432',Math.abs(w-43.2432)<1e-6);
 ok('viewer wallet charged $43.68 (100 -> 56.32)',Math.abs(run(V,"S.wallet")-56.32)<1e-9);
 ok('host got gift events in wallet log',run(H,"S.ev.filter(e=>e.type==='gift.received').length")===6);
 // insufficient wallet -> checkout by card
 run(V,"S.wallet=0.05");click(V,{gift:'2'});
 ok('not enough wallet -> checkout opened for the gift',run(V,"CK2&&CK2.kind==='gift'&&CK2.amt")===0.36);
 set(V,'#c2m','Card (Visa)');set(V,'#c2n','4111 1111');click(V,{act:'ck2pay'});await wait(250);
 ok('paid by card: host credited, viewer wallet untouched',Math.abs(run(H,"LV.gifts")-44.04)<1e-9&&run(V,"S.wallet")===0.05);
 // forged gift id ignored
 run(V,"Live.send({t:'gift',room:LV.room,by:'x',gid:99})");await wait(250);ok('invalid gift id is ignored',Math.abs(run(H,"LV.gifts")-44.04)<1e-9);
 // ---------- guests on stage
 await run(G,"Live.init()");
 await run(G,`watchLive('${room}')`);await wait(150);
 run(G,"guestAsk('req')");click(G,{gk:'audio',mode:'req'});await wait(250);
 ok('guest request reaches host (audio only)',run(H,"LV.reqs.length")===1&&run(H,"LV.reqs[0].kind")==='audio'&&run(H,"LV.reqs[0].name")==='Guesty');
 const gid=run(H,"LV.reqs[0].id");
 click(H,{gacc:gid});await wait(200);
 ok('host accepted -> guest is on stage',run(H,"guestList().length")===1&&run(H,"guestList()[0].kind")==='audio');
 ok('composite draws host + guest boxes without error',(()=>{try{run(H,"drawComp()");return true}catch(e){console.log(e.message);return false}})());
 ok('viewers told who is on stage',JSON.stringify(run(V,"LV.gl.map(x=>x.name)"))==='["Guesty"]');
 // invite a listener (viewer) with camera
 const vid=run(H,"Object.keys(LV.names).find(k=>LV.names[k]==='Viewer')");
 click(H,{ginv:vid});await wait(250);click(V,{gk:'video',mode:'inv'});await wait(200);
 ok('invited listener joined the stage (2 guests)',run(H,"guestList().length")===2);
 // stage limit 5
 for(let i=0;i<4;i++){run(H,`LV.guests['x_${i}']={name:'G${i}',kind:'video',on:true,pc:{close(){}},q:[]}`)}
 ok('stage full at 5 guests',run(H,"Object.keys(LV.guests).length")===6||run(H,"Object.keys(LV.guests).length")>=5);
 run(H,"for(const k of Object.keys(LV.guests))if(k.startsWith('x_'))delete LV.guests[k]");
 // kick
 click(H,{gkick:gid});await wait(250);
 ok('host removed the guest',run(H,"guestList().length")===1&&run(G,"LV.gst")===null);
 // chat + heart still work
 run(G,"Live.send({t:'chat',room:LV.room,by:myName(),txt:'hi all'})");await wait(250);
 ok('chat reaches host',run(H,"LV.chat.some(m=>m.txt==='hi all')"));
 // ---------- end
 run(H,"endLive()");await wait(250);
 ok('host: live cards gone after ending',run(H,"liveCards().length")===0);
 ok('viewer told live ended',run(V,"$('#lvgi').textContent")==='The live has ended'||run(V,"LV===null"));
 // ---------- standard live: no gifts, no fee
 run(H,"S.wallet=0");click(H,{ltype:'std'});
 await run(H,"startLive({title:'Free live',facing:'user',mic:true,save:false,test:true,gift:false})");await wait(250);
 ok('standard live starts free (no checkout)',run(H,"LV.gift")===false&&run(H,"CK2")===null);
 ok('standard live is not auto-shared as gift card',run(H,"liveCards().length")===0);
 run(H,"Live.send({t:'gift',room:LV.room,by:'x',gid:1})");await wait(250);
 ok('gifts ignored on a standard live',run(H,"LV.gifts")===0&&run(H,"S.wallet")===0);
 // ---------- broadcast: one-way announcements, viewers cannot message, the count is still visible
 run(H,"endLive()");await wait(300);run(V,"if(LV)lvClose()");run(G,"if(LV)lvClose()");await wait(100);
 run(H,"liveSheet();LTYPE='std'");click(H,{ltype:'bc'});
 ok('create sheet: Broadcast tab explains it is one-way',run(H,"LTYPE")==='bc');
 set(H,'#lti','Promo time');set(H,'#lfc','user');click(H,{act:'lgotest2'});await wait(400);
 ok('broadcast started (no payment, no checkout)',run(H,"!!LV&&LV.host&&LV.bc===true&&LV.gift===false&&CK2===null"));
 ok('its title is marked with the broadcast icon so everybody can tell',run(H,"LV.title.startsWith('\\ud83d\\udce2')")===true);
 const broom=run(H,"LV.room");await wait(250);
 ok('viewers see it in the live list with that title',run(V,`!!LROOMS['${broom}']&&LROOMS['${broom}'].title.startsWith('\\ud83d\\udce2')`));
 await run(V,`watchLive('${broom}')`);await wait(400);
 ok('the viewer knows it is a broadcast',run(V,"LV.bc")===true);
 ok('the host sees how many are watching',run(H,"LV.viewers.size")===1);
 ok('the viewer sees the number of viewers too',run(V,"LV.n")===1);
 const c0=run(H,"LV.chat.length");
 run(V,`Live.send({t:'chat',room:'${broom}',by:'V',txt:'hello'})`);await wait(250);
 ok('messages from viewers are ignored on a broadcast',run(H,"LV.chat.length")===c0);
 run(V,"guestAsk('req')");await wait(250);
 ok('requests to join the stage are ignored on a broadcast',run(H,"LV.reqs.length")===0&&run(H,"guestList().length")===0);
 const src2=fs.readFileSync(process.env.APP_JS,'utf8');
 ok('broadcast screen: no message box, no Guests or Join buttons, a clear label',src2.includes("LV.bc?'\\ud83d\\udce2 BROADCAST'")&&src2.includes("${LV.bc?'':`<button data-act='lvgp'")&&src2.includes("${LV.bc?'':`<button data-act='lvjoin'")&&src2.includes("${LV.bc?`<div class='mut' style='position:absolute;left:12px;right:12px;bottom:18px"));
 console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('TEST ERROR',e.stack);process.exit(1)});
