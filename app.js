import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, getDocs, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBnLLfNnOQKty8QRPHG1B0aTGhUARuaBQM",
  authDomain: "hsb-management.firebaseapp.com",
  projectId: "hsb-management",
  storageBucket: "hsb-management.firebasestorage.app",
  messagingSenderId: "43962072905",
  appId: "1:43962072905:web:66441eab2e4ddd79afe498"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// HSB Management uses its own Cloudinary account. Add HSB-only values here.
const CLOUDINARY_CLOUD_NAME = "tjemmmjp";
const CLOUDINARY_UPLOAD_PRESET = "hsb_product_gallery";
let selectedGalleryFiles = [], existingGalleryImages = [], variantGroups = [];
const $ = id => document.getElementById(id);
let products = [], orders = [], activeFilter = "all", toastTimer;

function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}
function money(value) { return "৳" + Number(value || 0).toLocaleString("en-BD", {maximumFractionDigits:2}); }
function dateText(value) {
  if (!value) return "—";
  const d = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
}
function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function showPage(page) {
  document.querySelectorAll(".page-view").forEach(el => el.classList.toggle("active",el.id === page+"Page"));
  document.querySelectorAll("[data-page]").forEach(el => el.classList.toggle("active",el.dataset.page === page));
  $("pageCrumb").textContent = page.charAt(0).toUpperCase()+page.slice(1);
  $("sidebar").classList.remove("open");
  if(page==="products") renderProducts();
  if(page==="orders") renderOrders();
}
document.querySelectorAll("[data-page]").forEach(el=>el.addEventListener("click",()=>showPage(el.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(el=>el.addEventListener("click",()=>showPage(el.dataset.goto)));
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("mobileMore").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("togglePassword").addEventListener("click",()=>{
  const input=$("loginPassword"); input.type=input.type==="password"?"text":"password";
  $("togglePassword").textContent=input.type==="password"?"Show":"Hide";
});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
$("todayDate").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});

$("loginForm").addEventListener("submit",async event=>{
  event.preventDefault(); $("loginError").textContent="";
  const button=event.currentTarget.querySelector('button[type="submit"]');
  button.disabled=true; button.querySelector("span:first-child").textContent="Signing in…";
  try { await signInWithEmailAndPassword(auth,$("loginEmail").value.trim(),$("loginPassword").value); }
  catch(error) {
    $("loginError").textContent=error.code==="auth/invalid-credential"?"Email or password is incorrect.":error.message;
  } finally { button.disabled=false; button.querySelector("span:first-child").textContent="Sign in"; }
});

onAuthStateChanged(auth,async user=>{
  if(!user){$("appShell").classList.add("hidden");$("loginScreen").classList.remove("hidden");return;}
  try{
    const profile=await getDoc(doc(db,"users",user.uid));
    if(!profile.exists()||profile.data().role!=="boss"||profile.data().active!==true){
      await signOut(auth); $("loginError").textContent="This account does not have Main Admin access."; return;
    }
    $("loginScreen").classList.add("hidden"); $("appShell").classList.remove("hidden");
    $("sidebarEmail").textContent=user.email||"Administrator";
    await loadWorkspace();
  }catch(error){
    console.error(error); $("loginError").textContent="Could not verify your admin profile. Check internet and Firestore Rules.";
    await signOut(auth);
  }
});

async function loadWorkspace(){await Promise.all([loadProducts(),loadOrders()]);updateDashboard();}
async function loadProducts(){
  try{
    const snap=await getDocs(collection(db,"products"));
    products=snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    renderProducts();updateDashboard();
  }catch(error){console.error("Products:",error);toast("Could not load products. Check Firestore Rules.");}
}
async function loadOrders(){
  try{
    let snap;
    try{snap=await getDocs(query(collection(db,"orders"),orderBy("createdAt","desc")));}
    catch{snap=await getDocs(collection(db,"orders"));}
    orders=snap.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
    renderOrders();updateDashboard();
  }catch(error){console.error("Orders:",error);toast("Could not load orders. Check Firestore Rules.");}
}
function updateDashboard(){
  $("statOrders").textContent=orders.length; $("statProducts").textContent=products.length;
  const total=orders.reduce((sum,o)=>sum+Number(o.total||o.totalAmount||0),0);
  $("statValue").textContent=money(total);
  $("statPending").textContent=orders.filter(o=>(o.status||"pending").toLowerCase()==="pending").length;
  $("orderNavCount").textContent=orders.length;
  $("productCountText").textContent=products.length+" product"+(products.length===1?"":"s");
  $("orderCountText").textContent=orders.length+" order"+(orders.length===1?"":"s");
  renderRecentOrders();
}
function renderRecentOrders(){
  const target=$("recentOrders");
  if(!orders.length){target.innerHTML='<div class="empty-state compact">No orders have been submitted yet.</div>';return;}
  target.innerHTML=orders.slice(0,5).map(o=>{
    const c=o.customer||{},name=o.customerName||c.name||o.name||"Customer";
    const count=Array.isArray(o.items)?o.items.length:1;
    return '<button class="quick-action recent-order" data-order-id="'+esc(o.id)+'"><span class="quick-icon mint">▤</span><span><strong>'+esc(name)+'</strong><small>'+esc(o.orderNumber||o.id.slice(0,8))+' · '+count+' item(s)</small></span><b>'+money(o.total||o.totalAmount)+'</b></button>';
  }).join("");
  target.querySelectorAll("[data-order-id]").forEach(btn=>btn.addEventListener("click",()=>openOrder(btn.dataset.orderId)));
}
function renderProducts(){
  const term=($("productSearch").value||"").trim().toLowerCase();
  const list=products.filter(p=>(p.name||"").toLowerCase().includes(term)||(p.sku||"").toLowerCase().includes(term));
  $("productsTable").innerHTML=list.length?list.map(p=>{
    const variants=Array.isArray(p.variants)?p.variants.map(g=>g&&typeof g==="object"?(g.name+": "+(g.options||[]).map(o=>o.value||"").join(", ")):"").filter(Boolean).join(" · "):(p.variants||"");
    const image=p.imageUrl||p.image||"";
    const isActive=p.active!==false;
    const imageHTML=image?'<img class="product-thumb" src="'+esc(image)+'" alt="" onerror="this.style.display=\'none\'">':'<div class="product-thumb product-placeholder">◫</div>';
    return '<tr><td><div class="product-cell">'+imageHTML+'<div><strong>'+esc(p.name||"Untitled product")+'</strong><small>Added '+dateText(p.createdAt)+'</small></div></div></td><td>'+esc(p.sku||"—")+'</td><td><strong>'+money(p.minimumOrderAmount??p.minimumAmount??0)+'</strong></td><td><div class="variant-text" title="'+esc(variants)+'">'+esc(variants||"No variants")+'</div></td><td><span class="status-pill '+(isActive?"confirmed":"cancelled")+'">'+(isActive?"Active":"Inactive")+'</span></td><td><button class="row-actions" data-toggle-product="'+esc(p.id)+'">'+(isActive?"Disable":"Enable")+'</button> <button class="row-actions" data-edit="'+esc(p.id)+'">Edit</button> <button class="row-actions" data-delete="'+esc(p.id)+'">Delete</button></td></tr>';
  }).join(""):'<tr><td colspan="6" class="table-empty">No matching products found.</td></tr>';
  $("productsTable").querySelectorAll("[data-toggle-product]").forEach(b=>b.addEventListener("click",()=>toggleProduct(b.dataset.toggleProduct)));
  $("productsTable").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProduct(b.dataset.edit)));
  $("productsTable").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>removeProduct(b.dataset.delete)));
}
$("productSearch").addEventListener("input",renderProducts);
$("addProductBtn").addEventListener("click",()=>openProductPage());
function renderGalleryPreview(){
  const wrap=$("productGalleryPreview");if(!wrap)return;
  wrap.innerHTML=existingGalleryImages.length?existingGalleryImages.map((url,index)=>'<div class="gallery-preview-item"><img src="'+esc(url)+'" alt="Product image '+(index+1)+'"><button type="button" class="gallery-remove" data-gallery-remove="'+index+'" aria-label="Remove image">×</button><span>'+(index===0?'Primary':'Image '+(index+1))+'</span></div>').join(''):'<div class="empty-state compact">Your product photos will appear here.</div>';
  wrap.querySelectorAll("[data-gallery-remove]").forEach(btn=>btn.addEventListener("click",()=>{existingGalleryImages.splice(Number(btn.dataset.galleryRemove),1);renderGalleryPreview();renderVariantGroups();}));
}
function openProductPage(p){
  $("productForm").reset(); $("editProductId").value=p?.id||"";
  existingGalleryImages=Array.isArray(p?.imageUrls)?[...p.imageUrls]:(p?.imageUrl||p?.image?[p.imageUrl||p.image]:[]);
  $("productPageTitle").textContent=p?"Edit product":"Add product";
  $("productModalTitle").textContent=p?"Edit product":"Add product";
  $("productName").value=p?.name||""; $("productSku").value=p?.sku||"";
  $("productMinAmount").value=p?.minimumOrderAmount??p?.minimumAmount??"";
  variantGroups=Array.isArray(p?.variants)&&p.variants.some(v=>v&&typeof v==="object")?p.variants.map(g=>({name:g.name||"",options:(Array.isArray(g.options)?g.options:[]).map(o=>({value:o.value||"",sku:o.sku||"",price:o.price??"",stock:o.stock??"",imageUrl:o.imageUrl||"",imageFile:null,imageChoice:(o.imageUrl&&existingGalleryImages.includes(o.imageUrl)?"saved:"+existingGalleryImages.indexOf(o.imageUrl):"")}))})):((Array.isArray(p?.variants)?p.variants:(p?.variants||"").split(",")).map(v=>String(v).trim()).filter(Boolean).length?[{name:"Variant",options:(Array.isArray(p?.variants)?p.variants:(p?.variants||"").split(",")).map(v=>String(v).trim()).filter(Boolean).map(value=>({value,sku:"",price:"",stock:"",imageUrl:"",imageFile:null,imageChoice:""}))}]:[]);
  $("productFormError").textContent=""; $("galleryUploadStatus").textContent="Unlimited images · Add multiple angles";
  renderGalleryPreview(); renderVariantGroups(); showPage("productForm");
}
document.addEventListener("click",event=>{
  if(event.target.closest("[data-back-products]"))showPage("products");
  if(event.target.closest("[data-back-orders]"))showPage("orders");
});
$("productGallery").addEventListener("change",async event=>{
  const files=[...event.target.files||[]];event.target.value="";
  const valid=files.filter(file=>file.type.startsWith("image/")&&file.size<=10*1024*1024);
  if(valid.length!==files.length)$("productFormError").textContent="Only JPG, PNG or WEBP images up to 10 MB are allowed.";
  let uploaded=0,failed=0;
  for(let i=0;i<valid.length;i++){
    const file=valid[i],preview=URL.createObjectURL(file);existingGalleryImages.push(preview);renderGalleryPreview();renderVariantGroups();
    $("galleryUploadStatus").textContent="Uploading "+(i+1)+" of "+valid.length+"…";
    try{
      const url=await uploadCloudinaryFile(file,"hsb-management/products",percent=>$("galleryUploadStatus").textContent="Uploading "+(i+1)+" of "+valid.length+" · "+percent+"%");
      const index=existingGalleryImages.indexOf(preview);if(index!==-1)existingGalleryImages[index]=url;
      uploaded++;URL.revokeObjectURL(preview);renderGalleryPreview();renderVariantGroups();
    }catch(error){
      console.error("Product image upload failed:",error);const index=existingGalleryImages.indexOf(preview);if(index!==-1)existingGalleryImages.splice(index,1);
      failed++;URL.revokeObjectURL(preview);renderGalleryPreview();renderVariantGroups();$("productFormError").textContent="Image upload failed: "+error.message;
    }
  }
  $("galleryUploadStatus").textContent=uploaded+" image(s) uploaded"+(failed?", "+failed+" failed":"")+". × চাপলে ছবি মুছে যাবে।";
});

