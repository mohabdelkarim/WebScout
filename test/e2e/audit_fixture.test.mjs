import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { startFixtureServer } from '../fixtures/server.mjs';
import { runAudit } from '../../src/audit.mjs';

test('audit fixture home writes report and screenshots', async () => {
  const fx = await startFixtureServer();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-'));
  try {
    const code = await runAudit({
      url: fx.baseUrl + '/',
      outDir,
      crawl: false,
      maxPages: 1,
      mobile: false,
      iOwnThis: false,
      ignoreRobots: false,
      delayMs: 0,
    });
    assert.equal(code, 0);
    assert.ok(fs.existsSync(path.join(outDir, 'report.md')));
    assert.ok(fs.existsSync(path.join(outDir, 'report.json')));
    const pages = fs.readdirSync(path.join(outDir, 'pages'));
    assert.ok(pages.some((f) => f.endsWith('_full.png')));
  } finally {
    await fx.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('audit soft-404 page yields P0 finding', async () => {
  const fx = await startFixtureServer();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-'));
  try {
    const code = await runAudit({
      url: fx.baseUrl + '/missing.html',
      outDir,
      crawl: false,
      maxPages: 1,
      mobile: false,
      iOwnThis: false,
      ignoreRobots: false,
      delayMs: 0,
    });
    assert.equal(code, 1);
    const report = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
    assert.ok(report.findings.some((f) => f.id === 'soft_404'));
  } finally {
    await fx.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('audit captcha page stops with BLOCKED_BY_CHALLENGE', async () => {
  const fx = await startFixtureServer();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-'));
  try {
    const code = await runAudit({
      url: fx.baseUrl + '/captcha.html',
      outDir,
      crawl: false,
      maxPages: 1,
      mobile: false,
      iOwnThis: false,
      ignoreRobots: false,
      delayMs: 0,
    });
    assert.equal(code, 2);
    const report = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
    assert.ok(report.findings.some((f) => f.id === 'BLOCKED_BY_CHALLENGE'));
    assert.ok(report.pages[0].blocked);
  } finally {
    await fx.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('crawl skips robots Disallow paths', async () => {
  const fx = await startFixtureServer();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webscout-'));
  try {
    await runAudit({
      url: fx.baseUrl + '/',
      outDir,
      crawl: true,
      maxPages: 10,
      mobile: false,
      iOwnThis: false,
      ignoreRobots: false,
      delayMs: 0,
    });
    const report = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
    assert.ok(!report.pages.some((p) => String(p.url).includes('/private/')));
  } finally {
    await fx.close();
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
