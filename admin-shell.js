(function(){
"use strict";
const params=new URLSearchParams(location.search);
const embedded=window.self!==window.top||params.get("embedded")==="1";
if(embedded){
 document.body.classList.add("admin-embedded");
 let guard=document.getElementById("adminEmbeddedLayoutFix");
 if(!guard){guard=document.createElement("style");guard.id="adminEmbeddedLayoutFix";guard.textContent="html,body{width:100%!important;min-width:0!important;overflow-x:hidden!important}#appShell{display:block!important;width:100%!important;min-height:100vh!important}.main-area{margin:0!important;width:100%!important;min-height:100vh!important}.topbar{width:100%!important}#sidebarMount,#sidebarOverlay,#mobileMenu,.mobile-bottom-nav{display:none!important}";document.head.appendChild(guard);}
 const mount=document.getElementById("sidebarMount");if(mount)mount.innerHTML='<aside id="sidebar" aria-hidden="true" style="display:none!important"><span id="sidebarEmail">Administrator</span><span id="orderNavCount">0</span></aside>';
 const page=location.pathname.split("/").filter(Boolean).pop()||"dashboard";
 if(page==="statement")import("./statement.js?v=20261225-03");else if(page==="leads")return;else import("./app.js?v=20261225-03");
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
function setActive(input){const u=new URL(input,location.href),p=u.pathname.split("/").filter(Boolean).pop()||"dashboard",v=u.searchParams.get("view");const key=v==="ai"?"ai":p==="statement"?"statement":p==="orders"||p==="order-details"?"orders":p==="products"||p==="add-product"?"products":p==="users"?"users":p==="courier-integration"?"couriers":p==="leads"?"leads":(v==="team"||p==="team")?"team":"dashboard";document.querySelectorAll("#sidebar .hsb-nav-link").forEach(a=>{const yes=a.dataset.page===key;a.classList.toggle("active",yes);if(yes)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});}
function navigate(input,push){const u=new URL(input,location.href);if(u.origin!==location.origin)return;const path=clean(u.href);if(push)history.pushState({},"",path);const inner=new URL(path,location.origin);inner.searchParams.set("embedded","1");frame.src=inner.href;setActive(path);}
frame.addEventListener("load",()=>{try{const u=new URL(frame.contentWindow.location.href);if(u.pathname.split("/").filter(Boolean).pop()==="login"){location.replace(u.pathname+u.search+u.hash);return;}const path=clean(u.href);if(path!==location.pathname+location.search+location.hash)history.replaceState({},"",path);setActive(path);}catch(e){}});
document.addEventListener("click",e=>{const a=e.target.closest("#sidebar a[href]");if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;const p=u.pathname.split("/").filter(Boolean).pop()||"dashboard";if(!["dashboard","orders","products","add-product","users","courier-integration","order-details","statement","team","leads"].includes(p))return;e.preventDefault();navigate(u.href,true);},true);
window.addEventListener("popstate",()=>navigate(location.href,false));
navigate(location.href,false);
})();