function renderVariantGroups(){
  const wrap=$("variantGroups"); if(!wrap)return;
  const gallery=[...existingGalleryImages.map((url,i)=>({value:"saved:"+i,url})),];
  wrap.innerHTML=variantGroups.map((group,gi)=>'<section class="variant-group-card"><div class="variant-group-top"><div class="variant-group-title"><label>Variant group '+(gi+1)+'</label><input data-vg-field="name" data-gi="'+gi+'" value="'+esc(group.name)+'" placeholder="e.g. Color, Size, Fabric"></div><button type="button" class="variant-remove-btn" data-remove-group="'+gi+'">Remove group</button></div><div class="variant-options">'+group.options.map((option,oi)=>'<div class="variant-option-card"><div class="variant-option-top"><strong>Option '+(oi+1)+'</strong><button type="button" class="variant-remove-btn" data-remove-option="'+gi+':'+oi+'">Remove</button></div><div class="variant-option-fields"><div><label>Option name *</label><input data-vo-field="value" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.value)+'" placeholder="e.g. Black / XL"></div><div><label>Option SKU</label><input data-vo-field="sku" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.sku)+'" placeholder="Optional SKU"></div><div><label>Sales price (৳)</label><input type="number" min="0" step="0.01" data-vo-field="price" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.price)+'" placeholder="Optional"></div><div><label>Stock</label><input type="number" min="0" step="1" data-vo-field="stock" data-gi="'+gi+'" data-oi="'+oi+'" value="'+esc(option.stock)+'" placeholder="Optional"></div></div><div class="variant-image-row"><div class="variant-image-preview">'+(option.imageFile?'<img src="'+URL.createObjectURL(option.imageFile)+'" alt="Variant image">':option.imageUrl?'<img src="'+esc(option.imageUrl)+'" alt="Variant image">':'<span>No image</span>')+'</div><div class="variant-image-controls"><label>Choose from product gallery</label><select data-vo-field="imageChoice" data-gi="'+gi+'" data-oi="'+oi+'"><option value="">No gallery image selected</option>'+gallery.map(item=>'<option value="'+item.value+'" '+(option.imageChoice===item.value?'selected':'')+'>Gallery image '+(gallery.indexOf(item)+1)+'</option>').join('')+'</select><label class="variant-file-label">Or upload a separate image<input type="file" accept="image/jpeg,image/png,image/webp" data-variant-file="'+gi+':'+oi+'"></label></div></div></div>').join('')+'</div><button type="button" class="btn btn-outline btn-small" data-add-option="'+gi+'">＋ Add option</button></section>').join('');
}
$("addVariantGroupBtn").addEventListener("click",()=>{variantGroups.push({name:"",options:[]});renderVariantGroups();});
$("variantGroups").addEventListener("click",event=>{
  const group=event.target.closest("[data-remove-group]"); if(group){variantGroups.splice(Number(group.dataset.removeGroup),1);renderVariantGroups();return;}
  const add=event.target.closest("[data-add-option]"); if(add){variantGroups[Number(add.dataset.addOption)].options.push({value:"",sku:"",price:"",stock:"",imageUrl:"",imageFile:null,imageChoice:""});renderVariantGroups();return;}
  const remove=event.target.closest("[data-remove-option]"); if(remove){const [gi,oi]=remove.dataset.removeOption.split(":").map(Number);variantGroups[gi].options.splice(oi,1);renderVariantGroups();}
});
$("variantGroups").addEventListener("input",event=>{
  const el=event.target,gi=Number(el.dataset.gi),oi=Number(el.dataset.oi);
  if(el.dataset.vgField&&variantGroups[gi])variantGroups[gi][el.dataset.vgField]=el.value;
  if(el.dataset.voField&&variantGroups[gi]?.options[oi])variantGroups[gi].options[oi][el.dataset.voField]=el.value;
});
$("variantGroups").addEventListener("change",event=>{
  const el=event.target;
  if(el.dataset.variantFile){
    const [gi,oi]=el.dataset.variantFile.split(":").map(Number),file=el.files?.[0];
    if(!file)return;
    if(!file.type.startsWith("image/")||file.size>10*1024*1024){$("productFormError").textContent="Variant images must be image files up to 10 MB.";el.value="";return;}
    const option=variantGroups[gi]?.options[oi];if(!option)return;
    option.imageFile=file;option.imageUrl="";option.imageChoice="";renderVariantGroups();return;
  }
  if(el.dataset.voField==="imageChoice"){
    const [gi,oi]=[Number(el.dataset.gi),Number(el.dataset.oi)],option=variantGroups[gi]?.options[oi];if(!option)return;
    option.imageChoice=el.value;option.imageFile=null;
    if(el.value.startsWith("saved:"))option.imageUrl=existingGalleryImages[Number(el.value.slice(6))]||"";
    else if(el.value.startsWith("new:"))option.imageUrl="__NEW_GALLERY_"+Number(el.value.slice(4));
    else option.imageUrl="";
    renderVariantGroups();
  }
});
async function uploadCloudinaryFile(file,folder){
  const form=new FormData();form.append("file",file);form.append("upload_preset",CLOUDINARY_UPLOAD_PRESET);form.append("folder",folder);
  const response=await fetch("https://api.cloudinary.com/v1_1/"+encodeURIComponent(CLOUDINARY_CLOUD_NAME)+"/image/upload",{method:"POST",body:form});
  const result=await response.json();
  if(!response.ok||!result.secure_url)throw new Error(result.error?.message||"Cloudinary image upload failed.");
  return result.secure_url;
}
async function prepareVariantData(uploadedGallery){
  const output=[];
  let total=0,done=0;
  variantGroups.forEach(g=>g.options.forEach(o=>{if(o.imageFile)total++;}));
  for(const group of variantGroups){
    const options=[];
    for(const option of group.options){
      const value=option.value.trim();
      if(!value)throw new Error("Every variant option must have a name.");
      let imageUrl=option.imageUrl||"";
      if(imageUrl.startsWith("__NEW_GALLERY_"))imageUrl=uploadedGallery[Number(imageUrl.split("_").pop())]||"";
      if(option.imageFile){done++;$("galleryUploadStatus").textContent="Uploading variant image "+done+" of "+total+"…";imageUrl=await uploadCloudinaryFile(option.imageFile,"hsb-management/variants");}
      options.push({value,sku:option.sku.trim(),price:option.price===""?null:Number(option.price),stock:option.stock===""?null:Number(option.stock),imageUrl});
    }
    if(group.name.trim()||options.length)output.push({name:group.name.trim()||"Variant",options});
  }
  return output;
}

