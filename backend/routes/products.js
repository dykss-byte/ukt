const express = require("express");
const pool = require("../db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

// ─── GET all products ─────────────────────────────────────────────────────────
router.get("/", verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM products ORDER BY created_at DESC"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("GET products error:", err.message);
        res.status(500).json({ message: "Gagal mengambil data produk" });
    }
});

// ─── GET single product ───────────────────────────────────────────────────────
router.get("/:id", verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM products WHERE id = $1",
            [req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Produk tidak ditemukan" });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ message: "Gagal mengambil produk" });
    }
});

// ─── POST create product ──────────────────────────────────────────────────────
router.post("/", verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: "Akses ditolak: Hanya Admin yang dapat menambah produk" });
    }
    const { name, category, price, stock, emoji } = req.body;

    if (!name || !category || price == null || stock == null) {
        return res.status(400).json({ message: "Nama, kategori, harga, dan stok wajib diisi" });
    }
    if (price < 0 || stock < 0) {
        return res.status(400).json({ message: "Harga dan stok tidak boleh negatif" });
    }

    try {
        const result = await pool.query(
            `INSERT INTO products (name, category, price, stock, emoji)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
            [name, category, parseInt(price), parseInt(stock), emoji || "👟"]
        );
        res.status(201).json({ message: "Produk berhasil ditambahkan", product: result.rows[0] });
    } catch (err) {
        console.error("POST product error:", err.message);
        res.status(500).json({ message: "Gagal menambahkan produk" });
    }
});

// ─── PUT update product ───────────────────────────────────────────────────────
router.put("/:id", verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: "Akses ditolak: Hanya Admin yang dapat mengedit produk" });
    }
    const { name, category, price, stock, emoji } = req.body;

    if (!name || !category || price == null || stock == null) {
        return res.status(400).json({ message: "Semua field wajib diisi" });
    }

    try {
        const result = await pool.query(
            `UPDATE products
       SET name=$1, category=$2, price=$3, stock=$4, emoji=$5, updated_at=NOW()
       WHERE id=$6
       RETURNING *`,
            [name, category, parseInt(price), parseInt(stock), emoji || "👟", req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Produk tidak ditemukan" });
        res.json({ message: "Produk berhasil diupdate", product: result.rows[0] });
    } catch (err) {
        console.error("PUT product error:", err.message);
        res.status(500).json({ message: "Gagal mengupdate produk" });
    }
});

// ─── DELETE product ───────────────────────────────────────────────────────────
router.delete("/:id", verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: "Akses ditolak: Hanya Admin yang dapat menghapus produk" });
    }
    try {
        const result = await pool.query(
            "DELETE FROM products WHERE id=$1 RETURNING *",
            [req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Produk tidak ditemukan" });
        res.json({ message: "Produk berhasil dihapus" });
    } catch (err) {
        console.error("DELETE product error:", err.message);
        res.status(500).json({ message: "Gagal menghapus produk" });
    }
});

module.exports = router;
