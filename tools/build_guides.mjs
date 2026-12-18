// 직업별 가이드 정적 페이지 만들기: node tools/build_guides.mjs
// index.html 안의 직업가이드 데이터 + 직업별 json(펫버프·링크·하이퍼패시브)을 읽어서
// guide/index.html, guide/<영문>/index.html 을 만들고 sitemap.xml 에 주소를 넣음 (자바스크립트 없이도 글이 보이게)
import fs from 'node:fs'; import vm from 'node:vm';
import { loadData } from './guide_data.mjs';
import { ARTICLES } from './articles.mjs';

const SITE = 'https://mapleauction.kr', CLIENT = 'ca-pub-2498294774607074';
const D = loadData('index.html'), src = fs.readFileSync('index.html', 'utf8');
const JG = vm.runInNewContext(src.slice(src.indexOf('const JG = [['), src.indexOf(']]];', src.indexOf('const JG = [[')) + 3).replace('const JG = ', '(') + ')');
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nm = s => String(s || '').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
const slugOf = j => { const h = (D.HEXA[j] || [])[0]; return h ? h.replace(/^img\/hexa-|\.png$/g, '') : null; };
const WEBP = 'angelicbuster blaster cadena darkknight demonavenger demonslayer dualblade flamewizard kaiser lara mechanic mihile pathfinder shadower soulmaster striker viper xenon'.split(' ');
const charImg = s => '/img/char-' + s + (WEBP.includes(s) ? '.webp' : '.png');
const img = p => !p ? '' : /^(https?:)?\//.test(p) ? p : '/' + p.replace(/^\.?\//, '');
const readJ = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b; };

const CSS = `*{box-sizing:border-box}body{margin:0;background:#f4f4f2;color:#1b1c1f;font-family:Pretendard,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;line-height:1.7}
a{color:oklch(0.48 0.17 255)}header{background:#1f3360;color:#fff}header .in{max-width:960px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;gap:18px;flex-wrap:wrap}
header .logo{color:#fff;text-decoration:none;font-weight:900;font-size:20px}header nav{display:flex;gap:14px;flex-wrap:wrap}header nav a{color:#cfd8ef;text-decoration:none;font-weight:700;font-size:15px}
main{max-width:960px;margin:0 auto;padding:28px 20px 56px}h1{font-size:32px;margin:0 0 6px;letter-spacing:-0.02em}h2{font-size:22px;margin:0 0 10px;letter-spacing:-0.01em}h3{font-size:17px;margin:14px 0 6px}
.lead{color:#4a4c52;margin:0 0 18px}.card{background:#fff;border:1px solid #e3e3e0;border-radius:14px;padding:20px 22px;margin:0 0 16px}.card p{margin:0 0 8px}
.hero{display:flex;align-items:center;gap:18px}.hero img{height:110px;width:auto}.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.chip{background:#eef0f6;border-radius:999px;padding:3px 11px;font-size:14px;font-weight:600}
ol.steps{margin:4px 0 8px;padding-left:22px}ol.steps li{margin:2px 0}.muted{color:#6b6d73;font-size:14px}.icons{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.icons figure{margin:0;width:76px;text-align:center;font-size:12px;color:#3a3b3f}.icons img{width:52px;height:52px;border-radius:8px;display:block;margin:0 auto 3px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-top:1px solid #ececea;padding:6px 8px;text-align:left}th{color:#6b6d73;font-weight:700}.shot{max-width:100%;height:auto;border-radius:10px;border:1px solid #ececea;display:block;margin:8px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.grid a{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e3e3e0;border-radius:10px;padding:8px 10px;text-decoration:none;color:#1b1c1f;font-weight:700}.grid img{height:36px;width:auto}
article .card p{margin:0 0 10px}.tip{background:#fff8e6;border-left:4px solid #f0b429;border-radius:8px;padding:10px 14px;margin:10px 0 0;font-size:15px}.meta{color:#6b6d73;font-size:14px;margin:0 0 18px}
.alist a{display:block;background:#fff;border:1px solid #e3e3e0;border-radius:12px;padding:14px 18px;margin:0 0 10px;text-decoration:none;color:#1b1c1f}.alist b{font-size:18px}.alist span{display:block;color:#6b6d73;font-size:14px;margin-top:4px}
footer{max-width:960px;margin:0 auto;padding:0 20px 40px;color:#6b6d73;font-size:14px}`;

