import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import LegacyStore from "./LegacyStore";
import AuthPage from "./pages/AuthPage";
import AccountPage from "./pages/AccountPage";
import AdminPage from "./pages/AdminPage";
import { useAuth } from "./state/AuthContext";
function Protected({children, admin=false }) { const {user,loading}=useAuth(); if(loading)return <div className="loading">Loading Pets Palace…</div>; if(!user)return <Navigate to={admin?"/admin/login":"/login"}/>; if(admin&&user.role!=="admin")return <Navigate to="/admin/login"/>; return children; }
export default function App(){return <><Toaster position="top-right"/><Routes><Route path="/" element={<LegacyStore/>}/><Route path="/login" element={<AuthPage/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/account" element={<Protected><AccountPage/></Protected>}/><Route path="/admin/login" element={<AdminPage loginOnly/>}/><Route path="/admin/*" element={<Protected admin><AdminPage/></Protected>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></>}
