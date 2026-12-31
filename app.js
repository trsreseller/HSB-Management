import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, getDocs, updateDoc, deleteDoc, serverTimestamp, query, orderBy, setDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import {generateOrderInvoiceJpg} from "./invoice-generator.js?v=20261229-10";

const firebaseConfig = {
  apiKey: "AIzaSyD0uAKrik-YSl6NJW28f186XIDhNExqB9I",
  authDomain: "hsb-management.firebaseapp.com",
  projectId: "hsb-management",
  storageBucket: "hsb-management.firebasestorage.app",
  messagingSenderId: "43962072905",
  appId: "1:43962072905:web:66441eab2e4ddd79afe498"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// HSB Management uses its own Cloudinary account. Add HSB-only values here.
const CLOUDINARY_CLOUD_NAME = "tjemmmjp";
const CLOUDINARY_UPLOAD_PRESET = "hsb_product_gallery";
let existingGalleryImages = [], variantGroups = [], variantCombinationCosts = {}, variantCostGroupExcludedIndexes = [], variantDerivedAttributeName = "", variantDerivedValues = {};
let invoiceBranding = {companyName:"HomeStyle BD",logoUrl:"",thankYouMessage:"Thank you for shopping with HomeStyle BD."};
const $ = id => document.getElementById(id);
// Courier save is bound at module startup (capture phase), independently of later page initializers.
document.addEventListener("click",event=>{
 const button=event.target instanceof Element?event.target.closest("#saveCourierBtn"):null;
 if(!button)return;
 event.preventDefault();
 event.stopImmediatePropagation();
 saveCourierAccount(event);
},true);

const BOSS_WORKSPACE_API="https://hsb-steadfast-api.homestylebd37.workers.dev/admin/workspace";
const STAFF_MANAGEMENT_API="https://hsb-steadfast-api.homestylebd37.workers.dev/admin/staff-management";
let staffRoleRecords=[],userActivityRecords=[];
async function staffManagementRequest(body=null){
 const user=auth.currentUser;if(!user)throw new Error("Boss login session is missing. Sign in again.");
 const response=await fetch(STAFF_MANAGEMENT_API,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+await user.getIdToken(),Accept:"application/json","Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store"});
 let data={};try{data=await response.json()}catch{}
 if(!response.ok)throw new Error(data.error||("Staff management request failed ("+response.status+")"));
 return data;
}
async function logStaffActivity(event,targetId,targetName,details){try{await staffManagementRequest({action:"log",event,targetId,targetName,details});}catch(error){console.warn("Activity log could not be saved:",error);}}

async function fetchBossWorkspace(){
 const user=auth.currentUser;
 if(!user)throw new Error("Boss login session is missing. Sign in again.");
 const response=await fetch(BOSS_WORKSPACE_API,{headers:{Authorization:"Bearer "+await user.getIdToken(),Accept:"application/json"},cache:"no-store"});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok)throw new Error(data.error||("Workspace request failed ("+response.status+")"));
 return data;
}
async function adminCourierRequest(method,body={},id=""){
 const user=auth.currentUser;if(!user)throw new Error("Boss login session is missing. Sign in again.");
 const url="https://hsb-steadfast-api.homestylebd37.workers.dev/admin/courier-accounts"+(id?"?id="+encodeURIComponent(id):"");
 const response=await fetch(url,{method,headers:{Authorization:"Bearer "+await user.getIdToken(),Accept:"application/json","Content-Type":"application/json"},body:method==="GET"?undefined:JSON.stringify(body),cache:"no-store"});
 let data={};try{data=await response.json();}catch{}
 if(!response.ok)throw new Error(data.error||("Courier request failed ("+response.status+")"));
 return data;
}

const HSB_AI_ENDPOINT="https://hsb-steadfast-api.homestylebd37.workers.dev/admin/ai-chat";
let hsbAiHistory=[],hsbAiInitialized=false,hsbAiBusy=false;
function aiAddMessage(role,text,isError=false){
 const host=$("aiChatMessages");if(!host)return;
 host.querySelector(".ai-welcome")?.remove();
 const row=document.createElement("div");row.className="ai-message "+role+(isError?" error":"");
 const bubble=document.createElement("div");bubble.className="ai-message-bubble";bubble.textContent=text;
 row.appendChild(bubble);host.appendChild(row);host.scrollTop=host.scrollHeight;
}
async function askHsbAi(question){
 const input=$("aiChatInput"),send=$("aiSendBtn");if(hsbAiBusy||!question.trim())return;
 hsbAiBusy=true;if(send)send.disabled=true;if(input)input.disabled=true;
 aiAddMessage("user",question);
 const pending=document.createElement("div");pending.className="ai-typing";pending.textContent="Gemini is checking your HSB records…";$("aiChatMessages")?.appendChild(pending);
 try{
  const user=auth.currentUser;if(!user)throw new Error("Please sign in again.");
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),75000);
  let response;
  try{response=await fetch(HSB_AI_ENDPOINT,{method:"POST",headers:{Authorization:"Bearer "+await user.getIdToken(),Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({message:question,history:hsbAiHistory}),cache:"no-store",signal:controller.signal});}
  finally{clearTimeout(timeout)}
  let data={};try{data=await response.json()}catch{}
  if(!response.ok)throw new Error(data.error||("AI request failed ("+response.status+")"));
  const answer=String(data.answer||"No answer returned.");
  hsbAiHistory.push({role:"user",text:question},{role:"model",text:answer});hsbAiHistory=hsbAiHistory.slice(-8);
  pending.remove();aiAddMessage("model",answer+(data.truncated?"\n\nNote: Only the latest 3,500 orders were included in this response.":""));
 }catch(error){pending.remove();aiAddMessage("model",error.name==="AbortError"?"AI response took too long. Please try again.":(error.message||"Could not connect to Gemini."),true);}
 finally{hsbAiBusy=false;if(send)send.disabled=false;if(input){input.disabled=false;input.value="";input.focus();}}
}
function initAiAssistant(){
 if(hsbAiInitialized)return;hsbAiInitialized=true;
 $("aiChatForm")?.addEventListener("submit",event=>{event.preventDefault();const value=$("aiChatInput")?.value||"";askHsbAi(value);});
 $("aiChatMessages")?.addEventListener("click",event=>{const button=event.target.closest("[data-ai-prompt]");if(button)askHsbAi(button.dataset.aiPrompt||"");});
 $("aiClearChat")?.addEventListener("click",()=>{hsbAiHistory=[];const host=$("aiChatMessages");if(host)host.innerHTML='<div class="ai-welcome"><div class="ai-welcome-icon">✦</div><h2>What would you like to know?</h2><p>Ask in Bangla, Banglish or English. Answers are based on your HSB Management records.</p><div class="ai-suggestions"><button type="button" data-ai-prompt="আজকে Staff-রা মোট কত টাকার Delivered Sales করেছে?">আজকের মোট Sales কত?</button><button type="button" data-ai-prompt="গত মাসের মোট Delivered Sales কত ছিল? Staff-wise breakdown দাও।">গত মাসের Sales Report</button><button type="button" data-ai-prompt="এই মাসে কোন Staff সবচেয়ে বেশি Delivered Sales করেছে?">Top Staff এই মাসে</button><button type="button" data-ai-prompt="এখন কতগুলো Pending Order আছে এবং মোট Pending Value কত?">Pending Orders</button></div></div>';});
}

let products = [], orders = [], staffMembers = [], categories = [], activeFilter = "all", toastTimer;
let teamDirectory = [], selectedTeamStaffId = "";
let courierAccounts = [], staffCourierAccounts = [];
const courierFields = ["merchantId","apiKey","appSecret"];
const permissionLabels={"orders.create":"Order Entry","orders.view":"View all orders","orders.update":"Update order status","products.view":"View products","products.manage":"Manage products","users.view":"View team members","leads.view":"View assigned leads","leads.create":"Create leads","leads.edit":"Edit assigned leads","leads.transfer":"Transfer leads","leads.view_all":"View all leads"};
const rolePermissions={moderator:["orders.create","products.view"],order_manager:["orders.create","orders.view","orders.update","products.view"],product_manager:["products.view","products.manage"],support_staff:["orders.view","products.view"],custom_staff:["orders.create"]};
const roleNames={moderator:"Moderator",order_manager:"Order Manager",product_manager:"Product Manager",support_staff:"Support Staff",custom_staff:"Custom Staff"};
const teamRoleNames={moderator:"Moderator",order_manager:"Order Manager",product_manager:"Product Manager",support_staff:"Support Staff",custom_staff:"Custom Staff"};
const teamPermissionNames={"orders.create":"Order Entry","orders.view":"View Orders","orders.update":"Update Order Status","products.view":"View Products","products.manage":"Manage Products","users.view":"View Team","leads.view":"View Leads","leads.create":"Create Leads","leads.edit":"Edit Leads","leads.transfer":"Transfer Leads","leads.view_all":"View All Leads"};



function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function money(value) { return "৳" + Number(value || 0).toLocaleString("en-BD", {maximumFractionDigits:2}); }
function dateText(value) {
  if (!value) return "—";
  const d = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
}
function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
const adminPageFiles={dashboard:"/dashboard/",ai:"/dashboard/?view=ai",statement:"/statement/",team:"/team/",staffProfile:"/team/",staffHistory:"/team/",products:"/products/",productForm:"/add-product/",orders:"/orders/",orderDetail:"/order-details/",users:"/users/",couriers:"/courier-integration/",invoiceSettings:"/invoice-settings/"};
function currentAdminFile(){return location.pathname;}
function navigateAdminPage(target){
  const url=new URL(target,location.href);
  if(window.self!==window.top||new URLSearchParams(location.search).get("embedded")==="1")url.searchParams.set("embedded","1");
  location.href=url.pathname+url.search+url.hash;
}
function showPage(page) {
  const target=adminPageFiles[page]||"/";
  if(currentAdminFile()!==new URL(target,location.href).pathname){navigateAdminPage(target+(page==="team"?"?view=team":""));return;}
  document.querySelectorAll(".page-view").forEach(el => el.classList.toggle("active",el.id === page+"Page"));
  document.querySelectorAll("[data-page]").forEach(el => el.classList.toggle("active",el.dataset.page === page));
  $("pageCrumb").textContent = page==="productForm"?"Add Product":page==="orderDetail"?"Order Details":page==="team"?"Team Members":page==="staffProfile"?"Staff Profile":page==="staffHistory"?"Work History":page.charAt(0).toUpperCase()+page.slice(1);
  $("sidebar").classList.remove("open");
  if(page==="ai") initAiAssistant();
  if(page==="products") renderProducts();
  if(page==="orders") renderOrders();
  if(page==="users") loadStaff();
  if(page==="couriers") loadCourierAccounts();
  if(page==="team") loadTeamDirectory();
  if(page==="staffProfile") renderStaffProfile();
  if(page==="staffHistory") renderStaffHistory();
  if(page==="invoiceSettings") initInvoiceSettings();
}
document.querySelectorAll("[data-page]").forEach(el=>el.addEventListener("click",()=>showPage(el.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(el=>el.addEventListener("click",()=>showPage(el.dataset.goto)));
$("mobileMore")?.addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("logoutBtn")?.addEventListener("click",()=>signOut(auth));
if($("todayDate"))$("todayDate").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});

onAuthStateChanged(auth,async user=>{
  if(!user){location.replace("/login/");return;}
  let profile;
  try{
    const profileSnap=await getDoc(doc(db,"users",user.uid));
    if(!profileSnap.exists()||profileSnap.data().role!=="boss"||profileSnap.data().active!==true){
      await signOut(auth);location.replace("/login/?error=no-access");return;
    }
    profile=profileSnap.data();
  }catch(error){
    console.error("Admin profile verification failed:",error);
    const detail=encodeURIComponent([error.code||"unknown",error.message||String(error)].join(": "));
    location.replace("/login/?error=profile&detail="+detail);return;
  }

  $("sidebarEmail").textContent=user.email||"Administrator";
  $("appShell").classList.remove("hidden");

  /* Workspace loading/rendering errors must never sign out a verified administrator. */
  try{
    await loadWorkspace();
    await loadInvoiceBranding();
    const current=currentAdminFile();
    if(current==="/add-product/"){
      const editId=new URLSearchParams(location.search).get("edit");
      openProductPage(editId?products.find(p=>p.id===editId):null);
    }else if(current==="/order-details/"){
      const orderId=new URLSearchParams(location.search).get("order");
      if(orderId)openOrder(orderId);else showPage("orders");
    }else{
      const requestedView=new URLSearchParams(location.search).get("view");
      const page=document.body.dataset.adminPage||"dashboard";
      showPage(requestedView==="ai"?"ai":requestedView==="team"?"team":page==="productForm"?"products":page==="orderDetail"?"orders":page);
    }
  }catch(error){
    console.error("Admin workspace initialization failed (session retained):",error);
    toast("Workspace could not fully load: "+(error.message||"Please refresh."));
  }
});

async function loadWorkspace(){await Promise.all([loadProducts(),loadOrders(),loadCategories()]);updateDashboard();}
setInterval(()=>{void autoSyncSteadfastStatuses();},90000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)void autoSyncSteadfastStatuses();});
async function loadProducts(){
  try{
    const snap=await getDocs(collection(db,"products"));
    products=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    if($("productsTable"))renderProducts();
    updateDashboard();
  }catch(error){console.error("Products:",error);toast("Could not load products. Check Firestore Rules.");}
}
async function loadOrders(){
  try{
    const data=await fetchBossWorkspace();
    orders=(Array.isArray(data.orders)?data.orders:[]).sort((a,b)=>{
      const at=a.createdAt?.toMillis?.()||new Date(a.createdAt||0).getTime();
      const bt=b.createdAt?.toMillis?.()||new Date(b.createdAt||0).getTime();
      return bt-at;
    });
    if(Array.isArray(data.staff))staffMembers=data.staff;
    if(Array.isArray(data.courierAccounts))courierAccounts=data.courierAccounts;
    renderOrderFilterOptions();renderOrders();updateDashboard();
    void autoSyncSteadfastStatuses();
  }catch(error){
    console.error("Orders workspace:",error);
    const message=error.message||"Unknown error";
    const count=$("orderCountText"),summary=$("orderFilterSummary"),table=$("ordersTable");
    if(count)count.textContent="Orders unavailable";
    if(summary)summary.textContent="Could not load orders. Check your connection or workspace access, then refresh.";
    if(table)table.innerHTML='<tr><td colspan="7" class="table-empty">Could not load orders. Please use Refresh to try again.</td></tr>';
    toast("Could not load orders: "+message);
  }
}
let dashboardRange={from:"",to:"",label:"All time"};
function dashboardDate(value){
 if(value===null||value===undefined||value==="")return null;
 let d;
 if(value instanceof Date)d=value;
 else if(typeof value?.toDate==="function")d=value.toDate();
 else if(typeof value==="number")d=new Date(value<100000000000?value*1000:value);
 else if(typeof value==="object"){
  const seconds=Number(value.seconds??value._seconds??value.timestamp??NaN);
  const nanos=Number(value.nanoseconds??value._nanoseconds??0);
  d=Number.isFinite(seconds)?new Date(seconds*1000+nanos/1000000):new Date(NaN);
 }else d=new Date(value);
 return d instanceof Date&&!Number.isNaN(d.getTime())?d:null;
}
function dashboardSalesDate(order){
 return dashboardDate(order.deliveredAt||order.deliveryCompletedAt||order.statusUpdatedAt||order.updatedAt||order.createdAt);
}
function dashboardItems(o){return Array.isArray(o.items)?o.items:[];}
function dashboardItemSales(o){return dashboardItems(o).reduce((s,i)=>s+Number(i.subtotal??Number(i.price||i.sellingPrice||0)*Number(i.quantity||1)),0);}
function dashboardOrderTotal(o){return Number(o.total??o.totalAmount??(dashboardItemSales(o)+Number(o.deliveryCharge||0)));}
function dashboardCost(o){const rows=dashboardItems(o);if(!rows.length)return {complete:false,cost:0};const complete=rows.every(i=>i.costPriceSnapshot!==null&&i.costPriceSnapshot!==undefined&&i.costPriceSnapshot!==""&&Number.isFinite(Number(i.costPriceSnapshot)));return {complete,cost:complete?rows.reduce((s,i)=>s+Number(i.costPriceSnapshot)*Number(i.quantity||1),0):0};}
function dashboardStatus(o){return String(o.status||"pending").toLowerCase();}
function dashboardStaffId(o){return o.staffUid||o.moderatorUid||"";}
function dashboardSetRange(type){
 const now=new Date(),start=new Date(now),end=new Date(now);
 if(type==="today"){}else if(type==="7")start.setDate(start.getDate()-6);else if(type==="month")start.setDate(1);else if(type==="lastmonth"){start.setMonth(start.getMonth()-1,1);end.setDate(0);}else if(type==="year")start.setMonth(0,1);else{dashboardRange={from:"",to:"",label:"All time"};$("dashboardFrom").value="";$("dashboardTo").value="";document.querySelectorAll("[data-dash-range]").forEach(b=>b.classList.toggle("active",b.dataset.dashRange==="all"));updateDashboard();return;}
 const key=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 dashboardRange={from:key(start),to:key(end),label:type==="today"?"Today":type==="7"?"Last 7 days":type==="month"?"This month":type==="lastmonth"?"Last month":"This year"};
 $("dashboardFrom").value=dashboardRange.from;$("dashboardTo").value=dashboardRange.to;document.querySelectorAll("[data-dash-range]").forEach(b=>b.classList.toggle("active",b.dataset.dashRange===type));updateDashboard();
}
function dashboardFilteredOrders(){return orders.filter(o=>{const d=dashboardDate(o.createdAt);if(!dashboardRange.from&&!dashboardRange.to)return true;if(!d)return false;const k=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");return(!dashboardRange.from||k>=dashboardRange.from)&&(!dashboardRange.to||k<=dashboardRange.to);});}
function updateDashboard(){
 const setText=(id,value)=>{const el=$(id);if(el)el.textContent=value;},rows=dashboardFilteredOrders(),delivered=rows.filter(o=>dashboardStatus(o)==="delivered"),pending=rows.filter(o=>["pending","confirmed","processing"].includes(dashboardStatus(o))),completeCost=delivered.filter(o=>dashboardCost(o).complete),sum=(arr,fn)=>arr.reduce((s,x)=>s+fn(x),0);
 const totalValue=sum(rows,dashboardOrderTotal),deliveredSales=sum(delivered,dashboardOrderTotal),productSales=sum(delivered,dashboardItemSales),delivery=sum(delivered,o=>Number(o.deliveryCharge||0)),cost=sum(completeCost,o=>dashboardCost(o).cost),profit=sum(completeCost,o=>dashboardItemSales(o)-dashboardCost(o).cost);
 setText("statOrders",rows.length);setText("statProducts",products.length);setText("statValue",money(totalValue));setText("statDeliveredSales",money(deliveredSales));setText("statPending",pending.length);setText("statProductSales",money(productSales));setText("statDeliveryCharge",money(delivery));setText("statProductCost",money(cost));setText("statGrossProfit",money(profit));setText("orderNavCount",orders.length);setText("productCountText",products.length+" product"+(products.length===1?"":"s"));setText("dashboardRangeLabel",dashboardRange.label+(dashboardRange.from?" · "+dashboardRange.from+(dashboardRange.to?" to "+dashboardRange.to:""):""));setText("dashboardMetricCaption",dashboardRange.label);
 renderRecentOrders(rows);renderDashboardStatus(rows);renderDashboardStaff(rows);renderDashboardProducts(delivered);renderDashboardChart();renderDashboardAlerts(rows,delivered,completeCost);replayDashboardMotion();
}
function replayDashboardMotion(){
 const targets=document.querySelectorAll("#dashboardPage .stat-card, #dashboardPage .dashboard-chart-bar-wrap i, #dashboardPage .dashboard-status-track i, #dashboardPage .dashboard-product-row, #dashboardPage .dashboard-alert");
 targets.forEach(el=>{el.classList.remove("dashboard-motion");void el.offsetWidth;el.classList.add("dashboard-motion");});
}
function renderRecentOrders(source=dashboardFilteredOrders()){
 const target=$("recentOrders");if(!target)return;if(!source.length){target.innerHTML='<div class="empty-state compact">No orders found in this period.</div>';return;}
 target.innerHTML=source.slice().sort((a,b)=>(dashboardDate(b.createdAt)?.getTime()||0)-(dashboardDate(a.createdAt)?.getTime()||0)).slice(0,6).map(o=>{const customer=o.customer||{},name=o.customerName||customer.name||o.name||"Customer",count=dashboardItems(o).length,status=dashboardStatus(o);return '<button class="quick-action recent-order" data-order-id="'+esc(o.id)+'"><span class="quick-icon mint">▤</span><span><strong>'+esc(name)+'</strong><small>'+esc(o.orderNumber||String(o.id||"").slice(0,8))+' · '+count+' item(s) · '+esc(status)+'</small></span><b>'+money(dashboardOrderTotal(o))+'</b></button>';}).join("");
 target.querySelectorAll("[data-order-id]").forEach(btn=>btn.addEventListener("click",()=>openOrder(btn.dataset.orderId)));
}
function renderDashboardStatus(rows){
 const el=$("dashboardStatusSummary");if(!el)return;const states=[["pending","Pending"],["confirmed","Confirmed"],["processing","Processing"],["delivered","Delivered"],["cancelled","Cancelled"],["returned","Returned"]],max=Math.max(1,...states.map(([key])=>rows.filter(o=>dashboardStatus(o)===key).length));
 el.innerHTML=states.map(([key,label])=>{const count=rows.filter(o=>dashboardStatus(o)===key).length;return '<div class="dashboard-status-row"><div><span>'+label+'</span><strong>'+count+'</strong></div><div class="dashboard-status-track"><i class="status-'+key+'" style="width:'+Math.round(count/max*100)+'%"></i></div></div>';}).join("");
}
function renderDashboardStaff(rows){
 const el=$("dashboardStaffRows");if(!el)return;const people=(staffMembers||[]).filter(s=>s.id).map(s=>{const own=rows.filter(o=>dashboardStaffId(o)===s.id),done=own.filter(o=>dashboardStatus(o)==="delivered");return {s,orders:own.length,delivered:done.length,sales:done.reduce((n,o)=>n+dashboardOrderTotal(o),0)};}).filter(x=>x.orders).sort((a,b)=>b.sales-a.sales).slice(0,6);
 el.innerHTML=people.length?people.map(x=>'<tr><td><strong>'+esc(x.s.name||x.s.email||"Staff")+'</strong></td><td>'+x.orders+'</td><td>'+x.delivered+'</td><td><strong>'+money(x.sales)+'</strong></td></tr>').join(""):'<tr><td colspan="4" class="table-empty">No staff orders in this period.</td></tr>';
}
function renderDashboardProducts(delivered){
 const el=$("dashboardTopProducts");if(!el)return;const map=new Map();delivered.forEach(o=>dashboardItems(o).forEach(i=>{const key=i.productId||i.name||"unknown",x=map.get(key)||{name:i.name||"Unnamed product",qty:0,sales:0};x.qty+=Number(i.quantity||1);x.sales+=Number(i.subtotal??Number(i.price||i.sellingPrice||0)*Number(i.quantity||1));map.set(key,x);}));
 const list=[...map.values()].sort((a,b)=>b.sales-a.sales).slice(0,6);el.innerHTML=list.length?list.map((x,i)=>'<div class="dashboard-product-row"><span class="dashboard-product-rank">'+(i+1)+'</span><div><strong>'+esc(x.name)+'</strong><small>'+x.qty+' unit(s) sold</small></div><b>'+money(x.sales)+'</b></div>').join(""):'<div class="empty-state compact">No delivered product sales in this period.</div>';
}
function renderDashboardChart(){
 const el=$("dashboardSalesChart");if(!el)return;
 const now=new Date(),days=[];
 for(let n=6;n>=0;n--){
  const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-n);
  const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  days.push({key,label:d.toLocaleDateString("en-GB",{weekday:"short"}),sales:0,count:0});
 }
 const deliveredOrders=orders.filter(o=>dashboardStatus(o)==="delivered");
 deliveredOrders.forEach(o=>{
  const d=dashboardSalesDate(o);if(!d)return;
  const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const day=days.find(x=>x.key===key);
  if(day){day.sales+=dashboardOrderTotal(o);day.count++;}
 });
 const max=Math.max(0,...days.map(d=>d.sales));
 const total=days.reduce((sum,d)=>sum+d.sales,0);
 const totalEl=$("dashboard7DayTotal");if(totalEl)totalEl.textContent=money(total);
 el.innerHTML='<div class="dashboard-chart-bars">'+days.map(d=>{
  const height=max>0?(d.sales/max*100):0;
  return '<div class="dashboard-chart-day"><div class="dashboard-chart-bar-wrap"><i style="height:'+height+'%" title="'+money(d.sales)+' · '+d.count+' order(s)"></i></div><strong>'+money(d.sales)+'</strong><small>'+d.label+'</small></div>';
 }).join("")+'</div>'+(total===0?'<div class="empty-state compact" style="padding-top:8px">No delivered sales recorded in the last 7 days.</div>':'');
}
function renderDashboardAlerts(rows,delivered,completeCost){
 const el=$("dashboardAlerts");if(!el)return;const alerts=[],pending=rows.filter(o=>["pending","confirmed","processing"].includes(dashboardStatus(o))).length,missing=delivered.length-completeCost.length;
 if(pending)alerts.push({type:"warning",title:pending+" order(s) need attention",desc:"Review pending, confirmed or processing orders.",link:"orders",label:"Review orders"});
 if(missing)alerts.push({type:"info",title:missing+" delivered order(s) missing cost data",desc:"Profit excludes orders without complete saved cost snapshots.",link:"statement",label:"Open statement"});
 const low=products.filter(p=>{const values=[p.stock,...(Array.isArray(p.variants)?p.variants.flatMap(g=>(g.options||[]).map(o=>o.stock)):[])].filter(v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v)));return values.length&&Math.min(...values)<=5;});
 if(low.length)alerts.push({type:"warning",title:low.length+" product(s) have low stock",desc:"At least one recorded stock balance is 5 or below.",link:"products",label:"Check products"});
 if(!alerts.length)alerts.push({type:"success",title:"No urgent alerts",desc:"There are no pending tasks or recorded low-stock warnings."});
 el.innerHTML=alerts.map(a=>'<div class="dashboard-alert '+a.type+'"><span class="dashboard-alert-dot"></span><div><strong>'+esc(a.title)+'</strong><small>'+esc(a.desc)+'</small>'+(a.link?'<button type="button" data-goto="'+a.link+'">'+a.label+' →</button>':'')+'</div></div>').join("");
 el.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.goto)));
}
document.querySelectorAll("[data-dash-range]").forEach(b=>b.addEventListener("click",()=>dashboardSetRange(b.dataset.dashRange)));
$("applyDashboardRange")?.addEventListener("click",()=>{const from=$("dashboardFrom").value,to=$("dashboardTo").value;if(from&&to&&from>to){toast("From date cannot be after To date.");return;}dashboardRange={from,to,label:"Custom range"};document.querySelectorAll("[data-dash-range]").forEach(b=>b.classList.remove("active"));updateDashboard();});
$("clearDashboardRange")?.addEventListener("click",()=>dashboardSetRange("all"));
$("refreshDashboard")?.addEventListener("click",async()=>{const b=$("refreshDashboard");b.disabled=true;b.textContent="Refreshing…";try{await loadWorkspace();toast("Dashboard data refreshed.");}finally{b.disabled=false;b.textContent="↻ Refresh data";}});

