import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['src/app', 'src/components'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.css']);
const strict = process.argv.includes('--strict');

const rules = [
  { id: 'hardcoded-hex', pattern: /#[0-9a-f]{3,8}\b/gi },
  { id: 'legacy-surface', pattern: /\b(?:bg-white|bg-slate-(?:50|100)|border-slate-(?:100|200))\b/g },
  { id: 'physical-spacing', pattern: /\b(?:ml|mr|pl|pr|left|right)-[\w[\]./-]+/g },
  { id: 'random-radius', pattern: /\brounded-\[(?:1[5-9]|2\d|3\d)px\]/g },
  { id: 'heavy-shadow', pattern: /\bshadow-(?:lg|xl|2xl)\b/g },
  { id: 'heavy-gradient', pattern: /\bbg-gradient-to-[trbl]{1,2}\b/g },
] as const;

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return EXTENSIONS.has(path.extname(entry.name)) ? [full] : [];
  });
}

const findings: Array<{ file: string; line: number; rule: string; match: string }> = [];

for (const root of ROOTS) {
  for (const file of walk(path.resolve(root))) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const rule of rules) {
        for (const match of line.matchAll(rule.pattern)) {
          findings.push({
            file: path.relative(process.cwd(), file).replaceAll('\\', '/'),
            line: index + 1,
            rule: rule.id,
            match: match[0],
          });
        }
      }
    });
  }
}

const byRule = new Map<string, number>();
for (const finding of findings) {
  byRule.set(finding.rule, (byRule.get(finding.rule) ?? 0) + 1);
}

console.log('Design-system audit');
for (const [rule, count] of byRule) console.log(`- ${rule}: ${count}`);
console.log(`Total: ${findings.length}`);

if (strict && findings.length) {
  for (const finding of findings.slice(0, 100)) {
    console.error(`${finding.file}:${finding.line} [${finding.rule}] ${finding.match}`);
  }
  process.exit(1);
}
