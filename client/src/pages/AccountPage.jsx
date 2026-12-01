import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api"; import { useAuth } from "../state/AuthContext";
export default function AccountPage() {
 const { user, logout } = useAuth(); const nav = useNavigate(); const [orders,setOrders]=useState([]); const [error,setError]=useState("");
 useEffect(()=>{api.get("/orders/my-orders").then(r=>setOrders(r.data.orders)).catch(e=>setError(e.message));},[]);
 const signout=async()=>{await logout();nav("/");};
 return <main className="dashboard-shell"><header><div><span>🐾 PETS PALACE</span><h1>My account</h1><p>Welcome, {user?.name}</p></div><button onClick={signout}>Log out</button></header><section className="dashboard-card"><h2>Your orders</h2>{error&&<p>{error}</p>}{orders.length===0?<p>No orders yet. <Link to="/">Explore the store</Link></p>:orders.map(o=><article className="order-row" key={o._id}><div><b>{o.orderNumber}</b><small>{new Date(o.createdAt).toLocaleDateString()}</small></div><span>{o.status}</span><strong>PKR {o.total.toLocaleString()}</strong></article>)}</section><Link to="/">← Continue shopping</Link></main>;
}