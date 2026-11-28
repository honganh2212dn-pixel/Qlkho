import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || "development-only-change-me";
fs.mkdirSync(path.join(__dirname, "data"), { recursive: true });
const db = new Database(path.join(__dirname, "data", "fashion.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS records(id TEXT NOT NULL, user_id INTEGER NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, updated_at TEXT NOT NULL, deleted INTEGER DEFAULT 0, PRIMARY KEY(id,user_id), FOREIGN KEY(user_id) REFERENCES users(id));
`);
app.use(cors());
app.use(express.json({limit:"10mb"}));
app.use(express.static(path.join(__dirname,"public")));
const sign = u => jwt.sign({uid:u.id,email:u.email}, SECRET, {expiresIn:"30d"});
function auth(req,res,next){
  const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  try { req.user=jwt.verify(token,SECRET); next(); }
  catch { res.status(401).json({error:"Phiên đăng nhập không hợp lệ"}); }
}
app.post("/api/register", async (req,res)=>{
  const email=String(req.body.email||"").trim().toLowerCase(), password=String(req.body.password||"");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8) return res.status(400).json({error:"Email không hợp lệ hoặc mật khẩu dưới 8 ký tự"});
  try {
    const hash=await bcrypt.hash(password,12);
    const result=db.prepare("INSERT INTO users(email,password) VALUES(?,?)").run(email,hash);
    const user={id:result.lastInsertRowid,email};
    res.json({token:sign(user),user:{email}});
  } catch { res.status(409).json({error:"Email đã được đăng ký"}); }
});
app.post("/api/login", async (req,res)=>{
  const email=String(req.body.email||"").trim().toLowerCase(), password=String(req.body.password||"");
  const user=db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if(!user || !(await bcrypt.compare(password,user.password))) return res.status(401).json({error:"Email hoặc mật khẩu không đúng"});
  res.json({token:sign(user),user:{email:user.email}});
});
app.get("/api/sync",auth,(req,res)=>{
  const rows=db.prepare("SELECT id,kind,payload,updated_at,deleted FROM records WHERE user_id=?").all(req.user.uid);
  res.json({records:rows.map(r=>({...r,payload:JSON.parse(r.payload)}))});
});
app.post("/api/sync",auth,(req,res)=>{
  const records=Array.isArray(req.body.records)?req.body.records:[];
  const save=db.prepare(`INSERT INTO records(id,user_id,kind,payload,updated_at,deleted) VALUES(@id,@uid,@kind,@payload,@updated_at,@deleted)
    ON CONFLICT(id,user_id) DO UPDATE SET kind=excluded.kind,payload=excluded.payload,updated_at=excluded.updated_at,deleted=excluded.deleted
    WHERE excluded.updated_at >= records.updated_at`);
  const tx=db.transaction(items=>items.forEach(r=>{
    if(!r.id||!r.kind) return;
    save.run({id:String(r.id),uid:req.user.uid,kind:String(r.kind),payload:JSON.stringify(r.payload??{}),updated_at:String(r.updated_at||new Date().toISOString()),deleted:r.deleted?1:0});
  }));
  tx(records);
  res.json({ok:true,saved:records.length});
});
app.get("/api/health",(_,res)=>res.json({ok:true,app:"Fashion Business Pro"}));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`Fashion Business Pro listening on ${PORT}`));
