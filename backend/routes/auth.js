const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

// ─── POST /api/register ─────────────────────────────────────────────────────
router.post("/register", async (req, res) => {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
        return res.status(400).json({ message: "Username dan password wajib diisi" });
    }
    if (username.length < 3) {
        return res.status(400).json({ message: "Username minimal 3 karakter" });
    }
    if (password.length < 6) {
        return res.status(400).json({ message: "Password minimal 6 karakter" });
    }

    try {
        // Check if username already taken
        const existing = await pool.query(
            "SELECT id FROM users WHERE username = $1",
            [username]
        );
        if (existing.rowCount > 0) {
            return res.status(409).json({ message: "Username sudah digunakan" });
        }

        // Hash password and insert
        const hashedPassword = await bcrypt.hash(password, 10);
        const role = username.toLowerCase() === 'admin' ? 'admin' : 'user';
        const result = await pool.query(
            "INSERT INTO users (username, password, role) VALUES ($1, $2, $3) RETURNING id, username, role, created_at",
            [username, hashedPassword, role]
        );

        res.status(201).json({
            message: "Registrasi berhasil!",
            user: result.rows[0],
        });
    } catch (err) {
        console.error("Register error:", err.message);
        res.status(500).json({ message: "Server error, coba lagi nanti" });
    }
});

// ─── POST /api/login ─────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: "Username dan password wajib diisi" });
    }

    try {
        // Find user
        const result = await pool.query(
            "SELECT * FROM users WHERE username = $1",
            [username]
        );
        if (result.rowCount === 0) {
            return res.status(401).json({ message: "Username atau password salah" });
        }

        const user = result.rows[0];

        // Compare password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Username atau password salah" });
        }

        // Generate JWT token (expires in 1 day)
        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.json({
            message: "Login berhasil!",
            token,
            user: { id: user.id, username: user.username, role: user.role },
        });
    } catch (err) {
        console.error("Login error:", err.message);
        res.status(500).json({ message: "Server error, coba lagi nanti" });
    }
});

// ─── GET /api/users ─────────────────────────────────────────────────────────
// Protected: Admin only
router.get("/users", verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: "Akses ditolak: Hanya Admin yang dapat melihat daftar pengguna" });
    }
    try {
        const result = await pool.query(
            "SELECT id, username, role, created_at FROM users ORDER BY created_at DESC"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("GET users error:", err.message);
        res.status(500).json({ message: "Gagal mengambil daftar pengguna" });
    }
});

module.exports = router;
