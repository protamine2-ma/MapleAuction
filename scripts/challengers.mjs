// 메이플 경매장 시세 · 챌린저스 월드 인구수 (매일)
// 1) 챌린저스 월드 종합 랭킹(캐릭터)을 어제·7일 전으로 비교 → 레벨/경험치가 바뀌었거나 새로 생긴 캐릭터 = 최근 7일 활동
//    (유니온 랭킹은 챌린저스 월드를 돌려주지 않음)
// 2) 활동 캐릭터만 세트 효과를 조회해서 '도전자' 세트를 착용했으면 1명으로 셈
// 3) 세트 확인 결과는 ch_cache.json 파일(GitHub Actions 캐시)에 저장 — Supabase 전송량을 쓰지 않음. 착용 확인된 캐릭터는 7일 동안 다시 조회하지 않음
// 결과: population 테이블에 (date, world, count=랭킹 캐릭터 수, active=도전자 세트 활동 캐릭터 수)

import fs from 'node:fs';
const BASE = 'https://open.api.nexon.com/maplestory/v1';
const CACHE = process.env.CH_CACHE || 'ch_cache.json';
const SB = process.env.SUPABASE_URL || 'https://qjldhyiwffeqhzmnppta.supabase.co';
const NX = process.env.NEXON_API_KEY;
const SK = process.env.SUPABASE_SERVICE_KEY;
const RPS = Number(process.env.RPS || 400);
const CONC = Number(process.env.CONCURRENCY || 100);
const RECHECK = Number(process.env.RECHECK_DAYS || 7);
const SET_WORD = process.env.SET_WORD || '도전자';
const FORCE = process.env.FORCE === '1';
const WORLDS = ['챌린저스', '챌린저스2', '챌린저스3', '챌린저스4'];

