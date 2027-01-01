// Ads through the AppMint builder bridge (Ad Control: Developer-controlled): window.AppMintAds.load/show/isReady
const { makeCtx, run, click, wait, tester } = require('./harness');
const { ok, done } = tester();
const PREF = { done: true, ints: [], cats: {}, auth: {}, tags: {}, seen: {}, ts: 1 };
const MEDIA = "S.tab='home';S.media=[1,2].map(i=>({id:i,title:'V'+i,by:'a',type:'video',src:'https://cdn/v'+i+'.mp4',v:1,d:1,g:i,cat:'general'}))";
function mockMint(o = {}) {
  const m = { calls: [], ready: o.ready !== false,
    async load(t) { m.calls.push(['load', t]); return o.loadFail ? { ok: false, code: o.loadFail } : { ok: true } },
    async show(t) { m.calls.push(['show', t]); if (o.showReject) throw new Error('x'); if (o.noFill) return { shown: false, reason: 'no_fill' }; if (o.hold) await new Promise(z => m.release = z); return { shown: true } },
    isReady() { return m.ready }, n(k) { return m.calls.filter(c => c[0] === k).length } };
  return m;
}
const boot = async (mint, cfg = {}) => { const c = makeCtx(cfg, async () => ({ ok: false, status: 404, json: async () => ({}) }), { mint, ls: { flowmedia_usd: JSON.stringify({ pref: PREF }) } }); run(c, MEDIA); await wait(80); return c };
(async () => {
  const m1 = mockMint(), c1 = await boot(m1);
  ok('with the AppMint bridge present, ads switch on by themselves (no admob block in config.js needed)', run(c1, 'adsOn()') === true && m1.n('load') === 1 && m1.calls[0][1] === 'interstitial' && run(c1, 'AD.loaded') === true);
  const mh = mockMint({ hold: true }), ch = await boot(mh);
  const p = run(ch, "adsBreak('x')"); await wait(10);
  ok('one ad is shown through AppMintAds.show("interstitial"), only one at a time', mh.n('show') === 1 && run(ch, 'AD.busy') === true && (await run(ch, "adsBreak('y')")) === false);
  mh.release(); await p; await wait(10);
  ok('a normal ad closes and the app goes on', run(ch, 'AD.busy') === false);
  await run(c1, "adsBreak('z')"); await wait(400);
  ok('when it closes the next ad is loaded in the background', run(c1, 'AD.busy') === false && m1.n('load') === 2 && run(c1, 'AD.loaded') === true);
  // same rules as before
  const m2 = mockMint({ hold: true }), c2 = await boot(m2); run(c2, "S.ov=null");
  run(c2, "openPlayer(S.media[0])"); await wait(30);
  ok('video: the ad plays BEFORE the video and the video waits for it', m2.n('show') === 1 && run(c2, 'PL.paused') === true && run(c2, 'PL.adHold') === 1);
  m2.release(); await wait(40);
  ok('...then the video starts', run(c2, 'PL.paused') === false && run(c2, "$('#pvid').__plays") === 1);
  const m3 = mockMint(), c3 = await boot(m3); const due = [];
  for (let i = 1; i <= 25; i++) { if (run(c3, `adsShortDue({id:${i}})`)) { due.push(i); await run(c3, "adsBreak('s')"); await wait(400) } }
  ok('Shorts: an ad after every 10 videos (before the 11th and 21st)', JSON.stringify(due) === '[11,21]');
  // safety
  const m4 = mockMint({ loadFail: 'automatic_mode' }), c4 = await boot(m4);
  ok('Automatic mode (or no fill): our page shows nothing and nothing waits', run(c4, 'AD.loaded') === false && (run(c4, "openPlayer(S.media[0])"), await wait(30), run(c4, 'PL.adHold') === undefined && run(c4, "$('#pvid').__plays") === 1));
  const m5 = mockMint({ noFill: true }), c5 = await boot(m5);
  ok('an ad that is not shown (shown:false) counts as no ad', (await run(c5, "adsBreak('x')")) === false);
  const m6 = mockMint({ showReject: true }), c6 = await boot(m6);
  ok('a failing show() never blocks the app', (await run(c6, "adsBreak('x')")) === false && run(c6, 'AD.busy') === false);
  const m7 = mockMint({ hold: true }), c7 = await boot(m7, { admob: { maxWaitSec: 0.1 } });
  const t0 = Date.now(); const r7 = await run(c7, "adsBreak('x')");
  ok('an ad that never reports "closed" cannot freeze the app (maxWaitSec)', r7 === true && Date.now() - t0 < 1500 && run(c7, 'AD.busy') === false);
  const m8 = mockMint(), c8 = await boot(m8, { admob: { enabled: false } });
  ok('admob.enabled:false in the config still switches everything off', run(c8, 'adsOn()') === false && m8.calls.length === 0);
  const c9 = await boot(undefined);
  ok('in a normal browser (no bridge) nothing happens and nothing breaks', run(c9, 'adsOn()') === false && (await run(c9, "adsBreak('x')")) === false);
  // the bridge can appear a moment after the page starts
  const c10 = await boot(undefined), m10 = mockMint(); c10.window.AppMintAds = m10; await run(c10, 'adsInit()'); await wait(50);
  ok('a bridge injected after the page loaded is still found', run(c10, 'adsOn()') === true && m10.n('load') === 1);
  done();
})().catch(e => { console.log('TEST ERROR', e.stack); process.exit(1) });