async function loadCategories(){
 try{const snap=await getDocs(collection(db,"categories"));categories=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.name||"").localeCompare(b.name||""));renderCategoryList();renderProductCategoryOptions($("productCategory")?.value||"");}
 catch(error){console.error("Categories:",error);toast("Could not load categories. Check Firestore Rules.");}
}
function renderProductCategoryOptions(selected=""){
 const select=$("productCategory");if(!select)return;
 select.innerHTML='<option value="">No category</option>'+categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name||"Unnamed category")+'</option>').join("");
 select.value=categories.some(c=>c.id===selected)?selected:"";
}
function renderCategoryList(){
 const list=$("categoryList");if(!list)return;
 $("categoryCount").textContent=categories.length+" categor"+(categories.length===1?"y":"ies");
 list.innerHTML=categories.length?categories.map(c=>'<div class="category-row"><div class="category-row-icon">▦</div><div class="category-row-name"><strong>'+esc(c.name||"Unnamed category")+'</strong><small>'+products.filter(p=>p.categoryId===c.id).length+' product(s)</small></div><button type="button" class="row-actions" data-edit-category="'+esc(c.id)+'">Edit</button><button type="button" class="row-actions category-delete" data-delete-category="'+esc(c.id)+'">Delete</button></div>').join(""):'<div class="empty-state compact">No categories created yet.</div>';
 list.querySelectorAll("[data-edit-category]").forEach(b=>b.addEventListener("click",()=>{const c=categories.find(x=>x.id===b.dataset.editCategory);if(!c)return;$("editCategoryId").value=c.id;$("categoryName").value=c.name||"";$("categoryModalTitle").textContent="Edit category";$("saveCategoryBtn").textContent="Save changes";$("cancelCategoryEdit").hidden=false;$("categoryFormError").textContent="";$("categoryName").focus();}));
 list.querySelectorAll("[data-delete-category]").forEach(b=>b.addEventListener("click",()=>deleteCategory(b.dataset.deleteCategory)));
}
function resetCategoryForm(){
 $("categoryForm").reset();$("editCategoryId").value="";$("categoryModalTitle").textContent="Manage categories";$("saveCategoryBtn").textContent="Add category";$("cancelCategoryEdit").hidden=true;$("categoryFormError").textContent="";
}
$("manageCategoriesBtn")?.addEventListener("click",()=>{$("categoryModal").hidden=false;resetCategoryForm();renderCategoryList();});
$("closeCategoryModal")?.addEventListener("click",()=>$("categoryModal").hidden=true);
$("categoryModal")?.addEventListener("click",e=>{if(e.target===$("categoryModal"))$("categoryModal").hidden=true;});
$("cancelCategoryEdit")?.addEventListener("click",resetCategoryForm);
$("categoryForm")?.addEventListener("submit",async e=>{
 e.preventDefault();const name=$("categoryName").value.trim(),id=$("editCategoryId").value;
 if(!name){$("categoryFormError").textContent="Enter a category name.";return;}
 if(categories.some(c=>(c.name||"").trim().toLowerCase()===name.toLowerCase()&&c.id!==id)){$("categoryFormError").textContent="This category already exists.";return;}
 const btn=$("saveCategoryBtn");btn.disabled=true;btn.textContent="Saving…";
 try{
  if(id){
   await updateDoc(doc(db,"categories",id),{name,updatedAt:serverTimestamp()});
   const category=categories.find(c=>c.id===id);if(category)category.name=name;
   const linked=products.filter(p=>p.categoryId===id);
   await Promise.all(linked.map(p=>updateDoc(doc(db,"products",p.id),{categoryName:name,updatedAt:serverTimestamp()})));
   linked.forEach(p=>p.categoryName=name);
   toast("Category updated.");
  }else{
   const ref=await addDoc(collection(db,"categories"),{name,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   categories.push({id:ref.id,name});toast("Category added.");
  }
  categories.sort((a,b)=>(a.name||"").localeCompare(b.name||""));resetCategoryForm();renderCategoryList();renderProductCategoryOptions($("productCategory").value);renderProducts();
 }catch(error){console.error("Save category:",error);$("categoryFormError").textContent=error.message||"Could not save category. Check Firestore Rules.";}
 finally{btn.disabled=false;btn.textContent=$("editCategoryId").value?"Save changes":"Add category";}
});
async function deleteCategory(id){
 const category=categories.find(c=>c.id===id);if(!category)return;
 const linked=products.filter(p=>p.categoryId===id);
 if(linked.length){toast("Move or remove this category from its "+linked.length+" linked product(s) first.");return;}
 if(!confirm('Delete category "'+category.name+'"?'))return;
 try{await deleteDoc(doc(db,"categories",id));categories=categories.filter(c=>c.id!==id);renderCategoryList();renderProductCategoryOptions($("productCategory").value);toast("Category deleted.");}
 catch(error){console.error("Delete category:",error);toast("Could not delete category. Check Firestore Rules.");}
}

function renderProducts(){
  const term=($("productSearch").value||"").trim().toLowerCase();
  const list=products.filter(p=>(p.name||"").toLowerCase().includes(term)||(p.sku||"").toLowerCase().includes(term)||(p.categoryName||"").toLowerCase().includes(term));
  $("productsTable").innerHTML=list.length?list.map(p=>{
    const variants=Array.isArray(p.variants)?p.variants.map(g=>g&&typeof g==="object"?(g.name+": "+(g.options||[]).map(o=>o.value||"").join(", ")):"").filter(Boolean).join(" · "):(p.variants||"");
    const image=p.imageUrl||p.image||"";
    const isActive=p.active!==false;
    const imageHTML=image?'<img class="product-thumb" src="'+esc(image)+'" alt="" onerror="this.style.display=\'none\'">':'<div class="product-thumb product-placeholder">◫</div>';
    return '<tr><td><div class="product-cell">'+imageHTML+'<div><strong>'+esc(p.name||"Untitled product")+'</strong><small>Added '+dateText(p.createdAt)+'</small></div></div></td><td>'+esc(p.sku||"—")+'</td><td>'+esc(p.categoryName||"—")+'</td><td><strong>'+money(p.minimumOrderAmount??p.minimumAmount??0)+'</strong></td><td><div class="variant-text" title="'+esc(variants)+'">'+esc(variants||"No variants")+'</div></td><td><span class="status-pill '+(isActive?"confirmed":"cancelled")+'">'+(isActive?"Active":"Inactive")+'</span></td><td><button class="row-actions" data-toggle-product="'+esc(p.id)+'">'+(isActive?"Disable":"Enable")+'</button> <button class="row-actions" data-edit="'+esc(p.id)+'">Edit</button> <button class="row-actions" data-delete="'+esc(p.id)+'">Delete</button></td></tr>';
  }).join(""):'<tr><td colspan="7" class="table-empty">No matching products found.</td></tr>';
  $("productsTable").querySelectorAll("[data-toggle-product]").forEach(b=>b.addEventListener("click",()=>toggleProduct(b.dataset.toggleProduct)));
  $("productsTable").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProduct(b.dataset.edit)));
  $("productsTable").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>removeProduct(b.dataset.delete)));
}
$("productSearch")?.addEventListener("input",renderProducts);
$("addProductBtn")?.addEventListener("click",()=>openProductPage());
function renderGalleryPreview(){
  const wrap=$("productGalleryPreview");if(!wrap)return;
  wrap.innerHTML=existingGalleryImages.length?existingGalleryImages.map((url,index)=>'<div class="gallery-preview-item"><img src="'+esc(url)+'" alt="Product image '+(index+1)+'"><button type="button" class="gallery-remove" data-gallery-remove="'+index+'" aria-label="Remove image">×</button><span>'+(index===0?'Primary':'Image '+(index+1))+'</span></div>').join(''):'<div class="empty-state compact">Your product photos will appear here.</div>';
  wrap.querySelectorAll("[data-gallery-remove]").forEach(btn=>btn.addEventListener("click",()=>{existingGalleryImages.splice(Number(btn.dataset.galleryRemove),1);renderGalleryPreview();renderVariantGroups();}));
}
function openProductPage(p){
  if(currentAdminFile()!=="/add-product/"){navigateAdminPage("/add-product/"+(p?.id?"?edit="+encodeURIComponent(p.id):""));return;}
  $("productForm").reset();$("editProductId").value=p?.id||"";
  existingGalleryImages=Array.isArray(p?.imageUrls)?[...p.imageUrls]:(p?.imageUrl||p?.image?[p.imageUrl||p.image]:[]);
  const savedGroups=Array.isArray(p?.variants)&&p.variants.some(v=>v&&typeof v==="object")?p.variants.map(g=>({name:g.name||"",mode:g.mode||"",dependencies:{...(g.dependencies||{})},options:(Array.isArray(g.options)?g.options:[]).map(o=>({value:o.value||"",sku:o.sku||"",price:o.price??"",costPrice:o.costPrice??p?.costPrice??"",stock:o.stock??"",imageUrl:o.imageUrl||o.image||""}))})):((Array.isArray(p?.variants)?p.variants:(p?.variants||"").split(",")).map(v=>String(v).trim()).filter(Boolean).length?[{name:"Variant",options:(Array.isArray(p?.variants)?p.variants:(p?.variants||"").split(",")).map(v=>String(v).trim()).filter(Boolean).map(value=>({value,sku:"",price:"",stock:"",imageUrl:""}))}]:[]);
  savedGroups.flatMap(group=>group.options).forEach(option=>{if(option.imageUrl&&!existingGalleryImages.includes(option.imageUrl))existingGalleryImages.push(option.imageUrl);});
  variantGroups=savedGroups.map(group=>({name:group.name,mode:group.mode||"",dependencies:{...(group.dependencies||{})},options:group.options.map(option=>({...option,imageChoice:option.imageUrl&&existingGalleryImages.includes(option.imageUrl)?"saved:"+existingGalleryImages.indexOf(option.imageUrl):""}))}));
  variantCombinationCosts={};
  variantCostGroupExcludedIndexes=Array.isArray(p?.variantCostGroupNames)?savedGroups.map((g,i)=>p.variantCostGroupNames.includes(g.name)?-1:i).filter(i=>i>=0):[];savedGroups.forEach((g,i)=>{if(!g.mode)g.mode=variantCostGroupExcludedIndexes.includes(i)?"independent":"cost";if(variantGroups[i]&&!variantGroups[i].mode)variantGroups[i].mode=g.mode;});
  variantDerivedAttributeName=String(p?.variantDerivedAttributeName||"");
  variantDerivedValues=p?.variantDerivedValues&&typeof p.variantDerivedValues==="object"?{...p.variantDerivedValues}:{};
  if(Array.isArray(p?.variantCombinations))p.variantCombinations.forEach(combo=>{
    const selections=Array.isArray(combo.selections)?combo.selections:[];
    const key=variantCombinationKey(selections);
    if(selections.length){variantCombinationCosts[key]=combo.costPrice??"";if(combo.derivedValue!==undefined&&combo.derivedValue!==null)variantDerivedValues[key]=String(combo.derivedValue);}
  });
  else if(savedGroups.length===1){
    savedGroups[0].options.forEach(option=>{
      const key=variantCombinationKey([{groupName:savedGroups[0].name,optionValue:option.value}]);
      if(option.costPrice!==undefined&&option.costPrice!==null&&option.costPrice!=="")variantCombinationCosts[key]=option.costPrice;
    });
  }
  $("productPageTitle").textContent=p?"Edit product":"Add product";$("productModalTitle").textContent=p?"Edit product":"Add product";
  $("productName").value=p?.name||"";$("productSku").value=p?.sku||"";renderProductCategoryOptions(p?.categoryId||"");$("productMinAmount").value=p?.minimumOrderAmount??p?.minimumAmount??"";$("productCostPrice").value=p?.costPrice??"";updateProductCostMode();
  $("productFormError").textContent="";$("galleryUploadStatus").textContent="Unlimited images · Add multiple angles";
  renderGalleryPreview();renderVariantGroups();showPage("productForm");
}
document.addEventListener("click",event=>{
  if(event.target.closest("[data-back-products]"))showPage("products");
  if(event.target.closest("[data-back-orders]"))showPage("orders");
});
$("productGallery")?.addEventListener("change",async event=>{
  const files=[...event.target.files||[]];event.target.value="";
  const valid=files.filter(file=>file.type.startsWith("image/")&&file.size<=10*1024*1024);
  if(valid.length!==files.length)$("productFormError").textContent="Only JPG, PNG or WEBP images up to 10 MB are allowed.";
  let uploaded=0,failed=0;
  for(let i=0;i<valid.length;i++){
    const file=valid[i],preview=URL.createObjectURL(file);existingGalleryImages.push(preview);renderGalleryPreview();renderVariantGroups();
    $("galleryUploadStatus").textContent="Uploading "+(i+1)+" of "+valid.length+"…";
    try{
      const url=await uploadCloudinaryFile(file,"hsb-management/products",percent=>$("galleryUploadStatus").textContent="Uploading "+(i+1)+" of "+valid.length+" · "+percent+"%");
      const index=existingGalleryImages.indexOf(preview);if(index!==-1)existingGalleryImages[index]=url;
      uploaded++;URL.revokeObjectURL(preview);renderGalleryPreview();renderVariantGroups();
    }catch(error){
      console.error("Product image upload failed:",error);const index=existingGalleryImages.indexOf(preview);if(index!==-1)existingGalleryImages.splice(index,1);
      failed++;URL.revokeObjectURL(preview);renderGalleryPreview();renderVariantGroups();$("productFormError").textContent="Image upload failed: "+error.message;
    }
  }
  $("galleryUploadStatus").textContent=uploaded+" image(s) uploaded"+(failed?", "+failed+" failed":"")+". × চাপলে ছবি মুছে যাবে।";
});