const page = ({ title, desc, path, body, ld }) => `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:locale" content="ko_KR">
<meta name="robots" content="index,follow"><meta name="google-adsense-account" content="${CLIENT}">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}" crossorigin="anonymous"></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<style>${CSS}</style></head><body>
<header><div class="in"><a class="logo" href="/">메이플 경매장 시세</a><nav><a href="/">경매장 시세</a><a href="/guide/">직업 가이드</a><a href="/article/">공략 글</a><a href="/hunt/">사냥 타이머</a><a href="/enhance/">강화 기댓값</a><a href="/grow/gear/">환산별 템세팅</a></nav></div></header>
<main>${body}</main>
<footer><p>메이플 경매장 시세(mapleauction.kr)는 유튜브 '대장메린이'가 운영하는 메이플스토리 정보 사이트입니다. 게임 데이터의 저작권은 NEXON에 있습니다. · <a href="/about.html">사이트 소개</a> · <a href="/privacy.html">개인정보처리방침</a></p></footer>
</body></html>`;

const stepText = cell => { const items = (cell[0] || []).map(it => nm(it[0])).filter(Boolean); return items.join(' ▶ ') + (cell[1] && typeof cell[1] === 'string' ? ` (${cell[1]})` : ''); };
const stepsList = steps => '<ol class="steps">' + steps.filter(c => Array.isArray(c)).map(c => `<li>${esc(stepText(c))}</li>`).join('') + '</ol>';
const iconRow = list => '<div class="icons">' + list.map(([n, f]) => `<figure><img src="${img(f.includes('/') ? f : 'img/' + f + '.png')}" alt="${esc(nm(n))}" width="52" height="52">${esc(nm(n))}</figure>`).join('') + '</div>';

