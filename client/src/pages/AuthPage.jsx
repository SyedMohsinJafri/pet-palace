import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../state/AuthContext";
export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth(); const navigate = useNavigate();
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async e => { e.preventDefault(); setBusy(true); try { const user = isRegister ? await register(form) : await login(form.email, form.password); toast.success("Welcome to Pets Palace"); navigate(!isRegister && user.role === "admin" ? "/admin" : "/account"); } catch (e) { toast.error(e.message || "Unable to continue"); } finally { setBusy(false); } };
  return (
    <main className="account-shell">
      <form className="account-card" onSubmit={submit}>
        <div className="brand-mark">🐾</div>
        <nav className="auth-tabs" aria-label="Account options">
          <Link className={!isRegister ? "active" : ""} to="/login" aria-current={!isRegister ? "page" : undefined}>Sign In</Link>
          <Link className={isRegister ? "active" : ""} to="/register" aria-current={isRegister ? "page" : undefined}>Sign Up</Link>
        </nav>
        <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p>Pets Palace · Happy Paws, Loving Hearts</p>
        {isRegister && <label>Full name<input name="name" value={form.name} onChange={change} required minLength="2" /></label>}
        <label>Email address<input type="email" name="email" value={form.email} onChange={change} required /></label>
        <label>Password<input type="password" name="password" value={form.password} onChange={change} required minLength="8" /></label>
        <button disabled={busy}>{busy ? "Please wait…" : isRegister ? "Sign Up" : "Sign In"}</button>
        <Link to="/">← Back to store</Link>
      </form>
    </main>
  );
}