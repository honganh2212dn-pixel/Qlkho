const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const DB="fbp-v1", API="/api"; let state={products:[],transactions:[],expenses:[],lots:[],settings:{margin:40,extra:0},token:localStorage.getItem("fbp-token")||"",email:localStorage.getItem("fbp-email")||""};
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2);
const today=()=>new Date().toISOString().slice(0,10), month=()=>today().slice(0,7);
const money=n=>new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(Number(n)||0);
const num=v=>Math.max(0,Number(v)||0), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){let t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function load(){try{let d=JSON.parse(localStorage.getItem(DB)||"{}");state={...state,...d,lots:d.lots||[],settings:{...state.settings,...d.settings}};state.transactions.forEach(t=>{if(t.type==="sale"&&t.costUnit==null)t.costUnit=product(t.productId)?.cost||0})}catch{}}
function save(){localStorage.setItem(DB,JSON.stringify({products:state.products,transactions:state.transactions,expenses:state.expenses,lots:state.lots,settings:state.settings}));render();setSync("Đã lưu trên thiết bị",true)}
function setSync(s,ok){$("#syncLabel").textContent=s;$("#syncDot").style.background=ok?"#82d4a7":"#e5b76c"}
function product(id){return state.products.find(p=>p.id===id)}
function costPrice(p){return num(p.cost)+num(state.settings.extra)}
function suggested(p){let c=costPrice(p);return Math.ceil(c*(1+num(state.settings.margin)/100)/1000)*1000}
function stock(p){return state.transactions.filter(t=>t.productId===p.id).reduce((a,t)=>a+(t.type==="import"?num(t.qty):-num(t.qty)),0)}
function nav(page){$$(".page").forEach(x=>x.classList.remove("active"));$("#page-"+page).classList.add("active");$$(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));$("#pageTitle").textContent=({dashboard:"Tổng quan kinh doanh",products:"Sản phẩm & tồn kho",transactions:"Nhập / Bán hàng",expenses:"Chi phí & khấu hao",reports:"Báo cáo & hòa vốn",settings:"Cài đặt & đồng bộ"})[page];render()}
$("#nav").addEventListener("click",e=>{let b=e.target.closest("[data-page]");if(b)nav(b.dataset.page)});
document.addEventListener("click",e=>{let b=e.target.closest("[data-goto]");if(b)nav(b.dataset.goto)});
function openModal(title,fields,onSave){$("#modalTitle").textContent=title;$("#modalBody").innerHTML=fields.map(f=>`<div class="field ${f.full?"full":""}"><label>${f.label}</label>${f.type==="select"?`<select name="${f.name}" ${f.required?"required":""}>${(f.options||[]).map(o=>`<option value="${esc(o.value)}" ${o.value===f.value?"selected":""}>${esc(o.label)}</option>`).join("")}</select>`:`<input name="${f.name}" type="${f.type||"text"}" value="${esc(f.value??"")}" placeholder="${esc(f.placeholder||"")}" ${f.required?"required":""} ${f.min!==undefined?`min="${f.min}"`:""} ${f.step?`step="${f.step}"`:""}>`}</div>`).join("");$("#modal").showModal();$("#modalSave").onclick=e=>{e.preventDefault();let data=Object.fromEntries(new FormData($("#modalForm")).entries());if($("#modalBody").querySelector(":invalid")){toast("Vui lòng kiểm tra thông tin");return}onSave(data);$("#modal").close()}}
function addProduct(){openModal("Thêm sản phẩm",[
{label:"Tên sản phẩm *",name:"name",required:true,full:true,placeholder:"Ví dụ: Áo sơ mi nữ linen"},
{label:"Mã sản phẩm",name:"sku",placeholder:"Tự đặt hoặc mã nội bộ"},
{label:"Loại sản phẩm",name:"category",type:"select",value:"Áo",options:["Áo","Quần","Váy","Đầm","Giày dép","Phụ kiện","Khác"].map(x=>({value:x,label:x}))},
{label:"Kích cỡ",name:"size",placeholder:"S, M, L, XL"},
{label:"Màu sắc",name:"color",placeholder:"Trắng, đen..."},
{label:"Giá nhập (₫) *",name:"cost",type:"number",min:0,required:true},
{label:"Giá bán (₫)",name:"price",type:"number",min:0},
{label:"Tồn đầu kỳ",name:"opening",type:"number",min:0,value:0},
{label:"Ảnh sản phẩm (URL)",name:"image",full:true,placeholder:"Có thể bổ sung ảnh từ điện thoại ở bản tiếp theo"}
],d=>{let p={id:uid(),name:d.name,sku:d.sku,category:d.category,size:d.size,color:d.color,cost:num(d.cost),price:num(d.price)||suggested({cost:d.cost}),image:d.image,created:today()};state.products.push(p);if(num(d.opening))state.transactions.push({id:uid(),productId:p.id,type:"import",qty:num(d.opening),price:p.cost,date:today(),note:"Tồn đầu kỳ"});save();toast("Đã thêm sản phẩm")})}
function addTransaction(type){if(!state.products.length){toast("Hãy thêm sản phẩm trước");nav("products");return}
openModal(type==="import"?"Ghi nhận nhập hàng":"Ghi nhận bán hàng",[
{label:"Sản phẩm *",name:"productId",type:"select",required:true,full:true,options:state.products.map(p=>({value:p.id,label:`${p.name} · tồn ${stock(p)}`}))},
{label:"Số lượng *",name:"qty",type:"number",min:1,required:true},
{label:"Đơn giá (₫) *",name:"price",type:"number",min:0,required:true,value:type==="import"?state.products[0].cost:state.products[0].price},
{label:"Ngày giao dịch *",name:"date",type:"date",required:true,value:today()},
{label:"Ghi chú",name:"note",full:true}
],d=>{let p=product(d.productId),q=num(d.qty);if(type==="sale"&&q>stock(p)){toast("Số lượng bán vượt tồn kho");return}if(type==="import"){const oldQty=stock(p),oldCost=num(p.cost),newUnit=num(d.price);p.cost=(oldQty*oldCost+q*newUnit)/(oldQty+q);if(!p.price||p.price<=0)p.price=suggested(p)}state.transactions.push({id:uid(),productId:p.id,type,qty:q,price:num(d.price),costUnit:type==="sale"?num(p.cost):undefined,date:d.date,note:d.note||""});save();toast(type==="import"?"Đã ghi nhận nhập lẻ":"Đã ghi nhận bán hàng")})}
function addLot(){
openModal("Nhập nguyên kiện đồ second hand",[
{label:"Mã kiện",name:"code",placeholder:"Tự đặt hoặc để trống"},
{label:"Tên nhóm hàng *",name:"name",required:true,full:true,placeholder:"Ví dụ: Áo khoác vintage kiện K001"},
{label:"Loại sản phẩm",name:"category",type:"select",value:"Áo",options:["Áo","Quần","Váy","Đầm","Giày dép","Phụ kiện","Khác"].map(x=>({value:x,label:x}))},
{label:"Size / màu (nếu phân loại chung)",name:"size",placeholder:"Nhiều size"},
{label:"Tổng số món nhận được *",name:"totalQty",type:"number",min:1,required:true,value:100},
{label:"Số món hỏng / loại bỏ *",name:"damagedQty",type:"number",min:0,required:true,value:0},
{label:"Tiền mua kiện (₫) *",name:"purchase",type:"number",min:0,required:true},
{label:"Vận chuyển (₫)",name:"shipping",type:"number",min:0,value:0},
{label:"Giặt ủi / xử lý (₫)",name:"handling",type:"number",min:0,value:0},
{label:"Ngày nhập *",name:"date",type:"date",required:true,value:today()},
{label:"Ghi chú",name:"note",full:true,placeholder:"Nguồn hàng, tình trạng kiện..."}
],d=>{
 const total=num(d.totalQty), damaged=num(d.damagedQty), good=total-damaged, fullCost=num(d.purchase)+num(d.shipping)+num(d.handling);
 if(damaged>total){toast("Số món hỏng không được lớn hơn tổng số món");return}
 if(total<1||fullCost<0){toast("Kiểm tra số lượng và chi phí");return}
 const unit=fullCost/total, lotId=uid(), code=d.code||("K"+Date.now().toString().slice(-6));
 const p={id:uid(),name:d.name,sku:code,category:d.category,size:d.size||"Nhiều size",color:"",cost:unit,price:suggested({cost:unit}),created:d.date,lotId};
 state.products.push(p);
 if(good>0)state.transactions.push({id:uid(),productId:p.id,type:"import",qty:good,price:unit,costUnit:unit,date:d.date,note:"Nhập kiện "+code,lotId});
 const damageValue=unit*damaged;
 if(damaged>0)state.expenses.push({id:uid(),name:"Hàng hỏng / loại bỏ · kiện "+code,type:"damage",amount:damageValue,date:d.date,cycle:"once",months:1,note:`${damaged}/${total} món · Giá vốn phân bổ ${money(unit)}/món · ${d.note||""}`,lotId});
 state.lots.push({id:lotId,code,name:d.name,date:d.date,totalQty:total,damagedQty:damaged,goodQty:good,purchase:num(d.purchase),shipping:num(d.shipping),handling:num(d.handling),totalCost:fullCost,unitCost:unit,damageValue,note:d.note||"",productId:p.id});
 save();toast(`Đã nhập kiện ${code}: ${good} món vào kho${damaged?`, ghi nhận ${money(damageValue)} hàng hỏng`:""}`);
});
}
function addExpense(){openModal("Thêm chi phí / khấu hao",[
{label:"Tên khoản chi *",name:"name",required:true,full:true,placeholder:"Thuê mặt bằng, điện nước, máy lạnh..."},
{label:"Loại chi phí",name:"type",type:"select",value:"fixed",options:[{value:"fixed",label:"Chi phí cố định"},{value:"variable",label:"Chi phí biến đổi"},{value:"depreciation",label:"Khấu hao tài sản"},{value:"damage",label:"Hàng hỏng / mất vốn"}]},
{label:"Số tiền (₫) *",name:"amount",type:"number",min:0,required:true},
{label:"Ngày ghi nhận",name:"date",type:"date",value:today()},
{label:"Chu kỳ",name:"cycle",type:"select",value:"once",options:[{value:"once",label:"Một lần"},{value:"monthly",label:"Hàng tháng"}]},
{label:"Số tháng khấu hao",name:"months",type:"number",min:1,value:12},
{label:"Ghi chú",name:"note",full:true}
],d=>{let e={id:uid(),name:d.name,type:d.type,amount:num(d.amount),date:d.date||today(),cycle:d.cycle,months:num(d.months)||1,note:d.note||""};state.expenses.push(e);save();toast("Đã lưu khoản chi")})}
function monthExpenses(m){return state.expenses.reduce((s,e)=>{if(e.cycle==="monthly")return s+(e.date<=m+"-31"?e.amount:0);if(e.date?.slice(0,7)===m)return s+(e.type==="depreciation"?e.amount/(e.months||1):e.amount);return s},0)}
function calc(m){let sales=state.transactions.filter(t=>t.type==="sale"&&t.date.startsWith(m)), revenue=sales.reduce((s,t)=>s+t.qty*t.price,0),cogs=sales.reduce((s,t)=>s+t.qty*(t.costUnit??product(t.productId)?.cost??0),0),expenses=monthExpenses(m),gross=revenue-cogs,profit=gross-expenses;let fixed=state.expenses.filter(e=>e.type==="fixed"||e.type==="depreciation").reduce((s,e)=>s+(e.cycle==="monthly"?e.amount:(e.date?.startsWith(m)?e.amount/(e.type==="depreciation"?(e.months||1):1):0)),0);let ratio=revenue?gross/revenue:0,be=ratio>0?fixed/ratio:0;return{sales,revenue,cogs,expenses,profit,fixed,ratio,be}}
function render(){let m=month(),d=today(),daySales=state.transactions.filter(t=>t.type==="sale"&&t.date===d),rev=daySales.reduce((s,t)=>s+t.qty*t.price,0),cogs=daySales.reduce((s,t)=>s+t.qty*(t.costUnit??product(t.productId)?.cost??0),0),dayExp=state.expenses.filter(e=>e.date===d).reduce((s,e)=>s+e.amount,0);
$("#todayRevenue").textContent=money(rev);$("#todayProfit").textContent=money(rev-cogs-dayExp);$("#productCount").textContent=state.products.length;$("#stockValue").textContent=money(state.products.reduce((s,p)=>s+stock(p)*p.cost,0));$("#stockUnits").textContent=state.products.reduce((s,p)=>s+stock(p),0);$("#lowStock").textContent=state.products.filter(p=>stock(p)<=3).length;
let recent=[...state.transactions].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);$("#recentList").innerHTML=recent.length?recent.map(t=>`<div class="daily-row"><span>${esc(product(t.productId)?.name||"Sản phẩm đã xóa")} · ${t.type==="sale"?"Bán":"Nhập"} ${t.qty}</span><b>${money(t.qty*t.price)}</b></div>`).join(""):'<div class="empty">Chưa có giao dịch. Hãy thêm lần nhập hoặc bán đầu tiên.</div>';
let search=($("#productSearch")?.value||"").toLowerCase(),cat=$("#categoryFilter")?.value||"",ps=state.products.filter(p=>(!cat||p.category===cat)&&(`${p.name} ${p.sku}`.toLowerCase().includes(search)));$("#productRows").innerHTML=ps.map(p=>`<tr><td><b>${esc(p.name)}</b><br><small class="muted">${esc(p.sku||"Chưa có mã")}</small></td><td>${esc(p.category)}</td><td>${esc(p.size||"—")} / ${esc(p.color||"—")}</td><td>${money(p.cost)}</td><td>${money(p.price)}</td><td><span class="pill ${stock(p)<=3?"out":""}">${stock(p)}</span></td><td><button class="action" data-del-product="${p.id}">Xóa</button></td></tr>`).join("");$("#productEmpty").style.display=ps.length?"none":"block";
let ts=[...state.transactions].sort((a,b)=>b.date.localeCompare(a.date));$("#transactionRows").innerHTML=ts.map(t=>`<tr><td>${t.date}</td><td><span class="pill ${t.type==="sale"?"out":""}">${t.type==="sale"?"Bán hàng":t.lotId?"Nhập nguyên kiện":"Nhập lẻ"}</span></td><td>${esc(product(t.productId)?.name||"Đã xóa")}</td><td>${t.qty}</td><td>${money(t.price)}</td><td><b>${money(t.qty*t.price)}</b></td><td><button class="action" data-del-tx="${t.id}">Xóa</button></td></tr>`).join("");$("#transactionEmpty").style.display=ts.length?"none":"block";
let lots=[...state.lots].sort((a,b)=>b.date.localeCompare(a.date));const lotRows=document.querySelector("#lotRows");if(lotRows)lotRows.innerHTML=lots.map(l=>`<tr><td>${esc(l.code)}</td><td>${l.date}</td><td>${esc(l.name)}</td><td>${l.totalQty}</td><td>${l.goodQty}</td><td>${l.damagedQty}</td><td>${money(l.totalCost)}</td><td>${money(l.unitCost)}</td><td>${money(l.damageValue)}</td></tr>`).join("");const lotEmpty=document.querySelector("#lotEmpty");if(lotEmpty)lotEmpty.style.display=lots.length?"none":"block";
let ex=[...state.expenses].sort((a,b)=>b.date.localeCompare(a.date));$("#expenseRows").innerHTML=ex.map(e=>`<tr><td>${e.date}</td><td><b>${esc(e.name)}</b></td><td>${e.type==="depreciation"?"Khấu hao":e.type==="damage"?"Hàng hỏng / mất vốn":e.type==="fixed"?"Cố định":"Biến đổi"}</td><td>${money(e.cycle==="monthly"?e.amount:e.amount/(e.type==="depreciation"?(e.months||1):1))}</td><td>${esc(e.note||"—")}</td><td><button class="action" data-del-exp="${e.id}">Xóa</button></td></tr>`).join("");$("#expenseEmpty").style.display=ex.length?"none":"block";
$("#monthExpense").textContent=money(monthExpenses(m));$("#monthDep").textContent=money(state.expenses.filter(e=>e.type==="depreciation"&&(e.cycle==="monthly"||e.date.startsWith(m))).reduce((s,e)=>s+(e.cycle==="monthly"?e.amount:e.amount/(e.months||1)),0));
let rm=$("#reportMonth").value||m;$("#reportMonth").value=rm;let r=calc(rm);$("#rRevenue").textContent=money(r.revenue);$("#rCogs").textContent=money(r.cogs);$("#rCosts").textContent=money(r.expenses);$("#rProfit").textContent=money(r.profit);$("#breakEven").textContent=money(r.be);$("#contribution").textContent=(r.ratio*100).toFixed(1)+"%";$("#currentRevenue").textContent=money(r.revenue);$("#beProgress").style.width=(r.be?Math.min(100,r.revenue/r.be*100):0)+"%";$("#beNote").textContent=r.be?(r.revenue>=r.be?"Đã đạt điểm hòa vốn theo mô hình hiện tại.":"Còn thiếu "+money(r.be-r.revenue)+" doanh thu để hòa vốn."):"Cần có doanh thu và lãi góp dương để tính hòa vốn.";
let by={};r.sales.forEach(t=>by[t.date]=(by[t.date]||0)+t.qty*t.price);let days=Object.entries(by).sort((a,b)=>b[0].localeCompare(a[0]));$("#dailyReport").innerHTML=days.length?days.map(([date,value])=>`<div class="daily-row"><span>${date}</span><b>${money(value)}</b></div>`).join(""):'<div class="empty">Chưa có dữ liệu.</div>';
$("#marginSetting").value=state.settings.margin;$("#extraCostSetting").value=state.settings.extra;$("#accountStatus").textContent=state.token?"Đã đăng nhập: "+state.email:"Chưa đăng nhập. Dữ liệu vẫn được lưu trên thiết bị này."}
document.addEventListener("click",e=>{let p=e.target.dataset.delProduct,t=e.target.dataset.delTx,x=e.target.dataset.delExp;if(p&&confirm("Xóa sản phẩm? Lịch sử giao dịch vẫn được giữ.")){state.products=state.products.filter(v=>v.id!==p);save()}if(t&&confirm("Xóa giao dịch này?")){state.transactions=state.transactions.filter(v=>v.id!==t);save()}if(x&&confirm("Xóa khoản chi này?")){state.expenses=state.expenses.filter(v=>v.id!==x);save()}});
$("#addProduct").onclick=addProduct;$("#addLot").onclick=addLot;$("#addImport").onclick=()=>addTransaction("import");$("#addSale").onclick=()=>addTransaction("sale");$("#addExpense").onclick=addExpense;$("#productSearch").oninput=render;$("#categoryFilter").onchange=render;$("#reportMonth").onchange=render;
$("#saveSettings").onclick=()=>{state.settings.margin=num($("#marginSetting").value);state.settings.extra=num($("#extraCostSetting").value);save();toast("Đã lưu cách tính giá đề xuất")};
$("#exportCsv").onclick=()=>{let m=$("#reportMonth").value||month(),rows=[["Ngày","Loại","Sản phẩm","Số lượng","Đơn giá","Thành tiền"],...state.transactions.filter(t=>t.date.startsWith(m)).map(t=>[t.date,t.type==="sale"?"Bán":"Nhập",product(t.productId)?.name||"",t.qty,t.price,t.qty*t.price])];download("\ufeff"+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n"),`bao-cao-${m}.csv`,"text/csv;charset=utf-8")};
function download(content,name,type){let a=document.createElement("a"),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
$("#backup").onclick=()=>download(JSON.stringify({version:1,exportedAt:new Date().toISOString(),products:state.products,transactions:state.transactions,expenses:state.expenses,lots:state.lots,settings:state.settings},null,2),"fashion-business-backup.json","application/json");
$("#restore").onchange=async e=>{try{let d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.products)||!Array.isArray(d.transactions)||!Array.isArray(d.expenses))throw Error();if(!confirm("Khôi phục sẽ thay thế dữ liệu hiện tại trên thiết bị. Tiếp tục?"))return;state.products=d.products;state.transactions=d.transactions;state.expenses=d.expenses;state.lots=d.lots||[];state.settings={...state.settings,...d.settings};save();toast("Đã khôi phục dữ liệu")}catch{toast("Tệp sao lưu không hợp lệ")}e.target.value=""};
async function request(url,body){let r=await fetch(API+url,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(state.token?{Authorization:"Bearer "+state.token}:{})},...(body?{body:JSON.stringify(body)}:{})});let d=await r.json();if(!r.ok)throw Error(d.error||"Lỗi kết nối");return d}
async function account(mode){try{let d=await request("/"+mode,{email:$("#email").value,password:$("#password").value});state.token=d.token;state.email=d.user.email;localStorage.setItem("fbp-token",state.token);localStorage.setItem("fbp-email",state.email);render();toast("Đăng nhập thành công");await sync()}catch(e){toast(e.message)}}
$("#register").onclick=()=>account("register");$("#login").onclick=()=>account("login");$("#logout").onclick=()=>{state.token="";state.email="";localStorage.removeItem("fbp-token");localStorage.removeItem("fbp-email");render();toast("Đã đăng xuất")};
async function sync(){if(!state.token){toast("Hãy đăng nhập để đồng bộ đám mây");return}try{setSync("Đang đồng bộ...",false);let local=[...state.products.map(x=>({id:x.id,kind:"product",payload:x,updated_at:x.updatedAt||new Date().toISOString()})),...state.transactions.map(x=>({id:x.id,kind:"transaction",payload:x,updated_at:x.updatedAt||new Date().toISOString()})),...state.expenses.map(x=>({id:x.id,kind:"expense",payload:x,updated_at:x.updatedAt||new Date().toISOString()})),...state.lots.map(x=>({id:x.id,kind:"lot",payload:x,updated_at:x.updatedAt||new Date().toISOString()})),{id:"settings",kind:"settings",payload:state.settings,updated_at:new Date().toISOString()}];await request("/sync",{records:local});let remote=await request("/sync");let merge=(kind,arr)=>{let map=new Map(arr.map(x=>[x.id,x]));remote.records.filter(x=>x.kind===kind&&!x.deleted).forEach(x=>{if(!map.has(x.id))map.set(x.id,x.payload)});return [...map.values()]};state.products=merge("product",state.products);state.transactions=merge("transaction",state.transactions);state.expenses=merge("expense",state.expenses);state.lots=merge("lot",state.lots);let s=remote.records.find(x=>x.kind==="settings");if(s)state.settings={...state.settings,...s.payload};localStorage.setItem(DB,JSON.stringify({products:state.products,transactions:state.transactions,expenses:state.expenses,lots:state.lots,settings:state.settings}));render();setSync("Đã đồng bộ đám mây",true);toast("Đồng bộ hoàn tất")}catch(e){setSync("Đồng bộ lỗi · dữ liệu vẫn lưu máy",false);toast(e.message)}}
$("#syncNow").onclick=sync;
$("#today").textContent=new Intl.DateTimeFormat("vi-VN",{weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date());
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
load();render();if(state.token)$("#accountStatus").textContent="Đã đăng nhập: "+state.email+" · Nhấn đồng bộ để cập nhật dữ liệu.";
