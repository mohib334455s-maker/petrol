import { promises as fs } from 'node:fs';
import path from 'node:path';

type Finding = {
  file: string;
  line: number;
  reason: string;
  source: string;
};

const ROOTS = ['src/app', 'src/components'];
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx']);
const PERSIAN = /[\u0600-\u06ff]/;
const QUOTED_PERSIAN = /(['"`])[^'"`]*[\u0600-\u06ff][^'"`]*\1/;
const JSX_ENGLISH_TEXT = /(?<!=)>\s*[A-Za-z][^<{]*[A-Za-z][^<{]*</;
const UI_ATTRIBUTE =
  /\b(?:aria-label|alt|placeholder|title)\s*=\s*(['"`])(?=[^'"`]*[A-Za-z\u0600-\u06ff])[^'"`]+\1/;
const UI_CALL =
  /\b(?:alert|confirm|toast|setError|setMessage|setMsg)\s*\(\s*(['"`])(?=[^'"`]*[A-Za-z\u0600-\u06ff])[^'"`]+\1/;
const LOCALIZED_CONTEXT =
  /\b(?:t|tn|tx|pick|pickLocaleLabel|resolveApiErrorMessage)\s*\(|\b(?:\w+(?:Fa|En)|fa|en)\s*:/;

async function collectFiles(directory: string): Promise<string[]> {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return collectFiles(fullPath);
      return SOURCE_EXTENSIONS.has(path.extname(entry.name)) ? [fullPath] : [];
    }),
  );
  return files.flat();
}

function auditLine(file: string, source: string, index: number): Finding | undefined {
  const trimmed = source.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('import ')) return undefined;

  let reason: string | undefined;
  if (UI_ATTRIBUTE.test(source)) {
    reason = 'unlocalized user-facing attribute';
  } else if (JSX_ENGLISH_TEXT.test(source)) {
    reason = 'hardcoded English JSX text';
  } else if (UI_CALL.test(source)) {
    reason = 'hardcoded message passed to UI';
  } else if (PERSIAN.test(source) && QUOTED_PERSIAN.test(source) && !LOCALIZED_CONTEXT.test(source)) {
    reason = 'hardcoded Persian string';
  }

  if (!reason) return undefined;
  return {
    file: path.relative(process.cwd(), file).replaceAll('\\', '/'),
    line: index + 1,
    reason,
    source: trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed,
  };
}

async function main() {
  const strict = process.argv.includes('--strict');
  const files = (
    await Promise.all(ROOTS.map((root) => collectFiles(path.resolve(process.cwd(), root))))
  ).flat();
  const findings: Finding[] = [];

  for (const file of files.sort()) {
    const contents = await fs.readFile(file, 'utf8');
    contents.split(/\r?\n/).forEach((line, index) => {
      const finding = auditLine(file, line, index);
      if (finding) findings.push(finding);
    });
  }

  if (findings.length === 0) {
    console.log(`i18n audit: no likely hardcoded UI language in ${files.length} files.`);
    return;
  }

  console.log(`i18n audit: ${findings.length} likely hardcoded UI strings in ${files.length} files.\n`);
  for (const finding of findings) {
    console.log(`${finding.file}:${finding.line}  ${finding.reason}`);
    console.log(`  ${finding.source}`);
    console.log(
      '  Action: replace with a message key or bilingual API payload, then resolve it for the active locale.\n',
    );
  }

  if (strict) {
    console.error('i18n audit failed in strict mode.');
    process.exitCode = 1;
  } else {
    console.log('Report only. Re-run with --strict to return a failing exit code.');
  }
}

main().catch((error: unknown) => {
  console.error('i18n audit could not run:', error);
  process.exitCode = 1;
});
