import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../state/AuthContext";
import api from "../api";
export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const googleButton = useRef(null);
  const { login, register } = useAuth(); const navigate = useNavigate();
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || !googleButton.current) return;
    const initializeGoogle = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async response => {
          try {
            await api.post("/auth/google", { credential: response.credential });
            window.location.reload();
          } catch (error) {
            toast.error(error.message || "Google sign-in failed");
          }
        }
      });
      googleButton.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: isRegister ? "signup_with" : "signin_with",
        width: 330
      });
    };
    if (window.google?.accounts?.id) {
      initializeGoogle();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    document.head.appendChild(script);
  }, [isRegister]);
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
        <div className="auth-divider"><span>or</span></div>
        <div className="google-auth">
          <div ref={googleButton} />
          {!import.meta.env.VITE_GOOGLE_CLIENT_ID && <p className="google-config-message">Google sign-in requires a Google OAuth Client ID.</p>}
        </div>
        <Link to="/">← Back to store</Link>
      </form>
    </main>
  );
}