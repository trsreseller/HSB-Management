(function(){
"use strict";
const embedded=window.self!==window.top||new URLSearchParams(location.search).get("embedded")==="1";
if(embedded){document.body.classList.add("staff-shell-embedded");return;}
function start(){
 const app=document.querySelector(".staff-app"),aside=document.querySelector(".staff-shared-sidebar");
 if(!app||!aside||!document.body.classList.contains("staff-shared-ready"))return false;
 if(document.getElementById("staffContentFrame"))return true;
 const host=document.createElement("div");host.id="staffFrameHost";
 const frameLayout=document.createElement("style");frameLayout.id="staffShellFrameLayout";frameLayout.textContent="#staffFrameHost{display:block;position:relative;margin-left:260px;width:calc(100% - 260px);height:100vh;min-height:100vh;overflow:hidden;background:#f5f7fb}#staffContentFrame{display:block;width:100%;height:100%;min-height:100vh;border:0;background:#f5f7fb}@media(max-width:700px){#staffFrameHost{margin-left:0;width:100%;height:100dvh;min-height:100vh}}";document.head.append(frameLayout);
 const frame=document.createElement("iframe");frame.id="staffContentFrame";frame.title="HSB Staff workspace";frame.setAttribute("loading","eager");host.append(frame);
 [...app.children].forEach(child=>{if(child!==aside)child.remove();});app.append(host);
 function clean(input){const u=new URL(input,location.href);u.searchParams.delete("embedded");u.searchParams.delete("aiui");u.searchParams.delete("dashv");u.searchParams.delete("myov");return u.pathname+u.search+u.hash;}
 function active(input){
  const u=new URL(input,location.href),page=u.pathname.split("/").filter(Boolean).pop()||"staff",key=page==="order-entry"?"order-entry":page==="my-orders"||page==="order-view"?"my-orders":page==="leads"?"leads":u.searchParams.get("view")||"dashboard";
  document.querySelectorAll(".staff-shared-sidebar [data-staff-page],.staff-shared-mobile-nav [data-staff-page]").forEach(el=>el.classList.toggle("active",el.dataset.staffPage===key));
  document.querySelectorAll(".staff-shared-sidebar a[href]").forEach(el=>{const p=new URL(el.href,location.href).pathname.split("/").filter(Boolean).pop();el.classList.toggle("active",p===page&&["order-entry","my-orders"].includes(p));});
 }
 let pendingModule="";
 function navigate(input,push){const u=new URL(input,location.href);if(u.origin!==location.origin)return;const path=clean(u.href);if(push)history.pushState({},"",path);const dest=new URL(path,location.origin);dest.searchParams.set("embedded","1");if(dest.pathname==="/staff/")dest.searchParams.set("dashv","20261229-02");if(dest.pathname.split("/").filter(Boolean).pop()==="my-orders")dest.searchParams.set("myov","20261229-02");if(dest.pathname.split("/").filter(Boolean).pop()==="order-entry")dest.searchParams.set("aiui","20261229-04");pendingModule=dest.searchParams.get("view")||"";frame.src=dest.href;active(path);}
 frame.addEventListener("load",()=>{try{const d=frame.contentDocument;if(d&&!d.getElementById("hsbStaffEmbeddedLayoutFix")){const style=d.createElement("style");style.id="hsbStaffEmbeddedLayoutFix";style.textContent="html,body{width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;overflow-x:hidden!important}body.staff-shell-embedded .staff-sidebar,body.staff-shell-embedded .staff-shared-sidebar,body.staff-shell-embedded .staff-shared-mobile-nav,body.staff-shell-embedded .staff-bottom-nav,body.staff-shell-embedded #staffBottomNav,body.staff-shell-embedded #staffShellMenu{display:none!important}body.staff-shell-embedded .staff-main,body.staff-shell-embedded .staff-content,body.staff-shell-embedded .staff-shared-content,body.staff-shell-embedded .mo-wrap,body.staff-shell-embedded .ov-wrap{display:block!important;margin:0!important;margin-left:0!important;left:auto!important;transform:none!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important}body.staff-shell-embedded .staff-main{min-height:100vh!important;padding:0!important}body.staff-shell-embedded .staff-content,body.staff-shell-embedded .mo-wrap,body.staff-shell-embedded .ov-wrap{padding:30px clamp(20px,3vw,42px) 60px!important}body.staff-shell-embedded .staff-app{display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;overflow-x:hidden!important}body.staff-shell-embedded .staff-topbar,body.staff-shell-embedded .mo-top,body.staff-shell-embedded .ov-top{width:100%!important;box-sizing:border-box!important}body.staff-shell-embedded .staff-content>*{min-width:0!important;max-width:100%!important}body.staff-shell-embedded .staff-panels{grid-template-columns:minmax(0,1.5fr) minmax(240px,.8fr)!important}@media(max-width:900px){body.staff-shell-embedded .staff-panels{grid-template-columns:minmax(0,1fr)!important}}@media(max-width:700px){body.staff-shell-embedded .staff-content,body.staff-shell-embedded .mo-wrap,body.staff-shell-embedded .ov-wrap{padding:18px 14px 120px!important}body.staff-shell-embedded .staff-topbar{padding:0 14px!important}body.staff-shell-embedded .staff-dash-stats{grid-template-columns:repeat(2,minmax(0,1fr))!important}}";d.head.append(style);}const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").filter(Boolean).pop()==="login"){location.replace(u.pathname+u.search);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);active(path);const view=pendingModule||u.searchParams.get("view");pendingModule="";if(view&&frame.contentWindow.__HSB_STAFF_SHOW_PAGE)frame.contentWindow.__HSB_STAFF_SHOW_PAGE(view);}catch(e){}});
 document.addEventListener("click",e=>{
  const link=e.target.closest(".staff-shared-sidebar a[href],.staff-shared-mobile-nav a[href]");
  if(link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){const u=new URL(link.href,location.href);if(u.origin===location.origin){const moduleId=link.dataset.staffPage;if(moduleId&&!["order-entry","my-orders","dashboard","leads"].includes(moduleId)){e.preventDefault();e.stopImmediatePropagation();const path="/staff/?view="+encodeURIComponent(moduleId);history.pushState({},"",path);if(frame.contentWindow.__HSB_STAFF_SHOW_PAGE)frame.contentWindow.__HSB_STAFF_SHOW_PAGE(moduleId);else navigate(path,false);active(path);return;}e.preventDefault();e.stopImmediatePropagation();navigate(u.href,true);}return;}
  const item=e.target.closest("[data-staff-page]");
  if(item){const id=item.dataset.staffPage;if(id==="order-entry"||id==="my-orders"){e.preventDefault();e.stopImmediatePropagation();navigate(id==="order-entry"?"/order-entry/":"/my-orders/",true);return;}if(id==="dashboard"&&item.tagName==="A"){e.preventDefault();e.stopImmediatePropagation();navigate("/staff/",true);return;}if(frame.contentWindow.__HSB_STAFF_SHOW_PAGE){e.preventDefault();e.stopImmediatePropagation();frame.contentWindow.__HSB_STAFF_SHOW_PAGE(id);active("/staff/?view="+id);}else{e.preventDefault();e.stopImmediatePropagation();navigate("/staff/?view="+id,true);}}
 },true);
 window.addEventListener("message",event=>{
  if(event.source!==frame.contentWindow||!event.data||typeof event.data!=="object")return;
  if(event.data.type==="HSB_STAFF_NAVIGATE"&&typeof event.data.path==="string"){
   const target=new URL(event.data.path,location.href);if(target.origin===location.origin)navigate(target.href,true);
  }
  if(event.data.type==="HSB_STAFF_VIEW"&&typeof event.data.view==="string"){
   const target=new URL("/staff/",location.href);
   if(event.data.view!=="dashboard")target.searchParams.set("view",event.data.view);
   const path=target.pathname+target.search+target.hash;
   if(location.pathname+location.search+location.hash!==path)history.pushState({},"",path);
   active(path);
  }
 });
 window.addEventListener("popstate",()=>navigate(location.href,false));
 navigate(location.href,false);return true;
}
if(!start()){const observer=new MutationObserver(()=>{if(start())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});}
})();