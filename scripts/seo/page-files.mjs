import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export function normalizeNewline(text) {
  return String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function yamlQuote(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

export function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

export function listExistingFiles(rootDir) {
  const files = [];
  if (!fs.existsSync(rootDir)) return files;

  const walk = (currentDir) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        files.push(fullPath);
      }
    }
  };

  walk(rootDir);
  return files;
}

export function parseMode() {
  const args = process.argv.slice(2);
  const known = new Set(['--check']);
  for (const arg of args) {
    if (!known.has(arg)) {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }
  return { check: args.includes('--check') };
}

export function runCheck(expectedFiles, outputDir, label) {
  const missing = [];
  const changed = [];

  for (const [relativePath, expectedContent] of expectedFiles.entries()) {
    const fullPath = path.join(ROOT, relativePath);
    if (!fs.existsSync(fullPath)) {
      missing.push(relativePath);
      continue;
    }
    const actualContent = normalizeNewline(fs.readFileSync(fullPath, 'utf8'));
    if (actualContent !== expectedContent) {
      changed.push(relativePath);
    }
  }

  const expectedSet = new Set(expectedFiles.keys());
  const existingFiles = listExistingFiles(outputDir)
    .map((fullPath) => toPosix(path.relative(ROOT, fullPath)));
  const extra = existingFiles.filter((relativePath) => !expectedSet.has(relativePath));

  if (missing.length || changed.length || extra.length) {
    console.error(`${label} SEO pages are out of date.`);
    if (missing.length) {
      console.error(`- Missing (${missing.length}):`);
      for (const file of missing) console.error(`  - ${file}`);
    }
    if (changed.length) {
      console.error(`- Changed (${changed.length}):`);
      for (const file of changed) console.error(`  - ${file}`);
    }
    if (extra.length) {
      console.error(`- Extra (${extra.length}):`);
      for (const file of extra) console.error(`  - ${file}`);
    }
    process.exit(1);
  }

  console.log(`${label} SEO pages are up to date (${expectedFiles.size} files).`);
}

// A fresh checkout normally already contains this entire generated tree.
// Match exact bytes, not the newline-normalized comparison used by --check.
function generatedTreeMatches(expectedFiles, outputDir) {
  if (!fs.lstatSync(outputDir, { throwIfNoEntry: false })?.isDirectory()) return false;
  let matched = 0;
  function matchesDirectory(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    return entries.length > 0 && entries.every(entry => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) return matchesDirectory(file);
      if (!entry.isFile()) return false;
      const expected = expectedFiles.get(toPosix(path.relative(ROOT, file)));
      if (expected === undefined || fs.lstatSync(file).nlink !== 1 ||
          !fs.readFileSync(file).equals(Buffer.from(expected, 'utf8'))) return false;
      matched++;
      return true;
    });
  }
  return matchesDirectory(outputDir) && matched === expectedFiles.size;
}

export function runGenerate(expectedFiles, outputDir, slug) {
  if (generatedTreeMatches(expectedFiles, outputDir)) {
    console.log(`Unchanged: ${expectedFiles.size} ${slug} SEO files in ${toPosix(path.relative(ROOT, outputDir))}`);
    return;
  }
  if (fs.existsSync(outputDir)) {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }

  for (const [relativePath, content] of expectedFiles.entries()) {
    const fullPath = path.join(ROOT, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }

  console.log(`Generated ${expectedFiles.size} ${slug} SEO files in ${toPosix(path.relative(ROOT, outputDir))}`);
}
