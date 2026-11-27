// Writes src/environments/environment.ts from environment variables at build time.
// Usage (CI / hosting): SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run build:prod
import { writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.log('[set-env] SUPABASE_URL / SUPABASE_ANON_KEY not set — keeping existing environment.ts');
  process.exit(0);
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
  console.error('[set-env] SUPABASE_URL must look like https://<ref>.supabase.co');
  process.exit(1);
}
if (/service_role/i.test(Buffer.from((key.split('.')[1] ?? ''), 'base64').toString())) {
  console.error('[set-env] Refusing to embed a service_role key in the browser bundle. Use the anon key.');
  process.exit(1);
}

writeFileSync(
  'src/environments/environment.ts',
  `export const environment = {\n  supabaseUrl: ${JSON.stringify(url)},\n  supabaseAnonKey: ${JSON.stringify(key)},\n};\n`,
);
console.log('[set-env] environment.ts written');
