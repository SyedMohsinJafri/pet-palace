import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../state/AuthContext";
import "../admin-sidebar.css";

const emptyProduct = { name: "", description: "", price: "", category: "Dogs", petType: "Dog", stock: "0", image: "", badge: "", bestSeller: false, imageFiles: [] };
const adminNavigation = [
  { to: "/admin", label: "Overview", icon: "⌂" },
  { to: "/admin/orders", label: "Orders", icon: "▣" },
  { to: "/admin/products", label: "Products", icon: "◇" },
  { to: "/admin/customers", label: "Customers", icon: "♙" },
  { to: "/admin/categories", label: "Categories", icon: "▤" },
  { to: "/admin/reviews", label: "Reviews", icon: "★" },
  { to: "/admin/inventory", label: "Inventory", icon: "▦" },
  { to: "/admin/reports", label: "Reports", icon: "▥" }
];

export default function AdminPage() {
  const { user, login, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ email: "", password: "" });
  const [productForm, setProductForm] = useState(emptyProduct);
  const [csvFile, setCsvFile] = useState(null);
  const [csvStockFallback, setCsvStockFallback] = useState("5");
  const [importSummary, setImportSummary] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const categoryFormRef = useRef(null);
  const csvFileRef = useRef(null);
  const [reviewForm, setReviewForm] = useState({ productId: "", customerName: "", rating: "5", comment: "" });
  const [reports, setReports] = useState(null);
  const section = location.pathname.split("/")[2] || "dashboard";
  const handleSidebarLeave = event => {
    if (!event.currentTarget.contains(document.activeElement)) setSidebarExpanded(false);
  };
  const handleSidebarBlur = event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setSidebarExpanded(false);
  };

  const load = async () => {
    setError("");
    try {
      const [dash, orderData, productData, customerData, categoryData, reportData, reviewData] = await Promise.all([
        api.get("/admin/dashboard"), api.get("/admin/orders"), api.get("/admin/products"),
        api.get("/admin/customers"), api.get("/admin/categories"), api.get("/admin/reports"), api.get("/admin/reviews")
      ]);
      setStats(dash.data.stats); setOrders(orderData.data.orders); setProducts(productData.data.products);
      setCustomers(customerData.data.customers); setCategories(categoryData.data.categories); setReports(reportData.data);
      setReviews(reviewData.data.reviews);
    } catch (e) { setError(e.message || "Unable to load admin data"); }
  };
  useEffect(() => { if (user?.role === "admin") load(); }, [user]);
  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === "Escape") setMobileSidebarOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileSidebarOpen]);

  if (!user || user.role !== "admin") return <main className="account-shell"><form className="account-card" onSubmit={async e => { e.preventDefault(); setError(""); try { const u = await login(form.email, form.password); if (u.role !== "admin") { await logout(); throw new Error("This account is not an administrator"); } nav("/admin"); } catch (x) { setError(x.message || "Admin login failed"); } }}><div className="brand-mark">🐾</div><h1>Pets Palace Admin</h1><p>Authorized administrators only</p><label>Email<input type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>Password<input type="password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="error">{error}</p>}<button>Log in</button><Link to="/">← Back to store</Link></form></main>;

  const updateStatus = async (id, status) => { try { await api.patch(`/admin/orders/${id}/status`, { status }); await load(); setNotice("Order status updated"); } catch (e) { setError(e.message); } };
  const collectPayment = async id => { try { await api.patch(`/admin/orders/${id}/payment`, { paymentStatus: "Collected" }); await load(); setNotice("COD payment marked collected"); } catch (e) { setError(e.message); } };
  const saveProduct = async e => { e.preventDefault(); setBusy(true); setError(""); try { const payload = new FormData(); for (const [key,value] of Object.entries(productForm)) if(key!== "imageFiles") payload.append(key, value); for (const imageFile of productForm.imageFiles) payload.append("images", imageFile); if (editingId) await api.put(`/admin/products/${editingId}`, payload, {headers:{ "Content-Type":"multipart/form-data" }}); else await api.post("/admin/products", payload, {headers:{ "Content-Type":"multipart/form-data" }}); setProductForm(emptyProduct); setEditingId(null); await load(); setNotice("Product saved successfully"); } catch (e) { setError(e.message || "Unable to save product"); } finally { setBusy(false); } };
  const importProducts = async e => {
    e.preventDefault();
    if (!csvFile) { setError("Choose a CSV file to import"); return; }
    setBusy(true);
    setError("");
    setNotice("");
    setImportSummary(null);
    try {
      const payload = new FormData();
      payload.append("file", csvFile);
      payload.append("defaultStock", csvStockFallback);
      const { data } = await api.post("/admin/products/import", payload, { headers: { "Content-Type": "multipart/form-data" } });
      setImportSummary(data);
      setCsvFile(null);
      if (csvFileRef.current) csvFileRef.current.value = "";
      await load();
      setNotice(`Import complete: ${data.imported} products added; ${data.activated} reactivated; ${data.skippedDuplicates} duplicates skipped.`);
    } catch (e) {
      const details = Array.isArray(e.errors) ? e.errors.map(item => `Row ${item.row}: ${item.message}`).join("; ") : "";
      const hidden = e.errorCount > (e.errors?.length || 0) ? ` (showing ${e.errors.length} of ${e.errorCount} errors)` : "";
      setError([e.message || "Unable to import products", details, hidden].filter(Boolean).join(" — "));
    } finally {
      setBusy(false);
    }
  };
  const editProduct = p => { setEditingId(p._id); setProductForm({ name:p.name, description:p.description||"", price:String(p.price), category:p.category, petType:p.petType||"Both", stock:String(p.stock), image:p.image||"", badge:p.badge||"", bestSeller:!!p.bestSeller, imageFiles:[] }); window.scrollTo({top:0,behavior:"smooth"}); };
  const removeProduct = async id => { if (!window.confirm("Permanently delete this product?")) return; setError(""); try { await api.delete(`/admin/products/${id}`); if (editingId === id) { setEditingId(null); setProductForm(emptyProduct); } await load(); setNotice("Product deleted"); } catch(e) { setError(e.message); } };
  const saveCategory = async e => { e.preventDefault(); try { if(editingCategoryId) await api.put(`/admin/categories/${editingCategoryId}`,categoryForm); else await api.post("/admin/categories",categoryForm); setCategoryForm({name:"",description:""});setEditingCategoryId(null);await load();setNotice("Category saved"); } catch(e){setError(e.message);} };
  const saveReview = async e => { e.preventDefault(); setBusy(true); setError(""); try { await api.post("/admin/reviews", reviewForm); setReviewForm({ productId: "", customerName: "", rating: "5", comment: "" }); await load(); setNotice("Review published on the storefront"); } catch (e) { setError(e.message || "Unable to publish review"); } finally { setBusy(false); } };
  const removeReview = async id => { if (!window.confirm("Delete this review? This cannot be undone.")) return; setError(""); try { await api.delete(`/admin/reviews/${id}`); await load(); setNotice("Review deleted"); } catch (e) { setError(e.message || "Unable to delete review"); } };

  return (
    <main className={`admin-shell${sidebarExpanded ? " sidebar-expanded" : ""}`}>
      {mobileSidebarOpen && <button type="button" className="admin-mobile-overlay" aria-label="Close admin menu" onClick={() => setMobileSidebarOpen(false)} />}
      <aside id="admin-navigation-sidebar" className={`admin-sidebar${mobileSidebarOpen ? " mobile-open" : ""}`} onMouseEnter={() => setSidebarExpanded(true)} onMouseLeave={handleSidebarLeave} onFocusCapture={() => setSidebarExpanded(true)} onBlurCapture={handleSidebarBlur}>
        <div className="admin-brand"><span className="admin-brand-mark">🐾</span><strong className="admin-brand-name">PETS PALACE</strong></div>
        <h2>Administration</h2>
        <nav aria-label="Admin navigation">{adminNavigation.map(item => <Link key={item.to} to={item.to} title={item.label} aria-label={item.label} aria-current={location.pathname === item.to ? "page" : undefined} className={location.pathname === item.to ? "active" : ""} onClick={() => setMobileSidebarOpen(false)}><span className="admin-nav-icon" aria-hidden="true">{item.icon}</span><span className="admin-nav-label">{item.label}</span></Link>)}</nav>
        <button className="admin-logout" onClick={async () => { setMobileSidebarOpen(false); await logout(); nav("/admin/login"); }}><span className="admin-nav-icon" aria-hidden="true">↪</span><span className="admin-nav-label">Log out</span></button>
      </aside>
      <section className="admin-content">
        <header className="admin-topbar">
          <button type="button" className="admin-mobile-menu" aria-label={mobileSidebarOpen ? "Close admin menu" : "Open admin menu"} aria-expanded={mobileSidebarOpen} aria-controls="admin-navigation-sidebar" onClick={() => setMobileSidebarOpen(open => !open)}>{mobileSidebarOpen ? "×" : "☰"}</button>
          <Link to="/" className="admin-topbar-brand" aria-label="Pets Palace home">
            <img src="/pets-palace-mascot.svg" alt="" />
            <span><strong>Pets Palace</strong><small>Administration</small></span>
          </Link>
          <span className="admin-topbar-user">{user?.name || "Administrator"}</span>
        </header>
        <h1>{({dashboard:"Dashboard",orders:"Orders",products:"Products",customers:"Customers",categories:"Categories",reviews:"Reviews",inventory:"Inventory",reports:"Reports"})[section]||"Dashboard"}</h1><p>Pets Palace store management</p>{error && <p className="error">{error}</p>}{notice && <p className="admin-notice">{notice}</p>}
    {section === "dashboard" && <><div className="stats-grid">{(stats ? [["Revenue",`PKR ${Number(stats.revenue||0).toLocaleString()}`],["Orders",stats.orders],["Customers",stats.customers],["Products",stats.products],["Pending",stats.pending],["Low stock",stats.lowStock]] : []).map(([a,b])=><article key={a}><small>{a}</small><strong>{b}</strong></article>)}</div><section className="dashboard-card"><h2>Recent orders</h2>{orders.slice(0,8).map(o=><article className="order-row" key={o._id}><div><b>{o.orderNumber}</b><small>{o.customer?.name || o.shippingAddress?.fullName}</small></div><span>{o.status}</span><strong>PKR {o.total?.toLocaleString()}</strong></article>)}{orders.length===0&&<p>No orders received yet.</p>}</section></>}
    {section === "orders" && <section className="dashboard-card"><h2>Manage orders</h2>{orders.map(o=><article className="order-row" key={o._id}><div><b>{o.orderNumber}</b><small>{o.customer?.name} · {o.customer?.phone}</small><small>{o.shippingAddress?.address}</small></div><select value={o.status} onChange={e=>updateStatus(o._id,e.target.value)}>{["Pending","Confirmed","Processing","Shipped","Out for Delivery","Delivered","Cancelled","Returned"].map(s=><option key={s}>{s}</option>)}</select><div><strong>PKR {o.total?.toLocaleString()}</strong><small>COD · {o.paymentStatus}</small>{o.paymentStatus!=="Collected"&&<button className="small-admin-btn" onClick={()=>collectPayment(o._id)}>Mark collected</button>}</div></article>)}</section>}
    {section === "products" && <>
      <form className="dashboard-card product-admin-form" onSubmit={importProducts}>
        <h2>Import products from CSV</h2>
        <p>Imports the complete file after validation. New products are added; existing matches are activated without overwriting saved details. Repeated rows in the CSV are skipped. The storefront uses the lowest available variant price.</p>
        <div className="admin-form-grid">
          <label>CSV file<input ref={csvFileRef} type="file" accept=".csv,text/csv" required onChange={e => { setCsvFile(e.target.files?.[0] || null); setImportSummary(null); setError(""); setNotice(""); }} /></label>
          <label>Stock fallback<input type="number" min="0" max="1000000" step="1" required value={csvStockFallback} onChange={e => setCsvStockFallback(e.target.value)} /></label>
        </div>
        <small>Used only when the CSV has no inventory quantities. Default: 5 units for products with available variants.</small>
        <div className="admin-actions"><button disabled={busy || !csvFile}>{busy ? "Importing…" : "Validate and import CSV"}</button></div>
      </form>
      {importSummary && <section className="dashboard-card" aria-live="polite">
        <h2>Last CSV import</h2>
        <p>{importSummary.total} rows processed · {importSummary.imported} added · {importSummary.activated} reactivated · {importSummary.skippedDuplicates} duplicates skipped</p>
      </section>}
      <form className="dashboard-card product-admin-form" onSubmit={saveProduct}>
        <h2>{editingId ? "Edit product" : "Add product"}</h2>
        <div className="admin-form-grid">
          <label>Product name<input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} /></label>
          <label>Price (PKR)<input type="number" min="0" required value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} /></label>
          <label>Category<select value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })}>{categories.map(c => <option key={c._id}>{c.name}</option>)}</select></label>
          <label>Pet type<select value={productForm.petType} onChange={e => setProductForm({ ...productForm, petType: e.target.value })}><option>Dog</option><option>Cat</option><option>Both</option></select></label>
          <label>Stock<input type="number" min="0" value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })} /></label>
          <label>Image URL<input value={productForm.image} onChange={e => setProductForm({ ...productForm, image: e.target.value })} /></label>
          <label>Upload product photos (up to 10 per save)<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { const files = Array.from(e.target.files || []); if (files.length > 10) { setError("Select up to 10 photos per save"); e.target.value = ""; return; } setProductForm({ ...productForm, imageFiles: files }); }} />{productForm.imageFiles.length > 0 && <small>{productForm.imageFiles.length} new photo{productForm.imageFiles.length === 1 ? "" : "s"} selected. On edit, these are added to the existing gallery.</small>}</label>
        </div>
        <label>Description<textarea value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} /></label>
        <label className="admin-check"><input type="checkbox" checked={productForm.bestSeller} onChange={e => setProductForm({ ...productForm, bestSeller: e.target.checked })} /> Best seller</label>
        <div className="admin-actions">
          <button disabled={busy}>{busy ? "Saving…" : editingId ? "Update product" : "Add product"}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setProductForm(emptyProduct); }}>Cancel edit</button>}
        </div>
      </form>
      <section className="dashboard-card">
        <h2>Product catalogue ({products.length})</h2>
        {products.map(p => <article className="order-row" key={p._id}>
          <div><b>{p.name}</b><small>{p.category} · {p.stock} in stock</small></div>
          <strong>PKR {p.price?.toLocaleString()}</strong>
          <div className="admin-actions"><button onClick={() => editProduct(p)}>Edit</button><button onClick={() => removeProduct(p._id)}>Delete</button></div>
        </article>)}
      </section>
    </>}
    {section === "customers" && <section className="dashboard-card"><h2>Customers ({customers.length})</h2>{customers.map(c=><article className="order-row" key={c._id}><div><b>{c.name}</b><small>{c.email}</small></div><small>Joined {new Date(c.createdAt).toLocaleDateString()}</small></article>)}</section>}
    {section === "categories" && <><form ref={categoryFormRef} className="dashboard-card product-admin-form" onSubmit={saveCategory}><h2>{editingCategoryId?"Edit category":"Add category"}</h2><label>Category name<input required value={categoryForm.name} onChange={e=>setCategoryForm({...categoryForm,name:e.target.value})}/></label><label>Description<input value={categoryForm.description} onChange={e=>setCategoryForm({...categoryForm,description:e.target.value})}/></label><div className="admin-actions"><button>{editingCategoryId?"Update category":"Add category"}</button>{editingCategoryId&&<button type="button" onClick={()=>{setEditingCategoryId(null);setCategoryForm({name:"",description:""})}}>Cancel</button>}</div></form><section className="dashboard-card"><h2>Store categories</h2>{categories.map(c=><article className="order-row" key={c._id}><b>{c.name}</b><span>{c.isActive?"Active":"Inactive"}</span><div className="admin-actions"><button onClick={()=>{setEditingCategoryId(c._id);setCategoryForm({name:c.name,description:c.description||""});categoryFormRef.current?.scrollIntoView({behavior:"smooth",block:"start"})}}>Edit</button><button onClick={async()=>{if(!window.confirm("Permanently delete this category? This cannot be undone."))return;try{await api.delete(`/admin/categories/${c._id}`);await load();setNotice("Category deleted")}catch(e){setError(e.message)}}}>Delete</button></div></article>)}</section></>}
    {section === "reviews" && <><form className="dashboard-card product-admin-form" onSubmit={saveReview}><h2>Add a storefront review</h2><p>Published reviews appear in the customer reviews section on the storefront.</p><div className="admin-form-grid"><label>Product<select required value={reviewForm.productId} onChange={e=>setReviewForm({...reviewForm,productId:e.target.value})}><option value="">Select a product</option>{products.filter(p=>p.isActive).map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select></label><label>Reviewer name<input required maxLength={80} value={reviewForm.customerName} onChange={e=>setReviewForm({...reviewForm,customerName:e.target.value})}/></label><label>Rating<select value={reviewForm.rating} onChange={e=>setReviewForm({...reviewForm,rating:e.target.value})}>{[5,4,3,2,1].map(r=><option key={r} value={r}>{r} star{r===1?"":"s"}</option>)}</select></label></div><label>Review<textarea required maxLength={1200} value={reviewForm.comment} onChange={e=>setReviewForm({...reviewForm,comment:e.target.value})}/></label><div className="admin-actions"><button disabled={busy}>{busy?"Publishing…":"Publish review"}</button></div></form><section className="dashboard-card"><h2>Reviews ({reviews.length})</h2>{reviews.length ? reviews.map(review=><article className="order-row" key={review.id}><div><b>{review.customerName} · {review.productName}</b><small>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)} · {new Date(review.createdAt).toLocaleDateString()}</small><small>{review.comment}</small></div><span>{review.isApproved?"Published":"Pending"}</span><button className="small-admin-btn" onClick={()=>removeReview(review.id)}>Delete</button></article>) : <p>No reviews have been added yet.</p>}</section></>}
    {section === "inventory" && <section className="dashboard-card"><h2>Inventory levels</h2>{products.map(p=><article className="order-row" key={p._id}><b>{p.name}</b><span>{p.stock} units</span><small>{p.stock<=5?"Low stock":"In stock"}</small><button className="small-admin-btn" onClick={async()=>{const text=window.prompt("Enter adjustment (+10 or -3)");if(!text)return;const adjustment=Number(text);const reason=window.prompt("Reason for adjustment","Manual stock correction");if(!reason)return;try{await api.patch(`/admin/inventory/${p._id}`,{adjustment,reason});await load();setNotice("Inventory adjusted")}catch(e){setError(e.message)}}}>Adjust stock</button></article>)}</section>}
    {section === "reports" && <section className="dashboard-card"><h2>Live database reports</h2>{reports?<><h3>Order status</h3>{reports.byStatus?.length ? reports.byStatus.map(r=><article className="order-row" key={r._id}><b>{r._id}</b><span>{r.count} orders</span><strong>PKR {Number(r.sales||0).toLocaleString()}</strong></article>) : <p>No orders to report yet.</p>}<h3>Best-selling products</h3>{reports.bestSelling?.length ? reports.bestSelling.map(r=><article className="order-row" key={r._id}><b>{r.name}</b><span>{r.quantity} sold</span><strong>PKR {Number(r.revenue||0).toLocaleString()}</strong></article>) : <p>No product sales to report yet.</p>}</>:<p>Loading reports…</p>}</section>}
        <Link to="/">← View storefront</Link>
      </section>
    </main>
  );
}
