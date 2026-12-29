// 헥사(6차) 스킬 레벨별 수치 모으기: 넥슨 Open API 랭킹에서 직업마다 여러 구간의 캐릭터를 골라
// /character/skill (6차) 의 '현재 레벨 수치(skill_effect)'와 '다음 레벨 수치(skill_effect_next)'를 모아
// hexa-level/<직업영문>.json 에 레벨별로 저장. 이미 모은 레벨은 그대로 두고 빈 레벨만 채움(여러 번 돌리면 계속 채워짐).
// 사용: JOB=호영 node scripts/hexalevel.mjs  (JOB=전체 → 전 직업, JOB=호영,렌 → 여러 직업)
//       PER_JOB=1500 → 직업마다 최대로 볼 캐릭터 수(기본 1500, 빈 레벨이 다 차면 일찍 멈춤) (NEXON_API_KEY 필요, 서비스 단계 키 기준)
import fs from 'node:fs';

const BASE = 'https://open.api.nexon.com/maplestory/v1';
const NX = process.env.NEXON_API_KEY;
const JOBIN = process.env.JOB || '호영';
const PER_JOB = Math.max(10, Number(process.env.PER_JOB) || 1500);
const MAXLV = 30;
const SLUGS = {"히어로":"hero","팔라딘":"paladin","다크나이트":"darkknight","아크메이지(불,독)":"archmagefp","아크메이지(썬,콜)":"archmageil","비숍":"bishop","보우마스터":"bowmaster","신궁":"sniper","패스파인더":"pathfinder","나이트로드":"nightlord","섀도어":"shadower","듀얼블레이드":"dualblade","바이퍼":"viper","캡틴":"captain","캐논마스터":"cannonmaster","소울마스터":"soulmaster","미하일":"mihile","플레임위자드":"flamewizard","윈드브레이커":"windbreaker","나이트워커":"nightwalker","스트라이커":"striker","블래스터":"blaster","배틀메이지":"battlemage","와일드헌터":"wildhunter","메카닉":"mechanic","제논":"xenon","데몬슬레이어":"demonslayer","데몬어벤져":"demonavenger","아란":"aran","에반":"evan","루미너스":"luminous","메르세데스":"mercedes","팬텀":"phantom","은월":"eunwol","카이저":"kaiser","카인":"kain","카데나":"cadena","엔젤릭버스터":"angelicbuster","아델":"adele","일리움":"illium","칼리":"khali","아크":"ark","라라":"lara","호영":"hoyoung","렌":"ren","제로":"zero","키네시스":"kinesis","레테":"lethe"};
if (!NX) { console.error('NEXON_API_KEY 가 필요해요'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
let calls = 0;
async function api(path, params) {
  for (let t = 0; t < 5; t++) {
    try {
      calls++;
      const r = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, { headers: { 'x-nxopen-api-key': NX } });
      if (r.ok) return r.json();
      if (r.status === 429 || r.status >= 500) { await sleep(1000 * (t + 1)); continue; }
      return null;
    } catch (e) { await sleep(1000 * (t + 1)); }
  }
  return null;
}

const date = new Date(Date.now() + 9 * 3600e3 - 86400e3).toISOString().slice(0, 10);
const API_CLASS = { '듀얼블레이드': '듀얼블레이더' };
const PREFIX = ['영웅', '아니마', '레프', '노바', '기사단', '모험가', '마법사', '전사', '궁수', '도적', '해적', '레지스탕스', '데몬', '제논', '초월자', '프렌즈 월드'];
const PAGES = [1, 2, 3, 5, 7, 10, 14, 19, 25, 33, 43, 55, 70, 90, 115, 145, 180, 220, 270, 330, 400, 480, 580, 700, 850, 1000, 1200, 1450, 1750, 2100, 2500, 3000]; // 랭킹 구간을 골고루(한 페이지 200명) — 아래쪽일수록 낮은 레벨
const jobs = JOBIN === '전체' ? Object.keys(SLUGS) : JOBIN.split(',').map(x => x.trim()).filter(Boolean);
fs.mkdirSync('hexa-level', { recursive: true });
const report = [];

for (const JOB of jobs) {
  const SLUG = SLUGS[JOB]; if (!SLUG) { report.push(JOB + ': 모르는 직업'); continue; }
  const AJ = API_CLASS[JOB] || JOB;
  const file = `hexa-level/${SLUG}.json`;
  let data = { job: JOB, skills: {} };
  try { const o = JSON.parse(fs.readFileSync(file, 'utf8')); if (o.v === 2) data = o; } catch (e) {} // v1 데이터는 다른 직업이 섞여 있어 버림
  data.v = 2;
  const S = data.skills; // { 스킬 이름: { "1": 수치, ..., "30": 수치 } }
  const ONE = n => /^(솔 헤카테 :|솔 야누스 :|HEXA 스탯)/.test(n);
  const missing = () => { let m = 0; for (const [n, v] of Object.entries(S)) if (!ONE(n)) for (let l = 1; l <= MAXLV; l++) if (!v[l]) m++; return m; };
  // 랭킹 class 이름 찾기
  let cls = null;
  for (const c of [...new Set([AJ + '-' + AJ, ...PREFIX.map(p => p + '-' + AJ)])]) {
    const rk = await api('/ranking/overall', { date, class: c, page: 1 });
    if (rk && rk.ranking && rk.ranking.length && rk.ranking.every(x => x.class_name === AJ || x.sub_class_name === AJ)) { cls = c; break; }
  }
  if (!cls) { report.push(JOB + ': 랭킹 못 찾음'); continue; }
  let seen = 0, used = 0;
  const done = new Set(data.seen || []);
  for (const pg of PAGES) {
    if (seen >= PER_JOB || (Object.keys(S).length && missing() === 0)) break;
    const rk = await api('/ranking/overall', { date, class: cls, page: pg });
    const list = (rk && rk.ranking) || [];
    if (!list.length) break;
    // 페이지에서 고르게 몇 명씩
    const take = Math.max(1, Math.ceil(PER_JOB / PAGES.length));
    const step = Math.max(1, Math.floor(list.length / take));
    const cand = [];
    for (let i = 0; i < list.length && seen + cand.length < PER_JOB; i += step) {
      const x = list[i]; if (done.has(x.character_name)) continue;
      if (x.class_name !== AJ && x.sub_class_name !== AJ) continue;
      done.add(x.character_name); cand.push(x.character_name);
    }
    for (let b = 0; b < cand.length; b += 10) {
      if (Object.keys(S).length && missing() === 0) break;
      const rs = await Promise.all(cand.slice(b, b + 10).map(async nm => {
        const id = await api('/id', { character_name: nm }); if (!id || !id.ocid) return null;
        return api('/character/skill', { ocid: id.ocid, character_skill_grade: '6' });
      }));
      for (const s of rs) {
        seen++;
        if (!s || s.character_class !== AJ) continue; // 다른 직업이면 버림
        let add = 0;
        for (const k of (s.character_skill || [])) {
          const L = Number(k.skill_level) || 0; if (L < 1) continue;
          const v = S[k.skill_name] || (S[k.skill_name] = {});
          if (k.skill_effect && !v[L]) { v[L] = k.skill_effect; add++; }
          if (k.skill_effect_next && L < MAXLV && !v[L + 1]) { v[L + 1] = k.skill_effect_next; add++; }
        }
        if (add) used++;
      }
      await sleep(50);
    }
  }
  data.date = date; data.seen = [...done].slice(-3000);
  fs.writeFileSync(file, JSON.stringify(data, null, 1));
  const m = missing(), tot = Object.keys(S).filter(n => !ONE(n)).length * MAXLV;
  console.log(`${JOB}: 캐릭터 ${seen}명 확인(새 수치 준 캐릭터 ${used}명), 스킬 ${Object.keys(S).length}개, 빈 레벨 ${m}/${tot}`);
  report.push(`${JOB}: 빈 레벨 ${m}/${tot}`);
}
// 빈 레벨 정리
const lines = [];
for (const f of fs.readdirSync('hexa-level').filter(f => f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync('hexa-level/' + f, 'utf8'));
  for (const [n, v] of Object.entries(d.skills || {})) {
    if (/^(솔 헤카테 :|솔 야누스 :|HEXA 스탯)/.test(n)) continue;
    const miss = []; for (let l = 1; l <= MAXLV; l++) if (!v[l]) miss.push(l);
    if (miss.length) lines.push(`${d.job}\t${n}\t빈 레벨 ${miss.length}개: ${miss.join(',')}`);
  }
}
fs.writeFileSync('hexa-level/_빈레벨.txt', lines.join('\n') + '\n');
console.log('\n' + report.join('\n') + `\nAPI 호출 ${calls}회`);
