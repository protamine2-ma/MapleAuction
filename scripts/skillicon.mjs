// 직업 스킬 아이콘 받기: 넥슨 Open API /character/skill 에서 랭커 캐릭터의 스킬 이름·아이콘을 받아
// img/api-skill/<직업영문>/ 에 PNG로 저장하고, 이름 목록을 img/api-skill/<직업영문>/index.json 에 남김.
// 사용: JOB=호영 node scripts/skillicon.mjs  (NEXON_API_KEY 필요)
import fs from 'node:fs';

const BASE = 'https://open.api.nexon.com/maplestory/v1';
const NX = process.env.NEXON_API_KEY;
const JOB = process.env.JOB || '호영';
const SLUG = {"히어로":"hero","팔라딘":"paladin","다크나이트":"darkknight","아크메이지(불,독)":"archmagefp","아크메이지(썬,콜)":"archmageil","비숍":"bishop","보우마스터":"bowmaster","신궁":"sniper","패스파인더":"pathfinder","나이트로드":"nightlord","섀도어":"shadower","듀얼블레이드":"dualblade","바이퍼":"viper","캡틴":"captain","캐논마스터":"cannonmaster","소울마스터":"soulmaster","미하일":"mihile","플레임위자드":"flamewizard","윈드브레이커":"windbreaker","나이트워커":"nightwalker","스트라이커":"striker","블래스터":"blaster","배틀메이지":"battlemage","와일드헌터":"wildhunter","메카닉":"mechanic","제논":"xenon","데몬슬레이어":"demonslayer","데몬어벤져":"demonavenger","아란":"aran","에반":"evan","루미너스":"luminous","메르세데스":"mercedes","팬텀":"phantom","은월":"eunwol","카이저":"kaiser","카인":"kain","카데나":"cadena","엔젤릭버스터":"angelicbuster","아델":"adele","일리움":"illium","칼리":"khali","아크":"ark","라라":"lara","호영":"hoyoung","렌":"ren","제로":"zero","키네시스":"kinesis","레테":"lethe"}[JOB];
if (!NX) { console.error('NEXON_API_KEY 가 필요해요'); process.exit(1); }
if (!SLUG) { console.error('모르는 직업: ' + JOB); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(path, params) {
  for (let t = 0; t < 5; t++) {
    try {
      const r = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, { headers: { 'x-nxopen-api-key': NX } });
      if (r.ok) return r.json();
      if (r.status === 429 || r.status >= 500) { await sleep(1000 * (t + 1)); continue; }
      return null;
    } catch (e) { await sleep(1000 * (t + 1)); }
  }
  return null;
}

const date = new Date(Date.now() + 9 * 3600e3 - 86400e3).toISOString().slice(0, 10);
const GRADES = ['0', '1', '1.5', '2', '2.5', '3', '4', 'hyperpassive', 'hyperactive', '5', '6'];
const skills = {}; // 이름 → { icon, grade, desc }
let got = 0;
for (const c of [...new Set(['영웅-' + JOB, '아니마-' + JOB, JOB + '-' + JOB, '레프-' + JOB, '노바-' + JOB, '기사단-' + JOB, '모험가-' + JOB, '마법사-' + JOB])]) {
  if (got >= 2) break;
  const rk = await api('/ranking/overall', { date, class: c, page: 1 });
  for (const x of ((rk && rk.ranking) || []).slice(0, 20)) {
    if (got >= 2) break;
    const id = await api('/id', { character_name: x.character_name }); if (!id || !id.ocid) continue;
    const b = await api('/character/basic', { ocid: id.ocid }); if (!b || b.character_class !== JOB) continue;
    got++; console.log(`확인: ${x.character_name} (${b.character_class} Lv.${b.character_level})`);
    for (const g of GRADES) {
      const s = await api('/character/skill', { ocid: id.ocid, character_skill_grade: g });
      for (const k of ((s && s.character_skill) || [])) {
        if (!k.skill_icon || skills[k.skill_name]) continue;
        skills[k.skill_name] = { icon: k.skill_icon, grade: g, level: k.skill_level, desc: k.skill_description || '', effect: k.skill_effect || '', effectNext: k.skill_effect_next || '' };
      }
    }
  }
}
if (!got) { console.log(JOB + ' 캐릭터를 못 찾았어요'); process.exit(1); }

const dir = `img/api-skill/${SLUG}`;
fs.mkdirSync(dir, { recursive: true });
const list = [];
let n = 0;
for (const [name, v] of Object.entries(skills)) {
  n++;
  const file = `${String(n).padStart(3, '0')}.png`;
  try {
    const r = await fetch(v.icon);
    if (!r.ok) throw new Error(r.status);
    fs.writeFileSync(`${dir}/${file}`, Buffer.from(await r.arrayBuffer()));
    list.push({ name, file, grade: v.grade, level: v.level, desc: v.desc, effect: v.effect, effectNext: v.effectNext });
  } catch (e) { console.log('아이콘 받기 실패', name); }
}
fs.writeFileSync(`${dir}/index.json`, JSON.stringify({ job: JOB, date, count: list.length, list }, null, 1));
console.log(`${JOB} 스킬 아이콘 ${list.length}개 저장 → ${dir}`);
