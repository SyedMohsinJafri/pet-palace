import "dotenv/config";import app from "./app.js";import {connectDB} from "./config/db.js";
import Category from "./models/Category.js";
if(!process.env.JWT_SECRET||process.env.JWT_SECRET==="replace_with_a_long_random_secret")throw new Error("JWT_SECRET must be configured before startup");
const port=process.env.PORT||4000;
const defaultCategories=["Dogs","Cats","Toys","Nutrition","Grooming","Accessories","Bundles"];
connectDB().then(async()=>{
  await Promise.all(defaultCategories.map(name=>{
    const slug=name.toLowerCase();
    return Category.updateOne({slug},{$set:{name,slug,isActive:true}}, {upsert:true});
  }));
  app.listen(port,()=>console.log(`Pets Palace API running on ${port}`));
}).catch(err=>{console.error("Startup failed:",err.message);process.exit(1);});