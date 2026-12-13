import bcrypt from "bcryptjs";
import pg from "pg";
import readline from "node:readline/promises";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const username = (await rl.question("Admin username: ")).trim();
const password = await rl.question("Admin password (min 12 characters): ");
rl.close();

if (!username || password.length < 12) {
  console.error("Username required and password must be at least 12 characters.");
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
const client = new pg.Client({ connectionString: process.env.OWNER_DATABASE_URL });
await client.connect();
await client.query(
  "INSERT INTO admin_users (username, password_hash) VALUES ($1, $2)",
  [username, hash]
);
await client.end();
console.log(`Admin "${username}" created.`);