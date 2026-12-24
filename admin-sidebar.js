(function(){
"use strict";
const mount=document.getElementById("sidebarMount");
if(!mount)return;
const embedded=window.self!==window.top||new URLSearchParams(location.search).get("embedded")==="1";
if(embedded){
 mount.innerHTML='<aside id="sidebar" aria-hidden="true" style="display:none!important"><span id="sidebarEmail">Administrator</span><span id="orderNavCount">0</span></aside>';
 return;
}
const items=[
 ["dashboard","▦","Dashboard","index.html"],
 ["ai","✦","AI Assistant","index.html?view=ai"],
 ["orders","▤","Orders","orders.html"],
 ["statement","▥","Statement","statement.html"],
 ["products","◫","Products","products.html"],
 ["users","♙","Users & Permissions","users.html"],
 ["team","☷","Team Members","team.html"],
 ["couriers","⇄","Courier Integration","courier-integrations.html"]
];
const p=location.pathname.split("/").pop()||"index.html",v=new URLSearchParams(location.search).get("view");
const active=v==="ai"?"ai":p==="statement.html"?"statement":p==="orders.html"||p==="order-details.html"?"orders":p==="products.html"||p==="add-product.html"?"products":p==="users.html"?"users":p==="courier-integrations.html"?"couriers":(v==="team"||p==="team.html")?"team":"dashboard";
const links=items.map(([k,i,l,u])=>'<a class="hsb-nav-link '+(k===active?"active":"")+'" href="'+u+'" data-page="'+k+'" '+(k===active?'aria-current="page"':"")+'><span class="hsb-nav-icon" aria-hidden="true">'+i+'</span><span>'+l+'</span>'+(k==="orders"?'<span class="hsb-nav-count" id="orderNavCount">0</span>':"")+'</a>').join("");
mount.innerHTML='<aside id="sidebar" class="hsb-admin-sidebar" aria-label="Admin main navigation"><a class="hsb-brand" href="index.html"><span class="hsb-brand-mark">H</span><span class="hsb-brand-copy"><strong>HSB.</strong><small>MANAGEMENT</small></span></a><div class="hsb-nav-caption">WORKSPACE</div><nav class="hsb-nav">'+links+'</nav><div class="hsb-sidebar-bottom"><div class="hsb-help-card"><strong>✦ Stay organised</strong><p>Your business overview, all in one place.</p></div><div class="hsb-profile"><span class="hsb-profile-avatar">A</span><span class="hsb-profile-info"><strong>Main Admin</strong><small id="sidebarEmail">Administrator</small></span></div><div class="hsb-sidebar-foot">HSB MANAGEMENT · ADMIN WORKSPACE</div></div></aside>';
const overlay=document.createElement("button");overlay.type="button";overlay.id="hsbAdminSidebarOverlay";overlay.setAttribute("aria-label","Close navigation");document.body.appendChild(overlay);
const side=document.getElementById("sidebar"),menu=document.getElementById("adminShellMobileMenu");
function close(){side.classList.remove("open");overlay.classList.remove("visible");menu?.setAttribute("aria-expanded","false");}
function toggle(){const on=!side.classList.contains("open");side.classList.toggle("open",on);overlay.classList.toggle("visible",on);menu?.setAttribute("aria-expanded",String(on));}
overlay.addEventListener("click",close);menu?.addEventListener("click",toggle);document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
window.addEventListener("resize",()=>{if(innerWidth>700)close();});
document.addEventListener("click",e=>{if(e.target.closest("#sidebar a"))close();});
})();