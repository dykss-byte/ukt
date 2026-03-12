import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const API = "http://localhost:5000/api";

const EMOJI_OPTIONS = [
  "👟", "👞", "👠", "👡", "👢", "🥿", "🥾", "🩴",
  "🔥", "⭐", "💫", "🏃", "🛹", "☁️"
];

const CATEGORIES = [
  "Sneakers", "Running", "Casual", "Lifestyle",
  "Comfort", "Boots", "Formal", "Sport"
];

const MENU = [
  { key: "dashboard", label: "Dashboard", icon: "📊", roles: ["admin", "user"] },
  { key: "products", label: "Produk", icon: "👟", roles: ["admin", "user"] },
  { key: "orders", label: "Pesanan", icon: "📦", roles: ["admin", "user"] },
  { key: "customers", label: "Pelanggan & Analisa", icon: "👥", roles: ["admin"] },
];


const EMPTY_FORM = {
  name: "",
  category: "Sneakers",
  price: "",
  stock: "",
  emoji: "👟"
};

function formatRp(num) {
  return "Rp " + Number(num).toLocaleString("id-ID");
}

function StockBadge({ stock }) {
  if (stock === 0) return <span className="badge badge-out">Habis</span>;
  if (stock <= 5) return <span className="badge badge-low">Stok Rendah</span>;
  return <span className="badge badge-ok">Tersedia</span>;
}

function StatusBadge({ status }) {
  const cls = status === "Selesai" ? "badge-ok" : status === "Dikirim" ? "badge-ship" : "badge-low";
  return <span className={`badge ${cls}`}>{status}</span>;
}