async function uploadGalleryImages(){
  if(!selectedGalleryFiles.length)return [];
  if(!CLOUDINARY_CLOUD_NAME||!CLOUDINARY_UPLOAD_PRESET)throw new Error("HSB Cloudinary is not configured yet. Add the HSB Cloud Name and Unsigned Upload Preset in app.js.");
  const uploaded=[];
  for(let i=0;i<selectedGalleryFiles.length;i++){
    $("galleryUploadStatus").textContent="Uploading image "+(i+1)+" of "+selectedGalleryFiles.length+"…";
    const form=new FormData();
    form.append("file",selectedGalleryFiles[i]);
    form.append("upload_preset",CLOUDINARY_UPLOAD_PRESET);
    form.append("folder","hsb-management/products");
    const response=await fetch("https://api.cloudinary.com/v1_1/"+encodeURIComponent(CLOUDINARY_CLOUD_NAME)+"/image/upload",{method:"POST",body:form});
    const result=await response.json();
    if(!response.ok||!result.secure_url)throw new Error(result.error?.message||"Cloudinary image upload failed.");
    uploaded.push(result.secure_url);
  }
  return uploaded;
}
async function toggleProduct(id){const p=products.find(x=>x.id===id);if(!p)return;try{await updateDoc(doc(db,"products",id),{active:p.active===false,updatedAt:serverTimestamp()});p.active=p.active===false?true:false;renderProducts();toast(p.active?"Product enabled.":"Product disabled.");}catch(error){console.error(error);toast("Could not update product status.");}}
function editProduct(id){const p=products.find(x=>x.id===id);if(p)openProductPage(p);}
async function removeProduct(id){
  const p=products.find(x=>x.id===id); if(!p||!confirm('Delete "'+p.name+'" from the catalogue?'))return;
  try{await deleteDoc(doc(db,"products",id));products=products.filter(x=>x.id!==id);renderProducts();updateDashboard();toast("Product deleted.");}
  catch(error){console.error(error);toast("Could not delete product.");}
}
$("productForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const id=$("editProductId").value;
  
  const existing=products.find(p=>p.id===id);
  const payload={name:$("productName").value.trim(),sku:$("productSku").value.trim(),minimumOrderAmount:Number($("productMinAmount").value),active:existing?existing.active!==false:true,updatedAt:serverTimestamp()};
  if(!payload.name||!Number.isFinite(payload.minimumOrderAmount)||payload.minimumOrderAmount<0){$("productFormError").textContent="Enter a valid product name and minimum order amount.";return;}
  const btn=$("saveProductBtn");btn.disabled=true;btn.textContent="Saving…";
  try{
    payload.imageUrls=[...existingGalleryImages];
    payload.imageUrl=payload.imageUrls[0]||"";
    payload.variants=await prepareVariantData([]);
    if(id){await updateDoc(doc(db,"products",id),payload);toast("Product updated successfully.");}
    else{payload.createdAt=serverTimestamp();await addDoc(collection(db,"products"),payload);toast("Product added successfully.");}
    showPage("products");await loadProducts();
  }catch(error){console.error(error);$("productFormError").textContent=error.message||"Could not save product. Check your connection and Firestore Rules.";}
  finally{btn.disabled=false;btn.textContent="Save product";}
});

