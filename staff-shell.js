(function(){
"use strict";
const embedded=new URLSearchParams(location.search).get("embedded")==="1";
if(embedded){document.body.classList.add("staff-shell-embedded");return;}
function start(){
 const app=document.querySelector(".staff-app"),aside=document.querySelector(".staff-shared-sidebar");
 if(!app||!aside||!document.body.classList.contains("staff-shared-ready"))return false;
 if(document.getElementById("staffContentFrame"))return true;
 const host=document.createElement("div");host.id="staffFrameHost";
 const frame=document.createElement("iframe");frame.id="staffContentFrame";frame.title="HSB Staff workspace";host.append(frame);
 [...app.children].forEach(child=>{if(child!==aside)child.remove();});
 app.append(host);
 const menu=document.createElement("button");menu.id="staffShellMenu";menu.type="button";menu.textContent="☰";menu.setAttribute("aria-label","Open staff navigation");document.body.append(menu);
 menu.addEventListener("click",()=>{aside.classList.add("open");const overlay=document.querySelector(".staff-shared-overlay");overlay?.classList.add("visible");});
 function clean(input){const u=new URL(input,location.href);u.searchParams.delete("embedded");return u.pathname+u.search+u.hash;}
 function navigate(input,push){const u=new URL(input,location.href);if(u.origin!==location.origin)return;const path=clean(u.href);if(push)history.pushState({},"",path);const dest=new URL(path,location.origin);dest.searchParams.set("embedded","1");frame.src=dest.href;updateActive(path);}
 function updateActive(input){const u=new URL(input,location.href),page=u.pathname.split("/").pop();document.querySelectorAll(".staff-shared-sidebar a,.staff-shared-sidebar button").forEach(el=>{const href=el.getAttribute("href");const is=href&&new URL(href,location.href).pathname.split("/").pop()===page;el.classList.toggle("active",!!is);});}
 frame.addEventListener("load",()=>{try{const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").pop()==="login.html"){location.replace(u.pathname+u.search);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);updateActive(path);}catch(e){}});
 document.addEventListener("click",e=>{
  const link=e.target.closest(".staff-shared-sidebar a,.staff-shared-mobile-nav a");
  if(link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){const u=new URL(link.href,location.href);if(u.origin===location.origin){e.preventDefault();navigate(u.href,true);}return;}
  const item=e.target.closest("[data-staff-page]");
  if(item){const id=item.dataset.staffPage;if(id==="order-entry"){e.preventDefault();navigate("order-entry.html",true);return;}if(id==="my-orders"){e.preventDefault();navigate("my-orders.html",true);return;}if(frame.contentWindow.__HSB_STAFF_SHOW_PAGE){e.preventDefault();frame.contentWindow.__HSB_STAFF_SHOW_PAGE(id);}}
 },true);
 window.addEventListener("popstate",()=>navigate(location.href,false));
 navigate(location.href,false);
 return true;
}
if(!start()){const observer=new MutationObserver(()=>{if(start())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});}
})();