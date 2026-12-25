import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { convertMarkdownToPdf } from '../dist/converter.js';
import { closeBrowser } from '../dist/pdf-generator.js';
import { getAvailableThemes, getTheme } from '../dist/themes.js';

test('all advertised themes load their own stylesheet', () => {
  const names = getAvailableThemes();
  assert.deepEqual(names.sort(), ['academic', 'github', 'github-dark', 'minimal']);
  const styles = new Set();
  for (const name of names) {
    const theme = getTheme(name);
    assert.equal(theme.name, name);
    assert.match(theme.css, /body\s*\{/, name);
    styles.add(theme.css);
  }
  assert.equal(styles.size, names.length);
});

test('missing, empty and unknown theme names fall back to GitHub', () => {
  const github = getTheme('github');
  assert.deepEqual(getTheme(), github);
  assert.deepEqual(getTheme(''), github);
  assert.deepEqual(getTheme('not-a-theme'), github);
});

test('a custom CSS file can force a page break between paragraphs', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'md-pdf-md-'));
  try {
    const input = join(dir, 'sample.md');
    const css = join(dir, 'page break.css');
    await writeFile(input, 'First paragraph.\n\nSecond paragraph.\n');
    await writeFile(css, 'p + p { break-before: page !important; }');

    const plain = await convertMarkdownToPdf({ input, output: join(dir, 'plain.pdf') });
    assert.ok(plain.success, plain.error);
    assert.equal(plain.stats.pages, 1);

    const styled = await convertMarkdownToPdf({ input, css, output: join(dir, 'styled.pdf') });
    assert.ok(styled.success, styled.error);
    assert.equal(styled.stats.pages, 2);
  } finally {
    await closeBrowser();
    await rm(dir, { recursive: true, force: true });
  }
});
