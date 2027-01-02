// Runs every test against index.html. Usage: node tests/run_all.js   (needs Node 18+, no packages)
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const root = path.join(__dirname, '..'), htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const app = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('const $='));
if (!app) { console.error('app script not found in index.html'); process.exit(1); }
const tmp = path.join(os.tmpdir(), 'flowmedia_app_' + process.pid + '.js');
fs.writeFileSync(tmp, app);
const chk = cp.spawnSync('node', ['--check', tmp], { encoding: 'utf8' });
if (chk.status !== 0) { console.error('SYNTAX ERROR in app script\n' + chk.stderr); process.exit(1); }
console.log('ok    syntax');
const env = { ...process.env, APP_JS: tmp, APP_HTML: htmlPath };
const tests = [['render every screen (smoke)', 'smoke.js'], ['public accounts', 'patest.js'], ['live + gifts + guests', 'live2test.js'], ['screens, titles, layout', 'ui_test.js'], ['firebase sync (mock database)', 'fbtest.js'], ['categories, interests, ranking', 'reco_test.js'], ['uploads through the videos API (app)', 'upload_test.js'], ['black theme, 7-min shorts, library, search, AI', 'search_theme_test.js'], ['AdMob ads in shorts and videos', 'ads_test.js'], ['feed cards, watched, buttons', 'feed_test.js'], ['upload on weak network, views, card, plans', 'pay_views_test.js'], ['ZyvoPlay: red theme, in-video controls, offline downloads', 'zyvo_test.js'], ['sign-in message, small controls, fast + offline start', 'fast_test.js'], ['ads through the AppMint builder bridge', 'mint_test.js'], ['share links, calm start, coming soon, broadcast', 'v13_test.js'], ['Create a Short, AI Studio costs, Record, Editor', 'studio_test.js']];
let bad = 0;
for (const [name, f] of tests) {
  const r = cp.spawnSync('node', [path.join(__dirname, f)], { env, encoding: 'utf8', timeout: 180000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const failed = r.status !== 0 || /^FAIL/m.test(out) || /TEST ERROR|^ERR |WARN/m.test(out);
  const last = out.trim().split('\n').pop();
  console.log((failed ? 'FAIL  ' : 'ok    ') + name + (failed ? '' : '   (' + last.slice(0, 60) + ')'));
  if (failed) { bad++; console.log(out.split('\n').filter(l => /FAIL|ERROR|WARN|ERR /.test(l)).slice(0, 8).join('\n')); }
}
for (const py of ['python3', 'python']) {
  const r = cp.spawnSync(py, ['-m', 'unittest', 'discover', '-s', path.join(__dirname), '-p', 'test_*.py'], { encoding: 'utf8', timeout: 180000 });
  if (r.error) continue;
  const failed = r.status !== 0;
  console.log((failed ? 'FAIL  ' : 'ok    ') + 'server: upload API, relay, SSRF guard, limits (python)' + (failed ? '\n' + (r.stderr || '').split('\n').slice(-12).join('\n') : ''));
  if (failed) bad++;
  break;
}
fs.unlinkSync(tmp);
process.exit(bad ? 1 : 0);
