// books.json 검증: node library/scripts/validate-books.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const books = JSON.parse(readFileSync(join(root, 'books.json'), 'utf8'));
const CODES = ['SYS', 'MKT', 'EDU', 'ADM', 'TEC', 'BIZ', 'PSY', 'HUM'];
const errors = [];
const norm = (s) => s.replace(/[\s·!?,.:'"『』「」()]/g, '').toLowerCase();

if (books.length !== 64) errors.push(`총 ${books.length}권 (64권이어야 함)`);
const seenId = new Set(), seenTitle = new Map();
for (const b of books) {
  for (const k of ['id', 'area', 'areaCode', 'rank', 'title', 'author', 'why', 'actionSeeds'])
    if (b[k] === undefined || b[k] === '') errors.push(`${b.id}: ${k} 누락`);
  if (!/^[A-Z]{3}0[1-8]$/.test(b.id)) errors.push(`${b.id}: id 형식 오류`);
  if (b.id.slice(0, 3) !== b.areaCode) errors.push(`${b.id}: areaCode 불일치`);
  if (Number(b.id.slice(3)) !== b.rank) errors.push(`${b.id}: rank 불일치`);
  if (!Array.isArray(b.actionSeeds) || b.actionSeeds.length !== 2) errors.push(`${b.id}: actionSeeds 2개 필요`);
  if (seenId.has(b.id)) errors.push(`${b.id}: id 중복`);
  seenId.add(b.id);
  const t = norm(b.title);
  if (seenTitle.has(t)) errors.push(`${b.id}: 제목 중복 (${seenTitle.get(t)})`);
  seenTitle.set(t, b.id);
}
for (const c of CODES) {
  const n = books.filter((b) => b.areaCode === c).length;
  if (n !== 8) errors.push(`${c}: ${n}권 (8권이어야 함)`);
}
if (errors.length) { console.error('실패\n' + errors.join('\n')); process.exit(1); }
console.log(`통과: ${books.length}권, 영역 ${CODES.length}개, 중복 없음`);