if (!NX || !SK) { console.error('NEXON_API_KEY / SUPABASE_SERVICE_KEY 가 필요해요'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
let next = 0, calls = 0;
async function slot() { const now = Date.now(); const t = Math.max(now, next); next = t + 1000 / RPS; if (t > now) await sleep(t - now); }
async function api(path, params) {
  const qs = new URLSearchParams(params).toString();
  for (let t = 0; t < 6; t++) {
    await slot(); calls++;
    let r;
    try { r = await fetch(`${BASE}${path}?${qs}`, { headers: { 'x-nxopen-api-key': NX } }); }
    catch (e) { await sleep(1000 * (t + 1)); continue; }
    if (r.ok) return r.json();
    const body = await r.text();
    if (r.status === 429 || r.status >= 500) { await sleep(1000 * (t + 1)); continue; }
    if (r.status === 401 || r.status === 403) throw new Error(`API 키 오류 ${r.status}: ${body}`);
    return null;
  }
  return null;
}
async function pool(items, fn, n = CONC) {
  let i = 0; const out = new Array(items.length);
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
async function sb(path, opt = {}) {
  for (let t = 0; t < 4; t++) {
    const r = await fetch(`${SB}/rest/v1/${path}`, { ...opt, headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    if (r.status === 416) return [];
    const text = await r.text();
    if (r.ok) return text ? JSON.parse(text) : null;
    if (r.status >= 500) { await sleep(2000 * (t + 1)); continue; }
    throw new Error(`Supabase ${r.status}: ${text}`);
  }
  throw new Error('Supabase 재시도 초과');
}
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const D = process.env.DATE || addDays(kstToday(), -1);
const P = addDays(D, -7);
console.log(`대상 ${D} · 비교 ${P}`);
const t0 = Date.now(), mins = () => Math.round((Date.now() - t0) / 60000);

const have = await sb(`population?select=world,active&date=eq.${D}&world=in.(${WORLDS.map(encodeURIComponent).join(',')})`);
if (!FORCE && have.length >= WORLDS.length && have.every(x => x.active != null)) { console.log('이미 수집된 날이에요. 종료합니다.'); process.exit(0); }

// 종합 랭킹 조회 조건: 챌린저스는 world_type=1 (안 되면 world_type 없이 한 번 더)
let RQ = null;
async function probe(world, date) {
  for (const extra of [{ world_type: '1' }, {}]) {
    const j = await api('/ranking/overall', { date, world_name: world, page: 1, ...extra });
    const n = ((j && j.ranking) || []).length;
    console.log(`조회 확인 ${world} ${JSON.stringify(extra)} → ${n}명`);
    if (n) return extra;
  }
  return null;
}
async function crawl(world, date) {
  const map = new Map(); let p = 1, size = 0, done = false;
  if (!RQ) return map;
  while (!done) {
    const res = await pool(Array.from({ length: 20 }, (_, k) => p + k), pg => api('/ranking/overall', { date, world_name: world, page: pg, ...RQ }), 20);
    for (const j of res) {
      const r = (j && j.ranking) || [];
      if (!size) size = r.length;
      if (!r.length) { done = true; break; }
      r.forEach(x => { if (!map.has(x.character_name)) map.set(x.character_name, [x.character_level, x.character_exp]); });
      if (r.length < size) { done = true; break; }
    }
    p += 20;
  }
  return map;
}
RQ = await probe(WORLDS[0], D);
if (!RQ) { console.log('챌린저스 종합 랭킹이 없어요 (시즌이 아니거나 아직 준비 전). 종료합니다.'); process.exit(0); }
const jobs = WORLDS.flatMap(w => [[w, D], [w, P]]);
const maps = await pool(jobs, ([w, d]) => crawl(w, d), jobs.length);
const cur = {}, prv = {};
jobs.forEach(([w, d], i) => { (d === D ? cur : prv)[w] = maps[i]; });
WORLDS.forEach(w => console.log(`${w} 랭킹 ${cur[w].size.toLocaleString()} (7일 전 ${prv[w].size.toLocaleString()})`));
if (!WORLDS.some(w => cur[w].size)) { console.log('챌린저스 랭킹이 없어요 (시즌이 아니거나 아직 준비 전). 종료합니다.'); process.exit(0); }

const cache = new Map();
try { Object.entries(JSON.parse(fs.readFileSync(CACHE, 'utf8'))).forEach(([k, [ocid, has, checked]]) => { const [world, name] = k.split('|'); cache.set(k, { world, name, ocid, has_set: !!has, checked }); }); } catch (e) { console.log('세트 확인 기록 없음 (처음 실행)'); }
console.log(`세트 확인 기록 ${cache.size.toLocaleString()}개`);

const stats = Object.fromEntries(WORLDS.map(w => [w, { count: cur[w].size, active: 0, cand: 0 }]));
const out = [], setNames = new Map();
const cand = [];
WORLDS.forEach(w => cur[w].forEach(([lv, ex], name) => { const pr = prv[w].get(name); if (!pr || pr[0] !== lv || pr[1] !== ex) { stats[w].cand++; cand.push([w, name]); } }));
console.log(`최근 7일 활동 캐릭터 ${cand.length.toLocaleString()}개 → 도전자 세트 확인`);
let looked = 0;
await pool(cand, async ([world, name]) => {
  const key = world + '|' + name, row = cache.get(key);
  if (row && row.has_set && row.checked >= addDays(D, -RECHECK)) { stats[world].active++; return; }
  let ocid = row && row.ocid;
  if (!ocid) { const j = await api('/id', { character_name: name }); ocid = j && j.ocid; }
  if (!ocid) return;
  const se = await api('/character/set-effect', { ocid, date: D });
  looked++;
  const list = (se && se.set_effect) || [];
  list.forEach(x => setNames.set(x.set_name, (setNames.get(x.set_name) || 0) + 1));
  const has = list.some(x => String(x.set_name || '').includes(SET_WORD) && Number(x.total_set_count || 0) > 0);
  if (has) stats[world].active++;
  out.push({ world, name, ocid, has_set: has, checked: D });
  if (looked % 20000 === 0) console.log(`세트 확인 ${looked.toLocaleString()}개 · 호출 ${calls.toLocaleString()} · ${mins()}분`);
});
console.log(`세트 확인 ${looked.toLocaleString()}개 완료 · 호출 ${calls.toLocaleString()} · ${mins()}분`);
console.log('많이 나온 세트 이름:', [...setNames].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([n, c]) => `${n}(${c})`).join(', '));

out.forEach(r => cache.set(r.world + '|' + r.name, r));
const keep = addDays(D, -60), obj = {};
cache.forEach((r, k) => { if (r.checked && r.checked >= keep) obj[k] = [r.ocid, r.has_set ? 1 : 0, r.checked]; });
fs.writeFileSync(CACHE, JSON.stringify(obj));
console.log(`세트 확인 기록 저장 ${Object.keys(obj).length.toLocaleString()}개`);
const pop = WORLDS.filter(w => cur[w].size).map(w => ({ date: D, world: w, count: stats[w].count, active: stats[w].active }));
await sb('population', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(pop) });
pop.forEach(p => console.log(`${p.world} 도전자 세트 활동 ${p.active.toLocaleString()} (활동 캐릭터 ${stats[p.world].cand.toLocaleString()} · 랭킹 ${p.count.toLocaleString()})`));
console.log(`전체 ${pop.reduce((a, p) => a + p.active, 0).toLocaleString()} · API 호출 ${calls.toLocaleString()}건 · ${mins()}분`);
