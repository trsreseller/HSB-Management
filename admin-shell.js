(function(){
"use strict";
const params=new URLSearchParams(location.search);
if(window.self!==window.top||params.get("embedded")==="1"){
 document.body.classList.add("admin-embedded");
 /* Keep sidebar DOM for app.js references, but force-hide its visual container in the iframe. */
 const embeddedSidebar=document.getElementById("sidebarMount");
 if(embeddedSidebar)embeddedSidebar.style.setProperty("display","none","important");
 const embeddedOverlay=document.getElementById("sidebarOverlay");
 if(embeddedOverlay)embeddedOverlay.style.setProperty("display","none","important");
 const embeddedMenu=document.getElementById("mobileMenu");
 if(embeddedMenu)embeddedMenu.style.setProperty("display","none","important");
 const page=location.pathname.split("/").pop()||"index.html";
 if(page==="statement.html") import("./statement.js?v=20261223-03");
 else import("./app.js?v=20261223-17");
 return;
}
const app=document.getElementById("appShell"),main=document.querySelector("#appShell .main-area");
if(!app||!main)return;
app.classList.remove("hidden");
const mobileButton=document.createElement("button");mobileButton.id="adminShellMobileMenu";mobileButton.type="button";mobileButton.setAttribute("aria-label","Open navigation");mobileButton.textContent="☰";document.body.appendChild(mobileButton);
mobileButton.addEventListener("click",()=>{const sidebar=document.getElementById("sidebar"),overlay=document.getElementById("sidebarOverlay");const open=!sidebar.classList.contains("open");sidebar.classList.toggle("open",open);overlay.classList.toggle("visible",open);mobileButton.setAttribute("aria-expanded",String(open));});
const host=document.createElement("div");host.id="adminFrameHost";
const frame=document.createElement("iframe");frame.id="adminContentFrame";frame.title="HSB Management workspace";host.appendChild(frame);main.replaceChildren(host);
function clean(input){const u=new URL(input,location.href);u.searchParams.delete("embedded");return u.pathname+u.search+u.hash;}
function active(input){
 const u=new URL(input,location.href),page=u.pathname.split("/").pop(),view=u.searchParams.get("view");
 const key=page==="statement.html"?"statement":page==="orders.html"?"orders":page==="products.html"||page==="add-product.html"?"products":page==="users.html"?"users":page==="courier-integrations.html"?"couriers":view==="team"?"team":"dashboard";
 document.querySelectorAll("#sidebar .nav-link").forEach(a=>{const yes=a.dataset.page===key;a.classList.toggle("active",yes);if(yes)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
}
function navigate(input,push){
 const u=new URL(input,location.href);if(u.origin!==location.origin)return;
 const path=clean(u.href);if(push)history.pushState({},"",path);
 const inside=new URL(path,location.origin);inside.searchParams.set("embedded","1");frame.src=inside.href;active(path);
}
frame.addEventListener("load",()=>{try{const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").pop()==="login.html"){location.replace(u.pathname+u.search+u.hash);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);active(path);}catch(e){}});
document.addEventListener("click",e=>{const a=e.target.closest("#sidebar a[href]");if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;const p=u.pathname.split("/").pop();if(!["index.html","orders.html","products.html","add-product.html","users.html","courier-integrations.html","order-details.html","statement.html"].includes(p))return;e.preventDefault();navigate(u.href,true);},true);
window.addEventListener("popstate",()=>navigate(location.href,false));
navigate(location.href,false);
})();