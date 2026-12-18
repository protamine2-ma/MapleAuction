// index.html 안의 직업가이드 데이터(상수)만 꺼내서 돌려줌
import fs from 'node:fs'; import vm from 'node:vm';
export function loadData(file = 'index.html') {
  const s = fs.readFileSync(file, 'utf8'), L = s.split('\n');
  const a = L.findIndex(l => l.startsWith('const KEY = ')), b = L.findIndex(l => l.startsWith('const AREA_PATH = '));
  const code = L.slice(a, b).join('\n');
  const names = [...code.matchAll(/^const ([A-Z_][A-Z0-9_]*) = /gm)].map(m => m[1]);
  const ctx = { console, location: { hostname: 'x', pathname: '/' }, window: {}, localStorage: { getItem: () => null, setItem() {} }, document: {}, navigator: {} };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.__D = {' + names.join(',') + '};', ctx);
  return ctx.__D;
}
