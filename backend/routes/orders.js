const express = require("express");
const pool = require("../db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

// ─── GET all orders ───────────────────────────────────────────────────────────
router.get("/", verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM orders ORDER BY created_at DESC"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("GET orders error:", err.message);
        res.status(500).json({ message: "Gagal mengambil data pesanan" });
    }
});

// ─── GET single order ─────────────────────────────────────────────────────────
router.get("/:id", verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM orders WHERE id = $1",
            [req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Pesanan tidak ditemukan" });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ message: "Gagal mengambil pesanan" });
    }
});

// ─── POST create order ────────────────────────────────────────────────────────
router.post("/", verifyToken, async (req, res) => {
    const { customer, product, total, status } = req.body;

    if (!customer || !product || total == null || !status) {
        return res.status(400).json({ message: "Semua field wajib diisi" });
    }
    if (total < 0) {
        return res.status(400).json({ message: "Total tidak boleh negatif" });
    }

    console.log("📦 Incoming Order Request:", req.body);
    try {
        await pool.query('BEGIN');
        console.log("✅ Transaction started");

        // Check stock
        const productRes = await pool.query("SELECT stock FROM products WHERE name = $1", [product]);
        if (productRes.rowCount === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ message: "Produk tidak ditemukan" });
        }

        // Approximate the quantity ordered by dividing total by a generic price mapping isn't reliable
        // Instead, we should pass qty from the frontend. We will accept `qty` in the request body.
        const qty = req.body.qty || 1;

        const currentStock = parseInt(productRes.rows[0].stock);
        if (currentStock < qty) {
            await pool.query('ROLLBACK');
            return res.status(400).json({ message: "Stok produk tidak mencukupi" });
        }

        // Deduct stock
        console.log(`📉 Deducting ${qty} from stock for product: ${product}`);
        await pool.query("UPDATE products SET stock = stock - $1 WHERE name = $2", [qty, product]);
        console.log("✅ Stock deducted");

        const generatedId = `ORD-${Date.now()}`;
        console.log(`🆔 Generated ID: ${generatedId}`);

        const result = await pool.query(
            `INSERT INTO orders (id, customer, product, total, status)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [generatedId, customer, product, parseInt(total), status]
        );

        await pool.query('COMMIT');
        res.status(201).json({ message: "Pesanan berhasil ditambahkan", order: result.rows[0] });
    } catch (err) {
        if (pool) await pool.query('ROLLBACK').catch(e => console.error("Rollback failed:", e.message));
        console.error("❌ POST order error:", err.message);
        res.status(500).json({ message: "Gagal menambahkan pesanan: " + err.message });
    }
});

// ─── PUT update order ─────────────────────────────────────────────────────────
router.put("/:id", verifyToken, async (req, res) => {
    const { customer, product, total, status } = req.body;

    if (!customer || !product || total == null || !status) {
        return res.status(400).json({ message: "Semua field wajib diisi" });
    }

    try {
        const result = await pool.query(
            `UPDATE orders
             SET customer=$1, product=$2, total=$3, status=$4
             WHERE id=$5
             RETURNING *`,
            [customer, product, parseInt(total), status, req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Pesanan tidak ditemukan" });
        res.json({ message: "Pesanan berhasil diupdate", order: result.rows[0] });
    } catch (err) {
        console.error("PUT order error:", err.message);
        res.status(500).json({ message: "Gagal mengupdate pesanan" });
    }
});

// ─── DELETE order ─────────────────────────────────────────────────────────────
router.delete("/:id", verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM orders WHERE id=$1 RETURNING *",
            [req.params.id]
        );
        if (result.rowCount === 0)
            return res.status(404).json({ message: "Pesanan tidak ditemukan" });
        res.json({ message: "Pesanan berhasil dihapus" });
    } catch (err) {
        console.error("DELETE order error:", err.message);
        res.status(500).json({ message: "Gagal menghapus pesanan" });
    }
});

module.exports = router;
