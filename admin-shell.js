(function(){
"use strict";
const params=new URLSearchParams(location.search);
const embedded=window.self!==window.top||params.get("embedded")==="1";
if(embedded){
 const embeddedApp=document.getElementById("appShell");if(embeddedApp)embeddedApp.classList.remove("hidden");
 document.body.classList.add("admin-embedded");
 let guard=document.getElementById("adminEmbeddedLayoutFix");
 if(!guard){guard=document.createElement("style");guard.id="adminEmbeddedLayoutFix";guard.textContent="html,body{width:100%!important;min-width:0!important;overflow-x:hidden!important}#appShell{display:block!important;width:100%!important;min-height:100vh!important}.main-area{margin:0!important;width:100%!important;min-height:100vh!important}.topbar{width:100%!important}#sidebarMount,#sidebarOverlay,#mobileMenu,.mobile-bottom-nav{display:none!important}";document.head.appendChild(guard);}
 const mount=document.getElementById("sidebarMount");if(mount)mount.innerHTML='<aside id="sidebar" aria-hidden="true" style="display:none!important"><span id="sidebarEmail">Administrator</span><span id="orderNavCount">0</span></aside>';
 const page=location.pathname.split("/").filter(Boolean).pop()||"dashboard";
 if(page==="statement")import("./statement.js?v=20261227-11");else if(page==="leads")return;else import("./app.js?v=20261229-26");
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


const mobileNavStyle=document.createElement("style");
mobileNavStyle.id="hsbAdminMobileNavStyle";
mobileNavStyle.textContent='#hsbAdminMobileNav{display:none}#hsbAdminMoreMenu{display:none}@media(max-width:700px){#hsbAdminMobileNav{position:fixed;z-index:10040;left:10px;right:10px;bottom:max(9px,env(safe-area-inset-bottom));height:76px;padding:7px 8px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;gap:3px;background:rgba(255,255,255,.97);border:1px solid #e7eaf2;border-radius:23px;box-shadow:0 12px 38px rgba(21,31,55,.17);backdrop-filter:blur(18px)}.hsb-mobile-tab{height:60px;min-width:0;border:0;background:transparent;color:#8993a5;border-radius:15px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-family:inherit;font-size:10px;line-height:1.1;font-weight:700;cursor:pointer}.hsb-mobile-tab svg{width:24px;height:24px;stroke:currentColor;stroke-width:1.9;fill:none;stroke-linecap:round;stroke-linejoin:round}.hsb-mobile-tab.active{color:#5d50df;background:#f1efff}.hsb-mobile-tab.dashboard{height:66px;margin-top:-8px;font-size:11px;font-weight:800}.hsb-mobile-tab.dashboard svg{width:28px;height:28px;stroke-width:2.1}#hsbAdminMoreMenu{position:fixed;z-index:10045;right:14px;bottom:96px;width:min(265px,calc(100vw - 28px));padding:9px;background:#fff;border:1px solid #e8ebf2;border-radius:19px;box-shadow:0 18px 48px rgba(21,31,55,.2)}#hsbAdminMoreMenu.open{display:grid;grid-template-columns:1fr 1fr;gap:6px}.hsb-mobile-more-link{min-height:54px;padding:8px 9px;border:0;border-radius:12px;background:#f7f8fc;color:#344056;text-decoration:none;display:flex;align-items:center;gap:9px;font-family:inherit;font-size:11px;font-weight:700}.hsb-mobile-more-link svg{width:21px;height:21px;stroke:#6659df;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round;flex:none}.hsb-mobile-more-link.active{background:#efedff;color:#5d50df}.main-area{padding-bottom:105px!important}#hsbQuickTools{bottom:105px!important;right:14px!important}#adminShellMobileMenu{top:15px;left:14px}}';
document.head.appendChild(mobileNavStyle);
const navIcons={orders:'<svg viewBox="0 0 24 24"><path d="M8 4h8l3 3v13H5V4zM8 4v5h8V4M8 13h8M8 17h5"/></svg>',products:'<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-7.5 4.8 7.5 4.4 7.5-4.4M12 12.2V21"/></svg>',dashboard:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>',team:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.8 20c.5-3.3 2.7-5 6.2-5s5.7 1.7 6.2 5M16 5.2a3.5 3.5 0 0 1 0 6.7M17 15c2.4.5 3.8 2.1 4.2 5"/></svg>',more:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',ai:'<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8"/><circle cx="12" cy="12" r="4"/></svg>',statement:'<svg viewBox="0 0 24 24"><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/></svg>',invoiceSettings:'<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg>',users:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 2.7-5 6.5-5s6 1.5 6.5 5M16 8h5M18.5 5.5v5"/></svg>',leads:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c.4-3.3 2.4-5 6-5 2 0 3.5.5 4.6 1.6M16 13l2 2 4-4"/></svg>',couriers:'<svg viewBox="0 0 24 24"><path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z"/><circle cx="7.5" cy="19" r="1.8"/><circle cx="17.5" cy="19" r="1.8"/></svg>'};
const mobileNav=document.createElement("nav");mobileNav.id="hsbAdminMobileNav";mobileNav.setAttribute("aria-label","Mobile main navigation");
mobileNav.innerHTML=[["orders","Orders","/orders/"],["products","Products","/products/"],["dashboard","Dashboard","/dashboard/"],["team","Team","/team/"],["more","More","more"]].map(([k,l,u])=>'<button type="button" class="hsb-mobile-tab '+(k==="dashboard"?"dashboard ":"")+'" data-mobile-route="'+u+'" data-mobile-key="'+k+'">'+navIcons[k]+'<span>'+l+'</span></button>').join("");
document.body.appendChild(mobileNav);
const moreMenu=document.createElement("div");moreMenu.id="hsbAdminMoreMenu";
const moreItems=[["ai","AI Assistant","/dashboard/?view=ai"],["statement","Statement","/statement/"],["users","Users & Permissions","/users/"],["leads","Lead Management","/leads/"],["couriers","Courier Integration","/courier-integration/"],["invoiceSettings","Invoice Settings","/invoice-settings/"]];
moreMenu.innerHTML=moreItems.map(([k,l,u])=>'<a class="hsb-mobile-more-link" data-more-key="'+k+'" href="'+u+'">'+navIcons[k]+'<span>'+l+'</span></a>').join("");
document.body.appendChild(moreMenu);
function closeMobileMore(){moreMenu.classList.remove("open");}
function syncMobileNav(path){const u=new URL(path,location.origin),p=u.pathname.split("/").filter(Boolean).pop()||"dashboard",v=u.searchParams.get("view");const k=v==="ai"?"ai":p==="statement"?"statement":p==="orders"||p==="order-details"?"orders":p==="products"||p==="add-product"?"products":p==="users"?"users":p==="leads"?"leads":p==="courier-integration"?"couriers":p==="invoice-settings"?"invoiceSettings":p==="team"?"team":"dashboard";mobileNav.querySelectorAll("[data-mobile-key]").forEach(b=>{const on=b.dataset.mobileKey===k;b.classList.toggle("active",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});moreMenu.querySelectorAll("[data-more-key]").forEach(a=>a.classList.toggle("active",a.dataset.moreKey===k));}
mobileNav.addEventListener("click",e=>{const b=e.target.closest("[data-mobile-route]");if(!b)return;if(b.dataset.mobileKey==="more"){moreMenu.classList.toggle("open");return;}closeMobileMore();navigate(b.dataset.mobileRoute,true);});
moreMenu.addEventListener("click",e=>{const a=e.target.closest("a[href]");if(!a)return;e.preventDefault();closeMobileMore();navigate(a.href,true);});
document.addEventListener("click",e=>{if(!e.target.closest("#hsbAdminMoreMenu")&&!e.target.closest('[data-mobile-key="more"]'))closeMobileMore();});

/* Global AI + Calculator launcher */
const quickStyle=document.createElement("style");
quickStyle.id="hsbQuickToolsStyle";
quickStyle.textContent=`
#hsbQuickTools{position:fixed;right:24px;bottom:26px;z-index:10050;font-family:inherit}
#hsbQuickToolsToggle{width:60px;height:60px;border:0;border-radius:50%;background:linear-gradient(145deg,#7568f5,#5545d7);color:#fff;font-size:25px;font-weight:800;box-shadow:0 10px 28px #5144d455;cursor:pointer;display:grid;place-items:center}
#hsbQuickToolsMenu{position:absolute;right:0;bottom:72px;width:205px;padding:9px;background:#fff;border:1px solid #e8eaf2;border-radius:16px;box-shadow:0 16px 45px #17223524;display:none}
#hsbQuickToolsMenu.open{display:grid;gap:7px}
.hsb-quick-tool-option{border:0;background:#f7f7fc;border-radius:11px;padding:13px 14px;text-align:left;font-family:inherit;font-size:14px;font-weight:700;color:#25304a;cursor:pointer;display:flex;align-items:center;gap:11px}
.hsb-quick-tool-option:hover{background:#efedff;color:#594bdc}
.hsb-quick-tool-icon{width:31px;height:31px;border-radius:9px;background:#e9e6ff;color:#5e50df;display:grid;place-items:center;font-size:17px}
#hsbAiBackdrop{position:fixed;inset:0;z-index:10055;background:#11182777;display:none;align-items:center;justify-content:center;padding:16px}#hsbAiBackdrop.open{display:flex}#hsbAiPanel{width:min(1100px,100%);height:min(850px,92vh);background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 25px 70px #10182744;display:flex;flex-direction:column}#hsbAiHead{height:52px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px;border-bottom:1px solid #edf0f5;font-weight:800;color:#172235}#hsbAiClose{border:0;background:#f0f1f6;border-radius:9px;width:34px;height:34px;font-size:20px;cursor:pointer;color:#445}#hsbAiFrame{border:0;width:100%;height:100%;flex:1;min-height:0}#hsbCalcBackdrop{position:fixed;inset:0;z-index:10060;background:#11182766;display:none;align-items:center;justify-content:center;padding:16px}
#hsbCalcBackdrop.open{display:flex}
#hsbCalcPanel{width:min(370px,100%);background:#fff;border-radius:20px;padding:18px;box-shadow:0 25px 70px #10182744}
#hsbCalcHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;color:#172235;font-weight:800;font-size:16px}
#hsbCalcClose{border:0;background:#f0f1f6;border-radius:9px;width:34px;height:34px;font-size:20px;cursor:pointer;color:#445}
#hsbCalcDisplay{background:#f6f7fb;border:1px solid #e9edf3;border-radius:13px;padding:14px;margin-bottom:12px;text-align:right;min-height:78px;display:flex;flex-direction:column;justify-content:center;gap:6px;overflow:hidden}
#hsbCalcExpression{font-size:13px;color:#8992a2;min-height:17px;overflow-wrap:anywhere}
#hsbCalcResult{font-size:29px;font-weight:800;color:#172235;overflow-wrap:anywhere}
#hsbCalcKeys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.hsb-calc-key{height:52px;border:0;border-radius:12px;background:#f1f2f7;color:#27334a;font-size:18px;font-weight:700;cursor:pointer}
.hsb-calc-key:hover{background:#e8e9f2}
.hsb-calc-key.operator{background:#eeecff;color:#5c4dd8}
.hsb-calc-key.equal{background:#6254e8;color:#fff}
.hsb-calc-key.clear{background:#fff0f0;color:#d34b4b}
@media(max-width:600px){#hsbQuickTools{right:15px;bottom:88px}#hsbQuickToolsToggle{width:55px;height:55px}#hsbCalcPanel{padding:14px}.hsb-calc-key{height:49px}}
`;
document.head.appendChild(quickStyle);
const quickTools=document.createElement("div");quickTools.id="hsbQuickTools";
quickTools.innerHTML='<div id="hsbQuickToolsMenu"><button class="hsb-quick-tool-option" type="button" data-quick="ai"><span class="hsb-quick-tool-icon">✦</span><span>AI Assistant</span></button><button class="hsb-quick-tool-option" type="button" data-quick="calculator"><span class="hsb-quick-tool-icon">＋</span><span>Calculator</span></button></div><button id="hsbQuickToolsToggle" type="button" aria-label="Open quick tools" aria-expanded="false">✦</button>';
document.body.appendChild(quickTools);
const aiBackdrop=document.createElement("div");aiBackdrop.id="hsbAiBackdrop";aiBackdrop.innerHTML='<section id="hsbAiPanel" role="dialog" aria-modal="true" aria-label="AI Assistant"><header id="hsbAiHead"><span>HSB AI Assistant</span><button id="hsbAiClose" type="button" aria-label="Close AI Assistant">×</button></header><iframe id="hsbAiFrame" title="HSB AI Assistant"></iframe></section>';document.body.appendChild(aiBackdrop);const aiFrame=document.getElementById("hsbAiFrame");function openAiPopup(){closeQuickMenu();aiBackdrop.classList.add("open");if(!aiFrame.src)aiFrame.src=new URL("/dashboard/?view=ai&embedded=1",location.href).href;}function closeAiPopup(){aiBackdrop.classList.remove("open");}document.getElementById("hsbAiClose").addEventListener("click",closeAiPopup);aiBackdrop.addEventListener("click",e=>{if(e.target===aiBackdrop)closeAiPopup();});
const calcBackdrop=document.createElement("div");calcBackdrop.id="hsbCalcBackdrop";
calcBackdrop.innerHTML='<section id="hsbCalcPanel" role="dialog" aria-modal="true" aria-label="Calculator"><header id="hsbCalcHead"><span>Calculator</span><button id="hsbCalcClose" type="button" aria-label="Close calculator">×</button></header><div id="hsbCalcDisplay"><div id="hsbCalcExpression"></div><div id="hsbCalcResult">0</div></div><div id="hsbCalcKeys">'+[
["AC","clear"],["⌫","operator"],["%","operator"],["÷","operator"],
["7",""],["8",""],["9",""],["×","operator"],
["4",""],["5",""],["6",""],["−","operator"],
["1",""],["2",""],["3",""],["+","operator"],
["±","operator"],["0",""],[".",""],["=","equal"]
].map(([v,k])=>'<button type="button" class="hsb-calc-key '+k+'" data-calc="'+v+'">'+v+'</button>').join("")+'</div></section>';
document.body.appendChild(calcBackdrop);
const quickMenu=document.getElementById("hsbQuickToolsMenu"),quickToggle=document.getElementById("hsbQuickToolsToggle");
function closeQuickMenu(){quickMenu.classList.remove("open");quickToggle.setAttribute("aria-expanded","false");}
quickToggle.addEventListener("click",()=>{const open=!quickMenu.classList.contains("open");quickMenu.classList.toggle("open",open);quickToggle.setAttribute("aria-expanded",String(open));});
let calcInput="",calcJustSolved=false;
const calcExpression=document.getElementById("hsbCalcExpression"),calcResult=document.getElementById("hsbCalcResult");
function renderCalc(){calcExpression.textContent=calcInput||" ";try{calcResult.textContent=calcInput?formatCalc(evaluateCalc(calcInput)):"0";}catch(e){calcResult.textContent=calcInput?"…":"0";}}
function formatCalc(n){if(!Number.isFinite(n))throw Error("Invalid");return String(Number(n.toPrecision(12)));}
function evaluateCalc(source){
 const s=source.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/%/g,"/100");
 let pos=0;
 function expression(){let v=term();while(s[pos]==="+"||s[pos]==="-"){const op=s[pos++],b=term();v=op==="+"?v+b:v-b;}return v;}
 function term(){let v=factor();while(s[pos]==="*"||s[pos]==="/"){const op=s[pos++],b=factor();if(op==="/"&&b===0)throw Error("Division by zero");v=op==="*"?v*b:v/b;}return v;}
 function factor(){if(s[pos]==="+"){pos++;return factor();}if(s[pos]==="-"){pos++;return -factor();}if(s[pos]==="("){pos++;const v=expression();if(s[pos++]!==")")throw Error("Bracket");return v;}const start=pos;while(/[0-9.]/.test(s[pos]||"")&&pos<s.length)pos++;if(start===pos)throw Error("Number");const v=Number(s.slice(start,pos));if(!Number.isFinite(v))throw Error("Number");return v;}
 const value=expression();if(pos!==s.length||!Number.isFinite(value))throw Error("Expression");return value;
}
function openCalculator(){closeQuickMenu();calcBackdrop.classList.add("open");calcInput="";calcJustSolved=false;renderCalc();}
function closeCalculator(){calcBackdrop.classList.remove("open");}
document.getElementById("hsbCalcClose").addEventListener("click",closeCalculator);
calcBackdrop.addEventListener("click",e=>{if(e.target===calcBackdrop)closeCalculator();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeCalculator();closeAiPopup();}});
document.getElementById("hsbCalcKeys").addEventListener("click",e=>{
 const btn=e.target.closest("[data-calc]");if(!btn)return;const key=btn.dataset.calc;
 if(key==="AC"){calcInput="";calcJustSolved=false;renderCalc();return;}
 if(key==="⌫"){calcInput=calcInput.slice(0,-1);calcJustSolved=false;renderCalc();return;}
 if(key==="="){try{const result=formatCalc(evaluateCalc(calcInput));calcExpression.textContent=calcInput+" =";calcResult.textContent=result;calcInput=result;calcJustSolved=true;}catch(e){calcResult.textContent="Check expression";}return;}
 if(key==="±"){if(calcInput)calcInput=calcInput.startsWith("-")?calcInput.slice(1):"-("+calcInput+")";calcJustSolved=false;renderCalc();return;}
 if(key==="%"){calcInput+="%";calcJustSolved=false;renderCalc();return;}
 if(calcJustSolved&&/[0-9.]/.test(key))calcInput="";
 calcJustSolved=false;calcInput+=key;renderCalc();
});
document.addEventListener("keydown",e=>{
 if(!calcBackdrop.classList.contains("open"))return;
 const target=e.target;
 if(target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))return;
 let key=e.key;
 if(/^[0-9.]$/.test(key)||key==="("||key===")") {if(calcJustSolved&&/[0-9.]/.test(key))calcInput="";calcJustSolved=false;calcInput+=key;renderCalc();e.preventDefault();return;}
 const operators={"+":"+", "-":"−", "*":"×", "/":"÷", "%":"%", "x":"×", "X":"×"};
 if(operators[key]){calcJustSolved=false;calcInput+=operators[key];renderCalc();e.preventDefault();return;}
 if(key==="Enter"||key==="="){try{const result=formatCalc(evaluateCalc(calcInput));calcExpression.textContent=calcInput+" =";calcResult.textContent=result;calcInput=result;calcJustSolved=true;}catch(err){calcResult.textContent="Check expression";}e.preventDefault();return;}
 if(key==="Backspace"){calcInput=calcInput.slice(0,-1);calcJustSolved=false;renderCalc();e.preventDefault();return;}
 if(key==="Delete"){calcInput="";calcJustSolved=false;renderCalc();e.preventDefault();return;}
});
quickTools.addEventListener("click",e=>{
 const option=e.target.closest("[data-quick]");if(!option)return;const choice=option.dataset.quick;closeQuickMenu();
 if(choice==="ai")openAiPopup();
 if(choice==="calculator")openCalculator();
});

const host=document.createElement("div");host.id="adminFrameHost";
const frame=document.createElement("iframe");frame.id="adminContentFrame";frame.title="HSB Management workspace";host.appendChild(frame);main.replaceChildren(host);
function clean(input){const u=new URL(input,location.href);u.searchParams.delete("embedded");return u.pathname+u.search+u.hash;}
function setActive(input){const u=new URL(input,location.href),p=u.pathname.split("/").filter(Boolean).pop()||"dashboard",v=u.searchParams.get("view");syncMobileNav(input);const key=v==="ai"?"ai":p==="statement"?"statement":p==="orders"||p==="order-details"?"orders":p==="products"||p==="add-product"?"products":p==="users"?"users":p==="courier-integration"?"couriers":p==="invoice-settings"?"invoiceSettings":p==="leads"?"leads":(v==="team"||p==="team")?"team":"dashboard";document.querySelectorAll("#sidebar .hsb-nav-link").forEach(a=>{const yes=a.dataset.page===key;a.classList.toggle("active",yes);if(yes)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});}
function navigate(input,push){const u=new URL(input,location.href);if(u.origin!==location.origin)return;const path=clean(u.href);if(push)history.pushState({},"",path);const inner=new URL(path,location.origin);inner.searchParams.set("embedded","1");frame.src=inner.href;setActive(path);}
frame.addEventListener("load",()=>{try{const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").filter(Boolean).pop()==="login"){location.replace(u.pathname+u.search+u.hash);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);setActive(path);}catch(e){}});
document.addEventListener("click",e=>{const a=e.target.closest("#sidebar a[href]");if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;const p=u.pathname.split("/").filter(Boolean).pop()||"dashboard";if(!["dashboard","orders","products","add-product","users","courier-integration","order-details","statement","team","leads","invoice-settings"].includes(p))return;e.preventDefault();navigate(u.href,true);},true);
window.addEventListener("popstate",()=>navigate(location.href,false));
navigate(location.href,false);
})();