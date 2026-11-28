const express = require('express');
const helmet = require('helmet');
const Database = require('better-sqlite3');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'sii-shop.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS products (
 id INTEGER PRIMARY KEY AUTOINCREMENT, sku TEXT UNIQUE, name TEXT NOT NULL, category TEXT,
 brand TEXT, size TEXT, color TEXT, condition_text TEXT DEFAULT 'Tốt', cost REAL NOT NULL DEFAULT 0,
 price REAL NOT NULL DEFAULT 0, quantity INTEGER NOT NULL DEFAULT 1, photo TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lots (
 id INTEGER PRIMARY KEY AUTOINCREMENT, lot_code TEXT, supplier TEXT, received_date TEXT,
 total_cost REAL NOT NULL, received_qty INTEGER NOT NULL, defective_qty INTEGER NOT NULL DEFAULT 0,
 unit_cost REAL NOT NULL, damaged_cost REAL NOT NULL, note TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sales (
 id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, product_name TEXT NOT NULL, sku TEXT,
 quantity INTEGER NOT NULL, unit_price REAL NOT NULL, unit_cost REAL NOT NULL,
 total REAL NOT NULL, cost_total REAL NOT NULL, profit REAL NOT NULL, sold_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS expenses (
 id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT, amount REAL NOT NULL,
 expense_date TEXT, note TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));
const upload = multer({ storage: multer.diskStorage({
 destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
 filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname).toLowerCase()}`)
}), limits: { fileSize: 8 * 1024 * 1024 }, fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) });
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const today = () => new Date().toISOString().slice(0,10);

app.get('/api/health', (_req,res) => res.json({ok:true, app:'SII SHOP', version:'1.0.0'}));
app.get('/api/dashboard', (_req,res) => {
 const stock = db.prepare('SELECT COUNT(*) products, COALESCE(SUM(quantity),0) units, COALESCE(SUM(quantity*cost),0) stock_value FROM products WHERE quantity>0').get();
 const sales = db.prepare("SELECT COALESCE(SUM(total),0) revenue, COALESCE(SUM(profit),0) gross_profit, COUNT(*) orders FROM sales WHERE date(sold_at)=date('now','localtime')").get();
 const expenses = db.prepare("SELECT COALESCE(SUM(amount),0) amount FROM expenses WHERE date(expense_date)=date('now','localtime')").get();
 const losses = db.prepare("SELECT COALESCE(SUM(damaged_cost),0) amount FROM lots WHERE date(received_date)=date('now','localtime')").get();
 res.json({stock,sales,expenses:expenses.amount,damageLoss:losses.amount,netToday:sales.gross_profit-expenses.amount-losses.amount});
});
app.get('/api/products', (_req,res) => res.json(db.prepare('SELECT * FROM products ORDER BY id DESC').all()));
app.post('/api/products', (req,res) => {
 const p=req.body||{}; if(!String(p.name||'').trim()) return res.status(400).json({error:'Vui lòng nhập tên sản phẩm'});
 const sku=String(p.sku||`SII-${Date.now().toString().slice(-8)}`).trim();
 try { const info=db.prepare(`INSERT INTO products(sku,name,category,brand,size,color,condition_text,cost,price,quantity,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(sku,p.name,p.category||'',p.brand||'',p.size||'',p.color||'',p.condition||'Tốt',num(p.cost),num(p.price),Math.max(0,Math.floor(num(p.quantity)||1)),p.photo||''); res.json(db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid)); }
 catch(e){res.status(400).json({error:e.message.includes('UNIQUE')?'Mã SKU đã tồn tại':e.message});}
});
app.put('/api/products/:id', (req,res) => {
 const p=req.body||{}; const old=db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id); if(!old)return res.status(404).json({error:'Không tìm thấy sản phẩm'});
 db.prepare(`UPDATE products SET sku=?,name=?,category=?,brand=?,size=?,color=?,condition_text=?,cost=?,price=?,quantity=?,photo=? WHERE id=?`).run(p.sku||old.sku,p.name||old.name,p.category??old.category,p.brand??old.brand,p.size??old.size,p.color??old.color,p.condition??old.condition_text,num(p.cost??old.cost),num(p.price??old.price),Math.max(0,Math.floor(num(p.quantity??old.quantity))),p.photo??old.photo,req.params.id);
 res.json(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id));
});
app.delete('/api/products/:id', (req,res)=>{db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);res.json({ok:true});});
app.post('/api/upload', upload.single('photo'), (req,res)=>{if(!req.file)return res.status(400).json({error:'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF, tối đa 8MB'});res.json({url:`/uploads/${req.file.filename}`});});
app.post('/api/lots', (req,res)=>{
 const p=req.body||{}, total=num(p.purchaseCost)+num(p.freight)+num(p.processing); const received=Math.floor(num(p.receivedQty)), defective=Math.floor(num(p.defectiveQty));
 if(total<=0||received<=0||defective<0||defective>received)return res.status(400).json({error:'Kiểm tra tổng chi phí và số lượng nhập/hỏng'});
 const unit=total/received, damaged=unit*defective, good=received-defective;
 const tx=db.transaction(()=>{
  const lot=db.prepare('INSERT INTO lots(lot_code,supplier,received_date,total_cost,received_qty,defective_qty,unit_cost,damaged_cost,note) VALUES(?,?,?,?,?,?,?,?,?)').run(p.lotCode||'',p.supplier||'',p.date||today(),total,received,defective,unit,damaged,p.note||'');
  if(good>0){const name=String(p.productName||'Hàng second hand nhập kiện').trim();const sku=String(p.sku||`LO-${Date.now().toString().slice(-8)}`);db.prepare('INSERT INTO products(sku,name,category,brand,size,color,condition_text,cost,price,quantity) VALUES(?,?,?,?,?,?,?,?,?,?)').run(sku,name,p.category||'Đồ second hand',p.brand||'',p.size||'',p.color||'','Tốt',unit,num(p.salePrice),good);}
  return {lotId:lot.lastInsertRowid,total,received,defective,good,unitCost:unit,damagedCost:damaged};
 });
 try{res.json(tx());}catch(e){res.status(400).json({error:e.message.includes('UNIQUE')?'Mã SKU đã tồn tại':e.message});}
});
app.get('/api/lots', (_req,res)=>res.json(db.prepare('SELECT * FROM lots ORDER BY id DESC').all()));
app.post('/api/individual-import', (req,res)=>{
 const p=req.body||{}, qty=Math.max(1,Math.floor(num(p.quantity)||1)), cost=num(p.cost);
 if(!p.name||cost<0)return res.status(400).json({error:'Vui lòng nhập tên và giá vốn hợp lệ'});
 try{const sku=p.sku||`SL-${Date.now().toString().slice(-8)}`;const info=db.prepare('INSERT INTO products(sku,name,category,brand,size,color,condition_text,cost,price,quantity,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(sku,p.name,p.category||'',p.brand||'',p.size||'',p.color||'',p.condition||'Tốt',cost,num(p.price),qty,p.photo||'');res.json(db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid));}catch(e){res.status(400).json({error:e.message.includes('UNIQUE')?'Mã SKU đã tồn tại':e.message});}
});
app.post('/api/sales', (req,res)=>{
 const p=req.body||{}, qty=Math.max(1,Math.floor(num(p.quantity))), product=db.prepare('SELECT * FROM products WHERE id=?').get(p.productId);
 if(!product)return res.status(404).json({error:'Không tìm thấy sản phẩm'}); if(product.quantity<qty)return res.status(400).json({error:'Tồn kho không đủ'});
 const price=num(p.price)||product.price, total=price*qty, cost=product.cost*qty, profit=total-cost;
 const tx=db.transaction(()=>{db.prepare('UPDATE products SET quantity=quantity-? WHERE id=?').run(qty,product.id);db.prepare('INSERT INTO sales(product_id,product_name,sku,quantity,unit_price,unit_cost,total,cost_total,profit) VALUES(?,?,?,?,?,?,?,?,?)').run(product.id,product.name,product.sku,qty,price,product.cost,total,cost,profit);});tx();res.json({ok:true,total,cost,profit});
});
app.get('/api/sales', (_req,res)=>res.json(db.prepare('SELECT * FROM sales ORDER BY id DESC LIMIT 300').all()));
app.post('/api/expenses', (req,res)=>{const p=req.body||{};if(!p.title||num(p.amount)<=0)return res.status(400).json({error:'Nhập tên và số tiền chi hợp lệ'});const x=db.prepare('INSERT INTO expenses(title,category,amount,expense_date,note) VALUES(?,?,?,?,?)').run(p.title,p.category||'Khác',num(p.amount),p.date||today(),p.note||'');res.json({id:x.lastInsertRowid});});
app.get('/api/expenses', (_req,res)=>res.json(db.prepare('SELECT * FROM expenses ORDER BY id DESC LIMIT 300').all()));
app.get('/api/reports', (req,res)=>{const from=req.query.from||today().slice(0,7)+'-01',to=req.query.to||today();const sales=db.prepare('SELECT COALESCE(SUM(total),0) revenue,COALESCE(SUM(cost_total),0) cogs,COALESCE(SUM(profit),0) gross_profit,COUNT(*) orders FROM sales WHERE date(sold_at) BETWEEN date(?) AND date(?)').get(from,to);const expenses=db.prepare('SELECT COALESCE(SUM(amount),0) total FROM expenses WHERE date(expense_date) BETWEEN date(?) AND date(?)').get(from,to);const damage=db.prepare('SELECT COALESCE(SUM(damaged_cost),0) total FROM lots WHERE date(received_date) BETWEEN date(?) AND date(?)').get(from,to);res.json({from,to,sales,expenses:expenses.total,damageLoss:damage.total,netProfit:sales.gross_profit-expenses.total-damage.total});});
app.get('/api/backup', (_req,res)=>{const tables=['products','lots','sales','expenses'];const data={app:'SII SHOP',version:1,exportedAt:new Date().toISOString()};for(const t of tables)data[t]=db.prepare(`SELECT * FROM ${t}`).all();res.json(data);});
app.post('/api/restore', (req,res)=>{const d=req.body||{};if(d.app!=='SII SHOP'||!Array.isArray(d.products))return res.status(400).json({error:'Tệp sao lưu không hợp lệ'});const tx=db.transaction(()=>{for(const t of ['sales','expenses','lots','products'])db.prepare(`DELETE FROM ${t}`).run();for(const p of d.products)db.prepare('INSERT INTO products(id,sku,name,category,brand,size,color,condition_text,cost,price,quantity,photo,created_at) VALUES(@id,@sku,@name,@category,@brand,@size,@color,@condition_text,@cost,@price,@quantity,@photo,@created_at)').run(p);for(const l of d.lots||[])db.prepare('INSERT INTO lots(id,lot_code,supplier,received_date,total_cost,received_qty,defective_qty,unit_cost,damaged_cost,note,created_at) VALUES(@id,@lot_code,@supplier,@received_date,@total_cost,@received_qty,@defective_qty,@unit_cost,@damaged_cost,@note,@created_at)').run(l);for(const s of d.sales||[])db.prepare('INSERT INTO sales(id,product_id,product_name,sku,quantity,unit_price,unit_cost,total,cost_total,profit,sold_at) VALUES(@id,@product_id,@product_name,@sku,@quantity,@unit_price,@unit_cost,@total,@cost_total,@profit,@sold_at)').run(s);for(const e of d.expenses||[])db.prepare('INSERT INTO expenses(id,title,category,amount,expense_date,note,created_at) VALUES(@id,@title,@category,@amount,@expense_date,@note,@created_at)').run(e);});try{tx();res.json({ok:true});}catch(e){res.status(400).json({error:e.message});}});
app.get('*', (_req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT,()=>console.log(`SII SHOP running on port ${PORT}`));
