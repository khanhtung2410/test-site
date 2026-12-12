import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const envPath = path.join(cwd, '.env');
const examplePath = path.join(cwd, '.env.example');
const force = process.argv.includes('--force');

if (fs.existsSync(envPath) && !force) {
  console.log('.env da ton tai. Dung --force neu muon tao lai.');
  process.exit(0);
}

if (!fs.existsSync(examplePath)) {
  console.error('Khong tim thay .env.example');
  process.exit(1);
}

const example = fs.readFileSync(examplePath, 'utf8');
const secret = randomBytes(32).toString('base64url');
const next = example.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET="${secret}"`);
fs.writeFileSync(envPath, next, 'utf8');
console.log('Da tao .env tu .env.example voi AUTH_SECRET ngau nhien.');