// ─── Modal: Create / Edit Product ─────────────────────────────────────────────
function ProductModal({ mode, initialData, onClose, onSave }) {
  const [form, setForm] = useState(initialData || EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) return setError("Nama produk wajib diisi");
    if (form.price === "" || isNaN(form.price) || Number(form.price) < 0)
      return setError("Harga harus angka positif");
    if (form.stock === "" || isNaN(form.stock) || Number(form.stock) < 0)
      return setError("Stok harus angka positif");

    setLoading(true);
    try {
      await onSave({
        ...form,
        price: Number(form.price),
        stock: Number(form.stock)
      });
      onClose(); // only close on success
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{mode === "create" ? "➕ Tambah Produk" : "✏️ Edit Produk"}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <p className="form-error">{error}</p>}

          <label>Nama Produk</label>
          <input
            value={form.name}
            onChange={e => set("name", e.target.value)}
            placeholder="cth: Nike Air Max 270"
            required
          />

          <label>Kategori</label>
          <select value={form.category} onChange={e => set("category", e.target.value)}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>

          <div className="form-row">
            <div className="form-group">
              <label>Harga (Rp)</label>
              <input
                type="number"
                value={form.price}
                onChange={e => set("price", e.target.value)}
                placeholder="1500000"
                min="0"
              />
            </div>
            <div className="form-group">
              <label>Stok</label>
              <input
                type="number"
                value={form.stock}
                onChange={e => set("stock", e.target.value)}
                placeholder="10"
                min="0"
              />
            </div>
          </div>

          <label>Emoji / Ikon</label>
          <div className="emoji-picker">
            {EMOJI_OPTIONS.map(em => (
              <button
                key={em}
                type="button"
                className={`emoji-btn ${form.emoji === em ? "selected" : ""}`}
                onClick={() => set("emoji", em)}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-cancel" onClick={onClose}>Batal</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Menyimpan..." : mode === "create" ? "Tambah" : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Confirm Delete ─────────────────────────────────────────────────────
function ConfirmModal({ product, onClose, onConfirm }) {
  const [loading, setLoading] = useState(false);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box modal-sm" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🗑️ Hapus Produk</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div style={{ padding: "16px 20px" }}>
          <p>Yakin ingin menghapus <strong>{product.name}</strong>?</p>
          <p className="delete-warn">Tindakan ini tidak bisa dibatalkan.</p>
        </div>
        <div className="modal-footer">
          <button className="btn-cancel" onClick={onClose}>Batal</button>
          <button
            className="btn-danger"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              await onConfirm();
              // onClose happens in parent
            }}
          >
            {loading ? "Menghapus..." : "Ya, Hapus"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Buy Product ────────────────────────────────────────────────────────
function BuyModal({ product, onClose, onBuy }) {
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (qty < 1) return setError("Jumlah minimal 1");
    if (qty > product.stock) return setError("Stok tidak mencukupi");

    setLoading(true);
    try {
      await onBuy(product, qty);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box modal-sm" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>💰 Beli Produk</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          {error && <p className="form-error">{error}</p>}
          <div style={{ textAlign: "center", marginBottom: "16px" }}>
            <div style={{ fontSize: "40px", marginBottom: "8px" }}>{product.emoji}</div>
            <h4 style={{ fontSize: "18px", margin: "4px 0" }}>{product.name}</h4>
            <p style={{ color: "var(--accent-green)", fontWeight: 600 }}>{formatRp(product.price)} / pcs</p>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>Sisa stok: {product.stock}</p>
          </div>

          <label>Jumlah (Quantity)</label>
          <input
            type="number"
            value={qty}
            onChange={e => setQty(Number(e.target.value))}
            min="1"
            max={product.stock}
            required
          />

          <div style={{ padding: "16px", background: "rgba(0,0,0,0.2)", borderRadius: "12px", marginTop: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <span style={{ color: "var(--text-muted)", fontSize: "14px" }}>Total Harga:</span>
              <span style={{ fontWeight: 700, fontSize: "16px", color: "var(--text-primary)" }}>{formatRp(product.price * qty)}</span>
            </div>
          </div>

          <div className="modal-footer" style={{ marginTop: "16px", padding: 0, background: "none", border: "none" }}>
            <button type="button" className="btn-cancel" onClick={onClose}>Batal</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Memproses..." : "Beli Sekarang"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Edit Order Status ───────────────────────────────────────────────
function EditStatusModal({ order, onClose, onSave }) {
  const [status, setStatus] = useState(order.status);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(status);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box modal-sm" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>✏️ Update Status Pesanan</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <p className="form-error">{error}</p>}

          <div style={{ marginBottom: "16px", padding: "12px", background: "rgba(255,255,255,0.05)", borderRadius: "8px", fontSize: "14px" }}>
            <p style={{ color: "var(--text-muted)", marginBottom: "4px" }}>ID: <span style={{ color: "var(--text-primary)" }}>{order.id}</span></p>
            <p style={{ color: "var(--text-muted)", marginBottom: "4px" }}>Pelanggan: <span style={{ color: "var(--text-primary)" }}>{order.customer}</span></p>
            <p style={{ color: "var(--text-muted)" }}>Produk: <span style={{ color: "var(--text-primary)" }}>{order.product}</span></p>
          </div>

          <label>Status Baru</label>
          <select value={status} onChange={e => setStatus(e.target.value)}>
            {["Proses", "Dikirim", "Selesai"].map(c => <option key={c}>{c}</option>)}
          </select>

          <div className="modal-footer" style={{ marginTop: "16px", padding: 0, background: "none", border: "none" }}>
            <button type="button" className="btn-cancel" onClick={onClose}>Batal</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Menyimpan..." : "Simpan Status"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate();
  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Data states
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [customerTab, setCustomerTab] = useState("all"); // 'all' | 'active'

  // Modal states: null | { type: 'create' } | { type: 'edit', product } | { type: 'delete', product }
  const [modal, setModal] = useState(null);

  // Toast
  const [toast, setToast] = useState("");

  const user = JSON.parse(localStorage.getItem("user") || '{"username":"Guest", "role":"user"}');
  const isAdmin = String(user.role).toLowerCase() === "admin";
  const token = localStorage.getItem("token");

  console.log("Current User Role:", user.role, "isAdmin:", isAdmin);

  // Filter menu based on roles
  const filteredMenu = MENU.filter(item => item.roles.includes(user.role));

  // Headers helper
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };

  // ── Show toast notification ──────────────────────────────────────────────────
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  // ── Fetch products ───────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setApiError("");
      const res = await fetch(`${API}/products`, { headers: authHeaders });

      if (res.status === 401 || res.status === 403) {
        handleLogout();
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setProducts(data);
    } catch (err) {
      setApiError(err.message || "Gagal memuat produk dari server");
    } finally {
      setLoading(false);
    }
  }, [token]);

  // ── Fetch orders ─────────────────────────────────────────────────────────────
  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`${API}/orders`, { headers: authHeaders });
      if (res.status === 401 || res.status === 403) return;
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setOrders(data);
    } catch (err) {
      console.error(err.message);
    }
  }, [token]);

  // ── Fetch users ─────────────────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API}/users`, { headers: authHeaders });
      if (res.status === 401 || res.status === 403) return;
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setUsers(data);
    } catch (err) {
      console.error(err.message);
    }
  }, [token]);

  useEffect(() => {
    fetchProducts();
    fetchOrders();
    fetchUsers();
  }, [fetchProducts, fetchOrders, fetchUsers]);

  // ── Logout ───────────────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/");
  };

  // ── CREATE ───────────────────────────────────────────────────────────────────
  const handleCreate = async (formData) => {
    const res = await fetch(`${API}/products`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);

    await fetchProducts();
    showToast("✅ Produk berhasil ditambahkan!");
  };

  // ── UPDATE ───────────────────────────────────────────────────────────────────
  const handleUpdate = async (id, formData) => {
    const res = await fetch(`${API}/products/${id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify(formData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);

    await fetchProducts();
    showToast("✅ Produk berhasil diupdate!");
  };

  // ── DELETE ───────────────────────────────────────────────────────────────────
  const handleDelete = async (id) => {
    try {
      const res = await fetch(`${API}/products/${id}`, {
        method: "DELETE",
        headers: authHeaders
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setModal(null); // close confirmation
      await fetchProducts();
      showToast("🗑️ Produk berhasil dihapus!");
    } catch (err) {
      showToast("❌ " + err.message);
      setModal(null);
    }
  };

  // ── BUY FLOW ───────────────────────────────────────────────────────────────
  const handleBuy = async (product, qty) => {
    const total = product.price * qty;
    const orderData = {
      customer: user.username,
      product: product.name,
      total: total,
      status: "Proses",
      qty: qty
    };

    const res = await fetch(`${API}/orders`, { method: "POST", headers: authHeaders, body: JSON.stringify(orderData) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);

    // Auto deduct stock on frontend for snappy feel, though a backend update of stock would be better.
    // For now we'll fetch products again if possible or just let it be.
    await fetchOrders();
    await fetchProducts();
    showToast("🎉 Pembelian berhasil!");
  };

  const handleUpdateOrderStatus = async (id, newStatus, currentOrder) => {
    const res = await fetch(`${API}/orders/${id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({ ...currentOrder, status: newStatus })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    await fetchOrders();
    showToast("✅ Status pesanan berhasil diupdate!");
  };

  const handleDeleteOrder = async (id) => {
    try {
      const res = await fetch(`${API}/orders/${id}`, { method: "DELETE", headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setModal(null);
      await fetchOrders();
      showToast("🗑️ Pesanan berhasil dihapus!");
    } catch (err) {
      showToast("❌ " + err.message);
      setModal(null);
    }
  };

  // ── Filtered & Derived Data ──────────────────────────────────────────────────
  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalRevenue = orders
    .filter(o => o.status === "Selesai")
    .reduce((s, o) => s + o.total, 0);

  const lowStock = products.filter(p => p.stock <= 5);

  // Group orders by customer for "Active Customers" view
  const activeCustomers = Object.values(
    orders.reduce((acc, o) => {
      if (!acc[o.customer]) {
        acc[o.customer] = {
          username: o.customer,
          totalSpent: 0,
          orderCount: 0,
          lastOrder: o.created_at
        };
      }
      acc[o.customer].totalSpent += o.total;
      acc[o.customer].orderCount += 1;
      if (new Date(o.created_at) > new Date(acc[o.customer].lastOrder)) {
        acc[o.customer].lastOrder = o.created_at;
      }
      return acc;
    }, {})
  ).sort((a, b) => b.totalSpent - a.totalSpent);

  // Top Products analysis
  const topProducts = Object.values(
    orders.reduce((acc, o) => {
      if (!acc[o.product]) {
        acc[o.product] = { name: o.product, count: 0, revenue: 0 };
      }
      acc[o.product].count += 1;
      acc[o.product].revenue += o.total;
      return acc;
    }, {})
  ).sort((a, b) => b.count - a.count);

  return (
    <div className={`ds-root ${sidebarOpen ? "" : "sidebar-collapsed"}`}>

      {/* ─── Modals ─────────────────────────────────────────────── */}
      {modal?.type === "create" && (
        <ProductModal
          mode="create"
          initialData={EMPTY_FORM}
          onClose={() => setModal(null)}
          onSave={handleCreate}
        />
      )}

      {modal?.type === "edit" && (
        <ProductModal
          mode="edit"
          initialData={{
            name: modal.product.name,
            category: modal.product.category,
            price: modal.product.price,
            stock: modal.product.stock,
            emoji: modal.product.emoji
          }}
          onClose={() => setModal(null)}
          onSave={(data) => handleUpdate(modal.product.id, data)}
        />
      )}

      {modal?.type === "delete" && (
        <ConfirmModal
          product={modal.product}
          onClose={() => setModal(null)}
          onConfirm={() => handleDelete(modal.product.id)}
        />
      )}

      {modal?.type === "buy" && (
        <BuyModal
          product={modal.product}
          onClose={() => setModal(null)}
          onBuy={handleBuy}
        />
      )}

      {modal?.type === "editOrder" && (
        <EditStatusModal
          order={modal.order}
          onClose={() => setModal(null)}
          onSave={(status) => handleUpdateOrderStatus(modal.order.id, status, modal.order)}
        />
      )}

      {modal?.type === "deleteOrder" && (
        <ConfirmModal
          product={{ name: modal.order.id }}
          onClose={() => setModal(null)}
          onConfirm={() => handleDeleteOrder(modal.order.id)}
        />
      )}

      {/* ─── Toast ──────────────────────────────────────────────── */}
      {toast && <div className="toast">{toast}</div>}

      {/* ─── Sidebar ────────────────────────────────────────────── */}
      <aside className="ds-sidebar">
        <div className="ds-logo">
          <span className="ds-logo-icon">🍣</span>
          {sidebarOpen && <span className="ds-logo-text">Shoeshii</span>}
        </div>

        <nav className="ds-nav">
          {filteredMenu.map(item => (
            <button
              key={item.key}
              className={`ds-nav-item ${activePage === item.key ? "active" : ""}`}
              onClick={() => setActivePage(item.key)}
            >
              <span className="nav-icon">{item.icon}</span>
              {sidebarOpen && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        <button className="ds-logout" onClick={handleLogout}>
          <span>🚪</span>
          {sidebarOpen && <span>Logout</span>}
        </button>
        <div style={{ marginTop: "auto", padding: "16px", fontSize: "10px", color: "var(--text-muted)", textAlign: "center", borderTop: "1px solid var(--border-glass)", opacity: 0.7 }}>
          Shoeshii PRO v2.1.0
        </div>
      </aside>

      {/* ─── Main Content ───────────────────────────────────────── */}
      <main className="ds-main">
        <header className="ds-header">
          <div className="ds-header-left">
            <button className="ds-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
              ☰
            </button>
            <h1 className="ds-page-title">
              {MENU.find(m => m.key === activePage)?.icon}{" "}
              {MENU.find(m => m.key === activePage)?.label}
            </h1>
          </div>
          <div className="ds-header-right">
            {user.username === "admin" && !isAdmin && (
              <button
                onClick={() => { localStorage.setItem("user", JSON.stringify({ ...user, role: "admin" })); window.location.reload(); }}
                style={{ background: "var(--accent-orange)", border: "none", color: "white", padding: "4px 8px", borderRadius: "4px", fontSize: "10px", marginRight: "8px", cursor: "pointer" }}
              >
                ⚠️ Fix Admin Role
              </button>
            )}
            <span className={`badge ${isAdmin ? "badge-ok" : "badge-low"}`} style={{ marginRight: "12px", textTransform: "capitalize" }}>
              {user.role || "user"}
            </span>
            <span className="ds-avatar">👤 {user.username}</span>
          </div>
        </header>

        <div className="ds-content">

          {/* ── DASHBOARD ──────────────────────────────────────── */}
          {activePage === "dashboard" && (
            <>
              <div className="ds-stats">
                <div className="stat-card">
                  <div className="stat-icon" style={{ background: "#fff0e8" }}>👟</div>
                  <div>
                    <p className="stat-label">Total Produk</p>
                    <h2 className="stat-value">{products.length}</h2>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon" style={{ background: "#e8f4ff" }}>📦</div>
                  <div>
                    <p className="stat-label">{isAdmin ? "Pesanan Masuk" : "Pesanan Saya"}</p>
                    <h2 className="stat-value">
                      {isAdmin ? orders.length : orders.filter(o => o.customer === user.username).length}
                    </h2>
                  </div>
                </div>
                {isAdmin && (
                  <>
                    <div className="stat-card">
                      <div className="stat-icon" style={{ background: "#edfff4" }}>✅</div>
                      <div>
                        <p className="stat-label">Pesanan Selesai</p>
                        <h2 className="stat-value">{orders.filter(o => o.status === "Selesai").length}</h2>
                      </div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-icon" style={{ background: "#fff8e8" }}>💰</div>
                      <div>
                        <p className="stat-label">Pendapatan</p>
                        <h2 className="stat-value stat-money">{formatRp(totalRevenue)}</h2>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {isAdmin && (
                <div className="ds-card" style={{ marginTop: "24px", background: "linear-gradient(135deg, rgba(99, 102, 241, 0.1) 0%, rgba(30, 41, 59, 0) 100%)", border: "1px solid rgba(99, 102, 241, 0.2)" }}>
                  <div className="ds-card-header">
                    <h3>⚡ Akses Cepat Admin</h3>
                  </div>
                  <div style={{ display: "flex", gap: "16px", padding: "8px 0" }}>
                    <button
                      className="btn-primary"
                      onClick={() => { setActivePage("products"); setModal({ type: "create" }); }}
                      style={{ boxShadow: "0 0 15px rgba(99, 102, 241, 0.4)" }}
                    >
                      ➕ Tambah Produk Baru
                    </button>
                    <button
                      className="btn-link"
                      onClick={() => setActivePage("customers")}
                      style={{ border: "1px solid var(--border-glass)", padding: "8px 16px", borderRadius: "8px" }}
                    >
                      👥 Lihat Database Pelanggan
                    </button>
                  </div>
                </div>
              )}

              <div className="ds-card">
                <div className="ds-card-header">
                  <h3>{isAdmin ? "📋 Pesanan Terbaru" : "📦 Pesanan Saya Terbaru"}</h3>
                  <button className="btn-link" onClick={() => setActivePage("orders")}>
                    Lihat Semua →
                  </button>
                </div>
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>{isAdmin ? "Pelanggan" : "Status"}</th>
                      <th>Produk</th>
                      <th>Total</th>
                      {isAdmin && <th>Status</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {orders
                      .filter(o => isAdmin || o.customer === user.username)
                      .slice(0, 3)
                      .map(o => (
                        <tr key={o.id}>
                          <td className="order-id">{o.id}</td>
                          {isAdmin ? (
                            <>
                              <td>{o.customer}</td>
                              <td>{o.product}</td>
                              <td className="price-cell">{formatRp(o.total)}</td>
                              <td><StatusBadge status={o.status} /></td>
                            </>
                          ) : (
                            <>
                              <td><StatusBadge status={o.status} /></td>
                              <td>{o.product}</td>
                              <td className="price-cell">{formatRp(o.total)}</td>
                            </>
                          )}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {lowStock.length > 0 && (
                <div className="ds-card">
                  <div className="ds-card-header">
                    <h3>⚠️ Stok Perlu Perhatian</h3>
                  </div>
                  <div className="low-stock-list">
                    {lowStock.map(p => (
                      <div key={p.id} className="low-stock-item">
                        <span className="product-emoji">{p.emoji}</span>
                        <span className="product-name">{p.name}</span>
                        <StockBadge stock={p.stock} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {isAdmin && activeCustomers.length > 0 && (
                <div className="ds-card" style={{ marginTop: "24px" }}>
                  <div className="ds-card-header">
                    <h3>🏆 Pelanggan Teraktif</h3>
                    <button className="btn-link" onClick={() => setActivePage("customers")}>
                      Semua Analisa →
                    </button>
                  </div>
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>Pelanggan</th>
                        <th>Total Belanja</th>
                        <th>Pesanan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeCustomers.slice(0, 5).map(c => (
                        <tr key={c.username}>
                          <td style={{ fontWeight: 600 }}>👤 {c.username}</td>
                          <td className="price-cell">{formatRp(c.totalSpent)}</td>
                          <td>{c.orderCount} pesanan</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* ── PRODUCTS ───────────────────────────────────────── */}
          {activePage === "products" && (
            <>
              <div className="ds-toolbar">
                <input
                  className="ds-search"
                  placeholder="🔍 Cari produk atau kategori..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
                {isAdmin && (
                  <button
                    className="btn-primary"
                    onClick={() => setModal({ type: "create" })}
                  >
                    + Tambah Produk
                  </button>
                )}
              </div>

              {apiError && (
                <div className="api-error">
                  ❌ {apiError}
                  <button onClick={fetchProducts} className="btn-retry">
                    Coba Lagi
                  </button>
                </div>
              )}

              {loading ? (
                <div className="loading-state">⏳ Memuat produk...</div>
              ) : filtered.length === 0 ? (
                <div className="empty-state">
                  <p style={{ fontSize: 40 }}>📦</p>
                  <p>
                    {searchTerm
                      ? "Produk tidak ditemukan"
                      : "Belum ada produk. Tambah sekarang!"}
                  </p>
                </div>
              ) : (
                <div className="product-grid">
                  {filtered.map(p => (
                    <div key={p.id} className="product-card">
                      <div className="product-thumb">
                        {p.emoji}
                      </div>
                      <div className="product-info">
                        <span className="product-category">{p.category}</span>
                        <h4 className="product-name">{p.name}</h4>
                        <p className="product-price">{formatRp(p.price)}</p>

                        <div className="product-footer">
                          <StockBadge stock={p.stock} />
                          <span className="product-stock-count">Stok: {p.stock}</span>
                        </div>
                      </div>
                      <div className="product-actions">
                        <button
                          className="btn-edit" style={{ background: "var(--accent-primary)" }}
                          title="Beli"
                          onClick={() => setModal({ type: "buy", product: p })}
                        >
                          🛍️
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              className="btn-edit"
                              title="Edit"
                              onClick={() => setModal({ type: "edit", product: p })}
                            >
                              ✏️
                            </button>
                            <button
                              className="btn-delete"
                              title="Hapus"
                              onClick={() => setModal({ type: "delete", product: p })}
                            >
                              🗑️
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── ORDERS ─────────────────────────────────────────── */}
          {activePage === "orders" && (
            <div className="ds-card">
              <div className="ds-card-header">
                <h3>{isAdmin ? "Semua Pesanan" : "Pesanan Saya"}</h3>
                <span className="order-count">
                  {orders.filter(o => isAdmin || o.customer === user.username).length} pesanan
                </span>
              </div>
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    {isAdmin && <th>Pelanggan</th>}
                    <th>Produk</th>
                    <th>Total</th>
                    <th>Status</th>
                    {isAdmin && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {orders
                    .filter(o => isAdmin || o.customer === user.username)
                    .map(o => (
                      <tr key={o.id}>
                        <td className="order-id">{o.id}</td>
                        {isAdmin && <td>{o.customer}</td>}
                        <td>{o.product}</td>
                        <td className="price-cell">{formatRp(o.total)}</td>
                        <td><StatusBadge status={o.status} /></td>
                        {isAdmin && (
                          <td>
                            <button className="btn-edit" onClick={() => setModal({ type: "editOrder", order: o })}>✏️</button>
                            <button className="btn-delete" onClick={() => setModal({ type: "deleteOrder", order: o })}>🗑️</button>
                          </td>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ── CUSTOMERS ──────────────────────────────────────── */}
          {activePage === "customers" && (
            <div className="ds-card">
              <div className="ds-card-header" style={{ flexDirection: "column", alignItems: "flex-start", gap: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                  <h3>👥 Manajemen Pelanggan & Analisa</h3>
                  <div className="tab-switcher">
                    <button
                      className={`tab-btn ${customerTab === "all" ? "active" : ""}`}
                      onClick={() => setCustomerTab("all")}
                    >
                      Semua Pengguna ({users.length})
                    </button>
                    <button
                      className={`tab-btn ${customerTab === "active" ? "active" : ""}`}
                      onClick={() => setCustomerTab("active")}
                    >
                      Pelanggan Aktif ({activeCustomers.length})
                    </button>
                    <button
                      className={`tab-btn ${customerTab === "products" ? "active" : ""}`}
                      onClick={() => setCustomerTab("products")}
                    >
                      Analisa Produk
                    </button>
                  </div>
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                  {customerTab === "all"
                    ? "Daftar semua orang yang sudah mendaftar di sistem."
                    : customerTab === "active"
                      ? "Orang-orang hebat yang sudah melakukan pembelian produk kita."
                      : "Produk paling laris dan performa penjualan."}
                </p>
              </div>

              {customerTab === "all" ? (
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Username</th>
                      <th>Role</th>
                      <th>Tanggal Bergabung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u, i) => (
                      <tr key={u.id}>
                        <td>{i + 1}</td>
                        <td style={{ fontWeight: 600 }}>👤 {u.username}</td>
                        <td>
                          <span className={`badge ${u.role === 'admin' ? 'badge-ok' : 'badge-low'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td>{new Date(u.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : customerTab === "active" ? (
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Username</th>
                      <th>Total Belanja</th>
                      <th>Jml Pesanan</th>
                      <th>Terakhir Beli</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeCustomers.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                          Belum ada pelanggan yang berbelanja.
                        </td>
                      </tr>
                    ) : (
                      activeCustomers.map((c, i) => (
                        <tr key={c.username}>
                          <td>{i + 1}</td>
                          <td style={{ fontWeight: 600 }}>🌟 {c.username}</td>
                          <td className="price-cell" style={{ color: "var(--accent-green)" }}>{formatRp(c.totalSpent)}</td>
                          <td>{c.orderCount} pesanan</td>
                          <td>{new Date(c.lastOrder).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' })}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                /* Top Products Table */
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Nama Produk</th>
                      <th>Terjual</th>
                      <th>Total Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.length === 0 ? (
                      <tr>
                        <td colSpan="4" style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
                          Belum ada data penjualan produk.
                        </td>
                      </tr>
                    ) : (
                      topProducts.map((p, i) => (
                        <tr key={p.name}>
                          <td>{i + 1}</td>
                          <td style={{ fontWeight: 600 }}>📦 {p.name}</td>
                          <td>{p.count} kali</td>
                          <td className="price-cell" style={{ color: "var(--accent-blue)" }}>{formatRp(p.revenue)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
