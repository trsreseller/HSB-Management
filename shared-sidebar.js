(function(){
"use strict";
const mount=document.getElementById("sidebarMount");
if(!mount)return;

/* The parent admin shell owns the only visible navigation.
   Embedded pages receive only hidden compatibility elements required by app.js. */
if(window.self!==window.top||new URLSearchParams(location.search).get("embedded")==="1"){
 mount.innerHTML='<aside id="sidebar" aria-hidden="true" style="display:none!important"><span id="sidebarEmail">Administrator</span></aside>';
 document.getElementById("sidebarOverlay")?.remove();
 document.getElementById("mobileMenu")?.remove();
 document.querySelector(".mobile-bottom-nav")?.remove();
 return;
}

const items=[
 ["dashboard","▦","Dashboard","index.html"],\n ["ai","✦","AI Assistant","index.html?view=ai"],
 ["orders","▤","Orders","orders.html"],
 ["statement","▥","Statement","statement.html"],
 ["products","◫","Products","products.html"],
 ["users","♙","Users & Permissions","users.html"],
 ["team","☷","Team Name","index.html?view=team"],
 ["couriers","⇄","Courier Integration","courier-integrations.html"]
];
const current=location.pathname.split("/").pop()||"index.html";
const view=new URLSearchParams(location.search).get("view");
const active=view==="ai"?"ai":current==="statement.html"?"statement":current==="orders.html"?"orders":current==="products.html"||current==="add-product.html"?"products":current==="users.html"?"users":current==="courier-integrations.html"?"couriers":view==="team"?"team":"dashboard";
const links=items.map(([key,icon,label,url])=>'<a class="nav-link '+(active===key?"active":"")+'" href="'+url+'" data-page="'+key+'" '+(active===key?'aria-current="page"':"")+'><span class="nav-icon" aria-hidden="true">'+icon+'</span><span class="nav-label">'+label+'</span>'+(key==="orders"?'<span class="nav-count" id="orderNavCount">0</span>':"")+'</a>').join("");
mount.innerHTML='<aside class="sidebar" id="sidebar" aria-label="Main navigation"><a class="sidebar-brand" href="index.html"><span class="brand-mark">H</span><span class="brand-copy"><strong>HSB<span>.</span></strong><small>MANAGEMENT</small></span></a><div class="sidebar-section-label">WORKSPACE</div><nav class="side-nav">'+links+'</nav><div class="sidebar-bottom"><div class="sidebar-help"><span class="help-icon">✦</span><strong>Stay organised</strong><p>Your business overview, all in one place.</p></div><div class="profile-mini"><span class="avatar">A</span><span class="profile-info"><strong>Main Admin</strong><small id="sidebarEmail">Administrator</small></span><span class="profile-status" title="Administrator account active"></span></div><div class="sidebar-footer">HSB MANAGEMENT <span>ADMIN WORKSPACE</span></div></div></aside>';
let overlay=document.getElementById("sidebarOverlay");
if(!overlay){overlay=document.createElement("button");overlay.type="button";overlay.id="sidebarOverlay";overlay.className="sidebar-overlay";overlay.setAttribute("aria-label","Close navigation menu");document.body.appendChild(overlay);}
const sidebar=document.getElementById("sidebar"),menu=document.getElementById("mobileMenu");
function close(){sidebar.classList.remove("open");overlay.classList.remove("visible");menu?.setAttribute("aria-expanded","false");}
function toggle(){const open=!sidebar.classList.contains("open");sidebar.classList.toggle("open",open);overlay.classList.toggle("visible",open);menu?.setAttribute("aria-expanded",String(open));}
menu?.addEventListener("click",event=>{event.preventDefault();toggle();});
overlay.addEventListener("click",close);
document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
sidebar.querySelectorAll(".nav-link").forEach(link=>link.addEventListener("click",()=>{close();}));
window.addEventListener("resize",()=>{if(window.innerWidth>700)close();});
const email=document.getElementById("sidebarEmail");if(email&&window.__HSB_ADMIN_EMAIL__)email.textContent=window.__HSB_ADMIN_EMAIL__;
})();