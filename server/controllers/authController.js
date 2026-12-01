import bcrypt from "bcryptjs";import jwt from "jsonwebtoken";import {OAuth2Client} from "google-auth-library";import User from "../models/User.js";
const cookieOptions=()=>({httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",maxAge:7*24*60*60*1000});
function issue(user,res){const token=jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||"7d"});res.cookie("token",token,cookieOptions());return {id:user._id,name:user.name,email:user.email,role:user.role};}
export async function register(req,res,next){try{const {name,email,password}=req.body;if(!name||!email||!password||password.length<8)return res.status(400).json({message:"Name, valid email and password (8+ characters) are required"});if(await User.exists({email:email.toLowerCase()}))return res.status(409).json({message:"Email already registered"});const hash=await bcrypt.hash(password,12);const user=await User.create({name,email,password:hash});res.status(201).json({user:issue(user,res)});}catch(e){next(e);}}
export async function login(req,res,next){try{const {email,password}=req.body;const user=await User.findOne({email:email?.toLowerCase()}).select("+password");if(!user||!user.isActive||!(await bcrypt.compare(password||"",user.password)))return res.status(401).json({message:"Invalid email or password"});res.json({user:issue(user,res)});}catch(e){next(e);}}
export async function googleLogin(req,res,next){
  try{
    const clientId=process.env.GOOGLE_CLIENT_ID;
    if(!clientId)return res.status(503).json({message:"Google sign-in is not configured"});
    const credential=String(req.body?.credential||"");
    if(!credential)return res.status(400).json({message:"Google credential is required"});
    const client=new OAuth2Client(clientId);
    const ticket=await client.verifyIdToken({idToken:credential,audience:clientId});
    const payload=ticket.getPayload();
    if(!payload?.email||payload.email_verified!==true)return res.status(401).json({message:"Google account email could not be verified"});
    const email=payload.email.toLowerCase();
    let user=await User.findOne({$or:[{googleId:payload.sub},{email}]});
    if(user){
      if(!user.isActive)return res.status(401).json({message:"This account is disabled"});
      if(!user.googleId){
        user.googleId=payload.sub;
        await user.save();
      }
    }else{
      user=await User.create({name:payload.name||email.split("@")[0],email,googleId:payload.sub});
    }
    res.json({user:issue(user,res)});
  }catch(e){
    if(e?.message?.includes("Token used wrong audience"))return res.status(401).json({message:"Invalid Google credential"});
    next(e);
  }
}
export function logout(req,res){res.clearCookie("token",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax"});res.json({message:"Logged out"});}
export function me(req,res){res.json({user:{id:req.user._id,name:req.user.name,email:req.user.email,role:req.user.role}});}