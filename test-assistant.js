const A = require('./public/assistant.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' got ' + JSON.stringify(a));

// local parser
eq(A.parsePlayNth('play the third result'), { n: 3, query: null }, 'third');
eq(A.parsePlayNth('Play the 4th video of lofi beats'), { n: 4, query: 'lofi beats' }, '4th');
eq(A.parsePlayNth('search arijit singh and play the second result'), { n: 2, query: 'arijit singh' }, 'search+play');
eq(A.parsePlayNth('play despacito'), null, 'plain play');
eq(A.isoSeconds('PT1M5S'), 65, 'iso'); eq(A.isoSeconds('PT2H'), 7200, 'iso h'); eq(A.isoSeconds('P0D'), 0, 'live');

// mock YouTube
const vids = {
  a: { id: 'a', snippet: { title: 'Real one', description: 'x' }, contentDetails: { duration: 'PT10M' } },
  b: { id: 'b', snippet: { title: 'Cool clip #shorts', description: '' }, contentDetails: { duration: 'PT30S' } },
  c: { id: 'c', snippet: { title: 'Gadget review', description: 'Includes paid promotion' }, contentDetails: { duration: 'PT8M' } },
  d: { id: 'd', snippet: { title: 'Real two', description: '' }, contentDetails: { duration: 'PT4M' }, paidProductPlacementDetails: { hasPaidProductPlacement: false } },
  e: { id: 'e', snippet: { title: 'Paid flag', description: '' }, contentDetails: { duration: 'PT9M' }, paidProductPlacementDetails: { hasPaidProductPlacement: true } },
  f: { id: 'f', snippet: { title: 'Real three', description: '' }, contentDetails: { duration: 'PT6M' } },
  g: { id: 'g', snippet: { title: 'Short short', description: '' }, contentDetails: { duration: 'PT45S' } },
  h: { id: 'h', snippet: { title: 'Premiere', description: '', liveBroadcastContent: 'upcoming' }, contentDetails: { duration: 'P0D' } },
};
const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'zz'];
let calls = [];
const mk = (rejectPaid) => async (url) => {
  calls.push(url);
  const u = new URL(url);
  if (u.pathname.endsWith('/search')) return { ok: true, json: async () => ({ items: order.map((id) => ({ id: { videoId: id } })) }) };
  if (rejectPaid && u.searchParams.get('part').includes('paidProduct')) return { ok: false, status: 400, json: async () => ({ error: { message: 'bad part' } }) };
  return { ok: true, json: async () => ({ items: u.searchParams.get('id').split(',').map((i) => { const o = Object.assign({}, vids[i]); if (!u.searchParams.get('part').includes('paidProduct')) delete o.paidProductPlacementDetails; return vids[i] && o; }).filter(Boolean) }) };
};
(async () => {
  for (const rej of [false, true]) {
    calls = [];
    const r = await A.youtubeSearch('x', { youtubeKey: 'K' }, mk(rej));
    eq(r.items.map((i) => i.id), rej ? ['a', 'd', 'e', 'f'] : ['a', 'd', 'f'], 'filter order rejectPaid=' + rej);
    eq(A.pickNth(r, 3).id, rej ? 'e' : 'f', '3rd real');
    ok(A.pickNth(r, 9) === null, 'out of range');
    eq(A.pickNth(r, 1).skippedBefore, { short: 0, sponsored: 0, upcoming: 0 }, 'skippedBefore 1st');
    ok(A.pickNth(r, 2).skippedBefore.short === 1 && A.pickNth(r, 2).skippedBefore.sponsored === 1, 'skippedBefore 2nd');
    ok(r.skipped.short === 2 && r.skipped.upcoming === 1 && r.skipped.sponsored === (rej ? 1 : 2), 'skipped counts');
    ok(A.skippedText(r.skipped).includes('2 Shorts'), 'skipped text');
  }
  let e = null; try { await A.youtubeSearch('x', {}, mk()); } catch (x) { e = x; } ok(e, 'no key throws');

  // validate
  eq(A.validate('{"intent":"keys","keys":[{"key":"volume_up","repeat":99},{"key":"FORMAT_DISK"}],"say":"ok"}'), { intent: 'keys', keys: [{ key: 'VOLUME_UP', repeat: 30 }], say: 'ok' }, 'keys filtered');
  eq(A.validate('{"intent":"keys","keys":[{"key":"EVIL"}],"say":""}'), null, 'all bad');
  eq(A.validate('{"intent":"open_app","app":"rm -rf","say":"x"}'), null, 'bad app');
  eq(A.validate('```json\n{"intent":"youtube_play","query":"lofi","n":3,"say":"go"}\n```').n, 3, 'fenced json');
  eq(A.validate('{"intent":"youtube_play","query":"lofi","n":500,"say":""}').n, 1, 'n clamp');
  ok(A.validate('garbage') === null, 'garbage');

  // Gemini mock incl. 400 retry
  let n = 0, bodies = [];
  const gf = async (url, init) => { n++; bodies.push(JSON.parse(init.body)); ok(init.headers['x-goog-api-key'] === 'G', 'header key'); ok(!url.includes('G'), 'key not in url');
    if (n === 1) return { ok: false, status: 400, json: async () => ({ error: { message: 'schema' } }) };
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"intent":"youtube_play","query":"kgf","n":2,"say":"Playing"}' }] } }] }) }; };
  const g = await A.askGemini('play 2nd kgf', { geminiKey: 'G' }, gf);
  eq(g.n, 2, 'gemini parsed'); ok(n === 2 && bodies[0].generationConfig.responseSchema && !bodies[1].generationConfig.responseSchema, 'schema fallback');
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
