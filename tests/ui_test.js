const fs=require('fs'),vm=require('vm');let src=fs.readFileSync(__dirname+'/live2test.js','utf8');
// reuse harness pieces from live2test.js (everything above the async runner)
const head=src.split('let pass=0')[0];
eval(head.replace("const run=","var run=").replace("const click=","var click=").replace("const set=","var set=").replace("const wait=","var wait="));
let pass=0,fail=0;const ok=(n,v)=>{console.log((v?'PASS':'FAIL').padEnd(5),n);v?pass++:fail++};
(async()=>{
 const H=makeCtx('h'),V=makeCtx('v');
 for(const [c,n] of [[H,'Host'],[V,'Viewer']])run(c,`S.me.name='${n}'`);
 const grab=c=>{const kids=[];const app=run(c,"$('#app')");app.append=x=>kids.push(x);return kids};
 // ---- titles from the recording
 const raw='Alan_Walker_ft_Ed_Sheeran_-_GHOST__Official_Lyrics_Video____Alan_Walker_Style_2025\u{1F525}(360p).mp4';
 const t=run(H,`ttl(${JSON.stringify(raw)})`);
 ok('long file name cleaned (no underscores/.mp4/(360p)): "'+t+'"',!/_/.test(t)&&!/\.mp4/.test(t)&&!/\(360p\)/.test(t)&&t.startsWith('Alan Walker ft Ed Sheeran'));
 ok('Arabic/long names keep readable text',run(H,"ttl('Maher_Zain_-_Radhitu_Billahi__Arabic____\u0645\u0627\u0647\u0631_\u0632\u064a\u0646(0).mp4')").includes('Radhitu Billahi'));
 // ---- thumbnails: no title overlay when real thumbnail exists
 ok('thumbnail with image has no overlay title',!run(H,"thumb({id:1,title:'Long Title',type:'video',g:0,img:'https://x/a.jpg',by:'a'})").includes('class=\"tt\"'));
 ok('thumbnail without image shows clamped title',run(H,"thumb({id:1,title:'Long Title',type:'video',g:0,by:'a'})").includes('class=\"tt\"'));
 // ---- watch page: long title clamped with Show more, chips wrap
 const long='A'.repeat(30)+' '+'B'.repeat(60);
 run(H,`PL={m:{id:'api_1',title:${JSON.stringify(long)},by:'u',type:'video',v:0,d:0,g:0,src:'https://x/a.mp4',api:true},v:undefined,R:RES,t:0,q:'auto',bw:3000,dur:90};`);
 const w=run(H,"watchHTML(PL.m)");
 ok('watch page: title uses clamp class + "Show more" button',w.includes("clampT")&&w.includes("data-act='ptmore'"));
 ok('watch page: action chips wrap instead of overflowing',w.includes("class='chips' style='flex-wrap:wrap'"));
 // ---- CSS safeguards present
 const css=fs.readFileSync(process.env.APP_HTML,'utf8');
 ok('app shell is fixed to the viewport (nav cannot float up)',/#app\{position:fixed;top:0;bottom:0/.test(css));
 ok('horizontal overflow blocked (#main + body)',/#main\{[^}]*overflow-x:hidden/.test(css)&&/html,body\{[^}]*overflow:hidden/.test(css));
 ok('titles clamp to 2 lines; mini player to 1 line',/\.sp>b\{display:-webkit-box;-webkit-line-clamp:2/.test(css)&&/#mini \.sp>b\{-webkit-line-clamp:1\}/.test(css));
 ok('safe-area handled on nav + main',/padding:8px 6px calc\(10px \+ env\(safe-area-inset-bottom/.test(css));
 // ---- shorts: follow + like + share together
 run(H,"S.shorts=[{id:1,by:'Safi Space',txt:'T #a',g:0,likes:3,cm:1,src:'',vid:false}];S.sq=''");
 const sv=run(H,"shortsView()");
 ok('shorts: Follow in caption and in rail, Like and Share present',(sv.match(/data-fol='Safi Space'/g)||[]).length===2&&sv.includes("data-like='s1'")&&sv.includes("data-sshare='1'")&&sv.includes('>Follow<'));
 ok('shorts: own shorts do not show Follow',!run(H,"S.shorts=[{id:2,by:'Host',txt:'mine',g:0,likes:0,cm:0}];shortsView()").includes("data-fol='Host'"));
 // ---- live viewer + host UIs
 await run(V,"Live.init()");await run(H,"Live.init()");
 const hk=grab(H);
 await run(H,"startLive({title:'G',facing:'user',mic:true,save:false,test:true,gift:true})");
 const hui=hk.map(x=>x.innerHTML).join('');
 ok('host UI: Guests, Flip, Mic, Cam, Share + gift counter',['lvgp','lvflip','lvmic','lvcam','lvshare','id=\'lvg\''].every(s=>hui.includes(s)));
 ok('host UI: shows GIFT LIVE badge',hui.includes('GIFT LIVE'));
 await new Promise(r=>setTimeout(r,60));
 const vk=grab(V);const room=run(V,"Object.keys(LROOMS)[0]");
 await run(V,`watchLive('${room}')`);
 const vui=vk.map(x=>x.innerHTML).join('');
 ok('viewer UI on gift live: Like, Gift, Join, Share, host name + Follow',['lvheart','lvgift','lvjoin','lvshare','lvfol','>Host<'].every(s=>vui.includes(s)));
 const gk=grab(V);run(V,"giftPanel()");
 const gp=gk.map(x=>x.innerHTML).join('');
 ok('gift panel: 6 gift boxes each with coin picture and USD price',(gp.match(/data-gift=/g)||[]).length===6&&(gp.match(/<circle/g)||[]).length>=24&&['$0.12','$0.36','$1.08','$3.24','$9.72','$29.16'].every(p=>gp.includes(p)));
 run(H,"endLive()");await new Promise(r=>setTimeout(r,60));
 const hk2=grab(H);
 await run(H,"startLive({title:'S',facing:'user',mic:true,save:false,test:true,gift:false})");
 await new Promise(r=>setTimeout(r,60));
 const rm2=run(V,"(()=>{LV&&lvClose();return Object.keys(LROOMS).filter(k=>!LROOMS[k].gift)[0]})()");
 const vk2=grab(V);await run(V,`watchLive('${rm2}')`);
 const v2=vk2.map(x=>x.innerHTML).join('');
 ok('viewer UI on STANDARD live has no Gift button but has Join/Like/Share',!v2.includes('lvgift')&&['lvheart','lvjoin','lvshare'].every(s=>v2.includes(s)));
 console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('TEST ERROR',e.stack);process.exit(1)});
