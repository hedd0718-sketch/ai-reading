// 요약본 검증: node library/scripts/validate-summaries.mjs [ID ...]
// 인자 없으면 books.json 전체(64권) 검사. 글자 수 = 줄바꿈을 제외한 공백 포함 글자 수.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const books = JSON.parse(readFileSync(join(root, 'books.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : books.map((b) => b.id);

export const SECTIONS = ['한 줄로 말하면', '왜 지금 이 책인가', '핵심 개념 한눈에', '책의 흐름', '내 일에 적용하기', '비판적으로 읽기', '함께 읽으면 좋은 책'];
export const MIN = 6000, MAX = 7000;

export function checkSummary(md) {
  const errs = [];
  const len = Array.from(md.replace(/\r?\n/g, '')).length;
  if (len < MIN || len > MAX) errs.push(`글자 수 ${len} (기준 ${MIN}~${MAX})`);
  const h2 = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  if (h2.join('|') !== SECTIONS.join('|')) errs.push(`섹션 제목/순서 불일치: [${h2.join(', ')}]`);
  const lines = md.split(/\r?\n/);
  lines.forEach((l, i) => {
    if (/^#(?!#)/.test(l) || /^####/.test(l)) errs.push(`${i + 1}행: 허용되지 않는 헤딩 레벨`);
    if (/^\s*\|/.test(l)) errs.push(`${i + 1}행: 표 사용`);
    if (/^\s*\d+[.)]\s/.test(l)) errs.push(`${i + 1}행: 번호 목록 사용`);
    if (/^\s*[*+]\s/.test(l)) errs.push(`${i + 1}행: '-' 외 불릿 기호`);
    if (/\p{Extended_Pictographic}/u.test(l)) errs.push(`${i + 1}행: 이모지`);
    if (/```|`|\[[^\]]*\]\(|!\[/.test(l)) errs.push(`${i + 1}행: 허용되지 않는 마크다운(코드/링크/이미지)`);
  });
  const sec = (name) => {
    const m = md.split(/^## /m).find((s) => s.startsWith(name));
    return m ? m.slice(name.length) : '';
  };
  const concepts = sec('핵심 개념 한눈에').split('\n').filter((l) => /^- \*\*[^*]+\*\*\s*[:：]/.test(l)).length;
  if (concepts < 4 || concepts > 6) errs.push(`핵심 개념 ${concepts}개 (4~6개)`);
  const recs = sec('함께 읽으면 좋은 책').split('\n').filter((l) => /^- 『[^』]+』\s*\([^)]+\)\s*[:：]/.test(l)).length;
  if (recs < 2 || recs > 3) errs.push(`함께 읽을 책 ${recs}권 (2~3권, '- 『제목』(저자): 이유' 형식)`);
  const flow = Array.from(sec('책의 흐름').replace(/\n/g, '')).length;
  if (flow < len * 0.38) errs.push(`'책의 흐름' 비중 ${Math.round((flow / len) * 100)}% (절반 가까이 필요, 최소 38%)`);
  if (!/^### /m.test(sec('책의 흐름'))) errs.push(`'책의 흐름'에 ### 소제목 없음`);
  const apply = sec('내 일에 적용하기').split('\n').filter((l) => /^- /.test(l) || /^### /.test(l)).length;
  if (apply < 3) errs.push(`'내 일에 적용하기' 항목 ${apply}개 (3~5개)`);
  return { len, errs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let fail = 0;
  for (const id of ids) {
    const p = join(root, 'summaries', `${id}.md`);
    if (!existsSync(p)) { console.log(`누락 ${id}`); fail++; continue; }
    const { len, errs } = checkSummary(readFileSync(p, 'utf8'));
    if (errs.length) { fail++; console.log(`실패 ${id} (${len}자)\n  - ${errs.join('\n  - ')}`); }
    else console.log(`통과 ${id} (${len}자)`);
  }
  console.log(`\n결과: ${ids.length - fail}/${ids.length} 통과`);
  process.exit(fail ? 1 : 0);
}
