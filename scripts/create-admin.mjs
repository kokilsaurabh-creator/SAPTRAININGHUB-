// Usage: npm run create-admin -- <CODE> "<Name>" <password>
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const [code, name, password] = process.argv.slice(2);
if (!code || !name || !password) {
  console.error('Usage: npm run create-admin -- <CODE> "<Name>" <password>');
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL missing (.env.local).");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const hash = await bcrypt.hash(password, 10);
const rows = await sql`
  insert into users (code, name, role, password_hash, must_change_password, active)
  values (${code.trim().toUpperCase()}, ${name.trim()}, 'admin', ${hash}, false, true)
  on conflict (code) do update set name = excluded.name, role = 'admin',
    password_hash = excluded.password_hash, must_change_password = false, active = true
  returning code, name`;
await sql`delete from login_attempts where code = ${code.trim().toUpperCase()}`;
console.log(`Admin ready: ${rows[0].code} (${rows[0].name})`);