function renderOrders(){
  const term=($("orderSearch").value||"").trim().toLowerCase();
  const filtered=orders.filter(o=>{
    const c=o.customer||{},name=o.customerName||c.name||o.name||"",phone=o.customerPhone||c.phone||o.phone||"",number=o.orderNumber||o.id,status=(o.status||"pending").toLowerCase();
    const match=[name,phone,number,o.moderatorName,o.moderatorEmail].join(" ").toLowerCase().includes(term);
    return match&&(activeFilter==="all"||status===activeFilter);
  });
  $("ordersTable").innerHTML=filtered.length?filtered.map(o=>{
    const c=o.customer||{},name=o.customerName||c.name||o.name||"Customer",phone=o.customerPhone||c.phone||o.phone||"—",status=(o.status||"pending").toLowerCase(),count=Array.isArray(o.items)?o.items.length:0;
    return '<tr><td><strong>#'+esc(o.orderNumber||o.id.slice(0,8))+'</strong><small style="display:block;color:#9aa4b2;margin-top:4px">'+dateText(o.createdAt)+'</small></td><td><strong>'+esc(name)+'</strong><small style="display:block;color:#9aa4b2;margin-top:4px">'+esc(phone)+'</small></td><td>'+esc(o.moderatorName||o.staffName||o.moderatorEmail||"—")+'</td><td>'+count+' item(s)</td><td><strong>'+money(o.total||o.totalAmount)+'</strong></td><td><span class="status-pill '+(status==="confirmed"?"confirmed":status==="cancelled"?"cancelled":"")+'">'+esc(status)+'</span></td><td><button class="row-actions" data-view-order="'+esc(o.id)+'">View</button></td></tr>';
  }).join(""):'<tr><td colspan="7" class="table-empty">No orders match this filter.</td></tr>';
  $("ordersTable").querySelectorAll("[data-view-order]").forEach(b=>b.addEventListener("click",()=>openOrder(b.dataset.viewOrder)));
}
$("orderSearch").addEventListener("input",renderOrders);
document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{
  activeFilter=btn.dataset.filter;document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b===btn));renderOrders();
}));
$("refreshOrders").addEventListener("click",loadOrders);

