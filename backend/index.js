const express = require("express");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const ordersRoutes = require("./routes/orders");

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
    origin: "http://localhost:3000", // React frontend
    credentials: true,
}));
app.use(express.json());

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use("/api", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", ordersRoutes);

// Health check
app.get("/", (req, res) => {
    res.json({ message: "🚀 Login Dashboard API is running" });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ message: "Route tidak ditemukan" });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`\n🚀 Server berjalan di http://localhost:${PORT}`);
    console.log(`📡 API endpoints:`);
    console.log(`   POST   http://localhost:${PORT}/api/register`);
    console.log(`   POST   http://localhost:${PORT}/api/login`);
    console.log(`   GET    http://localhost:${PORT}/api/products`);
    console.log(`   POST   http://localhost:${PORT}/api/products`);
    console.log(`   PUT    http://localhost:${PORT}/api/products/:id`);
    console.log(`   DELETE http://localhost:${PORT}/api/products/:id`);
    console.log(`\n   GET    http://localhost:${PORT}/api/orders`);
    console.log(`   POST   http://localhost:${PORT}/api/orders`);
    console.log(`   PUT    http://localhost:${PORT}/api/orders/:id`);
    console.log(`   DELETE http://localhost:${PORT}/api/orders/:id\n`);
});
