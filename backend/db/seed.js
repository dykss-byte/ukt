/**
 * db/seed.js
 * Menambahkan user admin bawaan untuk testing.
 * Run: node db/seed.js
 */

const { Client } = require("pg");
const bcrypt = require("bcryptjs");
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const SEED_USERS = [
    { username: "admin", password: "admin123" },
    { username: "user", password: "user123" },
];

async function seed() {
    const client = new Client({
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
    });

    try {
        await client.connect();
        console.log(`🔌 Connected to "${process.env.DB_NAME}"\n`);

        for (const u of SEED_USERS) {
            // Skip jika username sudah ada
            const exists = await client.query(
                "SELECT id FROM users WHERE username = $1",
                [u.username]
            );
            if (exists.rowCount > 0) {
                console.log(`⚠️  User "${u.username}" sudah ada, skip.`);
                continue;
            }

            const hashed = await bcrypt.hash(u.password, 10);
            await client.query(
                "INSERT INTO users (username, password) VALUES ($1, $2)",
                [u.username, hashed]
            );
            console.log(`✅ User "${u.username}" berhasil ditambahkan (password: ${u.password})`);
        }

        console.log("\n🎉 Seeding selesai!\n");
    } catch (err) {
        console.error("❌ Seed error:", err.message);
        process.exit(1);
    } finally {
        await client.end();
    }
}

seed();
