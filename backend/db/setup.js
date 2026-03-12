/**
 * db/setup.js
 * Automatically creates the database and users table.
 * Run: node db/setup.js
 */

const { Client } = require("pg");
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const DB_NAME = process.env.DB_NAME || "login_dashboard";

// Step 1: Connect to the default "postgres" database to create our DB
async function createDatabase() {
    const client = new Client({
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: "postgres", // always exists, used to bootstrap
    });

    try {
        await client.connect();
        console.log("🔌 Connected to PostgreSQL (postgres db)");

        // Check if database already exists
        const res = await client.query(
            `SELECT 1 FROM pg_database WHERE datname = $1`,
            [DB_NAME]
        );

        if (res.rowCount === 0) {
            await client.query(`CREATE DATABASE ${DB_NAME}`);
            console.log(`✅ Database "${DB_NAME}" created successfully`);
        } else {
            console.log(`ℹ️  Database "${DB_NAME}" already exists, skipping creation`);
        }
    } catch (err) {
        console.error("❌ Error creating database:", err.message);
        process.exit(1);
    } finally {
        await client.end();
    }
}

// Step 2: Connect to our new DB and create the users table
async function createTables() {
    const client = new Client({
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: DB_NAME,
    });

    try {
        await client.connect();
        console.log(`🔌 Connected to "${DB_NAME}"`);

        await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id         SERIAL PRIMARY KEY,
        username   VARCHAR(100) UNIQUE NOT NULL,
        password   TEXT NOT NULL,
        role       VARCHAR(20) DEFAULT 'user',
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

        // Migration: Add role column if it doesn't exist (for existing databases)
        await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='role') THEN
          ALTER TABLE users ADD COLUMN role VARCHAR(20) DEFAULT 'user';
        END IF;
      END $$;
    `);
        console.log("✅ Table 'users' created (or already exists)");

        await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id         SERIAL PRIMARY KEY,
        name       VARCHAR(200) NOT NULL,
        category   VARCHAR(100) NOT NULL,
        price      INTEGER NOT NULL DEFAULT 0,
        stock      INTEGER NOT NULL DEFAULT 0,
        emoji      VARCHAR(10) DEFAULT '👟',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log("✅ Table 'products' created (or already exists)");

        await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id         VARCHAR(20) PRIMARY KEY,
        customer   VARCHAR(200) NOT NULL,
        product    VARCHAR(200) NOT NULL,
        total      INTEGER NOT NULL DEFAULT 0,
        status     VARCHAR(50) NOT NULL DEFAULT 'Proses',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
        console.log("✅ Table 'orders' created (or already exists)");

        console.log("\n🎉 Database setup complete! You can now run: npm run dev\n");
    } catch (err) {
        console.error("❌ Error creating tables:", err.message);
        process.exit(1);
    } finally {
        await client.end();
    }
}

(async () => {
    await createDatabase();
    await createTables();
})();
