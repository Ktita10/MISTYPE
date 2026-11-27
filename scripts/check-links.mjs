import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const distDir = resolve('dist');

async function walkHtml(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkHtml(full)));
    } else if (extname(entry.name) === '.html') {
      files.push(full);
    }
  }
  return files;
}

async function existsFile(target) {
  try {
    const info = await stat(target);
    return info.isFile();
  } catch {
    return false;
  }
}

async function resolveRoute(pathname) {
  const clean = pathname.replace(/^\//, '');
  if (!clean) {
    return existsFile(join(distDir, 'index.html'));
  }
  const direct = join(distDir, clean);
  if (await existsFile(direct)) return true;
  const htmlFile = join(distDir, `${clean}.html`);
  if (await existsFile(htmlFile)) return true;
  const indexFile = join(distDir, clean, 'index.html');
  return existsFile(indexFile);
}

function collectIds(html) {
  const ids = new Set();
  const idRegex = /\bid=["']([^"']+)["']/g;
  let match;
  while ((match = idRegex.exec(html)) !== null) {
    ids.add(match[1]);
  }
  return ids;
}

async function main() {
  const htmlFiles = await walkHtml(distDir);
  if (htmlFiles.length === 0) {
    console.error('No HTML files found in dist/. Run `npm run build` first.');
    process.exit(1);
  }

  const pageIds = new Map();
  for (const file of htmlFiles) {
    const content = await readFile(file, 'utf8');
    pageIds.set(file, collectIds(content));
  }

  const errors = [];
  const attrRegex = /\b(?:href|src)=["']([^"']+)["']/g;

  for (const file of htmlFiles) {
    const content = await readFile(file, 'utf8');

    if (content.includes('figma.com/api/mcp/asset')) {
      errors.push(`${file}: temporary Figma MCP asset URL found in built HTML`);
    }

    let match;
    while ((match = attrRegex.exec(content)) !== null) {
      const rawUrl = match[1];
      if (
        rawUrl.startsWith('http://') ||
        rawUrl.startsWith('https://') ||
        rawUrl.startsWith('mailto:') ||
        rawUrl.startsWith('tel:') ||
        rawUrl.startsWith('data:')
      ) {
        continue;
      }

      if (rawUrl.startsWith('#')) {
        const targetId = rawUrl.slice(1);
        if (targetId && !pageIds.get(file)?.has(targetId)) {
          errors.push(`${file}: broken same-page anchor "${rawUrl}"`);
        }
        continue;
      }

      const [pathPart, hashPart] = rawUrl.split('#');
      const ok = await resolveRoute(pathPart);
      if (!ok) {
        errors.push(`${file}: broken internal target "${rawUrl}"`);
        continue;
      }

      if (hashPart) {
        const targetHtml = join(
          distDir,
          pathPart === '/' ? 'index.html' : join(pathPart.replace(/^\//, ''), 'index.html'),
        );
        const ids = pageIds.get(targetHtml);
        if (ids && !ids.has(hashPart)) {
          errors.push(`${file}: broken anchor "#${hashPart}" on "${pathPart}"`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error('Broken links detected:');
    for (const err of errors) {
      console.error(` - ${err}`);
    }
    process.exit(1);
  }

  console.log(`Link check passed across ${htmlFiles.length} HTML file(s).`);
}

main();
