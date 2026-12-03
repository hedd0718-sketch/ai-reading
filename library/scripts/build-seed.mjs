// books.json + summaries/*.md → (1) site/dev-fixture.json (로컬 가짜 DB 초기 데이터)
//                              (2) seed/docs/<collection>/<id>.json + seed/plan.json (ArtifactData batch 업로드 계획)
// 사용: node library/scripts/build-seed.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..');
const books = JSON.parse(readFileSync(join(root, 'books.json'), 'utf8'));
const MAX_OPS = 50;
const MAX_BYTES = 900 * 1024; // 1 MiB 한도에 여유를 둔다
const now = Date.now();

const fixture = { books: {}, summaries: {}, marks: {}, checklist: {} };
const docs = []; // {collection, id, data}

books.forEach((b, i) => {
  const p = join(root, 'summaries', `${b.id}.md`);
  const md = existsSync(p) ? readFileSync(p, 'utf8').replace(/\r\n/g, '\n').trim() + '\n' : null;
  const book = {
    title: b.title, author: b.author, area: b.area, areaCode: b.areaCode, rank: b.rank,
    why: b.why, actionSeeds: b.actionSeeds,
    hasSummary: !!md, requested: false,
    chars: md ? Array.from(md.replace(/\n/g, '')).length : 0,
    createdAt: now + i,
  };
  fixture.books[b.id] = book;
  docs.push({ collection: 'books', id: b.id, data: book });
  if (md) {
    fixture.summaries[b.id] = { md };
    docs.push({ collection: 'summaries', id: b.id, data: { md } });
  }
});

writeFileSync(join(root, 'site', 'dev-fixture.json'), JSON.stringify(fixture));
// 게시용 요약 업데이트 파일: 페이지가 owner에게 [서재에 반영] 버튼으로 DB에 쓴다
import('node:crypto').then(({ createHash }) => {
  const seed = { summaries: {}, chars: {} };
  for (const [id, v] of Object.entries(fixture.summaries)) { seed.summaries[id] = v.md; seed.chars[id] = fixture.books[id].chars; }
  seed.rev = createHash('sha1').update(JSON.stringify(seed.summaries)).digest('hex').slice(0, 12);
  writeFileSync(join(root, 'site', 'library-seed.json'), JSON.stringify(seed));
  console.log('library-seed.json rev', seed.rev);
});

const seedDir = join(root, 'seed');
rmSync(join(seedDir, 'docs'), { recursive: true, force: true });
const batches = [];
let cur = [], size = 0;
for (const d of docs) {
  const dir = join(seedDir, 'docs', d.collection);
  mkdirSync(dir, { recursive: true });
  const fp = join(dir, `${d.id}.json`);
  const body = JSON.stringify(d.data);
  writeFileSync(fp, body);
  const bytes = Buffer.byteLength(body) + 200;
  if (cur.length >= MAX_OPS || size + bytes > MAX_BYTES) { batches.push(cur); cur = []; size = 0; }
  cur.push({ op: 'set', collection: d.collection, doc_id: d.id, file_path: relative(repo, fp).replace(/\\/g, '/') });
  size += bytes;
}
if (cur.length) batches.push(cur);
writeFileSync(join(seedDir, 'plan.json'), JSON.stringify(batches, null, 1));

const withSummary = Object.keys(fixture.summaries).length;
console.log(`books ${books.length}, summaries ${withSummary}, batches ${batches.length} (${batches.map((b) => b.length).join('/')})`);