function variantCombinationKey(selections){return JSON.stringify((selections||[]).map(x=>String(x.optionValue||"")));}
function activeVariantGroupEntries(){return variantGroups.map((group,index)=>({group,index})).filter(entry=>entry.group&&Array.isArray(entry.group.options)&&entry.group.options.length);}
function activeVariantGroups(){return activeVariantGroupEntries().map(entry=>entry.group);}
function groupMode(index){return variantGroups[index]?.mode||(variantCostGroupExcludedIndexes.includes(index)?"independent":"cost");}
function selectedCostGroups(){return activeVariantGroupEntries().filter(entry=>groupMode(entry.index)==="cost").map(entry=>entry.group);}
function dependentGroups(){return activeVariantGroupEntries().filter(entry=>groupMode(entry.index)==="dependent");}
function buildVariantCombinations(sourceGroups=selectedCostGroups()){
 if(!sourceGroups.length)return [];
 const result=[];
 function walk(index,selections){
  if(index>=sourceGroups.length){result.push({selections:selections.map(x=>({...x}))});return;}
  const group=sourceGroups[index];
  group.options.forEach(option=>walk(index+1,[...selections,{groupName:group.name.trim(),optionValue:option.value.trim()}]));
 }
 walk(0,[]);
 return result;
}
function renderVariantCombinations(){
 const section=$("variantCombinationSection"),host=$("variantCombinationRows"),settings=$("variantCombinationSettings"),derivedHost=$("variantDerivedRows");if(!section||!host||!settings||!derivedHost)return;
 const entries=activeVariantGroupEntries(),groups=entries.map(entry=>entry.group);
 if(!groups.length){section.hidden=true;host.innerHTML="";settings.innerHTML="";derivedHost.innerHTML="";return;}
 section.hidden=false;
 settings.innerHTML='<div class="variant-combination-heading"><strong>প্রতিটি Variant Group-এর কাজ নির্ধারণ করুন</strong><small>Cost Variant = Cost Price বদলায় · Independent = আলাদা পছন্দ · Dependent = অন্য Variant অনুযায়ী auto-select হবে।</small></div>'+entries.map(({group,index},i)=>'<div class="variant-cost-group-list"><label style="min-width:120px">'+esc(group.name||("Variant "+(i+1)))+'</label><select data-vg-mode="'+index+'" style="min-height:40px;padding:7px 10px;border:1px solid #dfe4ed;border-radius:8px;background:#fff"><option value="cost" '+(groupMode(index)==="cost"?"selected":"")+'>Cost Variant</option><option value="independent" '+(groupMode(index)==="independent"?"selected":"")+'>Independent Variant</option><option value="dependent" '+(groupMode(index)==="dependent"?"selected":"")+'>Dependent Variant (Auto)</option></select></div>').join("");
 const costGroups=selectedCostGroups(),combinations=buildVariantCombinations(costGroups);
 host.innerHTML=costGroups.length?(combinations.length?'<div class="variant-combination-heading"><strong>Cost Price by combination</strong><small>শুধু Cost Variant-গুলোর combination অনুযায়ী Cost Price লিখুন।</small></div><div class="variant-combination-table-wrap"><table class="variant-combination-table"><thead><tr>'+costGroups.map(g=>'<th>'+esc(g.name||"Variant")+'</th>').join("")+'<th>Cost Price (৳) *</th></tr></thead><tbody>'+combinations.map(combo=>{const key=variantCombinationKey(combo.selections),value=variantCombinationCosts[key]??"";return '<tr>'+combo.selections.map(x=>'<td>'+esc(x.optionValue)+'</td>').join("")+'<td><input type="number" min="0" step="0.01" inputmode="decimal" data-combination-cost="'+esc(key)+'" value="'+esc(value)+'" placeholder="Cost Price"></td></tr>';}).join("")+'</tbody></table></div>':'<p class="variant-combination-hint">Cost Variant-এ option যোগ করুন।</p>'):'<p class="variant-combination-hint">কমপক্ষে একটি Cost Variant নির্বাচন করুন।</p>';
 const dependents=dependentGroups();
 derivedHost.innerHTML=dependents.map(({group,index})=>'<div class="variant-combination-heading" style="margin-top:16px"><strong>'+esc(group.name)+' — Auto selection mapping</strong><small>Cost Variant combination অনুযায়ী এই group-এর কোন option auto-select হবে তা নির্ধারণ করুন।</small></div><div class="variant-combination-table-wrap"><table class="variant-combination-table"><thead><tr>'+costGroups.map(g=>'<th>'+esc(g.name)+'</th>').join("")+'<th>'+esc(group.name)+' option *</th></tr></thead><tbody>'+combinations.map(combo=>{const key=variantCombinationKey(combo.selections),value=group.dependencies?.[key]||"";return '<tr>'+combo.selections.map(x=>'<td>'+esc(x.optionValue)+'</td>').join("")+'<td><select data-dependent-group="'+index+'" data-dependent-key="'+esc(key)+'"><option value="">Choose '+esc(group.name)+'…</option>'+group.options.map(o=>'<option value="'+esc(o.value)+'" '+(value===o.value?"selected":"")+'>'+esc(o.value)+'</option>').join("")+'</select></td></tr>';}).join("")+'</tbody></table></div>').join("");
}
function updateProductCostMode(){const field=$("productCostPrice")?.closest(".field");const hasVariants=variantGroups.some(g=>g.options.length);if(field){field.hidden=hasVariants;const input=$("productCostPrice");if(input)input.required=!hasVariants;}}
function renderVariantGroups(){
  const wrap=$("variantGroups");if(!wrap)return;updateProductCostMode();
  const gallery=existingGalleryImages;
  wrap.innerHTML=variantGroups.map((group,gi)=>'<section class="variant-group-card"><div class="variant-group-top"><div class="variant-group-title"><label>Variant group '+(gi+1)+'</label><input data-vg-field="name" data-gi="'+gi+'" value="'+esc(group.name)+'" placeholder="e.g. Color, Size, Fabric"></div><button type="button" class="variant-remove-btn" data-remove-group="'+gi+'">Remove group</button></div><div class="variant-options">'+group.options.map((option,oi)=>'<div class="variant-option-card"><div class="variant-option-top"><strong>Option '+(oi+1)+'</strong><button type="button" class="variant-remove-btn" data-remove-option="'+gi+':'+oi+'">Remove</button></div><div class="variant-option-fields"><div><label>Option name *</label><input data-vo-field="value" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.value)+'" placeholder="e.g. Black / XL"></div><div><label>Option SKU</label><input data-vo-field="sku" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.sku)+'" placeholder="Optional SKU"></div><div><label>Selling price (৳)</label><input type="number" min="0" step="0.01" data-vo-field="price" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.price)+'" placeholder="Optional"></div><div><label>Stock</label><input type="number" min="0" step="1" data-vo-field="stock" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.stock)+'" placeholder="Optional"></div></div><div class="variant-image-row"><div class="variant-image-preview">'+(option.imageUrl?'<img src="'+esc(option.imageUrl)+'" alt="Variant image">':'<span>No image</span>')+'</div><div class="variant-image-controls"><label>Select image from Product Gallery</label><select data-vo-field="imageChoice" data-gi="'+gi+'" data-oi="'+oi+'"><option value="">No specific image</option>'+gallery.map((url,index)=>'<option value="saved:'+index+'" '+(option.imageChoice==='saved:'+index?'selected':'')+'>Photo '+(index+1)+(index===0?' · Main':'')+'</option>').join('')+'</select><small class="field-hint">Product Gallery-তে আপলোড করা ছবিগুলো থেকেই নির্বাচন করুন।</small></div></div></div>').join('')+'</div><button type="button" class="btn btn-outline btn-small" data-add-option="'+gi+'">＋ Add option</button></section>').join('');
  renderVariantCombinations();
}
$("addVariantGroupBtn")?.addEventListener("click",()=>{const index=variantGroups.length;variantGroups.push({name:"",mode:"cost",dependencies:{},options:[]});renderVariantGroups();});
$("variantGroups")?.addEventListener("click",event=>{
  const group=event.target.closest("[data-remove-group]"); if(group){const removed=Number(group.dataset.removeGroup);variantGroups.splice(removed,1);variantCostGroupExcludedIndexes=variantCostGroupExcludedIndexes.filter(i=>i!==removed).map(i=>i>removed?i-1:i);renderVariantGroups();return;}
  const add=event.target.closest("[data-add-option]"); if(add){variantGroups[Number(add.dataset.addOption)].options.push({value:"",sku:"",price:"",stock:"",imageUrl:"",imageFile:null,imageChoice:""});renderVariantGroups();return;}
  const remove=event.target.closest("[data-remove-option]"); if(remove){const [gi,oi]=remove.dataset.removeOption.split(":").map(Number);variantGroups[gi].options.splice(oi,1);renderVariantGroups();}
});
$("variantGroups")?.addEventListener("input",event=>{
  const el=event.target,gi=Number(el.dataset.gi),oi=Number(el.dataset.oi);
  if(el.dataset.vgField&&variantGroups[gi]){variantGroups[gi][el.dataset.vgField]=el.value;if(el.dataset.vgField==="name"&&el.value.trim().toLowerCase()==="color"&&variantGroups[gi].mode==="cost")variantGroups[gi].mode="independent";renderVariantCombinations();}
  if(el.dataset.voField&&variantGroups[gi]?.options[oi]){variantGroups[gi].options[oi][el.dataset.voField]=el.value;if(el.dataset.voField==="value")renderVariantCombinations();}
});
$("variantCombinationSettings")?.addEventListener("change",event=>{const input=event.target.closest("[data-vg-mode]");if(!input)return;const index=Number(input.dataset.vgMode);if(variantGroups[index])variantGroups[index].mode=input.value;renderVariantCombinations();});
$("variantCombinationSettings")?.addEventListener("input",event=>{if(event.target.id==="variantDerivedAttributeName")variantDerivedAttributeName=event.target.value;});
$("variantCombinationSettings")?.addEventListener("change",event=>{if(event.target.id==="variantDerivedAttributeName")renderVariantCombinations();});
$("variantCombinationRows")?.addEventListener("input",event=>{
 const input=event.target.closest("[data-combination-cost]");if(input)variantCombinationCosts[input.dataset.combinationCost]=input.value;
});
$("variantDerivedRows")?.addEventListener("change",event=>{const input=event.target.closest("[data-dependent-group]");if(!input)return;const index=Number(input.dataset.dependentGroup),group=variantGroups[index];if(group){group.dependencies=group.dependencies||{};group.dependencies[input.dataset.dependentKey]=input.value;}});
$("variantGroups")?.addEventListener("change",event=>{
  const el=event.target;if(el.dataset.voField!=="imageChoice")return;
  const gi=Number(el.dataset.gi),oi=Number(el.dataset.oi),option=variantGroups[gi]?.options[oi];if(!option)return;
  option.imageChoice=el.value;option.imageUrl=el.value.startsWith("saved:")?existingGalleryImages[Number(el.value.slice(6))]||"":"";
  renderVariantGroups();
});
async function loadInvoiceBranding(){
 try{const snap=await getDoc(doc(db,"settings","invoiceBranding"));if(snap.exists()){const data=snap.data();invoiceBranding={companyName:String(data.companyName||"HomeStyle BD"),logoUrl:String(data.logoUrl||""),thankYouMessage:String(data.thankYouMessage||"Thank you for shopping with HomeStyle BD."),phone:String(data.phone||""),email:String(data.email||""),address:String(data.address||"")};}else invoiceBranding={companyName:"HomeStyle BD",logoUrl:"",thankYouMessage:"Thank you for shopping with HomeStyle BD.",phone:"",email:"",address:""};}
 catch(error){console.error("Invoice branding could not be loaded:",error);invoiceBranding={companyName:"HomeStyle BD",logoUrl:"",thankYouMessage:"Thank you for shopping with HomeStyle BD.",phone:"",email:"",address:""};}
}
function renderInvoiceLogoPreview(){const preview=$("invoiceLogoPreview");if(!preview)return;preview.innerHTML=invoiceBranding.logoUrl?'<img src="'+esc(invoiceBranding.logoUrl)+'" alt="Invoice logo preview">':'<span>HS</span>';}
async function initInvoiceSettings(){const name=$("invoiceCompanyName");if(!name)return;await loadInvoiceBranding();name.value=invoiceBranding.companyName||"HomeStyle BD";$("invoiceThankYouMessage").value=invoiceBranding.thankYouMessage||"Thank you for shopping with HomeStyle BD."; $("invoicePhone").value=invoiceBranding.phone||""; $("invoiceEmail").value=invoiceBranding.email||""; $("invoiceAddress").value=invoiceBranding.address||"";renderInvoiceLogoPreview();}
async function saveInvoiceBranding(event){
 event.preventDefault();const button=$("saveInvoiceBranding"),error=$("invoiceBrandingError"),name=$("invoiceCompanyName"),fileInput=$("invoiceLogoFile"),thankYou=$("invoiceThankYouMessage"),phoneInput=$("invoicePhone"),emailInput=$("invoiceEmail"),addressInput=$("invoiceAddress");if(!button||!name)return;error.textContent="";
 const companyName=name.value.trim(),thankYouMessage=(thankYou?.value||"").trim(),phone=(phoneInput?.value||"").trim(),email=(emailInput?.value||"").trim(),address=(addressInput?.value||"").trim();if(!companyName){error.textContent="Company name is required.";name.focus();return;}if(!thankYouMessage){error.textContent="Thank-you message is required.";thankYou?.focus();return;}button.disabled=true;button.textContent="Saving…";
 try{let logoUrl=invoiceBranding.logoUrl||"";const file=fileInput?.files?.[0];if(file){if(file.type!=="image/png"){throw new Error("Company logo must be a PNG file.");}button.textContent="Uploading PNG logo…";logoUrl=await uploadCloudinaryFile(file,"hsb-management/invoice-branding");}
 if($("removeInvoiceLogo")?.checked)logoUrl="";
 await setDoc(doc(db,"settings","invoiceBranding"),{companyName,logoUrl,thankYouMessage,phone,email,address,updatedAt:serverTimestamp(),updatedBy:auth.currentUser?.uid||""},{merge:true});
 invoiceBranding={companyName,logoUrl,thankYouMessage,phone,email,address};if(fileInput)fileInput.value="";if($("removeInvoiceLogo"))$("removeInvoiceLogo").checked=false;renderInvoiceLogoPreview();toast("Invoice company details saved.");
 }catch(err){console.error("Invoice branding save failed:",err);error.textContent=err.message||"Could not save invoice settings. Check Firestore Rules and Cloudinary settings.";}finally{button.disabled=false;button.textContent="Save invoice settings";}
}
$("invoiceBrandingForm")?.addEventListener("submit",saveInvoiceBranding);
async function uploadCloudinaryFile(file,folder,onProgress){
  if(!file||!file.type.startsWith("image/"))throw new Error("Please select a valid image file.");
  if(file.size>10*1024*1024)throw new Error("Image size must be 10 MB or less.");
  if(!CLOUDINARY_CLOUD_NAME||!CLOUDINARY_UPLOAD_PRESET)throw new Error("HSB Cloudinary is not configured.");
  const form=new FormData();form.append("file",file);form.append("upload_preset",CLOUDINARY_UPLOAD_PRESET);form.append("folder",folder);
  return await new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open("POST","https://api.cloudinary.com/v1_1/"+encodeURIComponent(CLOUDINARY_CLOUD_NAME)+"/image/upload");xhr.timeout=120000;
    xhr.upload.onprogress=event=>{if(event.lengthComputable&&onProgress)onProgress(Math.round(event.loaded/event.total*100));};
    xhr.onload=()=>{let result={};try{result=JSON.parse(xhr.responseText);}catch{}if(xhr.status>=200&&xhr.status<300&&result.secure_url){resolve(result.secure_url);return;}reject(new Error(result.error?.message||"Cloudinary upload failed (HTTP "+xhr.status+")."));};
    xhr.onerror=()=>reject(new Error("Network/CORS error while uploading to Cloudinary."));xhr.ontimeout=()=>reject(new Error("Image upload timed out. Please try again."));xhr.send(form);
  });
}
function prepareVariantData(){
  const names=new Set();
  return variantGroups.map(group=>{
    const name=group.name.trim();if(group.options.length&&!name)throw new Error("Enter a name for every Variant Group.");
    if(name&&names.has(name.toLowerCase()))throw new Error("Variant Group names must be unique.");if(name)names.add(name.toLowerCase());
    const values=new Set();
    return {name:name||"Variant",mode:group.mode||"cost",dependencies:{...(group.dependencies||{})},options:group.options.map(option=>{
      const value=option.value.trim();if(!value)throw new Error("Every variant option must have a name.");
      if(values.has(value.toLowerCase()))throw new Error("Duplicate option '"+value+"' in "+name+".");values.add(value.toLowerCase());
      return {value,sku:option.sku.trim(),price:option.price===""?null:Number(option.price),stock:option.stock===""?null:Number(option.stock),imageUrl:option.imageUrl||""};
    })};
  }).filter(group=>group.options.length);
}
function prepareVariantCombinations(){
 const costGroups=selectedCostGroups();if(!costGroups.length)throw new Error("Select at least one Cost Variant Group.");
 const combinations=buildVariantCombinations(costGroups);
 return combinations.map(combo=>{
  const key=variantCombinationKey(combo.selections),raw=variantCombinationCosts[key],costPrice=raw===""||raw===undefined||raw===null?NaN:Number(raw);
  if(!Number.isFinite(costPrice)||costPrice<0)throw new Error("Enter a valid Cost Price for every Cost Variant combination.");
  const dependentValues={};
  dependentGroups().forEach(({group})=>{const value=String(group.dependencies?.[key]||"").trim();if(!value)throw new Error("Map "+group.name+" for every Cost Variant combination.");if(!group.options.some(o=>o.value===value))throw new Error("Invalid "+group.name+" mapping.");dependentValues[group.name]=value;});
  return {key,selections:combo.selections,costPrice,dependentValues};
 });
}
async function toggleProduct(id){const p=products.find(x=>x.id===id);if(!p)return;try{await updateDoc(doc(db,"products",id),{active:p.active===false,updatedAt:serverTimestamp()});p.active=p.active===false?true:false;renderProducts();toast(p.active?"Product enabled.":"Product disabled.");}catch(error){console.error(error);toast("Could not update product status.");}}
function editProduct(id){const p=products.find(x=>x.id===id);if(p)openProductPage(p);}
async function removeProduct(id){
  const p=products.find(x=>x.id===id); if(!p||!confirm('Delete "'+p.name+'" from the catalogue?'))return;
  try{await deleteDoc(doc(db,"products",id));products=products.filter(x=>x.id!==id);renderProducts();updateDashboard();toast("Product deleted.");}
  catch(error){console.error(error);toast("Could not delete product.");}
}
$("productForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const id=$("editProductId").value;
  
  const existing=products.find(p=>p.id===id);
  const selectedCategory=categories.find(c=>c.id===$("productCategory").value);
   const hasVariants=variantGroups.some(g=>g.options.length);const baseCost=Number($("productCostPrice").value);const payload={name:$("productName").value.trim(),sku:$("productSku").value.trim(),categoryId:selectedCategory?.id||"",categoryName:selectedCategory?.name||"",minimumOrderAmount:Number($("productMinAmount").value),costPrice:hasVariants?null:baseCost,active:existing?existing.active!==false:true,updatedAt:serverTimestamp()};
   if(!payload.name||!Number.isFinite(payload.minimumOrderAmount)||payload.minimumOrderAmount<0||(!hasVariants&&($("productCostPrice").value.trim()===""||!Number.isFinite(baseCost)||baseCost<0))){$("productFormError").textContent="Enter a valid product name, minimum order amount and cost price.";return;}
  const btn=$("saveProductBtn");btn.disabled=true;btn.textContent="Saving…";
  try{
    payload.imageUrls=[...existingGalleryImages];
    payload.imageUrl=payload.imageUrls[0]||"";
    payload.variants=prepareVariantData();
    payload.variantCostGroupNames=hasVariants?selectedCostGroups().map(g=>g.name.trim()):[];
    payload.variantDerivedAttributeName="";
    payload.variantDerivedValues={};
    payload.variantCombinations=hasVariants?prepareVariantCombinations():[];
    if(id){await updateDoc(doc(db,"products",id),payload);toast("Product updated successfully.");}
    else{payload.createdAt=serverTimestamp();await addDoc(collection(db,"products"),payload);toast("Product added successfully.");}
    btn.disabled=false;btn.textContent="Save product";showPage("products");await loadProducts();
  }catch(error){console.error(error);$("productFormError").textContent=error.message||"Could not save product. Check your connection and Firestore Rules.";}
  finally{btn.disabled=false;btn.textContent="Save product";}
});