function jobPage(job, slug) {
  const S = []; const sum = D.GUIDE_SUMMARY[job];
  const burst = D.BURST[job], hunt = D.HUNTHOW[job], quest = D.QUEST[job], seq = D.SEQUENCE[job], ms = D.MAINSKILL[job], cs = D.COOLSEED[job];
  const pb = readJ(`petbuff-${job}.json`), lk = readJ(`linkskill-${job}.json`), hp = readJ(`hyperpassive-${job}.json`);
  // 소개
  const intro = sum && sum.length ? sum : [
    `${job} 가이드에서는 메이플스토리 ${job}${josa(job, '을', '를')} 처음 키우거나 다시 시작하는 분이 꼭 챙겨야 할 내용을 한곳에 정리했습니다.`,
    `필수 퀘스트, 사냥 방법, 극딜 순서, 버프·스킬 시퀀스, 쿨타임 감소(쿨뚝)·시드링·필터키 설정, 많이 쓰는 펫버프와 링크 스킬, 하이퍼 패시브를 차례대로 확인할 수 있습니다.`];
  S.push(`<div class="card hero"><img src="${charImg(slug)}" alt="${esc(job)} 캐릭터" width="110" height="110"><div><h1>${esc(job)} 가이드</h1><p class="lead">사냥 방법 · 극딜 순서 · 시퀀스 · 펫버프 · 링크 스킬 · 하이퍼 패시브</p></div></div>`);
  ARTICLES.filter(a => a.job === job).forEach(a => S.push(`<section class="card"><h2>${esc(job)} 올인원 공략 글</h2><p>극딜 순서, 주요 스킬, 쿨뚝·시드링, 사냥 방법까지 영상 내용을 글로 정리했습니다. <a href="/article/${a.slug}/"><b>${esc(a.title)}</b></a></p></section>`));
  S.push(`<section class="card"><h2>${esc(job)} 한눈에 보기</h2>${intro.map(p => `<p>${esc(p)}</p>`).join('')}</section>`);
  if (quest) S.push(`<section class="card"><h2>필수 퀘스트</h2><p><b>${esc(quest.reward)}</b> ${esc(quest.rewardSub || '')} — ${esc(quest.effect || '')}</p>${quest.quest ? `<p>퀘스트: ${esc(quest.quest)}</p>` : ''}${quest.note ? `<p>${esc(quest.note)}</p>` : ''}${(quest.imgs || []).slice(0, 1).map(([f, c]) => `<img class="shot" src="/img/${esc(f)}" alt="${esc(c)}" loading="lazy">`).join('')}</section>`);
  if (ms && (ms.onoff || []).length) S.push(`<section class="card"><h2>켜 두는 스킬 (온오프)</h2><p>${esc(job)}${josa(job, '은', '는')} 아래 스킬을 항상 켜 두고 사용합니다.</p>${iconRow(ms.onoff.map(([n, , f]) => [n + ' (' + (ms.onoff.find(x => x[0] === n) || [])[1] + ')', 'img/' + f]))}${(ms.extras || []).map(x => `<p>${esc(x.title)}: ${esc(x.note || '')}</p>`).join('')}</section>`);
  if (hunt) S.push(`<section class="card"><h2>사냥 방법</h2>${hunt.lv.map(([lv, ...ls]) => { const g = hunt.groups.find(x => x[0] === null && x[2] === lv); return `<h3>${esc(lv)}</h3>${g ? g[1].map(([t, xs]) => `<p class="muted">${esc(t)}</p>${iconRow(xs)}`).join('') : ''}<p>${esc(ls.join(' '))}</p>`; }).join('')}</section>`);
  if (burst) { const seqs = burst.seqs || [{ label: burst.label, steps: burst.steps }];
    S.push(`<section class="card"><h2>극딜 순서</h2><p>${esc(job)}의 극딜은 ${esc(seqs.map(x => x.label).join(', '))} 순서로 정리했습니다. 위에서부터 차례대로 사용하세요.</p>${burst.pre ? `<p class="muted">준비: ${esc(nm(burst.pre[0]))}</p>` : ''}${seqs.map(x => `<h3>${esc(x.label)}</h3>${stepsList(x.steps)}`).join('')}</section>`); }
  if (seq && seq.length) { let head = ''; const parts = seq.map(x => { if (x.head) head = x.head; const names = (x.skills || []).map(k => nm(k[0])).filter(Boolean); return names.length ? `<h3>${esc(head)} · ${esc(x.name)}</h3><div class="chips">${names.map(n => `<span class="chip">${esc(n)}</span>`).join('')}</div>` : ''; }).join('');
    if (parts) S.push(`<section class="card"><h2>버프 · 스킬 시퀀스</h2><p>시퀀스에 아래 순서로 등록하면 한 번에 버프와 스킬을 쓸 수 있습니다.</p>${parts}</section>`); }
  if (cs) { const seed = cs.seed.map(x => x[0] + ' ' + x[1]).join(', '), fk = D.FILTERKEY[job];
    S.push(`<section class="card"><h2>쿨뚝 · 시드링 · 필터키</h2><p>쿨타임 감소(쿨뚝) 추천: ${esc(cs.cool.map(x => x[0]).join(' → '))}</p><p>시드링: ${esc(seed)}</p>${fk ? `<p>필터키(입력 향상): 대기 시간 ${fk[0]} · 반복 시간 ${fk[1]}</p>` : ''}</section>`); }
  if (pb && pb.items && pb.items.length) S.push(`<section class="card"><h2>많이 쓰는 펫버프</h2><p class="muted">상위 랭커 ${esc(pb.sample || '')}명 기준 사용 비율</p><table><tr><th>스킬</th><th>사용 비율</th></tr>${pb.items.slice(0, 8).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.pct)}%</td></tr>`).join('')}</table></section>`);
  const lb = lk && (lk.boss || lk).items; if (lb && lb.length) S.push(`<section class="card"><h2>보스용 링크 스킬</h2><p class="muted">상위 랭커가 많이 장착한 링크 스킬</p><div class="chips">${lb.slice(0, 13).map(x => `<span class="chip">${esc(x.name)}</span>`).join('')}</div></section>`);
  if (hp && hp.items && hp.items.length) S.push(`<section class="card"><h2>하이퍼 패시브</h2><table><tr><th>스킬</th><th>효과</th></tr>${hp.items.slice(0, 5).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.desc || '')}</td></tr>`).join('')}</table></section>`);
  const shots = [];
  if (D.KEYSET[job]) shots.push(['추천 키세팅', D.KEYSET[job].replace(/\?.*$/, '')]);
  const hx = (D.HEXA[job] || [])[0]; if (hx) shots.push(['6차 헥사 스킬 강화 순서', hx]);
  const vm2 = D.VMX[job] || D.VMATRIX[job]; if (vm2 && vm2.img) shots.push(['5차 V매트릭스 (직업 코어 · 강화 코어)', vm2.img]);
  shots.forEach(([t, p]) => S.push(`<section class="card"><h2>${esc(t)}</h2><img class="shot" src="${img(p)}" alt="${esc(job)} ${esc(t)}" loading="lazy"></section>`));
  S.push(`<section class="card"><p>더 자세한 내용(유니온 배치, 하이퍼 스탯, 어빌리티, 극딜 영상 등)은 <a href="/grow/">직업 가이드 전체 화면</a>에서 ${esc(job)}${josa(job, '을', '를')} 골라 확인할 수 있습니다. 다른 직업은 <a href="/guide/">직업별 가이드 목록</a>에서 볼 수 있어요.</p></section>`);
  const desc = `메이플스토리 ${job} 가이드: ${burst ? '극딜 순서, ' : ''}${hunt ? '사냥 방법, ' : ''}필수 퀘스트, 버프·스킬 시퀀스, 펫버프, 링크 스킬, 하이퍼 패시브, 쿨뚝·시드링 정리.`;
  return page({ title: `${job} 가이드 · 극딜 순서 · 사냥 방법 | 메이플 경매장 시세`, desc, path: `/guide/${slug}/`, body: S.join('\n'),
    ld: { '@context': 'https://schema.org', '@type': 'Article', headline: `${job} 가이드`, description: desc, dateModified: today, inLanguage: 'ko', author: { '@type': 'Person', name: '대장메린이' }, mainEntityOfPage: `${SITE}/guide/${slug}/` } });
}

