(function(){
"use strict";
const params=new URLSearchParams(location.search);
const embedded=window.self!==window.top||params.get("embedded")==="1";
if(embedded){
 document.body.classList.add("admin-embedded");
 let guard=document.getElementById("adminEmbeddedLayoutFix");
 if(!guard){guard=document.createElement("style");guard.id="adminEmbeddedLayoutFix";guard.textContent="html,body{width:100%!important;min-width:0!important;overflow-x:hidden!important}#appShell{display:block!important;width:100%!important;min-height:100vh!important}.main-area{margin:0!important;width:100%!important;min-height:100vh!important}.topbar{width:100%!important}#sidebarMount,#sidebarOverlay,#mobileMenu,.mobile-bottom-nav{display:none!important}";document.head.appendChild(guard);}
 const mount=document.getElementById("sidebarMount");if(mount)mount.innerHTML='<aside id="sidebar" aria-hidden="true" style="display:none!important"><span id="sidebarEmail">Administrator</span><span id="orderNavCount">0</span></aside>';
 const page=location.pathname.split("/").pop()||"index.html";
 if(page==="statement.html")import("./statement.js?v=20261223-05");else import("./app.js?v=20261224-03");
 return;
}
const app=document.getElementById("appShell"),main=app?.querySelector(".main-area");
if(!app||!main)return;
app.classList.remove("hidden");
const menu=document.createElement("button");menu.id="adminShellMobileMenu";menu.type="button";menu.setAttribute("aria-label","Open navigation");menu.setAttribute("aria-expanded","false");menu.textContent="☰";document.body.appendChild(menu);
const persistentSidebar=document.getElementById("sidebar");
const sidebarOverlay=document.getElementById("hsbAdminSidebarOverlay");
function togglePersistentSidebar(){const open=!persistentSidebar?.classList.contains("open");persistentSidebar?.classList.toggle("open",open);sidebarOverlay?.classList.toggle("visible",open);menu.setAttribute("aria-expanded",String(open));}
function closePersistentSidebar(){persistentSidebar?.classList.remove("open");sidebarOverlay?.classList.remove("visible");menu.setAttribute("aria-expanded","false");}
menu.addEventListener("click",togglePersistentSidebar);
sidebarOverlay?.addEventListener("click",closePersistentSidebar);
document.addEventListener("keydown",event=>{if(event.key==="Escape")closePersistentSidebar();});
document.addEventListener("click",event=>{if(event.target.closest("#sidebar a"))closePersistentSidebar();});
const host=document.createElement("div");host.id="adminFrameHost";
const frame=document.createElement("iframe");frame.id="adminContentFrame";frame.title="HSB Management workspace";host.appendChild(frame);main.replaceChildren(host);
function clean(input){const u=new URL(input,location.href);u.searchParams.delete("embedded");return u.pathname+u.search+u.hash;}
function setActive(input){const u=new URL(input,location.href),p=u.pathname.split("/").pop(),v=u.searchParams.get("view");const key=v==="ai"?"ai":p==="statement.html"?"statement":p==="orders.html"||p==="order-details.html"?"orders":p==="products.html"||p==="add-product.html"?"products":p==="users.html"?"users":p==="courier-integrations.html"?"couriers":v==="team"?"team":"dashboard";document.querySelectorAll("#sidebar .hsb-nav-link").forEach(a=>{const yes=a.dataset.page===key;a.classList.toggle("active",yes);if(yes)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});}
function navigate(input,push){const u=new URL(input,location.href);if(u.origin!==location.origin)return;const path=clean(u.href);if(push)history.pushState({},"",path);const inner=new URL(path,location.origin);inner.searchParams.set("embedded","1");frame.src=inner.href;setActive(path);}
frame.addEventListener("load",()=>{try{const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").pop()==="login.html"){location.replace(u.pathname+u.search+u.hash);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);setActive(path);}catch(e){}});
document.addEventListener("click",e=>{const a=e.target.closest("#sidebar a[href]");if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;const p=u.pathname.split("/").pop();if(!["index.html","orders.html","products.html","add-product.html","users.html","courier-integrations.html","order-details.html","statement.html"].includes(p))return;e.preventDefault();navigate(u.href,true);},true);
window.addEventListener("popstate",()=>navigate(location.href,false));
navigate(location.href,false);
})();