function normalizeOrderStatus(value){return String(value||"pending").trim().toLowerCase().replace(/[\s-]+/g,"_");}
function orderCreatedDate(order){
 const value=order.createdAt;
 if(!value)return null;
 const date=value.toDate?value.toDate():new Date(value);
 return Number.isNaN(date.getTime())?null:date;
}
function orderStaffId(order){return order.staffUid||order.moderatorUid||"";}
function orderStaffLabel(order){
 const uid=orderStaffId(order),member=staffMembers.find(m=>m.id===uid);
 return order.moderatorName||order.staffName||member?.name||order.moderatorEmail||member?.email||"Unknown staff";
}
function orderProductCategories(order){
 const ids=new Set(),names=new Set();
 (Array.isArray(order.items)?order.items:[]).forEach(item=>{
  const product=products.find(p=>p.id===(item.productId||item.id));
  const id=item.categoryId||product?.categoryId||"";
  const name=item.categoryName||product?.categoryName||categories.find(c=>c.id===id)?.name||"";
  if(id)ids.add(id);if(name)names.add(name.toLowerCase());
 });
 return {ids,names};
}
function renderOrderFilterOptions(){
 const staffSelect=$("orderStaffFilter"),categorySelect=$("orderCategoryFilter");
 if(staffSelect){
  const selected=staffSelect.value;
  const people=[...staffMembers].sort((a,b)=>(a.name||a.email||"").localeCompare(b.name||b.email||""));
  staffSelect.innerHTML='<option value="">All staff members</option>'+people.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.name||m.email||"Unnamed staff")+'</option>').join("");
  staffSelect.value=people.some(m=>m.id===selected)?selected:"";
 }
 if(categorySelect){
  const selected=categorySelect.value;
  categorySelect.innerHTML='<option value="">All categories</option>'+categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name||"Unnamed category")+'</option>').join("");
  categorySelect.value=categories.some(c=>c.id===selected)?selected:"";
 }
}
function resetOrderFilters(){
 $("orderSearch").value="";$("orderStaffFilter").value="";$("orderCategoryFilter").value="";
 $("orderDateFrom").value="";$("orderDateTo").value="";activeFilter="all";
 document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all"));
 renderOrders();
}
function getItemsForCurrentOrderCategory(order){
 const categoryId=$("orderCategoryFilter")?.value||"";
 const items=Array.isArray(order.items)?order.items:[];
 if(!categoryId)return items;
 const selectedCategory=categories.find(category=>category.id===categoryId);
 const selectedName=(selectedCategory?.name||"").trim().toLowerCase();
 return items.filter(item=>{
  const product=products.find(p=>p.id===(item.productId||item.id));
  const itemCategoryId=item.categoryId||product?.categoryId||"";
  const itemCategoryName=(item.categoryName||product?.categoryName||categories.find(category=>category.id===itemCategoryId)?.name||"").trim().toLowerCase();
  return itemCategoryId===categoryId|| (!!selectedName&&itemCategoryName===selectedName);
 });
}
function getFilteredOrders(){
 const term=($("orderSearch")?.value||"").trim().toLowerCase();
 const staffId=$("orderStaffFilter")?.value||"",categoryId=$("orderCategoryFilter")?.value||"";
 const from=$("orderDateFrom")?.value||"",to=$("orderDateTo")?.value||"";
 const filtered=orders.filter(o=>{
  const c=o.customer||{},name=o.customerName||c.name||o.name||"",phone=o.customerPhone||c.phone||o.phone||"",number=o.orderNumber||o.id,status=normalizeOrderStatus(o.status);
  const itemSearch=(Array.isArray(o.items)?o.items:[]).flatMap(item=>[item.name,item.productName,item.sku,item.productSku,item.variant,item.selectedVariant]).filter(Boolean).join(" ");
  const match=[o.id, name,phone,number,orderStaffLabel(o),itemSearch].join(" ").toLowerCase().includes(term);
  const staffMatch=!staffId||orderStaffId(o)===staffId;
  const cats=orderProductCategories(o),categoryMatch=!categoryId||cats.ids.has(categoryId)||cats.names.has((categories.find(x=>x.id===categoryId)?.name||"").toLowerCase());
  const date=orderCreatedDate(o),day=date?new Date(date.getFullYear(),date.getMonth(),date.getDate()):null;
  const fromDate=from?new Date(from+"T00:00:00"):null,toDate=to?new Date(to+"T23:59:59.999"):null;
  const dateMatch=(!fromDate||(day&&day>=fromDate))&&(!toDate||(day&&day<=toDate));
  return match&&staffMatch&&categoryMatch&&dateMatch&&(activeFilter==="all"||status===normalizeOrderStatus(activeFilter));
 });
 return filtered;
}
function renderOrders(){
 const staffId=$("orderStaffFilter")?.value||"",categoryId=$("orderCategoryFilter")?.value||"",from=$("orderDateFrom")?.value||"",to=$("orderDateTo")?.value||"";
 const filtered=getFilteredOrders();
 const countEl=$("orderCountText");if(countEl)countEl.textContent="Showing "+filtered.length+" of "+orders.length+" orders";
 const summaryEl=$("orderFilterSummary");if(summaryEl)summaryEl.textContent="Showing "+filtered.length+" of "+orders.length+" orders"+(staffId?" · Staff: "+(staffMembers.find(m=>m.id===staffId)?.name||"Selected"):"")+(categoryId?" · Category: "+(categories.find(c=>c.id===categoryId)?.name||"Selected"):"")+(from?" · From: "+from:"")+(to?" · To: "+to:"");
 const tableEl=$("ordersTable");if(!tableEl)return;
 tableEl.innerHTML=filtered.length?filtered.map(o=>{
  const c=o.customer||{},name=o.customerName||c.name||o.name||"Customer",phone=o.customerPhone||c.phone||o.phone||"—",rawStatus=normalizeOrderStatus(o.status),status=rawStatus.replace(/_/g," "),count=Array.isArray(o.items)?o.items.length:0;
  const booking=o.courierBooking||{};
  const cancelAction=["cancelled","delivered","returned","partial_delivered"].includes(rawStatus)? "":'<button type="button" class="row-actions" data-admin-cancel-order="'+esc(o.id)+'">Cancel</button>';
  const refreshAction=booking.consignmentId?'<button type="button" class="row-actions" data-admin-refresh-status="'+esc(o.id)+'">Refresh status</button>':"";
  const courierAction=booking.consignmentId?'<span class="status-pill confirmed" title="Steadfast consignment '+esc(booking.consignmentId)+'">Sent · '+esc(booking.consignmentId)+'</span>':booking.status==="processing"?'<button type="button" class="row-actions" disabled>Booking…</button>':'<button type="button" class="row-actions" data-admin-book-order="'+esc(o.id)+'">'+(booking.status==="failed"?"Retry Steadfast":"Send to Steadfast")+'</button>';
  return '<tr><td><strong>#'+esc(o.orderNumber||o.id.slice(0,8))+'</strong><small style="display:block;color:#9aa4b2;margin-top:4px">'+dateText(o.createdAt)+'</small></td><td><strong>'+esc(name)+'</strong><small style="display:block;color:#9aa4b2;margin-top:4px">'+esc(phone)+'</small></td><td>'+esc(orderStaffLabel(o))+'</td><td>'+count+' item(s)</td><td><strong>'+money(o.total??o.totalAmount??o.grandTotal??0)+'</strong></td><td><span class="status-pill '+(status==="confirmed"||status==="delivered"?"confirmed":status==="cancelled"?"cancelled":"")+'">'+esc(status)+'</span></td><td><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><button type="button" class="row-actions" data-view-order="'+esc(o.id)+'">View</button><button type="button" class="row-actions" data-download-invoice="'+esc(o.id)+'">Invoice JPG</button>'+courierAction+refreshAction+cancelAction+'</div></td></tr>';
 }).join(""):'<tr><td colspan="7" class="table-empty">No orders match the selected filters.</td></tr>';
 tableEl.querySelectorAll("[data-view-order]").forEach(b=>b.addEventListener("click",()=>openOrder(b.dataset.viewOrder)));

}
$("orderSearch")?.addEventListener("input",renderOrders);
["orderStaffFilter","orderCategoryFilter","orderDateFrom","orderDateTo"].forEach(id=>$(id)?.addEventListener("change",renderOrders));
$("resetOrderFilters")?.addEventListener("click",resetOrderFilters);
document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{
 activeFilter=btn.dataset.filter;document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b===btn));renderOrders();
}));
$("refreshOrders")?.addEventListener("click",loadOrders);
let adminBookingOrderId="";
function openAdminSteadfastBooking(orderId){
 const order=orders.find(item=>item.id===orderId);if(!order)return;
 if(order.courierBooking?.consignmentId){toast("This order is already sent to Steadfast.");return;}
 const accounts=courierAccounts.filter(a=>a.enabled===true&&String(a.provider||"").toLowerCase().includes("steadfast"));
 if(!accounts.length){toast("No enabled Steadfast merchant account found. Add or enable an account first.");return;}
 adminBookingOrderId=orderId;
 $("adminSteadfastOrderLabel").textContent="Order #"+(order.orderNumber||order.id);
 $("adminSteadfastAccount").innerHTML='<option value="">Select merchant account</option>'+accounts.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.accountName||"Steadfast Account")+(a.merchantId?" · "+esc(a.merchantId):"")+'</option>').join("");
 $("adminSteadfastBookingError").textContent="";
 $("adminSteadfastBookingModal").hidden=false;
 $("adminSteadfastBookingModal").style.display="flex";
}
function closeAdminSteadfastBooking(){$("adminSteadfastBookingModal").hidden=true;$("adminSteadfastBookingModal").style.display="none";adminBookingOrderId="";}
let autoCourierSyncBusy=false,lastAutoCourierSyncAt=0;
async function autoSyncSteadfastStatuses(){
 if(autoCourierSyncBusy||!auth.currentUser||document.visibilityState==="hidden")return;
 const now=Date.now();if(now-lastAutoCourierSyncAt<45000)return;
 const pending=orders.filter(o=>o.courierBooking?.consignmentId&&!o.manualCancelled&&String(o.status||"").toLowerCase()!=="cancelled");
 if(!pending.length)return;
 autoCourierSyncBusy=true;lastAutoCourierSyncAt=now;
 let changed=false;
 try{
  const token=await auth.currentUser.getIdToken();
  for(let i=0;i<pending.length;i+=3){
   const batch=pending.slice(i,i+3);
   const results=await Promise.allSettled(batch.map(async order=>{
    const response=await fetch("https://hsb-steadfast-api.homestylebd37.workers.dev/admin/status?orderId="+encodeURIComponent(order.id),{headers:{Authorization:"Bearer "+token,Accept:"application/json"},cache:"no-store"});
    let data={};try{data=await response.json();}catch{}
    if(!response.ok)throw new Error(data.error||"Steadfast status sync failed");
    const previous=String(order.courierBooking?.courierStatus||order.status||"").toLowerCase();
    order.courierBooking=data.booking||order.courierBooking;
    if(!order.manualCancelled)order.status=order.courierBooking?.courierStatus||order.status;
    return previous!==String(order.courierBooking?.courierStatus||order.status||"").toLowerCase();
   }));
   if(results.some(x=>x.status==="fulfilled"&&x.value))changed=true;
  }
  if(changed){renderOrders();updateDashboard();if(currentAdminFile()==="/order-details/"&&activeOrderId)openOrder(activeOrderId);}
 }catch(error){console.warn("Automatic Steadfast status sync:",error);}
 finally{autoCourierSyncBusy=false;}
}
async function adminOrderAction(orderId,action){
 const order=orders.find(x=>x.id===orderId);if(!order)return;
 if(action==="cancel"&&!confirm("Cancel this order? It will show Cancelled in every HSB panel."))return;
 try{const user=auth.currentUser;if(!user)throw new Error("Please sign in again.");const url="https://hsb-steadfast-api.homestylebd37.workers.dev/admin/"+(action==="cancel"?"cancel":"status")+(action==="refresh"?"?orderId="+encodeURIComponent(orderId):"");const response=await fetch(url,{method:action==="cancel"?"POST":"GET",headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json"},body:action==="cancel"?JSON.stringify({orderId}):undefined,cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Order action failed");if(action==="cancel"){order.status="cancelled";order.manualCancelled=true;}else{order.courierBooking=data.booking||order.courierBooking;if(!order.manualCancelled)order.status=order.courierBooking.courierStatus||order.status;}renderOrders();updateDashboard();if(currentAdminFile()==="/order-details/")openOrder(orderId);toast(action==="cancel"?"Order cancelled.":"Steadfast status refreshed.");}catch(error){console.error(error);toast(error.message||"Could not update order.");}
}
$("ordersTable")?.addEventListener("click",event=>{const cancel=event.target.closest("[data-admin-cancel-order]"),refresh=event.target.closest("[data-admin-refresh-status]");if(cancel){adminOrderAction(cancel.dataset.adminCancelOrder,"cancel");return;}if(refresh){adminOrderAction(refresh.dataset.adminRefreshStatus,"refresh");return;}
 const button=event.target.closest("[data-admin-book-order]");
 if(button)openAdminSteadfastBooking(button.dataset.adminBookOrder);
});
$("closeAdminSteadfastBooking")?.addEventListener("click",closeAdminSteadfastBooking);
$("cancelAdminSteadfastBooking")?.addEventListener("click",closeAdminSteadfastBooking);
$("confirmAdminSteadfastBooking")?.addEventListener("click",async()=>{
 const orderId=adminBookingOrderId,accountId=$("adminSteadfastAccount").value,button=$("confirmAdminSteadfastBooking");
 if(!orderId||!accountId){$("adminSteadfastBookingError").textContent="Select a Steadfast merchant account.";return;}
 const order=orders.find(item=>item.id===orderId);if(!order)return;
 button.disabled=true;button.textContent="Sending…";$("adminSteadfastBookingError").textContent="";
 try{
  const user=auth.currentUser;if(!user)throw new Error("Boss login session expired. Sign in again.");
  const response=await fetch("https://hsb-steadfast-api.homestylebd37.workers.dev/admin/book",{method:"POST",headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({orderId,accountId}),cache:"no-store"});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok)throw new Error(data.error||"Steadfast booking failed.");
  order.courierBooking=data.booking||{status:"booked"};if(!order.manualCancelled)order.status=order.courierBooking.courierStatus||order.status;
  closeAdminSteadfastBooking();renderOrders();
  toast("Order sent to Steadfast successfully. Consignment ID: "+(order.courierBooking.consignmentId||"saved"));
 }catch(error){
  console.error("Admin Steadfast booking:",error);
  $("adminSteadfastBookingError").textContent=error.message||"Could not send order to Steadfast.";
  if(/already been booked|already processing/i.test(error.message||""))await loadOrders();
 }finally{button.disabled=false;button.textContent="Send to Steadfast";}
});

