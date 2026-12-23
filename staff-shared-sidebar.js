import {getApps,initializeApp} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
const cfg={apiKey:"AIzaSyD0uAKrik-YSl6NJW28f186XIDhNExqB9I",authDomain:"hsb-management.firebaseapp.com",projectId:"hsb-management",storageBucket:"hsb-management.firebasestorage.app",messagingSenderId:"43962072905",appId:"1:43962072905:web:66441eab2e4ddd79afe498"};
const app=getApps().length?getApps()[0]:initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);
const menu=[{id:"dashboard",label:"Dashboard",icon:"▦",url:"staff.html",perms:[]},{id:"order-entry",label:"Order Entry",icon:"＋",url:"order-entry.html",perms:["orders.create"]},{id:"my-orders",label:"My Orders",icon:"▤",url:"my-orders.html",perms:["orders.create","orders.view","orders.update"]},{id:"orders",label:"Orders",icon:"▤",url:"staff.html",perms:["orders.view","orders.update"]},{id:"products",label:"Products",icon:"◫",url:"staff.html",perms:["products.view","products.manage"]},{id:"team",label:"Team members",icon:"♙",url:"staff.html",perms:["users.view"]}];
const path=location.pathname.split("/").pop()||"staff.html",isDashboard=path==="staff.html",active=path==="order-entry.html"?"order-entry":path==="my-orders.html"||path==="order-view.html"?"my-orders":"dashboard";
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function build(profile){
 const perms=Array.isArray(profile.permissions)?profile.permissions:[],allowed=menu.filter(m=>!m.perms.length||m.perms.some(p=>perms.includes(p)));
 let aside=document.querySelector(".staff-sidebar");
 if(!aside){
  aside=document.createElement("aside");aside.className="staff-shared-sidebar";
  let shell=document.querySelector(".staff-app");
  if(!shell){shell=document.createElement("div");shell.className="staff-app";const header=document.querySelector(".mo-top,.ov-top"),main=document.querySelector(".mo-wrap,.ov-wrap");if(header&&main){header.parentNode.insertBefore(shell,header);shell.append(header,main);}}
  shell?.prepend(aside);
  aside.innerHTML='<a class="staff-shared-brand" href="staff.html"><span class="brand-mark">H</span><span><strong>HSB<span style="color:#6558e8">.</span></strong><small>MANAGEMENT</small></span></a><div class="staff-shared-label">MY WORKSPACE</div><nav class="staff-shared-links">'+allowed.map(m=>'<a href="'+m.url+'" class="'+(m.id===active?"active":"")+'"><span class="nav-icon">'+m.icon+'</span>'+m.label+'</a>').join("")+'</nav><div class="staff-shared-user"><div class="staff-shared-avatar">'+esc((profile.name||"S").trim().charAt(0).toUpperCase())+'</div><div><strong>'+esc(profile.name||"Staff")+'</strong><small>'+esc(profile.role||"Staff")+'</small></div></div>';
 }
 aside.classList.add("staff-shared-sidebar");
 document.body.classList.add("staff-shared-ready");
 const content=document.querySelector(".staff-main,.mo-wrap,.ov-wrap");if(content)content.classList.add("staff-shared-content");
 const header=document.querySelector(".staff-topbar,.mo-top,.ov-top");
 if(header&&!header.querySelector(".staff-shared-menu-btn")){const b=document.createElement("button");b.className="staff-shared-menu-btn";b.type="button";b.textContent="☰";b.setAttribute("aria-label","Open menu");header.prepend(b);}
 let overlay=document.querySelector(".staff-shared-overlay");if(!overlay){overlay=document.createElement("div");overlay.className="staff-shared-overlay";document.body.append(overlay);}
 const close=()=>{aside.classList.remove("open");overlay.classList.remove("visible")};
 header?.querySelector(".staff-shared-menu-btn")?.addEventListener("click",()=>{aside.classList.add("open");overlay.classList.add("visible")});
 overlay.addEventListener("click",close);document.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
 if(!isDashboard&&!document.querySelector(".staff-shared-mobile-nav")){const nav=document.createElement("nav");nav.className="staff-shared-mobile-nav";const picks=[allowed.find(m=>m.id==="order-entry"),allowed.find(m=>m.id==="my-orders"),allowed.find(m=>m.id==="dashboard"),allowed.find(m=>m.id==="orders"),allowed.find(m=>m.id==="products")];nav.innerHTML=picks.map((m,i)=>m?'<a href="'+m.url+'" class="'+(i===2?"home ":"")+(m.id===active?"active":"")+'"><span>'+(i===2?"⌂":m.icon)+'</span>'+(i===2?"Home":m.label)+'</a>':'<span></span>').join("");document.body.append(nav);}
}
onAuthStateChanged(auth,async user=>{if(!user){location.replace("login.html");return;}try{const snap=await getDoc(doc(db,"users",user.uid));if(!snap.exists()||snap.data().active!==true||snap.data().role==="boss"){location.replace("login.html?error=no-access");return;}build(snap.data());}catch(e){console.error("Staff sidebar:",e);}});
