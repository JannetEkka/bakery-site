// Makes a one-time owner setup link, valid 48 hours. Opening it lets the owner choose a password.
// Usage: node scripts/setup-link.mjs            (live site, needs a Cloudflare token with D1 access)
//        node scripts/setup-link.mjs --local    (local wrangler dev database)
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';

const local = process.argv.includes('--local');
const base = local ? 'http://127.0.0.1:8788' : 'https://divine-confections.pages.dev';
const code = randomBytes(18).toString('base64url');
const hash = createHash('sha256').update(code).digest('base64url');
const exp = Date.now() + 48 * 3600 * 1000;
const sql = `INSERT INTO settings (key, value) VALUES ('admin_claim', '${hash}'), ('admin_claim_exp', '${exp}') ON CONFLICT(key) DO UPDATE SET value = excluded.value;`;
execFileSync('npx', ['wrangler', 'd1', 'execute', 'divine-db', local ? '--local' : '--remote', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log(`${base}/admin/setup?code=${code}`);
