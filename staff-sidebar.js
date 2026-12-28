import {getApps,initializeApp} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
const embedded=window.self!==window.top||new URLSearchParams(location.search).get("embedded")==="1";
if(!embedded){
 const cfg={apiKey:"AIzaSyD0uAKrik-YSl6NJW28f186XIDhNExqB9I",authDomain:"hsb-management.firebaseapp.com",projectId:"hsb-management",storageBucket:"hsb-management.firebasestorage.app",messagingSenderId:"43962072905",appId:"1:43962072905:web:66441eab2e4ddd79afe498"};
 const app=getApps().length?getApps()[0]:initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);
 const menu=[{id:"dashboard",label:"Dashboard",icon:"▦",url:"/staff/",always:true},{id:"order-entry",label:"Order Entry",icon:"＋",url:"/order-entry/",perms:["orders.create"]},{id:"my-orders",label:"My Orders",icon:"▤",url:"/my-orders/",perms:["orders.create","orders.view","orders.update"]},{id:"orders",label:"Orders",icon:"▤",url:"/staff/",perms:["orders.view"]},{id:"products",label:"Products",icon:"◫",url:"/staff/",perms:["products.view","products.manage"]},{id:"team",label:"Team members",icon:"♙",url:"/staff/",perms:["users.view"]},{id:"leads",label:"Lead Management",icon:"◎",url:"/leads/",perms:["leads.view","leads.create","leads.edit","leads.transfer","leads.view_all"]},{id:"courier",label:"Courier Integration",icon:"⇧",url:"/staff/?view=courier",perms:["orders.create","orders.view","orders.update"]},{id:"statement",label:"My Statement",icon:"▧",url:"/staff/?view=statement",perms:["orders.create","orders.view","orders.update"]}];
 const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function ensureLayout(profile){
  let appRoot=document.querySelector(".staff-app");
  if(!appRoot){appRoot=document.createElement("div");appRoot.className="staff-app";const header=document.querySelector(".mo-top,.ov-top"),main=document.querySelector(".mo-wrap,.ov-wrap");if(header&&main){header.parentNode.insertBefore(appRoot,header);appRoot.append(header,main);}else document.body.prepend(appRoot);}
  let aside=document.querySelector(".staff-sidebar");
  if(!aside){aside=document.createElement("aside");aside.className="staff-sidebar";appRoot.prepend(aside);}
  aside.classList.add("staff-shared-sidebar");
  const page=location.pathname.split("/").filter(Boolean).pop()||"staff";
  const active=page==="order-entry"?"order-entry":page==="my-orders"||page==="order-view"?"my-orders":page==="leads"?"leads":"dashboard";
  const perms=Array.isArray(profile.permissions)?profile.permissions:[];
  const allowed=menu.filter(m=>m.always||m.perms.some(p=>perms.includes(p)));
  if(!aside.dataset.sidebarV2){
   const nav=allowed.map(m=>m.id==="dashboard"||["orders","products","team","courier","statement"].includes(m.id)
    ?'<button type="button" data-staff-page="'+m.id+'" class="'+(m.id===active?"active":"")+'"><span class="nav-icon">'+m.icon+'</span><span class="nav-text">'+m.label+'</span></button>'
    :'<a href="'+m.url+'" class="'+(m.id===active?"active":"")+'"><span class="nav-icon">'+m.icon+'</span><span class="nav-text">'+m.label+'</span></a>').join("");
   aside.innerHTML='<a class="staff-brand" href="/staff/" data-staff-page="dashboard"><span class="brand-mark">H</span><span class="staff-brand-copy"><strong>HSB<span>.</span></strong><small>MANAGEMENT</small></span></a><div class="staff-work-label">MY WORKSPACE</div><nav class="staff-nav" id="staffNav">'+nav+'</nav><div class="staff-sidebar-bottom"><div class="staff-help-card"><strong>✦ Stay organised</strong><p>Your work overview, all in one place.</p></div><div class="staff-user-chip"><div class="staff-user-avatar" id="staffAvatar">'+esc((profile.name||"S").trim().charAt(0).toUpperCase())+'</div><div class="staff-user-meta"><strong id="staffSideName">'+esc(profile.name||"Staff member")+'</strong><small id="staffSideRole">'+esc(profile.role||"Staff")+'</small></div></div><div class="staff-sidebar-foot">HSB MANAGEMENT · STAFF WORKSPACE</div></div>';
   aside.dataset.sidebarV2="1";
  }
  const content=document.querySelector(".staff-main,.mo-wrap,.ov-wrap");if(content){content.classList.add("staff-shared-content");}
  const overlay=document.querySelector(".staff-shared-overlay")||document.createElement("div");overlay.className="staff-shared-overlay";if(!overlay.isConnected)document.body.append(overlay);
  const close=()=>{aside.classList.remove("open");overlay.classList.remove("visible");};
  overlay.addEventListener("click",close);
  if(!document.getElementById("staffShellMenu")){const b=document.createElement("button");b.id="staffShellMenu";b.type="button";b.textContent="☰";b.setAttribute("aria-label","Open staff navigation");document.body.append(b);b.addEventListener("click",()=>{aside.classList.add("open");overlay.classList.add("visible");});}
  if(!document.querySelector("#staffSharedAdminMobileNav")){
   const icons={
    "order-entry":'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    "my-orders":'<svg viewBox="0 0 24 24"><path d="M8 4h8l3 3v13H5V4zM8 4v5h8V4M8 13h8M8 17h5"/></svg>',
    "orders":'<svg viewBox="0 0 24 24"><path d="M8 4h8l3 3v13H5V4zM8 4v5h8V4M8 13h8M8 17h5"/></svg>',
    "products":'<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-7.5 4.8 7.5 4.4 7.5-4.4M12 12.2V21"/></svg>',
    "dashboard":'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>',
    "team":'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.8 20c.5-3.3 2.7-5 6.2-5s5.7 1.7 6.2 5M16 5.2a3.5 3.5 0 0 1 0 6.7M17 15c2.4.5 3.8 2.1 4.2 5"/></svg>',
    "more":'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
    "leads":'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c.4-3.3 2.4-5 6-5 2 0 3.5.5 4.6 1.6M16 13l2 2 4-4"/></svg>',
    "courier":'<svg viewBox="0 0 24 24"><path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z"/><circle cx="7.5" cy="19" r="1.8"/><circle cx="17.5" cy="19" r="1.8"/></svg>',
    "statement":'<svg viewBox="0 0 24 24"><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/></svg>'
   };
   const quick=[allowed.find(m=>m.id==="order-entry"),allowed.find(m=>m.id==="my-orders"),allowed.find(m=>m.id==="dashboard"),allowed.find(m=>m.id==="orders")];
   const nav=document.createElement("nav");nav.id="staffSharedAdminMobileNav";nav.className="staff-shared-mobile-nav";nav.setAttribute("aria-label","Staff mobile navigation");
   nav.innerHTML=quick.map((m,i)=>m?'<a href="'+m.url+'" class="hsb-mobile-tab '+(i===2?"dashboard ":"")+(m.id===active?"active":"")+'">'+(icons[m.id]||icons.more)+'<span>'+(i===2?"Home":m.label)+'</span></a>':'<span class="hsb-mobile-tab empty"></span>').join("")+'<button type="button" class="hsb-mobile-tab" id="staffSharedMoreToggle">'+icons.more+'<span>More</span></button>';
   document.body.append(nav);
   const more=document.createElement("div");more.id="staffSharedMoreMenu";
   more.innerHTML=allowed.filter(m=>!["dashboard","order-entry","my-orders","orders"].includes(m.id)).map(m=>'<a class="hsb-mobile-more-link '+(m.id===active?"active":"")+'" href="'+m.url+'">'+(icons[m.id]||icons.more)+'<span>'+m.label+'</span></a>').join("");
   document.body.append(more);
   nav.addEventListener("click",e=>{if(e.target.closest("#staffSharedMoreToggle"))more.classList.toggle("open");});
   document.addEventListener("click",e=>{if(!e.target.closest("#staffSharedMoreMenu")&&!e.target.closest("#staffSharedMoreToggle"))more.classList.remove("open");});
  }
  document.body.classList.add("staff-shared-ready");
  document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
 }
 onAuthStateChanged(auth,async user=>{if(!user){location.replace("/login/");return;}try{const snap=await getDoc(doc(db,"users",user.uid));if(!snap.exists()||snap.data().active!==true||snap.data().role==="boss"){location.replace("/login/?error=no-access");return;}ensureLayout(snap.data());}catch(e){console.error("Staff navigation:",e);}});
}