function openOrder(id){
  const o=orders.find(x=>x.id===id);if(!o)return;
  const c=o.customer||{},name=o.customerName||c.name||o.name||"Customer",phone=o.customerPhone||c.phone||o.phone||"—",address=o.customerAddress||c.address||o.address||"—",note=o.customerNote||c.note||o.note||"",items=Array.isArray(o.items)?o.items:[];
  $("orderModalTitle").textContent="Order #"+(o.orderNumber||o.id.slice(0,8));
  const itemHTML=items.length?items.map(item=>{
    const img=item.imageUrl||item.image||"",imgHTML=img?'<img src="'+esc(img)+'" alt="">':'<div class="product-thumb product-placeholder">◫</div>';
    const subtotal=item.subtotal??(Number(item.price||0)*Number(item.quantity||1));
    return '<div class="detail-item">'+imgHTML+'<div class="detail-item-main"><strong>'+esc(item.name||item.productName||"Product")+'</strong><small>'+esc(item.variant||item.selectedVariant||"No variant")+' · Qty: '+Number(item.quantity||1)+'</small></div><strong>'+money(subtotal)+'</strong></div>';
  }).join(""):'<div class="detail-item">No item breakdown was saved for this order.</div>';
  $("orderDetails").innerHTML='<div class="detail-grid"><div class="detail-box"><small>CUSTOMER NAME</small><strong>'+esc(name)+'</strong></div><div class="detail-box"><small>PHONE</small><strong>'+esc(phone)+'</strong></div><div class="detail-box"><small>DELIVERY ADDRESS</small><strong>'+esc(address)+'</strong></div><div class="detail-box"><small>MODERATOR</small><strong>'+esc(o.moderatorName||o.staffName||o.moderatorEmail||"—")+'</strong></div></div><h3 style="font:800 13px Manrope;margin:0 0 10px">Ordered products</h3><div class="detail-items">'+itemHTML+'</div><div class="detail-total"><span>Order total</span><span>'+money(o.total||o.totalAmount)+'</span></div>'+(note?'<div class="detail-note"><strong>Customer note</strong><br>'+esc(note)+'</div>':"")+'<div class="order-status-editor"><label for="orderStatusSelect">Update order status</label><div class="order-status-controls"><select id="orderStatusSelect"><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select><button class="btn btn-primary" id="saveOrderStatus" data-order-id="'+esc(o.id)+'">Save status</button></div><small>Current status: '+esc(o.status||"pending")+' · Submitted: '+dateText(o.createdAt)+'</small></div>';
  $("orderStatusSelect").value=o.status||"pending";
  showPage("orderDetail");
}
document.addEventListener("click",async event=>{const button=event.target.closest("#saveOrderStatus");if(!button)return;const id=button.dataset.orderId,status=$("orderStatusSelect").value;button.disabled=true;button.textContent="Saving…";try{await updateDoc(doc(db,"orders",id),{status,updatedAt:serverTimestamp()});const order=orders.find(x=>x.id===id);if(order)order.status=status;renderOrders();updateDashboard();openOrder(id);toast("Order status updated.");}catch(error){console.error(error);toast("Could not update order status. Check Firestore Rules.");}finally{button.disabled=false;button.textContent="Save status";}});

