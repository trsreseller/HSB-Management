import {doc,getDoc} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const defaultBranding={companyName:"HomeStyle BD",logoUrl:"",thankYouMessage:"Thank you for shopping with HomeStyle BD."};
async function getBranding(db){
 try{const snap=await getDoc(doc(db,"settings","invoiceBranding"));if(snap.exists()){const d=snap.data();return {companyName:String(d.companyName||defaultBranding.companyName),logoUrl:String(d.logoUrl||""),thankYouMessage:String(d.thankYouMessage||defaultBranding.thankYouMessage)};}}
 catch(error){console.warn("Invoice branding unavailable; using default company details.",error);}
 return {...defaultBranding};
}
function loadImage(src){return new Promise(resolve=>{if(!(String(src||"").startsWith("https://")||String(src||"").startsWith("http://"))){resolve(null);return;}const img=new Image();img.crossOrigin="anonymous";img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src;});}
export async function downloadStaffOrderInvoice(order,db){
 if(!order||!db){alert("Order details are not available.");return;}
 const branding=await getBranding(db),customer=order.customer||{},items=Array.isArray(order.items)?order.items:[];
 const orderNo=String(order.orderNumber||order.id||"Order"),customerName=order.customerName||customer.name||order.name||"Customer";
 const phone=order.customerPhone||customer.phone||order.phone||"—",address=order.customerAddress||customer.address||order.address||"—";
 const delivery=Number(order.deliveryCharge??order.shippingCharge??order.deliveryFee??0);
 const itemSubtotal=items.reduce((sum,item)=>sum+Number(item.subtotal??Number(item.price??item.sellingPrice??0)*Number(item.quantity||1)),0);
 const total=Number(order.total??order.totalAmount??order.grandTotal??(itemSubtotal+delivery)),discount=Number(order.discount??order.discountAmount??0);
 const created=order.createdAt?.toDate?order.createdAt.toDate():order.createdAt?.seconds?new Date(order.createdAt.seconds*1000):new Date(order.createdAt||Date.now());
 const dateLabel=Number.isNaN(created.getTime())?"—":created.toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"});
 const images=await Promise.all(items.map(item=>loadImage(item.imageUrl||item.image||item.productImage||"")));
 const brandLogo=await loadImage(branding.logoUrl);
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d"),W=1200,M=72,CW=W-M*2,RH=142;
 canvas.width=W;canvas.height=Math.max(1500,1200+items.length*RH);ctx.fillStyle="#fff";ctx.fillRect(0,0,W,canvas.height);
 const txt=(v,x,y,size=22,color="#172033",weight=500,align="left")=>{ctx.fillStyle=color;ctx.font=weight+" "+size+"px 'Noto Sans Bengali','Noto Sans',Arial,sans-serif";ctx.textAlign=align;ctx.fillText(String(v??""),x,y);};
 const rule=(x1,y1,x2,y2,color="#e2e8f0",w=2)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
 const wrap=(v,max,size=21,weight=500)=>{ctx.font=weight+" "+size+"px 'Noto Sans Bengali','Noto Sans',Arial,sans-serif";let lines=[],cur="";String(v??"").split(/\s+/).forEach(word=>{const next=cur?cur+" "+word:word;if(cur&&ctx.measureText(next).width>max){lines.push(cur);cur=word;}else cur=next;});if(cur)lines.push(cur);return lines.length?lines:["—"];};
 const para=(v,x,y,max,size=20,color="#475569",weight=500,limit=3)=>wrap(v,max,size,weight).slice(0,limit).forEach((line,i)=>txt(line,x,y+i*(size+9),size,color,weight));
 ctx.fillStyle="#fff";ctx.fillRect(M,54,96,96);
 if(brandLogo){try{const scale=Math.min(78/brandLogo.width,78/brandLogo.height),dw=brandLogo.width*scale,dh=brandLogo.height*scale;ctx.drawImage(brandLogo,M+4+(88-dw)/2,58+(88-dh)/2,dw,dh);}catch(_){txt("HS",M+48,116,42,"#172033",800,"center");}}else txt("HS",M+43,111,42,"#111827",800,"center");
 const brandName=branding.companyName||"HomeStyle BD";let brandSize=38;ctx.font="800 "+brandSize+"px 'Noto Sans Bengali','Noto Sans',Arial,sans-serif";while(ctx.measureText(brandName).width>700&&brandSize>20){brandSize--;ctx.font="800 "+brandSize+"px 'Noto Sans Bengali','Noto Sans',Arial,sans-serif";}
 txt(brandName,M+126,96,brandSize,"#111827",800);txt("OFFICIAL ORDER INVOICE",M+126,137,19,"#64748b",600);
 txt("INVOICE",W-M,83,32,"#111827",800,"right");txt("#"+orderNo,W-M,126,23,"#334155",700,"right");txt("Date: "+dateLabel,W-M,166,18,"#64748b",500,"right");
 let y=330;txt("BILL TO",M,y,18,"#64748b",800);txt(customerName,M,y+48,29,"#111827",800);para(phone,M,y+86,480,21);para(address,M,y+122,530,21);
 ctx.fillStyle="#fff";ctx.fillRect(690,y-28,CW-690+M,140);rule(690,y-28,W-M,y-28);rule(690,y+112,W-M,y+112);txt("ORDER INFORMATION",720,y+8,17,"#64748b",800);txt("Order ID",720,y+56,18,"#64748b",600);txt("#"+orderNo,W-M-20,y+56,20,"#111827",700,"right");txt("Order date",720,y+98,18,"#64748b",600);txt(dateLabel,W-M-20,y+98,20,"#111827",700,"right");
 y+=170;ctx.fillStyle="#fff";ctx.fillRect(M,y,CW,58);rule(M,y,W-M,y,"#94a3b8",2);rule(M,y+58,W-M,y+58,"#94a3b8",2);txt("PRODUCT",M+18,y+37,17,"#334155",800);txt("VARIANT",650,y+37,17,"#334155",800);txt("QTY",895,y+37,17,"#334155",800,"center");txt("AMOUNT",W-M-18,y+37,17,"#334155",800,"right");y+=58;
 items.forEach((item,i)=>{item=item||{};const qty=Math.max(1,Number(item.quantity||1)),amount=Number(item.subtotal??Number(item.price??item.sellingPrice??0)*qty);
  ctx.fillStyle="#fff";ctx.fillRect(M,y,CW,RH);ctx.strokeStyle="#e2e8f0";ctx.lineWidth=1.5;ctx.strokeRect(M,y,CW,RH);
  const ix=M+16,iy=y+17,iw=108,ih=108;ctx.fillStyle="#fff";ctx.fillRect(ix,iy,iw,ih);ctx.strokeStyle="#e2e8f0";ctx.lineWidth=1;ctx.strokeRect(ix,iy,iw,ih);
  const img=images[i];if(img){try{const scale=Math.min(iw/img.width,ih/img.height),dw=img.width*scale,dh=img.height*scale;ctx.drawImage(img,ix+(iw-dw)/2,iy+(ih-dh)/2,dw,dh);}catch(_){txt("Image",ix+54,iy+62,15,"#64748b",600,"center");}}else txt("No image",ix+54,iy+62,15,"#64748b",600,"center");
  wrap(item.name||item.productName||"Product",390,23,700).slice(0,3).forEach((v,n)=>txt(v,M+145,y+40+n*31,23,"#111827",700));
  const sku=item.sku||item.productSku||"";if(sku)txt("SKU: "+sku,M+145,y+125,17,"#64748b",500);
  para(item.variant||item.selectedVariant||"—",650,y+43,205,19,"#334155",500,3);txt(qty,895,y+68,22,"#111827",700,"center");txt("৳"+amount.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M-18,y+68,22,"#111827",700,"right");y+=RH;
 });
 if(!items.length){txt("No product details available",M+20,y+44,21,"#64748b");y+=80;}
 y+=34;const tx=W-M-330;rule(tx,y,tx+330,y,"#cbd5e1",2);
 txt("Items subtotal",tx,y+42,20,"#475569",600);txt("৳"+itemSubtotal.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M,y+42,21,"#111827",600,"right");
 txt("Delivery charge",tx,y+84,20,"#475569",600);txt("৳"+delivery.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M,y+84,21,"#111827",600,"right");
 let rowY=y+126;if(discount){txt("Discount",tx,rowY,20,"#475569",600);txt("−৳"+discount.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M,rowY,21,"#0f766e",700,"right");rowY+=42;}
 const advance=Math.max(0,Number(order.advancePayment??order.advancePaid??order.advanceAmount??0)),due=Math.max(0,total-advance),advanceY=rowY+42,dueY=advanceY+42,totalY=dueY+65;
 txt("Advance payment received",tx,advanceY+33,20,"#475569",600);txt("৳"+advance.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M,advanceY+33,21,"#0f766e",700,"right");txt("Remaining due",tx,dueY+33,20,"#475569",700);txt("৳"+due.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M,dueY+33,22,"#111827",800,"right");rule(tx-18,totalY-12,tx+330,totalY-12,"#cbd5e1",2);txt("TOTAL",tx,totalY+33,20,"#111827",800);txt("৳"+total.toLocaleString("en-BD",{maximumFractionDigits:2}),W-M-18,totalY+33,25,"#111827",800,"right");
 y=totalY+115;const note=order.customerNote||customer.note||order.note||"";if(note){txt("ORDER NOTE",M,y,17,"#64748b",800);para(note,M,y+38,CW,19,"#475569",500,3);y+=105;}
 rule(M,y,W-M,y);const thank=wrap(branding.thankYouMessage||defaultBranding.thankYouMessage,CW-40,22,700);thank.slice(0,2).forEach((line,index)=>txt(line,W/2,y+54+index*31,22,"#334155",700,"center"));txt("This is a computer-generated invoice.",W/2,y+88+Math.min(thank.length,2)*26,16,"#94a3b8",500,"center");
 const link=document.createElement("a");link.download=(brandName||"Company").replace(/[^a-z0-9_-]/gi,"-")+"-Invoice-"+orderNo.replace(/[^a-z0-9_-]/gi,"-")+".jpg";link.href=canvas.toDataURL("image/jpeg",0.94);document.body.appendChild(link);link.click();link.remove();
}