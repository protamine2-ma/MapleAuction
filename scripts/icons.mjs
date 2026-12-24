// Supabase Storage 'icons' 버킷 → GitHub Pages img/icons/ 로 복사 (바뀐 아이콘만 받아서 전송량 절약)
// img/icons/index.json = { 파일이름: updated_at } (사이트가 이 버전과 같으면 GitHub에서 아이콘을 읽음)
import fs from 'node:fs';
const SB = process.env.SUPABASE_URL || 'https://qjldhyiwffeqhzmnppta.supabase.co';
const SK = process.env.SUPABASE_SERVICE_KEY;
if (!SK) { console.error('SUPABASE_SERVICE_KEY 가 필요해요'); process.exit(1); }
const DIR = 'img/icons', IDX = DIR + '/index.json';
fs.mkdirSync(DIR, { recursive: true });
const old = fs.existsSync(IDX) ? JSON.parse(fs.readFileSync(IDX, 'utf8')) : {};
const list = [];
for (let off = 0; ; off += 1000) {
  const r = await fetch(`${SB}/storage/v1/object/list/icons`, { method: 'POST', headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '', limit: 1000, offset: off }) });
  if (!r.ok) throw new Error(`목록 실패 ${r.status}: ${await r.text()}`);
  const part = (await r.json()).filter(o => o.name && o.id);
  list.push(...part); if (part.length < 1000) break;
}
const idx = {}; let got = 0;
for (const o of list) {
  const v = o.updated_at || o.created_at || '1'; idx[o.name] = v;
  if (old[o.name] === v && fs.existsSync(`${DIR}/${o.name}`)) continue;
  const r = await fetch(`${SB}/storage/v1/object/icons/${encodeURIComponent(o.name)}`, { headers: { apikey: SK, Authorization: `Bearer ${SK}` } });
  if (!r.ok) { console.log(`받기 실패 ${o.name} ${r.status}`); delete idx[o.name]; continue; }
  fs.writeFileSync(`${DIR}/${o.name}`, Buffer.from(await r.arrayBuffer())); got++;
}
for (const f of fs.readdirSync(DIR)) if (f !== 'index.json' && !(f in idx)) fs.unlinkSync(`${DIR}/${f}`);
fs.writeFileSync(IDX, JSON.stringify(idx));
console.log(`아이콘 ${list.length}개 · 새로 받음 ${got}개`);