const urls = [];
fs.mkdirSync('guide', { recursive: true });
const groups = JG.map(([g, jobs]) => [g, jobs.map(j => [j, slugOf(j)]).filter(x => x[1])]);
for (const [, jobs] of groups) for (const [j, s] of jobs) { fs.mkdirSync(`guide/${s}`, { recursive: true }); fs.writeFileSync(`guide/${s}/index.html`, jobPage(j, s)); urls.push(`/guide/${s}/`); }
fs.writeFileSync('guide/index.html', page({ title: '메이플스토리 직업별 가이드 | 메이플 경매장 시세', desc: '메이플스토리 전 직업 가이드 모음: 직업별 극딜 순서, 사냥 방법, 필수 퀘스트, 시퀀스, 펫버프, 링크 스킬, 하이퍼 패시브를 정리했습니다.', path: '/guide/',
  body: `<h1>메이플스토리 직업별 가이드</h1><p class="lead">전 직업의 필수 퀘스트, 사냥 방법, 극딜 순서, 버프·스킬 시퀀스, 쿨뚝·시드링·필터키 설정, 상위 랭커가 많이 쓰는 펫버프·링크 스킬·하이퍼 패시브를 직업별로 정리했습니다. 처음 키우는 직업이라면 위에서부터 순서대로 따라 하면 됩니다.</p>` +
    groups.map(([g, jobs]) => `<section class="card"><h2>${esc(g)}</h2><div class="grid">${jobs.map(([j, s]) => `<a href="/guide/${s}/"><img src="${charImg(s)}" alt="" loading="lazy">${esc(j)}</a>`).join('')}</div></section>`).join('') }));
