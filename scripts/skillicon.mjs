// 직업 스킬 아이콘 받기: 넥슨 Open API /character/skill 에서 랭커 캐릭터의 스킬 이름·아이콘을 받아
// img/api-skill/<직업영문>/ 에 PNG로 저장하고, 이름 목록을 img/api-skill/<직업영문>/index.json 에 남김.
// 사용: JOB=호영 node scripts/skillicon.mjs  (JOB=전체 → 전 직업, JOB=호영,렌 → 여러 직업) (NEXON_API_KEY 필요)
// 넥슨이 '이미지 없음' 그림(32×32가 아닌 PNG)을 주면 저장하지 않고 이전에 받은 같은 이름 아이콘을 그대로 둠
import fs from 'node:fs';

const BASE = 'https://open.api.nexon.com/maplestory/v1';
const NX = process.env.NEXON_API_KEY;
const JOBIN = process.env.JOB || '호영';
const SLUGS = {"히어로":"hero","팔라딘":"paladin","다크나이트":"darkknight","아크메이지(불,독)":"archmagefp","아크메이지(썬,콜)":"archmageil","비숍":"bishop","보우마스터":"bowmaster","신궁":"sniper","패스파인더":"pathfinder","나이트로드":"nightlord","섀도어":"shadower","듀얼블레이드":"dualblade","바이퍼":"viper","캡틴":"captain","캐논마스터":"cannonmaster","소울마스터":"soulmaster","미하일":"mihile","플레임위자드":"flamewizard","윈드브레이커":"windbreaker","나이트워커":"nightwalker","스트라이커":"striker","블래스터":"blaster","배틀메이지":"battlemage","와일드헌터":"wildhunter","메카닉":"mechanic","제논":"xenon","데몬슬레이어":"demonslayer","데몬어벤져":"demonavenger","아란":"aran","에반":"evan","루미너스":"luminous","메르세데스":"mercedes","팬텀":"phantom","은월":"eunwol","카이저":"kaiser","카인":"kain","카데나":"cadena","엔젤릭버스터":"angelicbuster","아델":"adele","일리움":"illium","칼리":"khali","아크":"ark","라라":"lara","호영":"hoyoung","렌":"ren","제로":"zero","키네시스":"kinesis","레테":"lethe"};
if (!NX) { console.error('NEXON_API_KEY 가 필요해요'); process.exit(1); }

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
const API_CLASS = { '듀얼블레이드': '듀얼블레이더' }; // 넥슨 API 직업 이름이 다른 경우
const pngW = b => b.length > 24 && b.readUInt32BE(12) === 0x49484452 ? b.readUInt32BE(16) : 0;
const jobs = JOBIN === '전체' ? Object.keys(SLUGS) : JOBIN.split(',').map(x => x.trim()).filter(Boolean);
const report = [];
for (const JOB of jobs) {
  const SLUG = SLUGS[JOB]; if (!SLUG) { console.log('모르는 직업: ' + JOB); report.push(JOB + ': 모르는 직업'); continue; }
  const AJ = API_CLASS[JOB] || JOB;
  const skills = {}; let got = 0;
  for (const c of [...new Set(['영웅-' + AJ, '아니마-' + AJ, AJ + '-' + AJ, '레프-' + AJ, '노바-' + AJ, '기사단-' + AJ, '모험가-' + AJ, '마법사-' + AJ, '전사-' + AJ, '궁수-' + AJ, '도적-' + AJ, '해적-' + AJ, '레지스탕스-' + AJ, '데몬-' + AJ, '제논-' + AJ, '초월자-' + AJ, '프렌즈 월드-' + AJ])]) {
    if (got >= 1) break;
    const rk = await api('/ranking/overall', { date, class: c, page: 1 });
    for (const x of ((rk && rk.ranking) || []).slice(0, 10)) {
      if (got >= 1) break;
      const id = await api('/id', { character_name: x.character_name }); if (!id || !id.ocid) continue;
      const b = await api('/character/basic', { ocid: id.ocid }); if (!b || b.character_class !== AJ) continue;
      got++; console.log(`${JOB} 확인: ${x.character_name} Lv.${b.character_level}`);
      for (const g of GRADES) {
        const s = await api('/character/skill', { ocid: id.ocid, character_skill_grade: g });
        for (const k of ((s && s.character_skill) || [])) {
          if (!k.skill_icon || skills[k.skill_name]) continue;
          skills[k.skill_name] = { icon: k.skill_icon, grade: g, level: k.skill_level, desc: k.skill_description || '', effect: k.skill_effect || '', effectNext: k.skill_effect_next || '' };
        }
        await sleep(200);
      }
    }
  }
  if (!got) { console.log(JOB + ' 캐릭터를 못 찾았어요'); report.push(JOB + ': 캐릭터 못 찾음'); continue; }
  const dir = `img/api-skill/${SLUG}`;
  fs.mkdirSync(dir, { recursive: true });
  // 이전에 받은 아이콘(정상 32×32)을 이름별로 기억
  const old = {};
  try { for (const o of JSON.parse(fs.readFileSync(`${dir}/index.json`, 'utf8')).list || []) { if (!o.file) continue; try { const bb = fs.readFileSync(`${dir}/${o.file}`); if (pngW(bb) === 32) old[o.name] = bb; } catch (e) {} } } catch (e) {}
  const list = []; let n = 0, bad = 0;
  for (const [name, v] of Object.entries(skills)) {
    n++;
    const file = `${String(n).padStart(3, '0')}.png`;
    let buf = null;
    for (let t = 0; t < 4 && !(buf && pngW(buf) === 32); t++) { if (t) await sleep(1500 * t); try { const r = await fetch(v.icon + (t ? (v.icon.includes('?') ? '&' : '?') + 'r=' + t : '')); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); } catch (e) {} }
    if (!buf || pngW(buf) !== 32) { bad++; buf = old[name] || null; }
    if (buf) fs.writeFileSync(`${dir}/${file}`, buf); else console.log('아이콘 없음', JOB, name);
    list.push({ name, file: buf ? file : '', grade: v.grade, level: v.level, desc: v.desc, effect: v.effect, effectNext: v.effectNext });
  }
  fs.writeFileSync(`${dir}/index.json`, JSON.stringify({ job: JOB, date, count: list.length, list }, null, 1));
  console.log(`${JOB} 스킬 아이콘 ${list.length}개 저장 → ${dir} (이미지 없음 그림 ${bad}개)`);
  report.push(`${JOB}: ${list.length}개${bad ? ' (이미지 없음 ' + bad + '개)' : ''}`);
}
console.log('\n' + report.join('\n'));
