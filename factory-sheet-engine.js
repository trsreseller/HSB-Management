(function(){
"use strict";
var root=document.getElementById("editableFactorySheet");if(!root)return;
var active=null,anchor=null,undo=[],redo=[],drag=false,suppressClick=false,headerDrag=null,headerWasDragged=false;
function letters(n){var s="";while(n>=0){s=String.fromCharCode(n%26+65)+s;n=Math.floor(n/26)-1;}return s;}
function clean(c){return (c.innerText||c.textContent||"").trim();}
function editable(src,tag){var c=document.createElement(tag||"td");if(src){c.innerHTML=src.innerHTML;c.style.cssText=src.style.cssText||"";}c.contentEditable="true";c.spellcheck=false;return c;}
function build(){
 var blocks=[].slice.call(root.querySelectorAll(".order-print-block"));if(!blocks.length)return;
 var rows=[],cols=1,dataCols=1;
 blocks.forEach(function(b){
  var h=b.querySelector(".order-print-heading"),m=b.querySelector(".customer-box"),t=b.querySelector("table");
  rows.push({type:"title",text:h?clean(h).replace(/\s+/g," "):"Order"});
  if(m)rows.push({type:"meta",text:clean(m).replace(/\s+/g," ")});
  if(t)[].slice.call(t.rows).forEach(function(r){
   var cells=[].slice.call(r.cells).filter(function(c){return !c.classList.contains("sheet-row-head")&&!c.classList.contains("sheet-col-head")&&!c.classList.contains("sheet-corner");});
   if(cells.length){cols=Math.max(cols,cells.length);rows.push({type:r.parentElement.tagName==="THEAD"?"head":"data",cells:cells});}
  });
  rows.push({type:"blank"});
 });
 dataCols=cols;cols=Math.max(cols,26);
 var t=document.createElement("table");t.id="factoryGrid";
 var cg=document.createElement("colgroup"),rc=document.createElement("col");rc.style.width="46px";cg.appendChild(rc);
 for(var i=0;i<cols;i++){var c=document.createElement("col");c.style.width=(i===0?230:i===1?70:145)+"px";cg.appendChild(c);}t.appendChild(cg);
 var hd=document.createElement("thead"),hr=document.createElement("tr"),corner=document.createElement("th");corner.className="sheet-corner";hr.appendChild(corner);
 for(var i=0;i<cols;i++){var x=document.createElement("th");x.className="sheet-col-head";x.textContent=letters(i);hr.appendChild(x);}hd.appendChild(hr);t.appendChild(hd);
 var bd=document.createElement("tbody");
 rows.forEach(function(r,i){var tr=document.createElement("tr"),num=document.createElement("th");num.className="sheet-row-head";num.textContent=i+1;tr.appendChild(num);
  if(r.type==="title"||r.type==="meta"){var c=editable(null);c.colSpan=dataCols;c.textContent=r.text;c.className=(r.type==="title"?"sheet-order-title":"sheet-order-meta")+" sheet-unbordered";tr.appendChild(c);}
  else if(r.type==="blank"){for(var j=0;j<cols;j++){var c=editable(null);c.classList.add("sheet-extra-cell");c.innerHTML="&nbsp;";c.style.height="12px";tr.appendChild(c);}}
  else {r.cells.forEach(function(src){tr.appendChild(editable(src,r.type==="head"?"th":"td"));});while(tr.cells.length<cols+1){var extra=editable(null,r.type==="head"?"th":"td");if(tr.cells.length-1>=dataCols)extra.classList.add("sheet-extra-cell");tr.appendChild(extra);}if(r.type==="head")[].slice.call(tr.cells).forEach(function(c){c.style.background="#d9d9d9";c.style.fontWeight="800";c.style.textAlign="center";});}
  tr.dataset.kind=r.type;bd.appendChild(tr);
 });
 while(bd.rows.length<100){var tr=document.createElement("tr"),num=document.createElement("th");num.className="sheet-row-head";num.textContent=bd.rows.length+1;tr.appendChild(num);for(var j=0;j<cols;j++){var x=editable(null);x.classList.add("sheet-extra-cell");x.innerHTML="&nbsp;";tr.appendChild(x);}tr.className="sheet-empty-row";tr.dataset.kind="blank";bd.appendChild(tr);}
 t.appendChild(bd);root.innerHTML="";root.appendChild(t);
}
build();
var table=root.querySelector("#factoryGrid");if(!table)return;
var css=document.createElement("style");
css.textContent="#editableFactorySheet{width:100%;height:calc(100vh - 145px);min-height:420px;overflow:auto;background:#fff;border:1px solid #c7ccd4}#factoryGrid{border-collapse:collapse;table-layout:fixed;width:max-content;min-width:100%;font:15px Arial,sans-serif;color:#111}#factoryGrid td,#factoryGrid tbody th:not(.sheet-row-head){border:1px solid #8b929c;min-width:72px;height:38px;padding:7px 8px;vertical-align:middle;white-space:pre-wrap;overflow-wrap:anywhere;background:#fff}#factoryGrid .sheet-col-head{cursor:pointer;position:sticky;top:0;z-index:8;background:#dcefe3!important;border:1px solid #aeb8b1;min-width:72px;height:27px;text-align:center;font:700 12px Arial}#factoryGrid .sheet-row-head{cursor:pointer;position:sticky;left:0;z-index:7;background:#f1f3f4!important;border:1px solid #c5c9ce;min-width:46px;width:46px;text-align:center;font:600 12px Arial}#factoryGrid .sheet-corner{position:sticky;top:0;left:0;z-index:10;background:#d5dadd!important;width:46px;min-width:46px}#factoryGrid .sheet-order-title{background:#f0f2f5!important;font-weight:800!important;font-size:18px!important;height:43px}#factoryGrid .sheet-order-meta{background:#fafafa!important;font-weight:600!important}#factoryGrid .range-selected{background:#dbeafe!important}#factoryGrid .sheet-head-selected{background:#2563eb!important;color:#fff!important}#factoryGrid .sheet-extra-cell{background:#fff!important;border:0!important;box-shadow:none!important}#factoryGrid .sheet-unbordered{border:0!important;background:transparent!important}#factoryGrid .sheet-empty-row td{border:0!important;background:transparent!important}#factoryGrid .sheet-empty-row .sheet-extra-cell{height:28px!important;padding:0!important;border:0!important}#factoryGrid .active-cell{outline:2px solid #2563eb!important;outline-offset:-2px;position:relative;z-index:2}#sheetContextMenu{position:fixed;z-index:99999;display:none;min-width:190px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 28px #0003;padding:5px;font:14px Arial,sans-serif}#sheetContextMenu button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:9px 12px;border-radius:5px;cursor:pointer;color:#172033}#sheetContextMenu button:hover{background:#eef2ff}#sheetContextMenu button:disabled{opacity:.4;cursor:not-allowed}@media print{#factoryGrid .sheet-empty-row{display:none!important}#factoryGrid .sheet-extra-cell{display:none!important}#factoryGrid col.sheet-print-hidden{display:none!important}.editor-toolbar,#sheetContextMenu{display:none!important}html,body{height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;padding:0!important}#editableFactorySheet{display:block!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;border:0!important;width:100%!important}#factoryGrid{display:table!important;width:100%!important;min-width:0!important;max-width:none!important;table-layout:fixed!important;border-collapse:collapse!important;break-before:auto!important;break-after:auto!important;break-inside:auto!important;page-break-before:auto!important;page-break-after:auto!important;page-break-inside:auto!important}#factoryGrid thead{display:table-header-group!important}#factoryGrid tbody{display:table-row-group!important}#factoryGrid tr{display:table-row!important;height:auto!important;min-height:0!important;break-inside:avoid-page!important;page-break-inside:avoid!important}#factoryGrid td,#factoryGrid tbody th:not(.sheet-row-head){font-family:Arial,sans-serif!important;font-size:inherit!important;line-height:1.25!important;padding:7px 8px!important;min-width:0!important;height:auto!important;max-height:none!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;vertical-align:middle!important}#factoryGrid .sheet-order-title{font-size:inherit!important;line-height:1.2!important}#factoryGrid .sheet-order-meta{font-size:inherit!important}#factoryGrid .sheet-col-head,#factoryGrid .sheet-row-head,#factoryGrid .sheet-corner{display:none!important}#factoryGrid .range-selected,#factoryGrid .active-cell{background:inherit!important;outline:none!important}}";
css.textContent += "#factoryGrid .sheet-col-head{position:relative;cursor:col-resize}#factoryGrid .sheet-row-head{position:relative;cursor:row-resize}#factoryGrid .sheet-col-head:not(.sheet-corner)::after{content:\"\";position:absolute;right:-3px;top:0;width:8px;height:100%;cursor:col-resize;z-index:20}#factoryGrid .sheet-row-head::after{content:\"\";position:absolute;left:0;bottom:-3px;width:100%;height:8px;cursor:row-resize;z-index:20}#factoryGrid .sheet-col-head:hover,#factoryGrid .sheet-row-head:hover{background:#c5ddf8!important}";
document.head.appendChild(css);
var settingsStyle=document.createElement("style");
settingsStyle.textContent="#factoryPrintSettings{display:none;position:fixed;inset:0;z-index:100000;background:#e5e5e5;color:#202124;font:14px Arial,sans-serif}#factoryPrintSettings.open{display:flex;flex-direction:column}.fps-top{height:58px;flex:0 0 58px;background:#3c4043;color:#fff;display:flex;align-items:center;gap:24px;padding:0 22px}.fps-top b{font-size:18px}.fps-top span{flex:1;color:#ddd}.fps-top button,.fps-options button{border:0;border-radius:4px;padding:10px 16px;background:#fff;color:#333;font-weight:700;cursor:pointer}.fps-top .fps-next{background:#1a73e8;color:#fff}.fps-body{display:flex;min-height:0;flex:1}.fps-preview-wrap{flex:1;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:28px;background:#dadce0}.fps-paper{background:#fff;box-shadow:0 2px 8px #0003;width:760px;min-height:520px;padding:26px;overflow:hidden}.fps-paper #fpsPreview{width:100%;transform-origin:top left}.fps-paper #fpsPreview table{width:auto!important;table-layout:fixed!important;border-collapse:collapse!important}.fps-paper #fpsPreview .sheet-row-head,.fps-paper #fpsPreview .sheet-col-head,.fps-paper #fpsPreview .sheet-corner{display:none!important}.fps-paper #fpsPreview .sheet-empty-row,.fps-paper #fpsPreview .sheet-extra-cell{display:none!important}.fps-options{width:320px;flex:0 0 320px;background:#fff;padding:22px 18px;overflow:auto;border-left:1px solid #ccc}.fps-options>label{display:block;margin-bottom:18px;color:#555}.fps-options select,.fps-options input{display:block;width:100%;margin-top:7px;padding:10px;border:1px solid #c5c8cc;border-radius:5px;background:#fff;color:#222;font:14px Arial}.fps-custom{display:none;grid-template-columns:1fr 1fr;gap:10px;margin:-8px 0 18px}.fps-custom.show{display:grid}.fps-custom label{font-size:12px;color:#555}.fps-custom input{width:100%}.fps-breaks{border-top:1px solid #ddd;padding-top:16px;margin-top:8px}.fps-breaks p{color:#666;font-size:12px;line-height:1.4}.fps-breaks button{display:block;width:100%;margin:8px 0;background:#f1f3f4}.fps-breaks button:hover{background:#e8eaed}@media(max-width:800px){.fps-options{width:260px;flex-basis:260px}.fps-preview-wrap{padding:12px}.fps-paper{width:600px}}";
document.head.appendChild(settingsStyle);
var printRootStyle=document.createElement("style");
printRootStyle.textContent="#factoryPrintRoot{display:none}@media print{html,body{height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;padding:0!important}body>*:not(#factoryPrintRoot){display:none!important}#factoryPrintRoot{display:block!important;width:max-content!important;max-width:none!important;color:#111!important;font-family:Arial,sans-serif!important}#factoryPrintRoot .factory-print-table{width:auto!important;min-width:0!important;max-width:none!important;table-layout:fixed!important;border-collapse:collapse!important;margin:0!important}#factoryPrintRoot .factory-print-table tr{break-inside:avoid!important;page-break-inside:avoid!important}#factoryPrintRoot .factory-print-table td,#factoryPrintRoot .factory-print-table th{box-sizing:border-box!important;min-width:0!important;vertical-align:middle!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important;word-break:normal!important}#factoryPrintRoot .factory-print-table .sheet-order-title{font-weight:800!important}#factoryPrintRoot .factory-print-table .sheet-order-meta{font-weight:600!important}#factoryPrintRoot .factory-print-table [data-kind=head] th{background:#d9d9d9!important;font-weight:800!important;text-align:center!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}";
document.head.appendChild(printRootStyle);

var printSaved=null,printRoot=null;
function makeFactoryPrintTable(){
 var source=table,clone=source.cloneNode(true);
 clone.removeAttribute("id");clone.className="factory-print-table";
 var sourceCols=source.querySelector("colgroup"),cloneCols=clone.querySelector("colgroup");
 var header=source.querySelector('tr[data-kind="head"]');
 var dataCount=header?[].slice.call(header.cells).filter(function(c){return !c.classList.contains("sheet-row-head")&&!c.classList.contains("sheet-extra-cell");}).length:0;
 if(!dataCount)return null;
 var widths=[],total=0;
 if(sourceCols){
  [].slice.call(sourceCols.children).forEach(function(col,i){
   if(i===0)return;
   var w=col.getBoundingClientRect().width||parseFloat(getComputedStyle(col).width)||100;
   if(widths.length<dataCount){widths.push(w);total+=w;}
  });
 }
 while(widths.length<dataCount){widths.push(100);total+=100;}
 if(cloneCols){
  [].slice.call(cloneCols.children).forEach(function(col,i){if(i===0||i>dataCount)col.remove();});
  [].slice.call(cloneCols.children).forEach(function(col,i){col.style.width=widths[i]+"px";col.style.minWidth=widths[i]+"px";col.style.maxWidth=widths[i]+"px";});
 }
 [].slice.call(clone.querySelectorAll("thead")).forEach(function(el){el.remove();});
 [].slice.call(clone.querySelectorAll("tbody tr")).forEach(function(row){
  if(row.classList.contains("sheet-empty-row")||row.dataset.kind==="blank"){row.remove();return;}
  var rowIndex=[].slice.call(clone.tBodies[0].rows).indexOf(row),sourceRow=table.tBodies[0]&&table.tBodies[0].rows[rowIndex];
  if(sourceRow){var rowStyle=getComputedStyle(sourceRow);row.style.height=rowStyle.height;}
  var sourceCells=sourceRow?[].slice.call(sourceRow.cells):[];
  [].slice.call(row.cells).forEach(function(cell,cellIndex){
   if(cell.classList.contains("sheet-row-head")||cell.classList.contains("sheet-extra-cell")||cell.classList.contains("sheet-col-head")||cell.classList.contains("sheet-corner")){cell.remove();return;}
   var sourceCell=sourceCells[cellIndex];
   if(sourceCell){
    var cs=getComputedStyle(sourceCell);
    ["fontFamily","fontSize","fontWeight","fontStyle","lineHeight","color","backgroundColor","borderTop","borderRight","borderBottom","borderLeft","paddingTop","paddingRight","paddingBottom","paddingLeft","textAlign","verticalAlign","whiteSpace","overflowWrap","height"].forEach(function(k){cell.style[k]=cs[k];});
   }
  });
  if(row.dataset.kind==="title"||row.dataset.kind==="meta"){
   var c=row.cells[0];if(c)c.colSpan=dataCount;
  }else{
   while(row.cells.length>dataCount)row.deleteCell(row.cells.length-1);
  }
 });
 clone.style.width=total+"px";clone.style.minWidth=total+"px";clone.style.maxWidth="none";clone.style.tableLayout="fixed";
 return {table:clone,width:total};
}
function buildFactoryPrintRoot(){
 if(printRoot)printRoot.remove();
 printRoot=document.createElement("div");printRoot.id="factoryPrintRoot";
 var built=makeFactoryPrintTable();if(!built)return;
 printRoot.appendChild(built.table);
 printRoot.dataset.sheetWidth=String(built.width);
 document.body.appendChild(printRoot);
}
function prepareSheetPrint(){buildFactoryPrintRoot();}
function restoreSheetPrint(){if(printRoot){printRoot.remove();printRoot=null;}}
window.addEventListener("afterprint",restoreSheetPrint);
window.factoryPrintConfig={paper:"A4",orientation:"landscape",scale:"fit-width",margin:"normal",customWidth:210,customHeight:297};
function factoryPageDimensions(){
 var p=document.getElementById("fpsPaperSize")?.value||"A4";
 var dims={A4:[210,297],A3:[297,420],Letter:[215.9,279.4],Legal:[215.9,355.6],Tabloid:[279.4,431.8]};
 var d=dims[p]||[+(document.getElementById("fpsCustomWidth")?.value||210),+(document.getElementById("fpsCustomHeight")?.value||297)];
 if((document.getElementById("fpsOrientation")?.value||"landscape")==="landscape")d=[Math.max(d[0],d[1]),Math.min(d[0],d[1])];else d=[Math.min(d[0],d[1]),Math.max(d[0],d[1])];
 return d;
}
function updateFactoryPrintPreview(){
 var size=document.getElementById("fpsPaperSize"),orientation=document.getElementById("fpsOrientation"),scale=document.getElementById("fpsScale"),margins=document.getElementById("fpsMargins");
 if(!size)return;
 document.getElementById("fpsCustomSize").classList.toggle("show",size.value==="Custom");
 document.getElementById("fpsCustomMargins").classList.toggle("show",margins.value==="custom");
 var d=factoryPageDimensions(),paper=document.getElementById("fpsPaper"),w=760,h=760*d[1]/d[0];
 paper.style.width=w+"px";paper.style.height=h+"px";
 var preview=document.getElementById("fpsPreview");preview.innerHTML="";
 var built=makeFactoryPrintTable();
 if(built){
  preview.appendChild(built.table);
  var margin=margins.value,mm={normal:10,narrow:5,wide:20};
  var left=mm[margin]??+(document.getElementById("fpsMarginLeft")?.value||0);
  var right=mm[margin]??+(document.getElementById("fpsMarginRight")?.value||0);
  var available=d[0]-left-right;
  var fit=(available*96/25.4)/built.width;
  var factor=scale.value==="normal"?1:scale.value==="fit-page"?Math.min(fit,1):Math.min(fit,1);
  built.table.style.transformOrigin="top left";
  built.table.style.transform="scale("+factor+")";
  built.table.style.marginBottom=(built.table.getBoundingClientRect().height*(factor-1))+"px";
 }
 var rows=table.querySelectorAll('tbody tr:not(.sheet-empty-row):not([data-kind="blank"])').length;
 var summary=document.getElementById("fpsPageSummary");
 if(summary)summary.textContent=rows+" used sheet rows · width fitted to selected paper";
}
function makeFactoryPrintPreviewTable(){var built=makeFactoryPrintTable();return built&&built.table?built.table:document.createElement("table");}
window.openFactoryPrintSettings=function(){
 var panel=document.getElementById("factoryPrintSettings"),preview=document.getElementById("fpsPreview");
 if(!panel||!preview)return;
 preview.innerHTML="";
 preview.appendChild(makeFactoryPrintPreviewTable());
 panel.classList.add("open");panel.setAttribute("aria-hidden","false");updateFactoryPrintPreview();
};
window.closeFactoryPrintSettings=function(){var p=document.getElementById("factoryPrintSettings");if(p){p.classList.remove("open");p.setAttribute("aria-hidden","true");}};
window.addFactoryPageBreak=function(){
 if(!active)return status("Select a row in the sheet first.");
 active.parentElement.dataset.manualPageBreak="1";active.parentElement.style.breakAfter="page";active.parentElement.style.pageBreakAfter="always";status("Page break added after selected row.");
};
window.clearFactoryPageBreaks=function(){
 table.querySelectorAll("[data-manual-page-break]").forEach(function(r){delete r.dataset.manualPageBreak;r.style.removeProperty("break-after");r.style.removeProperty("page-break-after");});status("All manual page breaks cleared.");
};
window.runFactoryPrint=function(){
 var size=document.getElementById("fpsPaperSize").value,orientation=document.getElementById("fpsOrientation").value,scale=document.getElementById("fpsScale").value,margin=document.getElementById("fpsMargins").value;
 var dims=factoryPageDimensions(),margins={normal:10,narrow:5,wide:20};
 var top=margins[margin]??+(document.getElementById("fpsMarginTop").value||0),right=margins[margin]??+(document.getElementById("fpsMarginRight").value||0),bottom=margins[margin]??+(document.getElementById("fpsMarginBottom").value||0),left=margins[margin]??+(document.getElementById("fpsMarginLeft").value||0);
 var paper=size==="Custom"?dims[0]+"mm "+dims[1]+"mm":size;
 var rule="@page{size:"+paper+" "+orientation+";margin:"+top+"mm "+right+"mm "+bottom+"mm "+left+"mm}";
 var dynamic=document.getElementById("factoryPrintDynamic");if(!dynamic){dynamic=document.createElement("style");dynamic.id="factoryPrintDynamic";document.head.appendChild(dynamic);}dynamic.textContent=rule;
 window.factoryPrintConfig={paper:size,orientation:orientation,scale:scale,margin:margin};
 closeFactoryPrintSettings();prepareSheetPrint();if(printRoot){var mm={normal:10,narrow:5,wide:20};var l=mm[margin]??+(document.getElementById("fpsMarginLeft")?.value||0),r=mm[margin]??+(document.getElementById("fpsMarginRight")?.value||0);var available=(dims[0]-l-r)*96/25.4;var sourceWidth=+(printRoot.dataset.sheetWidth||printRoot.getBoundingClientRect().width||1);var fit=available/sourceWidth;printRoot.style.zoom=scale==="normal"?"1":String(Math.min(1,fit));}window.print();
};
["fpsPaperSize","fpsOrientation","fpsScale","fpsMargins","fpsCustomWidth","fpsCustomHeight","fpsMarginTop","fpsMarginRight","fpsMarginBottom","fpsMarginLeft"].forEach(function(id){document.getElementById(id)?.addEventListener("change",updateFactoryPrintPreview);});

var toolbar=document.querySelector(".editor-toolbar");
if(toolbar){var group=document.createElement("div");group.className="group";group.innerHTML='<button type="button" data-f="merge">Merge</button><button type="button" data-f="unmerge">Unmerge</button><button type="button" data-f="border">Border</button><button type="button" data-f="wrap">Wrap</button><label>Row height <input id="sheetRowHeight" type="number" min="20" max="300" value="38" style="width:55px"></label><label>Column width <input id="sheetColWidth" type="number" min="40" max="600" value="145" style="width:60px"></label>';toolbar.insertBefore(group,document.getElementById("sheetStatus"));
var pageTools=document.createElement("div");pageTools.className="group factory-page-tools";
pageTools.innerHTML='<label>Paper <select id="sheetPageSize"><option>A4</option><option>A3</option><option>Letter</option><option>Legal</option><option>Tabloid</option><option>Custom</option></select></label><label>Orientation <select id="sheetPageOrientation"><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label><label>Margins <select id="sheetPageMargins"><option value="normal">Normal</option><option value="narrow">Narrow</option><option value="wide">Wide</option></select></label><button type="button" id="sheetMorePrintSettings">More print settings</button>';
toolbar.insertBefore(pageTools,document.getElementById("sheetStatus"));
var pageCss=document.createElement("style");pageCss.textContent=".factory-page-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.factory-page-tools label{display:flex;align-items:center;gap:5px;font-size:12px;color:#344054}.factory-page-tools select{height:30px;max-width:100px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;padding:3px 6px;color:#172033}.factory-page-tools button{height:30px;border:1px solid #cbd5e1;border-radius:5px;background:#f8fafc;padding:0 9px;cursor:pointer}@media(max-width:700px){.factory-page-tools{width:100%}}";document.head.appendChild(pageCss);
function syncSheetPageSettings(){
 var pairs=[["sheetPageSize","fpsPaperSize"],["sheetPageOrientation","fpsOrientation"],["sheetPageMargins","fpsMargins"]];
 pairs.forEach(function(pair){var a=document.getElementById(pair[0]),b=document.getElementById(pair[1]);if(a&&b)b.value=a.value;});
 if(typeof updateFactoryPrintPreview==="function")updateFactoryPrintPreview();
}
["sheetPageSize","sheetPageOrientation","sheetPageMargins"].forEach(function(id){document.getElementById(id).addEventListener("change",syncSheetPageSettings);});
document.getElementById("sheetMorePrintSettings").addEventListener("click",function(){syncSheetPageSettings();window.openFactoryPrintSettings();});
}
function status(s){var e=document.getElementById("sheetStatus");if(e)e.textContent=s;}
var contextMenu=document.createElement("div");contextMenu.id="sheetContextMenu";contextMenu.innerHTML='<button type="button" data-sheet-delete="row">Delete selected row(s)</button><button type="button" data-sheet-delete="col">Delete selected column(s)</button>';document.body.appendChild(contextMenu);
function hideSheetMenu(){contextMenu.style.display="none";}
function deleteSelectedRows(){
 var heads=[].slice.call(table.querySelectorAll("tbody .sheet-row-head.sheet-head-selected"));
 var indexes=heads.map(h=>h.parentElement.rowIndex).sort((a,b)=>b-a);
 if(!indexes.length&&active)indexes=[active.parentElement.rowIndex];
 if(!indexes.length)return status("Select row(s) first");
 if(indexes.length>=table.rows.length-1)return status("At least one row must remain");
 snapshot();indexes.forEach(i=>{if(table.rows[i])table.deleteRow(i);});active=null;anchor=null;renumber();status(indexes.length+" row(s) deleted");
}
function deleteSelectedCols(){
 var heads=[].slice.call(table.rows[0].cells).filter(h=>h.classList.contains("sheet-col-head")&&h.classList.contains("sheet-head-selected"));
 var indexes=heads.map(h=>h.cellIndex).sort((a,b)=>b-a);
 if(!indexes.length&&active)indexes=[active.cellIndex];
 indexes=indexes.filter(i=>i>1);
 if(!indexes.length)return status("Select column(s) first");
 snapshot();indexes.forEach(i=>[].slice.call(table.rows).forEach(r=>{if(r.cells[i])r.deleteCell(i);}));active=null;anchor=null;renumber();status(indexes.length+" column(s) deleted");
}
root.addEventListener("contextmenu",function(e){
 var rh=e.target.closest("#factoryGrid .sheet-row-head"),ch=e.target.closest("#factoryGrid .sheet-col-head");
 if(!rh&&!ch)return;
 e.preventDefault();
 if(rh&&!rh.classList.contains("sheet-head-selected"))selectWhole("row",rh.parentElement.rowIndex-1);
 if(ch&&!ch.classList.contains("sheet-corner")&&!ch.classList.contains("sheet-head-selected"))selectWhole("col",ch.cellIndex-1);
 contextMenu.style.display="block";
 var x=Math.min(e.clientX,window.innerWidth-210),y=Math.min(e.clientY,window.innerHeight-105);
 contextMenu.style.left=Math.max(4,x)+"px";contextMenu.style.top=Math.max(4,y)+"px";
});
contextMenu.addEventListener("click",function(e){var b=e.target.closest("[data-sheet-delete]");if(!b)return;var kind=b.dataset.sheetDelete;hideSheetMenu();if(kind==="row")deleteSelectedRows();else deleteSelectedCols();});
document.addEventListener("click",function(e){if(!contextMenu.contains(e.target))hideSheetMenu();});
document.addEventListener("keydown",function(e){if(e.key==="Escape")hideSheetMenu();});
function pos(c){return {r:c.parentElement.rowIndex-1,col:c.cellIndex-1};}
function addr(c){var p=pos(c);return letters(p.col)+(p.r+1);}
function cell(e){var c=e.target.closest("#factoryGrid td,#factoryGrid tbody th");return c&&!c.classList.contains("sheet-row-head")?c:null;}
function select(c,extend){if(!c)return;active=c;if(!extend||!anchor)anchor=c;table.querySelectorAll(".range-selected,.active-cell").forEach(function(x){x.classList.remove("range-selected","active-cell");});var a=pos(anchor),b=pos(c);for(var r=Math.min(a.r,b.r);r<=Math.max(a.r,b.r);r++)for(var j=Math.min(a.col,b.col);j<=Math.max(a.col,b.col);j++){var z=table.rows[r+1]&&table.rows[r+1].cells[j+1];if(z)z.classList.add("range-selected");}c.classList.add("active-cell");var ad=document.getElementById("sheetAddress"),f=document.getElementById("sheetFormula");if(ad)ad.value=addr(c);if(f)f.value=c.dataset.formula||clean(c);status(addr(anchor)+":"+addr(c));}
function selectWhole(kind,index){
 table.querySelectorAll(".range-selected,.active-cell,.sheet-head-selected").forEach(function(x){x.classList.remove("range-selected","active-cell","sheet-head-selected");});
 var picked=[],head=null;
 if(kind==="row"){
  var tr=table.rows[index+1];head=tr&&tr.cells[0];
  if(tr)for(var j=1;j<tr.cells.length;j++)picked.push(tr.cells[j]);
 }else{
  head=table.rows[0].cells[index+1];
  for(var r=1;r<table.rows.length;r++){var x=table.rows[r].cells[index+1];if(x)picked.push(x);}
 }
 if(!picked.length)return;
 if(head)head.classList.add("sheet-head-selected");
 anchor=picked[0];active=picked[0];
 picked.forEach(function(x){x.classList.add("range-selected");});
 active.classList.add("active-cell");
 var ad=document.getElementById("sheetAddress"),fo=document.getElementById("sheetFormula");
 if(ad)ad.value=kind==="row"?"A"+(index+1):letters(index)+":"+letters(index);
 if(fo)fo.value=clean(active);
 status(kind==="row"?"Row "+(index+1):"Column "+letters(index));
}
function selectHeaderRange(kind,start,end){
 table.querySelectorAll(".range-selected,.active-cell,.sheet-head-selected").forEach(function(x){x.classList.remove("range-selected","active-cell","sheet-head-selected");});
 var lo=Math.min(start,end),hi=Math.max(start,end),first=null,last=null;
 if(kind==="row"){
  for(var r=lo;r<=hi;r++){var tr=table.rows[r+1];if(!tr)continue;tr.cells[0].classList.add("sheet-head-selected");for(var j=1;j<tr.cells.length;j++){var x=tr.cells[j];x.classList.add("range-selected");if(!first)first=x;last=x;}}
  status("Rows "+(lo+1)+":"+(hi+1));
 }else{
  for(var j=lo;j<=hi;j++){var h=table.rows[0].cells[j+1];if(h)h.classList.add("sheet-head-selected");for(var r=1;r<table.rows.length;r++){var x=table.rows[r].cells[j+1];if(x){x.classList.add("range-selected");if(!first)first=x;last=x;}}}
  status("Columns "+letters(lo)+":"+letters(hi));
 }
 if(first){anchor=first;active=last;active.classList.add("active-cell");var ad=document.getElementById("sheetAddress");if(ad)ad.value=kind==="row"?"A"+(lo+1)+":Z"+(hi+1):letters(lo)+":"+letters(hi);}
}
function autoFitColumn(index){
 if(index<1)return;
 var max=55;
 var canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
 [].slice.call(table.rows).forEach(function(row){
  var cell=row.cells[index];if(!cell||cell.colSpan>1)return;
  var cs=getComputedStyle(cell);ctx.font=cs.font||("14px "+cs.fontFamily);
  var text=clean(cell);
  var measured=ctx.measureText(text||" ").width;
  var content=cell.querySelectorAll("img,svg,canvas");
  [].slice.call(content).forEach(function(el){measured+=el.getBoundingClientRect().width+6;});
  max=Math.max(max,measured+(parseFloat(cs.paddingLeft)||8)+(parseFloat(cs.paddingRight)||8)+8);
 });
 max=Math.min(900,Math.max(55,Math.ceil(max)));
 var col=table.querySelector("colgroup").children[index];if(col)col.style.width=max+"px";
 [].slice.call(table.rows).forEach(function(row){var cell=row.cells[index];if(cell){cell.style.width=max+"px";cell.style.whiteSpace="nowrap";}});
 status("Column "+letters(index-1)+" auto-fitted");
}
function autoFitRow(index){
 var row=table.rows[index];if(!row)return;
 var max=24;
 [].slice.call(row.cells).forEach(function(cell){
  if(cell.classList.contains("sheet-row-head"))return;
  var cs=getComputedStyle(cell),width=cell.getBoundingClientRect().width;
  var probe=cell.cloneNode(true);
  probe.style.cssText+=";position:fixed!important;left:-10000px!important;top:0!important;visibility:hidden!important;display:block!important;box-sizing:border-box!important;width:"+Math.max(30,width)+"px!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;white-space:"+cs.whiteSpace+"!important;";
  document.body.appendChild(probe);
  max=Math.max(max,probe.scrollHeight+2,probe.getBoundingClientRect().height);
  probe.remove();
 });
 max=Math.min(600,Math.max(24,Math.ceil(max)));
 row.style.height=max+"px";
 [].slice.call(row.cells).forEach(function(cell){if(!cell.classList.contains("sheet-row-head"))cell.style.height=max+"px";});
 status("Row "+index+" auto-fitted");
}
var sheetResize=null;
function addResizeHandles(){
 [].slice.call(table.querySelectorAll("thead .sheet-col-head")).forEach(function(h){
  if(h.classList.contains("sheet-corner")||h.querySelector(".sheet-col-resize-handle"))return;
  var handle=document.createElement("span");handle.className="sheet-col-resize-handle";handle.title="Drag to resize column";h.appendChild(handle);
 });
 [].slice.call(table.querySelectorAll("tbody .sheet-row-head")).forEach(function(h){
  if(h.querySelector(".sheet-row-resize-handle"))return;
  var handle=document.createElement("span");handle.className="sheet-row-resize-handle";handle.title="Drag to resize row";h.appendChild(handle);
 });
}
addResizeHandles();
css.textContent += "#factoryGrid .sheet-col-head{position:sticky!important}#factoryGrid .sheet-row-head{position:sticky!important}#factoryGrid .sheet-col-head{padding-right:12px!important}#factoryGrid .sheet-col-resize-handle{position:absolute;z-index:50;right:-4px;top:0;width:10px;height:100%;min-height:28px;cursor:col-resize;touch-action:none;background:transparent}#factoryGrid .sheet-row-head{padding-bottom:12px!important}#factoryGrid .sheet-row-resize-handle{position:absolute;z-index:50;left:0;bottom:-4px;width:100%;height:10px;cursor:row-resize;touch-action:none;background:transparent}#factoryGrid .sheet-col-resize-handle:hover,#factoryGrid .sheet-col-resize-handle:active,#factoryGrid .sheet-row-resize-handle:hover,#factoryGrid .sheet-row-resize-handle:active{background:#2563eb55}#factoryGrid .sheet-col-resize-handle:after{content:'';position:absolute;right:4px;top:0;width:2px;height:100%;background:#64748b88}#factoryGrid .sheet-row-resize-handle:after{content:'';position:absolute;left:0;bottom:4px;width:100%;height:2px;background:#64748b88}@media print{#factoryGrid .sheet-col-resize-handle,#factoryGrid .sheet-row-resize-handle{display:none!important}}";
root.addEventListener("pointerdown",function(e){
 var handle=e.target.closest(".sheet-col-resize-handle,.sheet-row-resize-handle");if(!handle)return;
 var h=handle.parentElement;e.preventDefault();e.stopPropagation();snapshot();
 if(handle.classList.contains("sheet-col-resize-handle")){
  var col=table.querySelector("colgroup").children[h.cellIndex];
  sheetResize={kind:"col",index:h.cellIndex,startX:e.clientX,start: h.getBoundingClientRect().width,col:col,pointerId:e.pointerId};
 }else{
  var row=h.parentElement;
  sheetResize={kind:"row",row:row,startY:e.clientY,start:row.getBoundingClientRect().height,pointerId:e.pointerId};
 }
 document.body.style.cursor=sheetResize.kind==="col"?"col-resize":"row-resize";
 document.body.style.userSelect="none";
 try{handle.setPointerCapture(e.pointerId);}catch(ignore){}
},true);
root.addEventListener("mousedown",function(e){if(sheetResize){e.preventDefault();e.stopImmediatePropagation();}},true);
function moveSheetResize(e){
 if(!sheetResize||e.pointerId!==sheetResize.pointerId)return;
 if(sheetResize.kind==="col"){
  var w=Math.max(40,Math.min(1000,sheetResize.start+e.clientX-sheetResize.startX));
  sheetResize.col.style.width=w+"px";
  [].slice.call(table.rows).forEach(function(row){if(row.cells[sheetResize.index])row.cells[sheetResize.index].style.width=w+"px";});
 }else{
  var h=Math.max(22,Math.min(700,sheetResize.start+e.clientY-sheetResize.startY));
  sheetResize.row.style.height=h+"px";
  [].slice.call(sheetResize.row.cells).forEach(function(cell){cell.style.height=h+"px";});
 }
}
function finishSheetResize(e){
 if(!sheetResize||e&&e.pointerId!==sheetResize.pointerId)return;
 status(sheetResize.kind==="col"?"Column width updated":"Row height updated");
 sheetResize=null;document.body.style.cursor="";document.body.style.userSelect="";
}
document.addEventListener("pointermove",moveSheetResize,true);
document.addEventListener("pointerup",finishSheetResize,true);
document.addEventListener("pointercancel",finishSheetResize,true);
root.addEventListener("mousedown",function(e){
 var h=e.target.closest("#factoryGrid .sheet-row-head");
 if(h){e.preventDefault();headerDrag={kind:"row",start:h.parentElement.rowIndex-1,end:h.parentElement.rowIndex-1};drag=true;selectHeaderRange("row",headerDrag.start,headerDrag.end);return;}
 h=e.target.closest("#factoryGrid .sheet-col-head");
 if(h&&!h.classList.contains("sheet-corner")){e.preventDefault();headerDrag={kind:"col",start:h.cellIndex-1,end:h.cellIndex-1};drag=true;selectHeaderRange("col",headerDrag.start,headerDrag.end);}
});
root.addEventListener("mouseover",function(e){
 if(!headerDrag)return;
 var h=headerDrag.kind==="row"?e.target.closest("#factoryGrid .sheet-row-head"):e.target.closest("#factoryGrid .sheet-col-head");
 if(!h)return;
 if(headerDrag.kind==="col"&&h.classList.contains("sheet-corner"))return;
 headerDrag.end=headerDrag.kind==="row"?h.parentElement.rowIndex-1:h.cellIndex-1;
 if(headerDrag.end!==headerDrag.start)headerWasDragged=true;
 selectHeaderRange(headerDrag.kind,headerDrag.start,headerDrag.end);
});
root.addEventListener("click",function(e){
 if(headerDrag||headerWasDragged){headerWasDragged=false;return;}
 var h=e.target.closest("#factoryGrid .sheet-row-head");
 if(h){selectWhole("row",h.parentElement.rowIndex-1);return;}
 h=e.target.closest("#factoryGrid .sheet-col-head");
 if(h&&!h.classList.contains("sheet-corner")){selectWhole("col",h.cellIndex-1);return;}
});
function snapshot(){undo.push(table.outerHTML);if(undo.length>80)undo.shift();redo=[];}
function restore(s){var w=document.createElement("div");w.innerHTML=s;var n=w.querySelector("table");if(n){table.replaceWith(n);table=n;active=null;anchor=null;}}
function range(ref){var m=/^([A-Z]+)(\d+)$/i.exec(ref);if(!m)return null;var n=0;for(var i=0;i<m[1].length;i++)n=n*26+m[1].toUpperCase().charCodeAt(i)-64;return table.rows[+m[2]]&&table.rows[+m[2]].cells[n]||null;}
function value(c){if(c.dataset.formula)return calc(c.dataset.formula.slice(1));var s=clean(c).replace(/,/g,"");return s!==""&&isFinite(Number(s))?Number(s):s;}
function calc(s){s=s.replace(/([A-Z]+\d+):([A-Z]+\d+)/gi,function(_,a,b){var x=range(a),y=range(b);if(!x||!y)return "0";var p=pos(x),q=pos(y),v=[];for(var r=Math.min(p.r,q.r);r<=Math.max(p.r,q.r);r++)for(var j=Math.min(p.col,q.col);j<=Math.max(p.col,q.col);j++){var c=table.rows[r+1]&&table.rows[r+1].cells[j+1];if(c)v.push(Number(value(c))||0);}return "["+v.join(",")+"]";});
s=s.replace(/\b([A-Z]+\d+)\b/gi,function(a){var c=range(a);if(!c)return "0";var v=value(c);return typeof v==="number"?String(v):JSON.stringify(v);});
var f={SUM:a=>a.flat(Infinity).reduce((x,y)=>x+(Number(y)||0),0),AVERAGE:a=>{var z=a.flat(Infinity).map(Number).filter(Number.isFinite);return z.length?z.reduce((x,y)=>x+y,0)/z.length:0;},COUNT:a=>a.flat(Infinity).filter(x=>x!==""&&Number.isFinite(Number(x))).length,MIN:a=>Math.min(...a.flat(Infinity).map(Number)),MAX:a=>Math.max(...a.flat(Infinity).map(Number)),IF:(a,b,c)=>a?b:c};
try{if(!/^[0-9+\-*/().,\s\[\]<>=!&"'A-Za-z_]+$/.test(s))return "#ERROR";s=s.replace(/\b(SUM|AVERAGE|COUNT|MIN|MAX|IF)\s*\(/gi,(_,n)=>"f."+n.toUpperCase()+"(");return Function("f","return ("+s+")")(f);}catch(e){return "#ERROR";}}
function recalc(){table.querySelectorAll("[data-formula]").forEach(c=>c.textContent=String(calc(c.dataset.formula.slice(1))));}
function chosen(){var a=[].slice.call(table.querySelectorAll(".range-selected"));return a.length?a:active?[active]:[];}
function apply(fn){var a=chosen();if(!a.length)return;snapshot();a.forEach(fn);}
root.addEventListener("mousedown",e=>{var c=cell(e);if(c){drag=true;select(c,e.shiftKey);}});
root.addEventListener("mouseover",e=>{if(drag){var c=cell(e);if(c&&c!==active){suppressClick=true;select(c,true);}}});
document.addEventListener("mouseup",()=>{drag=false;headerDrag=null;});
root.addEventListener("click",e=>{var c=cell(e);if(c&&!drag){if(suppressClick){suppressClick=false;return;}select(c,e.shiftKey);}});
root.addEventListener("input",e=>{var c=cell(e);if(c){c.classList.remove("sheet-extra-cell");c.parentElement.classList.remove("sheet-empty-row");delete c.dataset.formula;var f=document.getElementById("sheetFormula");if(f&&document.activeElement!==f)f.value=clean(c);}});
root.addEventListener("focusout",e=>{if(cell(e))recalc();});
document.getElementById("sheetFormula")?.addEventListener("keydown",e=>{if(e.key==="Enter")window.sheetApplyFormula();});
window.sheetApplyFormula=function(){var f=document.getElementById("sheetFormula");if(!active||!f)return;snapshot();if(f.value.startsWith("=")){active.dataset.formula=f.value;active.textContent=String(calc(f.value.slice(1)));}else{delete active.dataset.formula;active.textContent=f.value;}recalc();select(active,false);};
window.sheetSetFont=v=>apply(c=>c.style.fontSize=Math.max(8,Math.min(96,+v||15))+"px");
window.sheetSetBold=()=>apply(c=>c.style.fontWeight=c.style.fontWeight==="bold"?"normal":"bold");
window.sheetSetAlign=v=>apply(c=>c.style.textAlign=v);
window.sheetSetFill=v=>apply(c=>c.style.backgroundColor=v);
window.sheetSetColor=v=>apply(c=>c.style.color=v);
window.sheetAddRow=function(){if(!active)return status("Select a cell first");snapshot();var tr=active.parentElement.cloneNode(true);tr.dataset.kind="data";[].slice.call(tr.cells).forEach((c,i)=>{if(i===0){c.className="sheet-row-head";c.textContent=table.rows.length-1;c.contentEditable="false";}else{c.className="";c.textContent="";c.contentEditable="true";c.removeAttribute("colspan");delete c.dataset.formula;}});active.parentElement.after(tr);renumber();select(tr.cells[Math.min(active.cellIndex,tr.cells.length-1)],false);};
window.sheetDeleteRow=function(){if(!active)return;snapshot();if(table.rows.length>2)active.parentElement.remove();active=null;renumber();};
window.sheetAddCol=function(){if(!active)return status("Select a cell first");snapshot();var i=active.cellIndex;[].slice.call(table.rows).forEach((r,n)=>{var c=document.createElement(n===0?"th":"td");c.contentEditable=n===0?"false":"true";if(n===0){c.className="sheet-col-head";c.textContent=letters(i-1);}r.insertBefore(c,r.cells[i+1]||null);});renumber();};
window.sheetDeleteCol=function(){if(!active)return;snapshot();var i=active.cellIndex;if(i<2)return status("Cannot delete row numbers");[].slice.call(table.rows).forEach(r=>r.cells[i]&&r.deleteCell(i));active=null;renumber();};
function renumber(){[].slice.call(table.rows).forEach((r,i)=>{if(i===0)[].slice.call(r.cells).forEach((c,j)=>{if(j){c.className="sheet-col-head";c.textContent=letters(j-1);}});else if(r.cells[0])r.cells[0].textContent=i;});}
window.sheetUndo=()=>{if(undo.length){redo.push(table.outerHTML);restore(undo.pop());}};
window.sheetRedo=()=>{if(redo.length)restore(redo.pop());};
window.sheetMerge=function(){var a=chosen();if(a.length<2)return status("Select at least two cells");var p=a.map(pos),r1=Math.min(...p.map(x=>x.r)),r2=Math.max(...p.map(x=>x.r)),c1=Math.min(...p.map(x=>x.col)),c2=Math.max(...p.map(x=>x.col));if(r1!==r2&&c1!==c2)return status("Select a rectangular range");snapshot();var first=table.rows[r1+1].cells[c1+1];first.rowSpan=r2-r1+1;first.colSpan=c2-c1+1;a.forEach(c=>{if(c!==first)c.remove();});select(first,false);};
window.sheetUnmerge=function(){if(!active)return;if((active.rowSpan||1)===1&&(active.colSpan||1)===1)return;snapshot();active.rowSpan=1;active.colSpan=1;};
window.sheetBorder=function(){var a=chosen();if(!a.length)return;var remove=a.every(c=>c.dataset.borderOff==="1");snapshot();a.forEach(c=>{if(remove){c.style.border="1px solid #333";delete c.dataset.borderOff;}else{c.style.border="0";c.dataset.borderOff="1";}});status(remove?"Border added":"Border removed");};
window.sheetWrap=()=>apply(c=>c.style.whiteSpace=c.style.whiteSpace==="normal"?"nowrap":"normal");
document.querySelectorAll("[data-f]").forEach(b=>b.addEventListener("click",()=>{var a=b.dataset.f;if(a==="merge")window.sheetMerge();if(a==="unmerge")window.sheetUnmerge();if(a==="border")window.sheetBorder();if(a==="wrap")window.sheetWrap();}));
document.getElementById("sheetRowHeight")?.addEventListener("change",function(){apply(c=>c.parentElement.style.height=this.value+"px");});
document.getElementById("sheetColWidth")?.addEventListener("change",function(){if(!active)return;snapshot();[].slice.call(table.rows).forEach(r=>{if(r.cells[active.cellIndex])r.cells[active.cellIndex].style.width=this.value+"px";});});
document.addEventListener("keydown",e=>{var mod=e.ctrlKey||e.metaKey;if(mod&&e.key.toLowerCase()==="a"&&active){var t=e.target;if(t&&((t.tagName==="INPUT")||(t.tagName==="TEXTAREA")||t.isContentEditable&&!t.closest("#factoryGrid")))return;e.preventDefault();var all=[].slice.call(table.querySelectorAll("tbody td,tbody th:not(.sheet-row-head)"));table.querySelectorAll(".range-selected,.active-cell,.sheet-head-selected").forEach(function(x){x.classList.remove("range-selected","active-cell","sheet-head-selected");});all.forEach(function(x){x.classList.add("range-selected");});table.querySelectorAll(".sheet-col-head,.sheet-row-head").forEach(function(x){x.classList.add("sheet-head-selected");});if(all.length){anchor=all[0];active=all[all.length-1];active.classList.add("active-cell");var ad=document.getElementById("sheetAddress");if(ad)ad.value="A1:Z"+(table.rows.length-1);status("All cells selected");}return;}if(!active)return;if(mod&&e.key.toLowerCase()==="z"){e.preventDefault();if(undo.length){redo.push(table.outerHTML);restore(undo.pop());}}if(mod&&e.key.toLowerCase()==="y"){e.preventDefault();if(redo.length)restore(redo.pop());}if((e.key==="Delete"||e.key==="Backspace")&&!e.target.isContentEditable){e.preventDefault();apply(c=>{c.textContent="";delete c.dataset.formula;});}});
function selectedClipboardText(){
 var cells=[].slice.call(table.querySelectorAll(".range-selected"));
 if(!cells.length&&active)cells=[active];
 if(!cells.length)return "";
 var minR=Infinity,maxR=-1,minC=Infinity,maxC=-1;
 cells.forEach(function(c){var p=pos(c);minR=Math.min(minR,p.r);maxR=Math.max(maxR,p.r);minC=Math.min(minC,p.col);maxC=Math.max(maxC,p.col);});
 var lines=[];
 for(var r=minR;r<=maxR;r++){var row=[];for(var j=minC;j<=maxC;j++){var c=table.rows[r+1]&&table.rows[r+1].cells[j+1];row.push(c?clean(c):"");}lines.push(row.join("\t"));}
 return lines.join("\n");
}
document.addEventListener("copy",function(e){
 if(!active)return;
 var text=selectedClipboardText();if(!text)return;
 e.preventDefault();if(e.clipboardData)e.clipboardData.setData("text/plain",text);
});
document.addEventListener("cut",function(e){
 if(!active)return;
 var text=selectedClipboardText();if(!text)return;
 e.preventDefault();if(e.clipboardData)e.clipboardData.setData("text/plain",text);
 snapshot();var cells=[].slice.call(table.querySelectorAll(".range-selected"));if(!cells.length)cells=[active];
 cells.forEach(function(c){c.textContent="";delete c.dataset.formula;});
});

document.addEventListener("paste",e=>{if(!active)return;var text=(e.clipboardData||window.clipboardData).getData("text/plain");if(!text)return;var lines=text.replace(/\r/g,"").split("\n").map(x=>x.split("\t"));if(lines.length===1&&lines[0].length===1&&document.activeElement===active)return;e.preventDefault();snapshot();var p=pos(anchor||active);lines.forEach((row,ri)=>row.forEach((v,ci)=>{var c=table.rows[p.r+ri+1]&&table.rows[p.r+ri+1].cells[p.col+ci+1];if(c)c.textContent=v;}));});
window.sheetExportCSV=function(){var rows=[].slice.call(table.rows).slice(1).map(r=>[].slice.call(r.cells).slice(1).map(c=>'"'+clean(c).replace(/"/g,'""')+'"').join(","));var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([rows.join("\n")],{type:"text/csv"}));a.download="HSB-factory-sheet.csv";a.click();URL.revokeObjectURL(a.href);};
window.sheetImportCSV=function(file){if(!file||!active)return;var reader=new FileReader();reader.onload=()=>{snapshot();var p=pos(active),rows=String(reader.result).replace(/\r/g,"").split("\n");rows.forEach((row,ri)=>row.split(",").forEach((v,ci)=>{var c=table.rows[p.r+ri+1]&&table.rows[p.r+ri+1].cells[p.col+ci+1];if(c)c.textContent=v.replace(/^"|"$/g,"");}));};reader.readAsText(file);};
})();