urls.unshift('/guide/');
// 공략 글: article/<slug>/index.html + article/index.html
const aSec = s => `<section class="card">${s.h ? `<h2>${esc(s.h)}</h2>` : ''}${(s.p || []).map(p => `<p>${esc(p)}</p>`).join('')}${s.ol ? `<ol class="steps">${s.ol.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${s.ul ? `<ul>${s.ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${s.table ? `<table><tr>${s.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${s.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}${s.tip ? `<p class="tip">💡 ${esc(s.tip)}</p>` : ''}</section>`;
fs.mkdirSync('article', { recursive: true });
const aurls = ['/article/'];
for (const a of ARTICLES) {
  fs.mkdirSync(`article/${a.slug}`, { recursive: true });
  const body = `<article><h1>${esc(a.title)}</h1><p class="meta">${esc(a.date)} · 대장메린이 · ${a.tags.map(esc).join(' · ')}</p>${a.sections.map(aSec).join('\n')}${a.links ? `<section class="card"><h2>함께 보면 좋은 페이지</h2><div class="chips">${a.links.map(([n, u]) => `<a class="chip" href="${u}">${esc(n)}</a>`).join('')}</div></section>` : ''}</article>`;
  fs.writeFileSync(`article/${a.slug}/index.html`, page({ title: `${a.title} | 메이플 경매장 시세`, desc: a.desc, path: `/article/${a.slug}/`, body,
    ld: { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.desc, datePublished: a.date, dateModified: today, inLanguage: 'ko', author: { '@type': 'Person', name: '대장메린이' }, mainEntityOfPage: `${SITE}/article/${a.slug}/` } }));
  aurls.push(`/article/${a.slug}/`);
}
const AS = ARTICLES.slice().sort((x, y) => y.date.localeCompare(x.date));
fs.writeFileSync('article/index.html', page({ title: '메이플스토리 공략 글 모음 | 메이플 경매장 시세', desc: '대장메린이의 메이플스토리 공략 글 모음: 챌린저스 오픈런, 레벨업 루트, 장비 세팅, 이벤트 정리.', path: '/article/',
  body: `<h1>메이플스토리 공략 글</h1><p class="lead">유튜브 '대장메린이' 영상 내용을 읽기 쉬운 글로 정리했습니다. 영상을 보지 않아도 순서대로 따라 할 수 있습니다.</p><div class="alist">${AS.map(a => `<a href="/article/${a.slug}/"><b>${esc(a.title)}</b><span>${esc(a.date)} · ${esc(a.desc)}</span></a>`).join('')}</div>` }));
urls.push(...aurls);
console.log('공략 글', ARTICLES.length, '개');
// sitemap: /guide/ 주소들 다시 넣기
let sm = fs.readFileSync('sitemap.xml', 'utf8').replace(/\s*<url>\s*<loc>https:\/\/mapleauction\.kr\/(?:guide|article)\/[^<]*<\/loc>[\s\S]*?<\/url>/g, '');
sm = sm.replace('</urlset>', urls.map(u => `  <url>\n    <loc>${SITE}${encodeURI(u)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n  </url>`).join('\n') + '\n</urlset>');
fs.writeFileSync('sitemap.xml', sm);
console.log('가이드 페이지', urls.length, '개');

// 메인 화면(앱) 아래 사이트 소개 + 직업 가이드 링크: 자바스크립트 전에도 보이는 글 (index.html 등 7개 파일의 </x-dc> 뒤)
const FOOT = `<!--SEO-FOOTER--><style>#dc-root{height:auto!important;min-height:100vh}html[data-dk="1"] #site-info,html[data-dk="1"] #site-info *{color:#b7b9bf!important}html[data-dk="1"] #site-info a{color:#8fb3ff!important}</style><footer id="site-info" style="max-width:1120px;margin:0 auto;padding:28px 28px 48px;color:#55575d;font-size:14px;line-height:1.75;font-family:Pretendard,-apple-system,sans-serif;">
<h2 style="font-size:18px;color:#2a2b2f;margin:0 0 8px;">메이플 경매장 시세 · 사이트 소개</h2>
<p style="margin:0 0 8px;">메이플 경매장 시세(mapleauction.kr)는 메이플스토리 유튜버 '대장메린이'가 운영하는 정보 사이트입니다. 매주 경매장에서 직접 확인한 장신구·방어구·캐시템·시드링 등의 최저가를 기록해 최대 26주간의 시세 변화(최고가·평균가·최저가)를 보여 주고, 지난주보다 많이 오르거나 내린 아이템을 정리합니다.</p>
<p style="margin:0 0 8px;">그 밖에 사냥할 때 스킬 쿨타임·버프 종료·룬·경험치 부스터·사냥 멈춤을 알려 주는 <a href="/hunt/">사냥 타이머</a>, 스타포스·잠재능력·주문의 흔적의 <a href="/enhance/">강화 기댓값</a>, 환산 주스탯별 <a href="/grow/gear/">템세팅</a>, <a href="/grow/champion/">유니온 챔피언</a> 시뮬레이션, 그리고 메린이를 위한 직업별 가이드를 제공합니다.</p>
<h3 style="font-size:16px;color:#2a2b2f;margin:14px 0 6px;"><a href="/article/">공략 글</a></h3>
<p style="margin:0;">${AS.map(a => `<a href="/article/${a.slug}/">${esc(a.short || a.title)}</a>`).join(' · ')}</p>
<h3 style="font-size:16px;color:#2a2b2f;margin:14px 0 6px;"><a href="/guide/">직업별 가이드</a></h3>
<p style="margin:0;">${groups.map(([g, jobs]) => `<b>${esc(g)}</b> ${jobs.map(([j, s]) => `<a href="/guide/${s}/">${esc(j)}</a>`).join(' · ')}`).join('<br>')}</p>
<p style="margin:14px 0 0;"><a href="/about.html">사이트 소개</a> · <a href="/privacy.html">개인정보처리방침</a> · 게임 데이터의 저작권은 NEXON에 있습니다.</p>
</footer><!--/SEO-FOOTER-->`;
for (const f of ['index.html', 'hunt/index.html', 'grow/index.html', 'grow/gear/index.html', 'grow/champion/index.html', 'enhance/index.html', 'enhance/scroll/index.html']) {
  let t = fs.readFileSync(f, 'utf8');
  t = t.replace(/<!--SEO-FOOTER-->[\s\S]*?<!--\/SEO-FOOTER-->/, '');
  if (!t.includes('</x-dc>')) { console.log('x-dc 없음', f); continue; }
  t = t.replace('</x-dc>', '</x-dc>\n' + FOOT);
  fs.writeFileSync(f, t);
}
console.log('사이트 소개 footer 넣음');
