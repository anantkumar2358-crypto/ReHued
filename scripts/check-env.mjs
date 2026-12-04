import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';

const envExamplePath = path.resolve(process.cwd(), '.env.example');

function readKeysFromEnvExample(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing .env.example at ${filePath}`);
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const keys = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    if (key && !keys.includes(key)) {
      keys.push(key);
    }
  }
  return keys;
}

const mode = process.env.NODE_ENV === 'development' ? 'development' : 'production';
const fileEnv = loadEnv(mode, process.cwd(), 'VITE_');
const keys = readKeysFromEnvExample(envExamplePath);

function getEnvValue(name) {
  const raw = process.env[name] ?? fileEnv[name] ?? '';
  return typeof raw === 'string' ? raw.trim() : '';
}

const requiredKeys = keys.filter((key) => key !== 'VITE_SITE_URL');
const missingRequired = requiredKeys.filter((key) => !getEnvValue(key));
const siteUrl = getEnvValue('VITE_SITE_URL');

console.log(`Checking environment variables listed in .env.example (${keys.length} keys)...`);

if (keys.includes('VITE_SITE_URL') && !siteUrl) {
  console.warn(
    'WARN: VITE_SITE_URL is empty. Canonical link, og:url, sitemap.xml, and robots.txt Sitemap line will be skipped at build time; runtime links fall back to window.location.origin.'
  );
} else if (siteUrl) {
  console.log(`OK: VITE_SITE_URL = ${siteUrl}`);
}

if (missingRequired.length > 0) {
  console.error(
    `ERROR: Missing required environment variable(s) (${missingRequired.length}/${requiredKeys.length}):`
  );
  for (const key of missingRequired) {
    console.error(`  - ${key}`);
  }
  console.error(
    'Set them in .env.local (local builds) or Cloudflare Pages Environment variables before running npm run build.'
  );
  process.exitCode = 1;
} else {
  console.log(`OK: All ${requiredKeys.length} required build variables are set.`);
}