async function loadExcelJS(){
 if(window.ExcelJS)return window.ExcelJS;
 if(!window.__hsbExcelJsPromise){
  window.__hsbExcelJsPromise=new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   script.src="https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
   script.onload=()=>window.ExcelJS?resolve(window.ExcelJS):reject(new Error("ExcelJS library did not initialize"));
   script.onerror=()=>reject(new Error("Could not load spreadsheet library. Check internet connection."));
   document.head.appendChild(script);
  });
 }
 return window.__hsbExcelJsPromise;
}
async function factoryImageBase64(url){
 if(!url)return null;
 try{
  const response=await fetch(url,{mode:"cors"});
  if(!response.ok)throw new Error("Image request failed");
  const blob=await response.blob();
  const dataUrl=await new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
  });
  const image=new Image();image.crossOrigin="anonymous";
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=dataUrl;});
  const canvas=document.createElement("canvas");canvas.width=160;canvas.height=160;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,160,160);
  const scale=Math.min(150/image.width,150/image.height),w=image.width*scale,h=image.height*scale;
  ctx.drawImage(image,(160-w)/2,(160-h)/2,w,h);
  return canvas.toDataURL("image/png").split(",")[1];
 }catch(error){console.warn("Factory sheet image could not be embedded:",url,error);return null;}
}
async function downloadFactoryGoogleSheet(includeImages=true){
 const button=$(includeImages?"downloadFactorySheetWithImages":"downloadFactorySheetWithoutImages");
 if(button){button.disabled=true;button.textContent="Preparing…";}
 try{
  const selected=getFilteredOrders();
  if(!selected.length){toast("There are no matching orders to export.");return;}
  const ExcelJS=await loadExcelJS();
  const variantNames=[];
  selected.forEach(order=>getItemsForCurrentOrderCategory(order).forEach(item=>{
   const selections=Array.isArray(item.variantSelections)?item.variantSelections:[];
   if(selections.length)selections.forEach(selection=>{const name=String(selection.groupName||"Variant").trim();if(name&&!variantNames.includes(name))variantNames.push(name);});
   else String(item.variant||"").split(/\s*\/\s*/).filter(Boolean).forEach(part=>{const name=part.includes(":")?part.split(":")[0].trim():"Variant";if(name&&!variantNames.includes(name))variantNames.push(name);});
  }));
  const columns=variantNames.length?variantNames:["Variant"];
  const merchantIdsByAccount={};
  try{const snap=await getDocs(collection(db,"courierIntegrations"));snap.forEach(d=>{merchantIdsByAccount[d.id]=(d.data()||{}).merchantId||"";});}catch(error){console.warn("Could not load merchant IDs for factory sheet:",error);}
  const parcelId=o=>o.courierBooking?.consignmentId||o.courierBooking?.parcelId||o.consignmentId||o.parcelId||o.courierBooking?.trackingCode||o.trackingCode||"—";
  const merchantId=o=>o.courierBooking?.merchantId||o.courierBooking?.merchantID||merchantIdsByAccount[o.courierBooking?.accountId]||"—";
  const workbook=new ExcelJS.Workbook();workbook.creator="HSB Management";workbook.created=new Date();
  const sheet=workbook.addWorksheet("Factory Orders");
  sheet.views=[{state:"frozen",ySplit:1}];
  const headers=[...(includeImages?["PRODUCT IMAGE"]:[]),"PRODUCT NAME / SKU","QTY",...columns,"NOTE"];
  const widths=[...(includeImages?[18]:[]),34,9,...columns.map(()=>18),30];
  widths.forEach((width,index)=>sheet.getColumn(index+1).width=width);
  let rowNumber=1,imageCount=0;
  const border={top:{style:"thin",color:{argb:"FF555555"}},bottom:{style:"thin",color:{argb:"FF555555"}},left:{style:"thin",color:{argb:"FF555555"}},right:{style:"thin",color:{argb:"FF555555"}}};
  for(const order of selected){
   const titleRow=sheet.getRow(rowNumber++);
   titleRow.height=30;
   sheet.mergeCells(titleRow.number,1,titleRow.number,headers.length);
   const titleCell=titleRow.getCell(1);
   titleCell.value="Date: "+dateText(order.createdAt)+" | Merchant ID: "+merchantId(order)+" | Parcel ID: "+parcelId(order);
   titleCell.font={name:"Arial",bold:true,size:16,color:{argb:"FF111111"}};
   titleCell.alignment={vertical:"middle",horizontal:"left"};
   titleCell.border=border;
   const headerRow=sheet.getRow(rowNumber++);
   headerRow.values=[...headers];
   headerRow.height=38;
   headerRow.eachCell(cell=>{cell.font={name:"Arial",bold:true,size:14,color:{argb:"FF111111"}};cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFD9D9D9"}};cell.alignment={vertical:"middle",horizontal:"center",wrapText:true};cell.border=border;});
   const items=getItemsForCurrentOrderCategory(order);
   for(const item of items){
    const variantMap={};
    const selections=Array.isArray(item.variantSelections)?item.variantSelections:[];
    if(selections.length)selections.forEach(selection=>{variantMap[String(selection.groupName||"Variant")]=String(selection.optionValue||"");});
    else String(item.variant||"").split(/\s*\/\s*/).filter(Boolean).forEach(part=>{const ix=part.indexOf(":");if(ix>=0)variantMap[part.slice(0,ix).trim()]=part.slice(ix+1).trim();else variantMap.Variant=part.trim();});
    const row=sheet.getRow(rowNumber++);
    row.values=[...(includeImages?[""]:[]),String(item.name||item.productName||"Product")+(item.sku||item.productSku?"\\nSKU: "+(item.sku||item.productSku):""),Number(item.quantity||1),...columns.map(name=>variantMap[name]||"—"),item.note||item.itemNote||item.productNote||order.customerNote||order.customer?.note||order.note||"—"];
    row.height=78;
    row.eachCell(cell=>{cell.font={name:"Arial",size:15,color:{argb:"FF111111"}};cell.alignment={vertical:"middle",horizontal:"center",wrapText:true};cell.border=border;});
    row.getCell(includeImages?2:1).alignment={vertical:"middle",horizontal:"left",wrapText:true};
    if(includeImages){
     const imageUrl=item.imageUrl||item.image||item.variantImageUrl||"";
     const imageData=await factoryImageBase64(imageUrl);
     if(imageData){const imageId=workbook.addImage({base64:imageData,extension:"png"});sheet.addImage(imageId,{tl:{col:0.12,row:rowNumber-1+0.06},br:{col:0.88,row:rowNumber-1+0.94},editAs:"oneCell"});imageCount++;}
     else if(imageUrl)row.getCell(1).value="Image unavailable";
    }
   }
   rowNumber++;
  }
  sheet.autoFilter={from:{row:2,column:1},to:{row:2,column:headers.length}};
  sheet.pageSetup={orientation:"landscape",paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0};
  sheet.headerFooter.oddFooter="HSB Management Factory Orders";
  const buffer=await workbook.xlsx.writeBuffer();
  const blob=new Blob([buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="HSB-Factory-Orders-"+(includeImages?"With-Pictures-":"Without-Pictures-")+new Date().toISOString().slice(0,10)+".xlsx";
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  toast("Factory sheet downloaded "+(includeImages?"with":"without")+" pictures. Embedded images: "+imageCount+". ");
 }catch(error){console.error("Factory Sheet export failed:",error);toast(error.message||"Could not create factory sheet.");}
 finally{if(button){button.disabled=false;button.textContent=includeImages?"⇩ Download Factory Sheet (With Pictures)":"⇩ Download Factory Sheet (Without Pictures)";}}
}
$("downloadFactorySheetWithImages")?.addEventListener("click",()=>downloadFactoryGoogleSheet(true));
$("downloadFactorySheetWithoutImages")?.addEventListener("click",()=>downloadFactoryGoogleSheet(false));

async async function printFilteredOrders(includeCustomerDetails,includeImages=true){
 const selected=getFilteredOrders();
 if(!selected.length){toast("There are no matching orders to print.");return;}
 const printWindow=window.open("","_blank","width=1200,height=800");
 if(!printWindow){toast("Allow pop-ups to print the order sheet.");return;}
 const variantNames=[];
 selected.forEach(order=>getItemsForCurrentOrderCategory(order).forEach(item=>{
  const selections=Array.isArray(item.variantSelections)?item.variantSelections:[];
  if(selections.length)selections.forEach(selection=>{const name=String(selection.groupName||"Variant").trim();if(name&&!variantNames.includes(name))variantNames.push(name);});
  else String(item.variant||"").split(/\s*\/\s*/).filter(Boolean).forEach(part=>{const name=part.includes(":")?part.split(":")[0].trim():"Variant";if(name&&!variantNames.includes(name))variantNames.push(name);});
 }));
 const columns=variantNames.length?variantNames:["Variant"];
 const parcelId=o=>o.courierBooking?.consignmentId||o.courierBooking?.parcelId||o.consignmentId||o.parcelId||o.courierBooking?.trackingCode||o.trackingCode||"—";
 const merchantIdsByAccount={};
 try{const merchantSnap=await getDocs(collection(db,"courierIntegrations"));merchantSnap.forEach(d=>{const data=d.data()||{};merchantIdsByAccount[d.id]=data.merchantId||"";});}catch(error){console.warn("Could not load courier Merchant IDs for printing:",error);}
 const merchantId=o=>o.courierBooking?.merchantId||o.courierBooking?.merchantID||merchantIdsByAccount[o.courierBooking?.accountId]||"—";
 const customerDetails=o=>{
  const c=o.customer||{};
  const name=o.customerName||c.name||o.name||"—",phone=o.customerPhone||c.phone||o.phone||"—",address=o.customerAddress||c.address||o.address||"—",note=o.customerNote||c.note||o.note||"";
  return '<div class="customer-box"><b>Customer:</b> '+esc(name)+' &nbsp; <b>Phone:</b> '+esc(phone)+'<br><b>Address:</b> '+esc(address)+(note?'<br><b>Customer note:</b> '+esc(note):"")+'</div>';
 };
 const variantFont=columns.length>4?18:25;
 const colWidth=(36/columns.length).toFixed(3);
 const colGroup='<colgroup>'+(includeImages?'<col style="width:10%">':'')+'<col style="width:19%"><col style="width:5%">'+columns.map(()=>'<col style="width:'+colWidth+'%">').join("")+'<col style="width:30%"></colgroup>';
 const orderBlocks=selected.map(o=>{
  const items=getItemsForCurrentOrderCategory(o);
  const rows=items.map(item=>{
   const variantMap={};
   const savedSelections=Array.isArray(item.variantSelections)?item.variantSelections:[];
   if(savedSelections.length)savedSelections.forEach(selection=>{variantMap[String(selection.groupName||"Variant")]=String(selection.optionValue||"");});
   else String(item.variant||"").split(/\s*\/\s*/).filter(Boolean).forEach(part=>{
    const ix=part.indexOf(":");if(ix>=0)variantMap[part.slice(0,ix).trim()]=part.slice(ix+1).trim();
    else variantMap.Variant=part.trim();
   });
   const image=item.imageUrl||item.image||"";
   const safeImage=includeImages?(/^https?:\/\//i.test(image)?'<img class="product-image" src="'+esc(image)+'" alt="">':'<span class="no-image">No image</span>'):"";
   const sku=item.sku||item.productSku||"";
   const note=item.note||item.itemNote||item.productNote||o.customerNote||o.customer?.note||o.note||"—";
   return '<tr>'+(includeImages?'<td class="image-cell">'+safeImage+'</td>':"")+'<td class="product-cell"><b>'+esc(item.name||item.productName||"Product")+'</b>'+(sku?'<small>SKU: '+esc(sku)+'</small>':"")+'</td><td class="qty-cell">'+Number(item.quantity||1)+'</td>'+columns.map(name=>'<td class="variant-cell">'+esc(variantMap[name]||"—")+'</td>').join("")+'<td class="note-cell">'+esc(note)+'</td></tr>';
  }).join("");
  return '<section class="order-print-block"><div class="order-print-heading"><strong>Date: '+esc(dateText(o.createdAt))+' | Merchant ID: '+esc(merchantId(o))+' | Parcel ID: '+esc(parcelId(o))+'</strong></div>'+(includeCustomerDetails?customerDetails(o):"")+'<table>'+colGroup+'<thead><tr>'+(includeImages?'<th>Product image</th>':"")+'<th>Product name / SKU</th><th>Qty</th>'+columns.map(name=>'<th class="variant-cell">'+esc(name)+'</th>').join("")+'<th>Note</th></tr></thead><tbody>'+(rows||'<tr><td colspan="'+(3+columns.length+(includeImages?1:0))+'">No product items found.</td></tr>')+'</tbody></table></section>';
 }).join("");
 let docHTML='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HSB Factory Order Sheet</title><style>'+
 '@page{size:A3 landscape;margin:8mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#111;font-family:Arial,Helvetica,sans-serif}body{font-size:21px;line-height:1.25;-webkit-print-color-adjust:exact;print-color-adjust:exact}.print-title{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:2px solid #111;padding:0 0 8px;margin:0 0 12px}.print-title h1{font-size:26px;line-height:1.2;margin:0}.print-title p{font-size:15px;margin:4px 0 0}.print-title>p{text-align:right;white-space:nowrap}.order-print-block{width:100%;margin:0 0 8mm;break-inside:auto;page-break-inside:auto}.order-print-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 7px;border-bottom:1px solid #888;padding:0 0 6px;break-after:avoid;page-break-after:avoid}.order-print-heading h2{font-size:22px;line-height:1.2;margin:0}.order-print-heading p{font-size:14px;margin:3px 0 0;color:#444}.order-print-heading>strong{text-align:right;font-size:14px;line-height:1.35;overflow-wrap:anywhere}.customer-box{border:1px solid #888;padding:8px;margin:0 0 8px;line-height:1.35;font-size:16px;overflow-wrap:anywhere;break-inside:avoid}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.order-print-block table tr{height:auto}th,td{border:1px solid #555;padding:7px 6px;text-align:left;vertical-align:middle;overflow-wrap:normal;word-break:normal}.order-print-block th{background:#e9e9e9;font-size:17px;line-height:1.15;font-weight:700;text-transform:uppercase;white-space:normal;overflow-wrap:normal}.order-print-block td{font-size:20px;line-height:1.2}td small{display:block;margin-top:3px;color:#222;font-size:15px;overflow-wrap:anywhere}.image-cell{text-align:center}.product-image{display:block;width:76px;height:76px;max-width:100%;object-fit:contain;margin:auto}.no-image{font-size:15px;color:#444}.qty-cell{text-align:center;font-weight:700;font-size:23px!important;white-space:nowrap}.product-cell b{display:block;overflow-wrap:anywhere;font-size:19px}.variant-cell{text-align:center;font-size:'+variantFont+'px!important;font-weight:700;white-space:nowrap;overflow-wrap:normal;word-break:keep-all}.note-cell{white-space:normal;font-size:17px!important}.merchant-cell,.parcel-cell{font-size:16px!important;line-height:1.2;font-weight:700;white-space:nowrap;overflow-wrap:normal;word-break:keep-all}.print-footer{margin-top:8px;padding-top:6px;border-top:1px solid #aaa;font-size:12px;color:#333;break-inside:avoid}@media screen{body{max-width:1400px;margin:18px auto;padding:0 16px}.order-print-block{margin-bottom:22px}table{box-shadow:0 1px 4px #00000012}}@media print{body{width:100%;font-size:21px}.print-title{margin-bottom:8px}.order-print-block{margin-bottom:6mm}.order-print-heading{margin-bottom:5px}.customer-box{margin-bottom:6px}th,td{padding:7px 6px}.order-print-block table tr{height:auto}.product-image{width:74px;height:74px}.print-footer{margin-top:6px;font-size:11px}}'+
 '</style></head><body><div class="print-title"><div><h1>HSB Management — Factory Order Sheet</h1><p>'+selected.length+' filtered order(s) · '+(includeCustomerDetails?"Customer details included":"Factory copy — customer details hidden")+'</p></div><p>Printed: '+esc(new Date().toLocaleString("en-GB"))+'</p></div>'+orderBlocks+'<div class="print-footer">Generated from HSB Management · '+selected.length+' order(s)</div><script>window.onload=function(){var imgs=[].slice.call(document.images);Promise.all(imgs.map(function(i){return i.complete?Promise.resolve():new Promise(function(r){i.onload=i.onerror=r})})).then(function(){setTimeout(function(){window.focus()},300)})};window.onafterprint=function(){window.close()};<\/script></body></html>';

 const editorCSS='<style>@media screen{body{max-width:none!important;margin:0!important;padding:10px!important}.editor-toolbar{position:sticky;top:0;z-index:999;background:#f5f6f8;border:1px solid #aeb4bf;padding:9px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.editor-toolbar button,.editor-toolbar input{font:13px Arial;padding:6px 8px;border:1px solid #9aa2ad;border-radius:4px;background:#fff}.editor-toolbar button{cursor:pointer;font-weight:600}.editor-toolbar .group{display:flex;gap:5px;align-items:center;border-right:1px solid #bbb;padding-right:7px}.editor-toolbar input[type=number]{width:58px}.editor-toolbar input[type=text]{width:80px}#editableFactorySheet td,#editableFactorySheet th{cursor:cell;user-select:text}#editableFactorySheet .range-selected{background:#dbeafe!important;outline:1px solid #3b82f6}#editableFactorySheet .active-cell{outline:2px solid #2563eb!important;outline-offset:-2px}#sheetStatus{font-size:12px;color:#333;min-width:120px}}@media print{.editor-toolbar{display:none!important}#editableFactorySheet .range-selected,#editableFactorySheet .active-cell{background:inherit!important;outline:none!important}body{margin:0!important;padding:0!important}}</style>';
 const editorBar='<div class="editor-toolbar"><b>Factory Spreadsheet</b><div class="group"><label>Cell <input id="sheetAddress" type="text" readonly></label><label>Formula / Value <input id="sheetFormula" type="text" style="width:190px" placeholder="Type value or =SUM(A1:A5)"></label><button type="button" onclick="sheetApplyFormula()">Apply</button></div><div class="group"><button type="button" onclick="sheetAddRow()">+ Row</button><button type="button" onclick="sheetDeleteRow()">− Row</button><button type="button" onclick="sheetAddCol()">+ Column</button><button type="button" onclick="sheetDeleteCol()">− Column</button></div><div class="group"><label>Font <input type="number" min="8" max="72" value="20" onchange="sheetSetFont(this.value)"></label><button type="button" onclick="sheetSetBold()">Bold</button><button type="button" onclick="sheetSetAlign(\'left\')">Left</button><button type="button" onclick="sheetSetAlign(\'center\')">Center</button><button type="button" onclick="sheetSetAlign(\'right\')">Right</button></div><div class="group"><label>Text <input type="color" value="#111111" onchange="sheetSetColor(this.value)"></label><label>Fill <input type="color" value="#ffffff" onchange="sheetSetFill(this.value)"></label></div><div class="group"><button type="button" onclick="sheetUndo()">Undo</button><button type="button" onclick="sheetRedo()">Redo</button><button type="button" onclick="sheetExportCSV()">Export CSV</button><label>Import CSV <input type="file" accept=".csv,text/csv" onchange="sheetImportCSV(this.files[0])"></label></div><button type="button" onclick="openFactoryPrintSettings()">Print</button><span id="sheetStatus">Select cells; Shift+click extends selection.</span></div><div id="factoryPrintSettings" aria-hidden="true"><div class="fps-top"><b>Print settings</b><span id="fpsPageSummary">Preview</span><button type="button" onclick="closeFactoryPrintSettings()">CANCEL</button><button type="button" class="fps-next" onclick="runFactoryPrint()">NEXT</button></div><div class="fps-body"><div class="fps-preview-wrap"><div class="fps-paper" id="fpsPaper"><div id="fpsPreview"></div></div></div><aside class="fps-options"><label>Paper size<select id="fpsPaperSize"><option value="A4">A4</option><option value="A3">A3</option><option value="Letter">Letter (8.5 × 11)</option><option value="Legal">Legal (8.5 × 14)</option><option value="Tabloid">Tabloid (11 × 17)</option><option value="Custom">Custom</option></select></label><div id="fpsCustomSize" class="fps-custom"><label>Width (mm)<input id="fpsCustomWidth" type="number" value="210" min="50"></label><label>Height (mm)<input id="fpsCustomHeight" type="number" value="297" min="50"></label></div><label>Page orientation<select id="fpsOrientation"><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label><label>Scale<select id="fpsScale"><option value="fit-width">Fit to width</option><option value="fit-page">Fit to page</option><option value="normal">100% (Normal)</option></select></label><label>Margins<select id="fpsMargins"><option value="normal">Normal</option><option value="narrow">Narrow</option><option value="wide">Wide</option><option value="custom">Custom</option></select></label><div id="fpsCustomMargins" class="fps-custom"><label>Top (mm)<input id="fpsMarginTop" type="number" value="10" min="0"></label><label>Right (mm)<input id="fpsMarginRight" type="number" value="10" min="0"></label><label>Bottom (mm)<input id="fpsMarginBottom" type="number" value="10" min="0"></label><label>Left (mm)<input id="fpsMarginLeft" type="number" value="10" min="0"></label></div><div class="fps-breaks"><b>Page breaks</b><p>Select a row in the sheet, then use this control to start the next page after it.</p><button type="button" onclick="addFactoryPageBreak()">Add break after selected row</button><button type="button" onclick="clearFactoryPageBreaks()">Clear page breaks</button></div></aside></div></div><div id="editableFactorySheet">';
 const editorJS='<script src="https://homestyle-bd.com/factory-sheet-engine.js?v=20261230-25"><\/script>';
 docHTML=docHTML.replace("<body>","<body>"+editorCSS+editorBar);
 docHTML=docHTML.replace("</body></html>",'<style>#editableFactorySheet{overflow:auto}#editableFactorySheet table{border-collapse:collapse}#editableFactorySheet .sheet-row-head{position:sticky;left:0;z-index:5;background:#e8ebf0!important;color:#111;font-weight:700;text-align:center;min-width:42px;width:42px}#editableFactorySheet .sheet-col-head{position:sticky;top:0;z-index:4;background:#e8ebf0!important;color:#111;font-weight:700;text-align:center;min-width:85px;height:30px}#editableFactorySheet .sheet-corner{position:sticky;left:0;top:0;z-index:7;background:#d9dde5!important;min-width:42px;width:42px}</style><script>(function(){var root=document.getElementById("editableFactorySheet");if(!root)return;root.querySelectorAll("table").forEach(function(t){if(t.dataset.rowHeadersDone)return;t.dataset.rowHeadersDone="1";var rows=[].slice.call(t.rows);if(!rows.length)return;var head=document.createElement("tr"),corner=document.createElement("th");corner.className="sheet-corner";head.appendChild(corner);var max=rows.reduce(function(m,r){return Math.max(m,r.cells.length)},0);for(var i=0;i<max;i++){var h=document.createElement("th");h.className="sheet-col-head";h.textContent=String.fromCharCode(65+i);head.appendChild(h)}var thead=t.querySelector("thead");if(!thead){thead=document.createElement("thead");t.insertBefore(thead,t.firstChild)}thead.insertBefore(head,thead.firstChild);rows.forEach(function(r,i){var h=document.createElement("th");h.className="sheet-row-head";h.textContent=String(i+1);r.insertBefore(h,r.firstChild)})})})();</script></body></html>');
 docHTML=docHTML.replace("</body></html>","</div>"+editorJS+"</body></html>");
 printWindow.document.open();printWindow.document.write(docHTML);printWindow.document.close();
}
$("printFactoryOrders")?.addEventListener("click",()=>printFilteredOrders(false,true));
$("printFactoryOrdersWithoutImages")?.addEventListener("click",()=>printFilteredOrders(false,false));
$("printOrdersWithCustomer")?.addEventListener("click",()=>printFilteredOrders(true));


async function downloadOrderInvoice(orderId){
 const order=orders.find(item=>item.id===orderId);if(!order){toast("Order not found.");return;}
 try{await loadInvoiceBranding();await generateOrderInvoiceJpg(order,invoiceBranding);}
 catch(error){console.error("Invoice generation failed:",error);toast("Invoice could not be generated. Please check invoice settings and try again.");}
}

function openOrder(id){
  if(currentAdminFile()!=="/order-details/"){navigateAdminPage("/order-details/?order="+encodeURIComponent(id));return;}
  const o=orders.find(x=>x.id===id);if(!o)return;
  const c=o.customer||{},name=o.customerName||c.name||o.name||"Customer",phone=o.customerPhone||c.phone||o.phone||"—",address=o.customerAddress||c.address||o.address||"—",note=o.customerNote||c.note||o.note||"",items=Array.isArray(o.items)?o.items:[];
  $("orderModalTitle").textContent="Order #"+(o.orderNumber||o.id.slice(0,8));
  const itemHTML=items.length?items.map(item=>{
    const img=item.imageUrl||item.image||"",imgHTML=img?'<img src="'+esc(img)+'" alt="">':'<div class="product-thumb product-placeholder">◫</div>';
    const subtotal=item.subtotal??(Number(item.price||0)*Number(item.quantity||1));
    return '<div class="detail-item">'+imgHTML+'<div class="detail-item-main"><strong>'+esc(item.name||item.productName||"Product")+'</strong><small>'+esc(item.variant||item.selectedVariant||"No variant")+' · Qty: '+Number(item.quantity||1)+'</small></div><strong>'+money(subtotal)+'</strong></div>';
  }).join(""):'<div class="detail-item">No item breakdown was saved for this order.</div>';
  $("orderDetails").innerHTML='<div class="detail-grid"><div class="detail-box"><small>CUSTOMER NAME</small><strong>'+esc(name)+'</strong></div><div class="detail-box"><small>PHONE</small><strong>'+esc(phone)+'</strong></div><div class="detail-box"><small>DELIVERY ADDRESS</small><strong>'+esc(address)+'</strong></div><div class="detail-box"><small>MODERATOR</small><strong>'+esc(o.moderatorName||o.staffName||o.moderatorEmail||"—")+'</strong></div></div><h3 style="font:800 13px Manrope;margin:0 0 10px">Ordered products</h3><div class="detail-items">'+itemHTML+'</div><div style="display:flex;justify-content:flex-end;margin:14px 0"><button type="button" class="btn btn-primary" data-download-invoice="'+esc(o.id)+'">Download Invoice (JPG)</button></div><div class="detail-total"><span>Order total</span><span>'+money(o.total??o.totalAmount??o.grandTotal??0)+'</span></div>'+(note?'<div class="detail-note"><strong>Customer note</strong><br>'+esc(note)+'</div>':"")+'<div class="order-status-editor"><strong>Order status</strong><div class="order-status-controls"><span class="status-pill confirmed">'+esc(String(o.status||"pending").replace(/[_-]+/g," "))+'</span>'+(o.courierBooking?.consignmentId?'<button class="btn btn-soft" type="button" data-detail-refresh="'+esc(o.id)+'">Refresh Steadfast status</button>':'')+(String(o.status||"").toLowerCase()==="cancelled"||["delivered","returned","partial_delivered"].includes(normalizeOrderStatus(o.status))?'':'<button class="btn btn-soft" type="button" data-detail-cancel="'+esc(o.id)+'">Cancel Order</button>')+'</div><small>Steadfast delivery status is reflected here after refresh. Submitted: '+dateText(o.createdAt)+'</small></div>';
  showPage("orderDetail");
}
document.addEventListener("click",event=>{const cancel=event.target.closest("[data-detail-cancel]"),refresh=event.target.closest("[data-detail-refresh]"),invoice=event.target.closest("[data-download-invoice]");if(cancel)adminOrderAction(cancel.dataset.detailCancel,"cancel");if(refresh)adminOrderAction(refresh.dataset.detailRefresh,"refresh");if(invoice)downloadOrderInvoice(invoice.dataset.downloadInvoice);});



/* User roles and permissions */
function setPermissionChecks(values){document.querySelectorAll("#staffPermissions input[type=checkbox]").forEach(input=>input.checked=values.includes(input.value));}
function selectedPermissions(){return [...document.querySelectorAll("#staffPermissions input[type=checkbox]:checked")].map(input=>input.value);}
function addStaffRoleOption(name,select=true,valueOverride=null){const clean=String(name||"").trim().replace(/\\s+/g," ");if(!clean)return false;const selectEl=$("staffRole");if(!selectEl)return false;const optionValue=String(valueOverride||clean);const exists=[...selectEl.options].find(option=>option.value.toLowerCase()===optionValue.toLowerCase()||option.textContent.toLowerCase()===clean.toLowerCase());if(exists){if(select)selectEl.value=exists.value;return true;}const option=document.createElement("option");option.value=optionValue;option.textContent=clean;selectEl.add(option);if(select)selectEl.value=clean;return true;}
$("addStaffRoleBtn")?.addEventListener("click",()=>{setUserTab("roles");openStaffRoleEditor();});
$("staffRole")?.addEventListener("change",()=>setPermissionChecks(rolePermissions[$("staffRole").value]||[]));
function resetStaffForm(){$("staffForm").reset();$("staffUid").value="";renderStaffCourierAccess([]);$("staffEmail").disabled=false;$("staffPassword").required=true;$("passwordRequired").hidden=false;$("staffPasswordHint").textContent="Staff member will use this password to sign in. Share it securely.";$("staffFormTitle").textContent="Add staff member";$("saveStaffBtn").textContent="Create staff account";$("cancelStaffEdit").hidden=true;$("staffFormError").textContent="";setPermissionChecks(rolePermissions.moderator);}
$("cancelStaffEdit")?.addEventListener("click",resetStaffForm);
function editStaff(uid){const member=staffMembers.find(item=>item.id===uid);if(!member)return;$("staffUid").value=uid;$("staffName").value=member.name||"";$("staffEmail").value=member.email||"";$("staffEmail").disabled=true;$("staffPassword").value="";$("staffPassword").required=false;$("passwordRequired").hidden=true;$("staffPasswordHint").textContent="Leave blank. Password changes are handled separately by the account owner.";if(member.role&&![$("staffRole").value,...[...$("staffRole").options].map(option=>option.value)].includes(member.role))addStaffRoleOption(member.role,false);$("staffRole").value=member.role||"moderator";setPermissionChecks(Array.isArray(member.permissions)?member.permissions:(rolePermissions[member.role]||[]));renderStaffCourierAccess(member.courierAccountIds||[]);$("staffFormTitle").textContent="Edit staff permissions";$("saveStaffBtn").textContent="Save changes";$("cancelStaffEdit").hidden=false;$("staffFormError").textContent="";showPage("users");setUserTab("add");window.scrollTo({top:0,behavior:"smooth"});}
/* staffCourierAccounts is initialized with global workspace state above. */
function renderStaffCourierAccess(selected=[]){const wrap=$("staffCourierAccess");if(!wrap)return;const ids=Array.isArray(selected)?selected:[];wrap.innerHTML=staffCourierAccounts.length?staffCourierAccounts.map(a=>'<label class="staff-courier-option"><input type="checkbox" value="'+esc(a.id)+'"'+(ids.includes(a.id)?" checked":"")+(!a.enabled?" disabled":"")+'><span><strong>'+esc(a.accountName||a.provider||"Courier account")+'</strong><small>'+esc(a.provider||"Courier")+(a.enabled?" · Enabled":" · Disabled")+'</small></span></label>').join(""):'<div class="empty-state compact">No enabled courier accounts found. Add or enable accounts from Courier Integration first.</div>';}
function selectedStaffCourierIds(){return [...document.querySelectorAll("#staffCourierAccess input[type=checkbox]:checked")].map(input=>input.value);}
async function loadStaff(){
 const table=$("staffTable"),count=$("staffCountText"),roleBody=$("staffRolesTable"),activityBody=$("userActivityTable");
 if(table)table.innerHTML='<tr><td colspan="5" class="table-empty">Loading team members…</td></tr>';
 if(count)count.textContent="Loading staff…";
 if(roleBody)roleBody.innerHTML='<tr><td colspan="4" class="table-empty">Loading roles…</td></tr>';
 if(activityBody)activityBody.innerHTML='<tr><td colspan="4" class="table-empty">Loading activity…</td></tr>';
 try{
  const data=await fetchBossWorkspace();
  staffMembers=Array.isArray(data.staff)?data.staff:[];
  staffMembers.forEach(member=>{if(member.role)addStaffRoleOption(member.role,false);});
  staffCourierAccounts=Array.isArray(data.courierAccounts)?data.courierAccounts:[];
  staffCourierAccounts.sort((a,b)=>(a.provider||"").localeCompare(b.provider||"")||(a.accountName||"").localeCompare(b.accountName||""));
  renderStaffCourierAccess();
  renderStaff();
 }catch(error){
  console.error("Staff workspace:",error);
  if(table)table.innerHTML='<tr><td colspan="5" class="table-empty">Could not load staff: '+esc(error.message||"Unknown error")+'. Check your connection and workspace access, then refresh.</td></tr>';
  if(count)count.textContent="Unable to load";
  const wrap=$("staffCourierAccess");if(wrap)wrap.innerHTML='<div class="empty-state compact">Could not load courier accounts: '+esc(error.message||"Unknown error")+'</div>';
  renderUserSummary();
  return;
 }
 try{
  const management=await staffManagementRequest();
  staffRoleRecords=Array.isArray(management.roles)?management.roles:[];
  userActivityRecords=Array.isArray(management.activity)?management.activity:[];
  staffRoleRecords.forEach(role=>{roleNames[role.id]=role.name;rolePermissions[role.id]=role.permissions||[];addStaffRoleOption(role.name,false,role.id);});
  renderStaffRoles();renderUserActivity();renderUserSummary();
 }catch(error){
  console.error("Role/activity data:",error);
  if(roleBody)roleBody.innerHTML='<tr><td colspan="4" class="table-empty">Could not load roles: '+esc(error.message||"Unknown error")+'. Refresh or check Boss access.</td></tr>';
  if(activityBody)activityBody.innerHTML='<tr><td colspan="4" class="table-empty">Could not load activity history: '+esc(error.message||"Unknown error")+'. Refresh or check Boss access.</td></tr>';
  if($("userRoleCount"))$("userRoleCount").textContent="—";
 }
}
function renderStaff(){renderUserSummary();const term=($("staffSearch")?.value||"").trim().toLowerCase(),statusFilter=$("staffStatusFilter")?.value||"all";const filteredStaff=staffMembers.filter(member=>{const active=member.active===true;return (!term||[member.name,member.email,roleNames[member.role]||member.role].join(" ").toLowerCase().includes(term))&&(statusFilter==="all"||(statusFilter==="active"&&active)||(statusFilter==="inactive"&&!active));});$("staffCountText").textContent=filteredStaff.length+" of "+staffMembers.length+" staff members";$("staffTable").innerHTML=filteredStaff.length?filteredStaff.map(member=>{const active=member.active===true,role=roleNames[member.role]||member.role||"Staff",perms=(member.permissions||[]).map(key=>permissionLabels[key]||key).join(", ")||"No permissions assigned";return '<tr><td><strong>'+esc(member.name||"Unnamed staff")+'</strong><small style="display:block;color:#9aa4b2;margin-top:4px">'+esc(member.email||"")+'</small></td><td>'+esc(role)+'</td><td><div class="staff-permission-text" title="'+esc(perms)+'">'+esc(perms)+'</div></td><td><span class="status-pill '+(active?"confirmed":"cancelled")+'">'+(active?"Active":"Inactive")+'</span></td><td><button class="row-actions" data-edit-staff="'+esc(member.id)+'">Edit</button> <button class="row-actions" data-toggle-staff="'+esc(member.id)+'">'+(active?"Disable":"Enable")+'</button> <button class="row-actions staff-remove-btn" data-remove-staff="'+esc(member.id)+'">Remove</button></td></tr>';}).join(""):'<tr><td colspan="5" class="table-empty">No staff match these filters. Try changing your search or filters.</td></tr>';$("staffTable").querySelectorAll("[data-edit-staff]").forEach(button=>button.addEventListener("click",()=>editStaff(button.dataset.editStaff)));$("staffTable").querySelectorAll("[data-toggle-staff]").forEach(button=>button.addEventListener("click",()=>toggleStaff(button.dataset.toggleStaff)));
$("staffTable").querySelectorAll("[data-remove-staff]").forEach(button=>button.addEventListener("click",()=>removeStaff(button.dataset.removeStaff)));}

function renderUserSummary(){
 const total=staffMembers.length,active=staffMembers.filter(m=>m.active===true).length;
 if($("userTotalCount"))$("userTotalCount").textContent=String(total);
 if($("userActiveCount"))$("userActiveCount").textContent=String(active);
 if($("userInactiveCount"))$("userInactiveCount").textContent=String(total-active);
 if($("userRoleCount"))$("userRoleCount").textContent=String(staffRoleRecords.length);
}
function renderStaffRoles(){
 const body=$("staffRolesTable");if(!body)return;
 $("userRoleCount").textContent=String(staffRoleRecords.length);
 body.innerHTML=staffRoleRecords.length?staffRoleRecords.map(role=>{
  const assigned=staffMembers.filter(m=>m.role===role.id).length;
  const perms=(role.permissions||[]).map(p=>permissionLabels[p]||p).join(", ")||"No permissions";
  return '<tr><td><strong>'+esc(role.name)+'</strong></td><td><div class="staff-permission-text">'+esc(perms)+'</div></td><td>'+assigned+'</td><td><button type="button" class="row-actions" data-edit-role="'+esc(role.id)+'">Edit</button> <button type="button" class="row-actions staff-remove-btn" data-delete-role="'+esc(role.id)+'"'+(assigned?' disabled title="Reassign staff before deleting"':'')+'>Delete</button></td></tr>';
 }).join(""):'<tr><td colspan="4" class="table-empty">No custom roles yet. Create a role to reuse permissions across staff.</td></tr>';
 body.querySelectorAll("[data-edit-role]").forEach(b=>b.addEventListener("click",()=>editStaffRole(b.dataset.editRole)));
 body.querySelectorAll("[data-delete-role]").forEach(b=>b.addEventListener("click",()=>deleteStaffRole(b.dataset.deleteRole)));
}
function renderUserActivity(){
 const body=$("userActivityTable");if(!body)return;
 body.innerHTML=userActivityRecords.length?userActivityRecords.slice(0,200).map(item=>'<tr><td>'+esc(teamDate(item.createdAt,true))+'</td><td><strong>'+esc(String(item.action||"Activity").replace(/[._]/g," "))+'</strong></td><td>'+esc(item.targetName||item.targetId||"—")+'</td><td>'+esc(item.details||"—")+'</td></tr>').join(""):'<tr><td colspan="4" class="table-empty">No activity recorded yet. New role and staff changes will appear here.</td></tr>';
}
if($("staffEditorMount")&&$("staffEditorPanel"))$("staffEditorMount").appendChild($("staffEditorPanel"));
function setUserTab(tab){
 document.querySelectorAll("[data-user-tab]").forEach(b=>b.classList.toggle("active",b.dataset.userTab===tab));
 document.querySelectorAll(".user-tab-panel").forEach(p=>p.classList.toggle("active",p.id==="userTab"+tab.charAt(0).toUpperCase()+tab.slice(1)));
 if(tab==="add"&&$("staffEditorMount")&&$("staffEditorPanel")&&$("staffEditorPanel").parentElement!==$("staffEditorMount"))$("staffEditorMount").appendChild($("staffEditorPanel"));
 if(tab==="users")renderStaff();
 if(tab==="roles")renderStaffRoles();
 if(tab==="activity")renderUserActivity();
}
document.querySelectorAll("[data-user-tab]").forEach(b=>b.addEventListener("click",()=>setUserTab(b.dataset.userTab)));
$("openAddStaff")?.addEventListener("click",()=>{resetStaffForm();setUserTab("add");});
$("staffSearch")?.addEventListener("input",renderStaff);
$("staffStatusFilter")?.addEventListener("change",renderStaff);
function openStaffRoleEditor(role=null){
 const panel=$("staffRoleEditor");if(!panel)return;
 panel.hidden=false;$("staffRoleId").value=role?.id||"";$("staffRoleName").value=role?.name||"";
 $("roleEditorTitle").textContent=role?"Edit role":"Create role";$("staffRoleError").textContent="";
 document.querySelectorAll("#rolePermissionChecks input").forEach(i=>i.checked=(role?.permissions||[]).includes(i.value));
 panel.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function editStaffRole(id){const role=staffRoleRecords.find(r=>r.id===id);if(role)openStaffRoleEditor(role);}
function resetStaffRoleEditor(){$("staffRoleEditor").hidden=true;$("staffRoleForm").reset();$("staffRoleId").value="";}
$("newStaffRole")?.addEventListener("click",()=>openStaffRoleEditor());
$("cancelStaffRole")?.addEventListener("click",resetStaffRoleEditor);
$("roleSelectAll")?.addEventListener("click",()=>document.querySelectorAll("#rolePermissionChecks input").forEach(i=>i.checked=true));
$("roleClearAll")?.addEventListener("click",()=>document.querySelectorAll("#rolePermissionChecks input").forEach(i=>i.checked=false));
$("staffRoleForm")?.addEventListener("submit",async e=>{
 e.preventDefault();const id=$("staffRoleId").value,name=$("staffRoleName").value.trim(),permissions=[...document.querySelectorAll("#rolePermissionChecks input:checked")].map(i=>i.value);
 if(!name||!permissions.length){$("staffRoleError").textContent="Enter a role name and select at least one permission.";return;}
 const btn=$("saveStaffRole");btn.disabled=true;btn.textContent="Saving…";
 try{const data=await staffManagementRequest({action:"saveRole",id,name,permissions});const index=staffRoleRecords.findIndex(r=>r.id===data.role.id);if(index>=0)staffRoleRecords[index]=data.role;else staffRoleRecords.push(data.role);roleNames[data.role.id]=data.role.name;rolePermissions[data.role.id]=permissions;addStaffRoleOption(data.role.name,false,data.role.id);if(id){staffMembers.forEach(m=>{if(m.role===id)m.permissions=permissions;});toast("Role updated. Assigned staff permissions have also been updated.");}else toast("New staff role created.");resetStaffRoleEditor();renderStaffRoles();renderStaff();await refreshUserManagementData();}
 catch(error){$("staffRoleError").textContent=error.message||"Could not save role.";}finally{btn.disabled=false;btn.textContent="Save Role";}
});
async function deleteStaffRole(id){
 const role=staffRoleRecords.find(r=>r.id===id);if(!role)return;
 if(staffMembers.some(m=>m.role===id)){toast("Reassign staff using this role before deleting it.");return;}
 if(!confirm("Delete the role '"+role.name+"'? This cannot be undone."))return;
 try{await staffManagementRequest({action:"deleteRole",id});staffRoleRecords=staffRoleRecords.filter(r=>r.id!==id);renderStaffRoles();await refreshUserManagementData();toast("Role deleted.");}catch(error){toast(error.message||"Could not delete role.");}
}
async function refreshUserManagementData(){
 const data=await staffManagementRequest();staffRoleRecords=data.roles||[];userActivityRecords=data.activity||[];
 staffRoleRecords.forEach(r=>{roleNames[r.id]=r.name;rolePermissions[r.id]=r.permissions||[];addStaffRoleOption(r.name,false,r.id);});
 renderStaffRoles();renderUserActivity();renderUserSummary();
}
$("refreshUserActivity")?.addEventListener("click",async()=>{try{await refreshUserManagementData();toast("Activity refreshed.");}catch(e){toast(e.message);}});

async function removeStaff(uid){
 const member=staffMembers.find(item=>item.id===uid);if(!member)return;
 const confirmed=confirm("Remove "+(member.name||member.email)+" from HSB Management? Their Firestore staff profile and workspace access will be removed. The Firebase Authentication login record itself cannot be deleted from this page.");
 if(!confirmed)return;
 try{
  await deleteDoc(doc(db,"users",uid));
  staffMembers=staffMembers.filter(item=>item.id!==uid);
  await logStaffActivity("staff.removed",uid,member.name||member.email,"Staff profile removed; Firebase Auth login remains.");
  renderStaff();
  toast("Staff profile removed. Firebase Auth account still exists; full account deletion requires a secure Admin SDK function.");
 }catch(error){
  console.error("Remove staff:",error);
  toast("Could not remove staff. Check Firestore Rules.");
 }
}
async function toggleStaff(uid){const member=staffMembers.find(item=>item.id===uid);if(!member)return;const next=member.active!==true;if(!confirm((next?"Enable":"Disable")+" access for "+(member.name||member.email)+"?"))return;try{await updateDoc(doc(db,"users",uid),{active:next,updatedAt:serverTimestamp()});member.active=next;await logStaffActivity(next?"staff.enabled":"staff.disabled",uid,member.name||member.email,next?"Staff account enabled":"Staff account disabled");renderStaff();toast(next?"Staff access enabled.":"Staff access disabled.");}catch(error){console.error(error);toast("Could not update staff access. Check Firestore Rules.");}}
$("refreshStaff")?.addEventListener("click",loadStaff);
$("staffForm")?.addEventListener("submit",async event=>{setUserTab("add");event.preventDefault();$("staffFormError").textContent="";const uid=$("staffUid").value,name=$("staffName").value.trim(),email=$("staffEmail").value.trim().toLowerCase(),password=$("staffPassword").value,role=$("staffRole").value,permissions=selectedPermissions(),courierAccountIds=selectedStaffCourierIds();if(!name||!email||!role||permissions.length===0){$("staffFormError").textContent="Enter the name, email, role and at least one permission.";return;}if(!uid&&password.length<6){$("staffFormError").textContent="Password must contain at least 6 characters.";return;}const button=$("saveStaffBtn");button.disabled=true;button.textContent=uid?"Saving…":"Creating account…";try{if(uid){await updateDoc(doc(db,"users",uid),{name,role,permissions,courierAccountIds,updatedAt:serverTimestamp()});toast("Staff permissions updated.");await logStaffActivity("staff.updated",uid,name,"Staff profile and permissions updated; role "+role);resetStaffForm();await loadStaff();}else{const staffApp=getApps().some(item=>item.name==="hsb-staff-provisioning")?getApp("hsb-staff-provisioning"):initializeApp(firebaseConfig,"hsb-staff-provisioning");const staffAuth=getAuth(staffApp);const credential=await createUserWithEmailAndPassword(staffAuth,email,password);try{await setDoc(doc(db,"users",credential.user.uid),{name,email,role,permissions,courierAccountIds,active:true,createdAt:serverTimestamp(),createdBy:auth.currentUser?.uid||""});}finally{await signOut(staffAuth);}toast("Staff account created successfully.");await logStaffActivity("staff.created",credential.user.uid,name,"Staff account created with role "+role);resetStaffForm();await loadStaff();}}catch(error){console.error("Staff save:",error);const message=error.code==="auth/email-already-in-use"?"This email already has a Firebase login account.":error.code==="auth/weak-password"?"Password is too weak. Use at least 6 characters.":error.code==="permission-denied"?"Firestore blocked this action. Boss access to create/update users must be allowed in Firestore Rules.":(error.message||"Could not save staff member.");$("staffFormError").textContent=message;}finally{button.disabled=false;if(!$("staffUid").value)button.textContent="Create staff account";else button.textContent="Save changes";}});



/* Team directory, staff profiles and dedicated work-history page */
/* teamDirectory is initialized with the global workspace state above. */

function teamDate(value,withTime=false){
 if(!value)return "—";
 const d=value.toDate?value.toDate():new Date(value);
 return Number.isNaN(d.getTime())?"—":d.toLocaleString("en-GB",withTime?{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}:{day:"2-digit",month:"short",year:"numeric"});
}
function teamOrdersFor(uid){return orders.filter(o=>o.staffUid===uid||o.moderatorUid===uid).sort((a,b)=>(b.createdAt?.toMillis?.()||new Date(b.createdAt||0).getTime())-(a.createdAt?.toMillis?.()||new Date(a.createdAt||0).getTime()));}
function teamRoleLabel(role){return teamRoleNames[role]||roleNames[role]||role||"Staff";}
async function loadTeamDirectory(){
 const body=$("teamTable");if(!body)return;
 body.innerHTML='<tr><td colspan="6" class="table-empty">Loading team members…</td></tr>';
 try{
  const data=await fetchBossWorkspace();
  try{const management=await staffManagementRequest();staffRoleRecords=Array.isArray(management.roles)?management.roles:[];staffRoleRecords.forEach(role=>{roleNames[role.id]=role.name;rolePermissions[role.id]=role.permissions||[];});}catch(roleError){console.warn("Team role names could not be loaded:",roleError);}
  teamDirectory=(Array.isArray(data.staff)?data.staff:[]).sort((a,b)=>{
   const at=a.createdAt?.toMillis?.()||new Date(a.createdAt||0).getTime(),bt=b.createdAt?.toMillis?.()||new Date(b.createdAt||0).getTime();
   return at-bt||(a.name||"").localeCompare(b.name||"");
  });
  staffCourierAccounts=Array.isArray(data.courierAccounts)?data.courierAccounts:[];
  renderTeamDirectory();
 }catch(error){
  console.error("Team directory:",error);
  body.innerHTML='<tr><td colspan="6" class="table-empty">Could not load team members: '+esc(error.message||"Unknown error")+'</td></tr>';
 }
}
if($("refreshTeamBtn"))$("refreshTeamBtn")?.addEventListener("click",loadTeamDirectory);
function teamFilteredMembers(){
 const q=($("teamSearchInput")?.value||"").trim().toLowerCase(),status=$("teamStatusFilter")?.value||"all",role=$("teamRoleFilter")?.value||"all";
 return teamDirectory.filter(m=>{
  const hay=[m.name,m.email,m.phone,m.role].join(" ").toLowerCase();
  return (!q||hay.includes(q))&&(status==="all"||(status==="active"?m.active===true:m.active!==true))&&(role==="all"||m.role===role);
 });
}
function renderTeamDirectory(){
 const body=$("teamTable"),cards=$("teamCardGrid");if(!body)return;
 const active=teamDirectory.filter(m=>m.active===true).length,now=Date.now(),recent=teamDirectory.filter(m=>{const d=m.createdAt?.toDate?.()||new Date(m.createdAt||0);return !Number.isNaN(d.getTime())&&now-d.getTime()<=30*86400000&&now>=d.getTime();}).length;
 if($("teamTotalCount"))$("teamTotalCount").textContent=teamDirectory.length;
 if($("teamActiveCount"))$("teamActiveCount").textContent=active;
 if($("teamInactiveCount"))$("teamInactiveCount").textContent=teamDirectory.length-active;
 if($("teamRecentCount"))$("teamRecentCount").textContent=recent;
 const roles=[...new Set(teamDirectory.map(m=>m.role).filter(Boolean))];
 const roleSelect=$("teamRoleFilter");
 if(roleSelect){const current=roleSelect.value;roleSelect.innerHTML='<option value="all">All roles</option>'+roles.map(r=>'<option value="'+esc(r)+'">'+esc(teamRoleLabel(r))+'</option>').join("");roleSelect.value=roles.includes(current)?current:"all";}
 const filtered=teamFilteredMembers();
 if($("teamCountText"))$("teamCountText").textContent=filtered.length+" of "+teamDirectory.length+" team member"+(teamDirectory.length===1?"":"s");
 const rowHtml=filtered.map(m=>{
  const index=teamDirectory.indexOf(m),count=teamOrdersFor(m.id).length,photo=m.profilePictureUrl||m.photoURL||"",initial=(m.name||"S").trim().charAt(0).toUpperCase()||"S";
  const avatar=photo?'<span class="team-list-avatar"><img src="'+esc(photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'"><span class="team-list-avatar-fallback" style="display:none">'+esc(initial)+'</span></span>':'<span class="team-list-avatar"><span class="team-list-avatar-fallback">'+esc(initial)+'</span></span>';
  return '<tr><td><strong>#'+String(index+1).padStart(2,"0")+'</strong></td><td><button type="button" class="team-person-link" data-team-profile="'+esc(m.id)+'"><span class="team-person-identity">'+avatar+'<span class="team-person-copy"><strong>'+esc(m.name||"Unnamed staff")+'</strong><small>'+esc(m.email||m.phone||"")+'</small></span></span></button></td><td>'+esc(teamRoleLabel(m.role))+'</td><td><span class="status-pill '+(m.active===true?"confirmed":"cancelled")+'">'+(m.active===true?"Active":"Inactive")+'</span></td><td>'+count+'</td><td><button type="button" class="row-actions" data-team-profile="'+esc(m.id)+'">View profile →</button></td></tr>';
 }).join("");
 body.innerHTML=rowHtml||'<tr><td colspan="6" class="table-empty">No team members match your search or filters.</td></tr>';
 if(cards)cards.innerHTML=filtered.map(m=>{
  const index=teamDirectory.indexOf(m),count=teamOrdersFor(m.id).length,photo=m.profilePictureUrl||m.photoURL||"",initial=(m.name||"S").trim().charAt(0).toUpperCase()||"S";
  const avatar=photo?'<img src="'+esc(photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'"><span class="team-card-avatar-fallback" style="display:none">'+esc(initial)+'</span>':'<span class="team-card-avatar-fallback">'+esc(initial)+'</span>';
  return '<article class="team-member-card"><div class="team-card-top"><span class="team-card-avatar">'+avatar+'</span><span class="status-pill '+(m.active===true?"confirmed":"cancelled")+'">'+(m.active===true?"Active":"Inactive")+'</span></div><h3>'+esc(m.name||"Unnamed staff")+'</h3><p>'+esc(m.email||m.phone||"No contact details")+'</p><div class="team-card-meta"><span>'+esc(teamRoleLabel(m.role))+'</span><span>#'+String(index+1).padStart(2,"0")+'</span></div><div class="team-card-footer"><span>'+count+' orders</span><button type="button" class="row-actions" data-team-profile="'+esc(m.id)+'">View profile →</button></div></article>';
 }).join("");
 if($("teamEmptyState"))$("teamEmptyState").hidden=filtered.length>0;
 [body,cards].forEach(root=>root?.querySelectorAll("[data-team-profile]").forEach(btn=>btn.addEventListener("click",()=>{selectedTeamStaffId=btn.dataset.teamProfile;showPage("staffProfile");})));
}
["teamSearchInput","teamStatusFilter","teamRoleFilter"].forEach(id=>$(id)?.addEventListener(id==="teamSearchInput"?"input":"change",renderTeamDirectory));
$("teamListViewBtn")?.addEventListener("click",()=>{const list=$("teamListView"),grid=$("teamCardGrid");if(!list||!grid)return;list.hidden=false;grid.hidden=true;$("teamListViewBtn").classList.add("active");$("teamGridViewBtn")?.classList.remove("active");$("teamListViewBtn").setAttribute("aria-pressed","true");$("teamGridViewBtn")?.setAttribute("aria-pressed","false");});
$("teamGridViewBtn")?.addEventListener("click",()=>{const list=$("teamListView"),grid=$("teamCardGrid");if(!list||!grid)return;list.hidden=true;grid.hidden=false;$("teamGridViewBtn").classList.add("active");$("teamListViewBtn")?.classList.remove("active");$("teamGridViewBtn").setAttribute("aria-pressed","true");$("teamListViewBtn")?.setAttribute("aria-pressed","false");});
$("teamAddMemberBtn")?.addEventListener("click",()=>{location.href="/users/";});
$("exportTeamBtn")?.addEventListener("click",()=>{const rows=teamFilteredMembers();const csv=[ ["Serial","Name","Email","Phone","Role","Status","Joining Date"],...rows.map((m,i)=>[i+1,m.name||"",m.email||"",m.phone||"",teamRoleLabel(m.role),m.active===true?"Active":"Inactive",teamDate(m.createdAt)]) ];const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';const blob=new Blob(["\uFEFF"+csv.map(row=>row.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="HSB-Team-Members.csv";a.click();URL.revokeObjectURL(url);});
function selectedTeamStaff(){return teamDirectory.find(m=>m.id===selectedTeamStaffId);}
function renderStaffProfile(){
 const target=$("staffProfileContent"),member=selectedTeamStaff();if(!target)return;
 if(!member){target.innerHTML='<div class="empty-state">Staff profile not found. <button class="btn btn-soft" data-team-back>Back to Team Members</button></div>';return;}
 const history=teamOrdersFor(member.id),total=history.reduce((sum,o)=>sum+Number(o.total||o.totalAmount||0),0);
 const permissions=(member.permissions||[]).map(p=>teamPermissionNames[p]||p);
 const assigned=(member.courierAccountIds||[]).map(id=>staffCourierAccounts.find(a=>a.id===id)?.accountName||id);
 const fields=[["Full name",member.name],["Email address",member.email],["Role",teamRoleLabel(member.role)],["Account status",member.active===true?"Active":"Inactive"],["Staff UID",member.id],["Created date",teamDate(member.createdAt,true)],["Created by",member.createdBy||"—"],["Last updated",teamDate(member.updatedAt,true)]];
 const photo=member.profilePictureUrl||member.photoURL||"";
 target.innerHTML='<div class="team-profile-heading"><div class="team-profile-avatar">'+(photo?'<img src="'+esc(photo)+'" alt="Staff profile picture">':esc((member.name||"S").trim().charAt(0).toUpperCase()))+'</div><div><h2>'+esc(member.name||"Unnamed staff")+'</h2><p>'+esc(member.email||"")+'</p><span class="status-pill '+(member.active===true?"confirmed":"cancelled")+'">'+(member.active===true?"Active":"Inactive")+'</span></div><button class="btn btn-primary team-edit-profile-btn" type="button" id="editTeamProfileBtn">Edit profile</button></div><div id="teamProfileEditWrap" class="team-profile-edit-wrap" hidden><form id="teamProfileEditForm"><h3>Edit staff profile</h3><div class="team-profile-edit-grid"><label>Profile picture<input id="teamProfilePicture" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG or WEBP · Maximum 10MB</small></label><div class="team-profile-picture-preview" id="teamProfilePicturePreview">'+(photo?'<img src="'+esc(photo)+'" alt="Current profile picture">':'<span>No picture selected</span>')+'</div><label>Full name<input id="teamProfileName" required maxlength="100" value="'+esc(member.name||"")+'"></label><label>Phone number<input id="teamProfilePhone" type="tel" maxlength="30" value="'+esc(member.phone||"")+'" placeholder="01XXXXXXXXX"></label><label class="team-profile-address-field">Address<textarea id="teamProfileAddress" rows="3" maxlength="500" placeholder="Staff address">'+esc(member.address||"")+'</textarea></label></div><div id="teamProfileEditError" class="form-error" role="alert"></div><div class="modal-actions"><button class="btn btn-soft" type="button" id="cancelTeamProfileEdit">Cancel</button><button class="btn btn-primary" type="submit" id="saveTeamProfileBtn">Save profile</button></div></form></div><div class="team-stat-grid"><article><small>Total orders submitted</small><strong>'+history.length+'</strong></article><article><small>Total order value</small><strong>'+money(total)+'</strong></article><article><small>Permissions assigned</small><strong>'+permissions.length+'</strong></article></div><div class="team-profile-section"><h3>Personal & account information</h3><div class="team-info-grid">'+fields.map(([label,value])=>'<div class="team-info-cell"><small>'+esc(label)+'</small><strong>'+esc(value||"—")+'</strong></div>').join("")+'<div class="team-info-cell"><small>Phone number</small><strong>'+esc(member.phone||"—")+'</strong></div><div class="team-info-cell"><small>Address</small><strong>'+esc(member.address||"—")+'</strong></div></div></div><div class="team-profile-section"><h3>Permissions</h3><div class="team-tag-list">'+(permissions.length?permissions.map(p=>'<span>'+esc(p)+'</span>').join(""):'<span>No permissions assigned</span>')+'</div></div><div class="team-profile-section"><h3>Assigned courier accounts</h3><div class="team-tag-list">'+(assigned.length?assigned.map(p=>'<span>'+esc(p)+'</span>').join(""):'<span>No courier accounts assigned</span>')+'</div></div><div class="team-profile-actions"><button class="btn btn-soft" type="button" data-team-back>← Team Members</button><button class="btn btn-primary" type="button" data-team-history="'+esc(member.id)+'">View complete work history →</button></div>';
 target.querySelector("#editTeamProfileBtn")?.addEventListener("click",()=>{const wrap=$("teamProfileEditWrap");wrap.hidden=!wrap.hidden;});
 target.querySelector("#cancelTeamProfileEdit")?.addEventListener("click",()=>{$("teamProfileEditWrap").hidden=true;$("teamProfileEditError").textContent="";});
 target.querySelector("#teamProfilePicture")?.addEventListener("change",event=>{const file=event.target.files?.[0],preview=$("teamProfilePicturePreview");if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){$("teamProfileEditError").textContent="Choose a JPG, PNG or WEBP image up to 10MB.";event.target.value="";return;}preview.innerHTML='<img src="'+URL.createObjectURL(file)+'" alt="Selected profile picture">';});
 target.querySelector("#teamProfileEditForm")?.addEventListener("submit",async event=>{
  event.preventDefault();const error=$("teamProfileEditError"),button=$("saveTeamProfileBtn");error.textContent="";
  const name=$("teamProfileName").value.trim(),phone=$("teamProfilePhone").value.trim(),address=$("teamProfileAddress").value.trim(),file=$("teamProfilePicture").files?.[0];
  if(!name){error.textContent="Staff name is required.";return;}
  button.disabled=true;button.textContent=file?"Uploading & saving…":"Saving…";
  try{
   const payload={name,phone,address,updatedAt:serverTimestamp(),profileUpdatedBy:auth.currentUser?.uid||""};
   if(file)payload.profilePictureUrl=await uploadCloudinaryFile(file,"hsb-management/staff-profiles");
   await updateDoc(doc(db,"users",member.id),payload);
   Object.assign(member,{name,phone,address,...(payload.profilePictureUrl?{profilePictureUrl:payload.profilePictureUrl}:{})});
   const staff=staffMembers.find(x=>x.id===member.id);if(staff)Object.assign(staff,{name,phone,address,...(payload.profilePictureUrl?{profilePictureUrl:payload.profilePictureUrl}:{})});
   toast("Staff profile updated.");renderTeamDirectory();renderStaffProfile();
  }catch(err){console.error("Staff profile update:",err);error.textContent=err.message||"Could not update staff profile. Check Firestore Rules and Cloudinary upload settings.";}
  finally{button.disabled=false;button.textContent="Save profile";}
 });

 target.querySelector("[data-team-back]")?.addEventListener("click",()=>showPage("team"));
 target.querySelector("[data-team-history]")?.addEventListener("click",()=>showPage("staffHistory"));
}
function renderStaffHistory(){
 const member=selectedTeamStaff(),target=$("staffHistoryContent");if(!target)return;
 if(!member){target.innerHTML='<div class="empty-state">Select a staff member from Team Members first.</div>';return;}
 const history=teamOrdersFor(member.id);
 target.innerHTML='<div class="team-history-heading"><div><h2>'+esc(member.name||"Staff")+'</h2><p>'+esc(member.email||"")+' · '+history.length+' recorded order(s)</p></div><button type="button" class="btn btn-soft" data-profile-back>← Staff profile</button></div><div class="team-history-list">'+(history.length?history.map(o=>{
  const customer=o.customerName||o.customer?.name||o.name||"Customer",status=(o.status||"pending").toLowerCase();
  return '<article class="team-history-card"><div class="team-history-card-top"><div><strong>Order '+esc(o.orderNumber||o.id.slice(0,10))+'</strong><small>'+teamDate(o.createdAt,true)+'</small></div><span class="status-pill '+(status==="cancelled"?"cancelled":status==="confirmed"||status==="delivered"?"confirmed":"pending")+'">'+esc(status)+'</span></div><div class="team-history-meta"><span>Customer: <strong>'+esc(customer)+'</strong></span><span>Phone: <strong>'+esc(o.customerPhone||o.phone||"—")+'</strong></span><span>Items: <strong>'+(Array.isArray(o.items)?o.items.length:0)+'</strong></span><span>Total: <strong>'+money(o.total||o.totalAmount)+'</strong></span></div><button type="button" class="row-actions" data-history-order="'+esc(o.id)+'">Open order details →</button></article>';
 }).join(""):'<div class="empty-state">No order activity has been recorded for this staff member yet.</div>')+'</div>';
 target.querySelector("[data-profile-back]")?.addEventListener("click",()=>showPage("staffProfile"));
 target.querySelectorAll("[data-history-order]").forEach(btn=>btn.addEventListener("click",()=>{navigateAdminPage("/order-details/?order="+encodeURIComponent(btn.dataset.historyOrder));}));
}

/* Courier account management: multiple accounts per provider */
/* courierAccounts and courierFields are initialized with global workspace state above. */
function resetCourierForm(){
  $("courierForm").reset();$("courierEditId").value="";$("courierEnabled").checked=true;$("courierCustomProviderWrap").hidden=true;$("courierCustomProvider").required=false;
  $("courierFormTitle").textContent="Add courier account";$("saveCourierBtn").textContent="Save courier account";
  $("cancelCourierEdit").hidden=true;$("courierFormError").textContent="";
}
function courierValue(id){return $(id).value.trim();}
function syncCourierProvider(){const custom=$("courierProvider").value==="Other";$("courierCustomProviderWrap").hidden=!custom;$("courierCustomProvider").required=custom;if(!custom)$("courierCustomProvider").value="";}
async function loadCourierAccounts(){
 $("courierAccountsList").innerHTML='<div class="empty-state">Loading courier accounts…</div>';
 try{
  const data=await fetchBossWorkspace();
  courierAccounts=(Array.isArray(data.courierAccounts)?data.courierAccounts:[]).sort((a,b)=>(a.provider||"").localeCompare(b.provider||"")||(a.accountName||"").localeCompare(b.accountName||""));
  renderCourierAccounts();
 }catch(error){
  console.error("Courier accounts:",error);
  $("courierListSummary").textContent="Unable to load accounts";
  $("courierAccountsList").innerHTML='<div class="empty-state">Could not load saved courier accounts: '+esc(error.message||"Unknown error")+'</div>';
 }
}
function renderCourierAccounts(){
  $("courierAccountCount").textContent=courierAccounts.length+" account"+(courierAccounts.length===1?"":"s");
  $("courierListSummary").textContent=courierAccounts.length+" saved merchant account"+(courierAccounts.length===1?"":"s");
  if(!courierAccounts.length){$("courierAccountsList").innerHTML='<div class="empty-state">No courier accounts added yet. Add your first account using the form.</div>';return;}
  $("courierAccountsList").innerHTML=courierAccounts.map(a=>{
    const fields=courierFields.filter(k=>String(a[k]||"").trim()).length;
    return '<article class="courier-account-card"><div class="courier-account-top"><div><span class="courier-provider">'+esc(a.provider||"Courier")+'</span><h3>'+esc(a.accountName||"Unnamed account")+'</h3><small>'+"API credentials saved"+'</small></div><span class="status-pill '+(a.enabled?"confirmed":"cancelled")+'">'+(a.enabled?"Enabled":"Disabled")+'</span></div><div class="courier-account-meta"><span>'+fields+' credential field'+(fields===1?"":"s")+' saved</span><span>Account ID: '+esc(a.id.slice(0,8))+'…</span></div><div class="courier-account-actions"><button type="button" class="btn btn-soft" data-edit-courier="'+esc(a.id)+'">Edit account</button><button type="button" class="btn btn-soft" data-toggle-courier="'+esc(a.id)+'">'+(a.enabled?"Disable":"Enable")+'</button><button type="button" class="btn btn-danger-soft" data-delete-courier="'+esc(a.id)+'">Remove</button></div></article>';
  }).join("");
  // Bind each rendered action button directly; avoid relying on document-level delegation.
  $("courierAccountsList").querySelectorAll("[data-edit-courier]").forEach(button=>{
    button.addEventListener("click",event=>{event.preventDefault();editCourierAccount(button.dataset.editCourier);});
  });
  $("courierAccountsList").querySelectorAll("[data-toggle-courier]").forEach(button=>{
    button.addEventListener("click",async event=>{
      event.preventDefault();const account=courierAccounts.find(item=>item.id===button.dataset.toggleCourier);if(!account)return;
      button.disabled=true;button.textContent="Updating…";
      try{await adminCourierRequest("PATCH",{enabled:account.enabled!==true},account.id);await loadCourierAccounts();toast(account.enabled?"Courier account disabled.":"Courier account enabled.");}
      catch(error){console.error("Courier status update failed:",error);alert("Status update failed: "+(error.message||"Unknown error"));button.disabled=false;button.textContent=account.enabled?"Disable":"Enable";}
    });
  });
  $("courierAccountsList").querySelectorAll("[data-delete-courier]").forEach(button=>{
    button.addEventListener("click",async event=>{
      event.preventDefault();const account=courierAccounts.find(item=>item.id===button.dataset.deleteCourier);if(!account)return;
      if(!confirm("Remove courier account "+(account.accountName||account.provider)+"? This cannot be undone."))return;
      button.disabled=true;button.textContent="Removing…";
      try{await adminCourierRequest("DELETE",{},account.id);courierAccounts=courierAccounts.filter(item=>item.id!==account.id);renderCourierAccounts();toast("Courier account removed.");}
      catch(error){console.error("Courier delete failed:",error);alert("Delete failed: "+(error.message||"Unknown error"));button.disabled=false;button.textContent="Remove";}
    });
  });
}
function editCourierAccount(id){
  const a=courierAccounts.find(x=>x.id===id);if(!a)return;
  $("courierEditId").value=id;const known=[...$("courierProvider").options].some(o=>o.value===a.provider);$("courierProvider").value=known?a.provider:"Other";syncCourierProvider();if(!known)$("courierCustomProvider").value=a.provider||"";$("courierAccountName").value=a.accountName||"";
  for(const key of courierFields){const el=$("courier"+key.charAt(0).toUpperCase()+key.slice(1));if(el)el.value=a[key]||"";}
  $("courierEnabled").checked=a.enabled===true;$("courierFormTitle").textContent="Edit courier account";$("saveCourierBtn").textContent="Update courier account";$("cancelCourierEdit").hidden=false;$("courierFormError").textContent="";
  window.scrollTo({top:0,behavior:"smooth"});
}
async function saveCourierAccount(event){
 if(event){event.preventDefault();event.stopPropagation();}
 const form=$("courierForm"),errorBox=$("courierFormError"),button=$("saveCourierBtn");
 if(!form||!button)return;
 errorBox.textContent="";
 const providerSelect=courierValue("courierProvider");
 const provider=providerSelect==="Other"?courierValue("courierCustomProvider"):providerSelect;
 const accountName=courierValue("courierAccountName");
 if(!provider||!accountName){errorBox.textContent="Select a courier provider and enter an account name.";return;}
 const payload={provider,accountName,enabled:$("courierEnabled").checked};
 for(const key of courierFields)payload[key]=courierValue("courier"+key.charAt(0).toUpperCase()+key.slice(1));
 if(!payload.apiKey||!payload.appSecret){errorBox.textContent="API Key and Secret Key are required.";return;}
 const id=$("courierEditId").value;
 button.disabled=true;button.textContent=id?"Updating…":"Saving…";
 try{
  const result=id?await adminCourierRequest("PATCH",payload,id):await adminCourierRequest("POST",payload);
  if(result&&result.error)throw new Error(result.error);
  resetCourierForm();
  await loadCourierAccounts();
  toast(id?"Courier account updated.":"Courier account saved.");
 }catch(error){
  console.error("Courier save failed:",error);
  errorBox.textContent=error.message||"Could not save courier account.";
 }finally{
  button.disabled=false;
  button.textContent=$("courierEditId").value?"Update courier account":"Save courier account";
 }
}
if($("courierForm")){
 $("courierForm")?.addEventListener("submit",saveCourierAccount);
 $("courierProvider")?.addEventListener("change",syncCourierProvider);
 $("cancelCourierEdit")?.addEventListener("click",resetCourierForm);
 $("refreshCouriers")?.addEventListener("click",loadCourierAccounts);
}
