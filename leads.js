import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
const cfg={apiKey:"AIzaSyD0uAKrik-YSl6NJW28f186XIDhNExqB9I",authDomain:"hsb-management.firebaseapp.com",projectId:"hsb-management",storageBucket:"hsb-management.firebasestorage.app",messagingSenderId:"43962072905",appId:"1:43962072905:web:66441eab2e4ddd79afe498"};
const app=getApps().length?getApps()[0]:initializeApp(cfg),auth=getAuth(app),db=getFirestore(app),$=id=>document.getElementById(id);
const labels={new:"New",contacted:"Contacted",interested:"Interested",follow_up:"Follow Up",converted:"Converted",lost:"Lost"};
let profile={},leads=[],staff=[],activeLead=null,permissions=[],isBoss=false,canViewAll=false;
// Fail closed: hide every permission-gated control until the authenticated API response confirms access.
$("newLeadBtn").hidden=true;$("leadStaffFilter").hidden=true;$("assignWrap").hidden=true;$("transferPanel").hidden=true;$("editLeadBtn").hidden=true;$("saveDetail").hidden=true;$("commentForm").hidden=true;$("detailStatus").disabled=true;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){$("leadToast").textContent=s;$("leadToast").classList.add("show");setTimeout(()=>$("leadToast").classList.remove("show"),2600);}
let conflictTimer;
function showLeadConflict(message){const el=$("leadConflictAlert");$("leadConflictMessage").textContent=message;el.hidden=false;el.classList.remove("lead-conflict-show");void el.offsetWidth;el.classList.add("lead-conflict-show");clearTimeout(conflictTimer);conflictTimer=setTimeout(()=>{el.hidden=true;},5000);}
function date(s){if(!s)return"—";const d=new Date(s);return isNaN(d)? "—":d.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});}
function time(s){if(!s)return"—";const d=new Date(s);return isNaN(d)?"—":d.toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:true});}
function can(p){return isBoss||permissions.includes(p);}
function normalizeBdPhone(value){
  let raw=String(value??"").trim();
  const bangla="০১২৩৪৫৬৭৮৯",arabic="٠١٢٣٤٥٦٧٨٩";
  raw=raw.replace(/[০-৯٠-٩]/g,ch=>{const n=bangla.indexOf(ch);return String(n>=0?n:arabic.indexOf(ch));});
  let digits=raw.replace(/\D/g,"");
  if(digits.startsWith("00880")&&digits.length===15)digits="0"+digits.slice(5);
  else if(digits.startsWith("880")&&digits.length===13)digits="0"+digits.slice(3);
  return digits;
}
function validBdPhone(value){return /^01[3-9]\d{8}$/.test(value);}
async function api(body){
  const u=auth.currentUser;if(!u)throw Error("Please sign in again.");
  const r=await fetch("https://hsb-steadfast-api.homestylebd37.workers.dev/leads",{
    method:body?"POST":"GET",
    headers:{Authorization:"Bearer "+await u.getIdToken(),Accept:"application/json","Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined,cache:"no-store"
  });
  let d={};try{d=await r.json();}catch{d={error:"Server returned an invalid response. Please refresh and try again."};}
  if(!r.ok){const err=new Error(d.error||"Lead request failed ("+r.status+")");err.status=r.status;err.details=d;throw err;}
  return d;
}
function status(s){return '<span class="lead-status '+esc(s)+'">'+esc(labels[s]||s)+'</span>';}
function filtered(){const q=$("leadSearch").value.trim().toLowerCase(),st=$("leadStatusFilter").value,staffId=$("leadStaffFilter").value;return leads.filter(x=>(!q||[x.customerName,x.phone,x.comment,x.assignedStaffName].some(v=>String(v||"").toLowerCase().includes(q)))&&(st==="all"||x.status===st)&&(staffId==="all"||x.assignedStaffUid===staffId));}
function render(){const rows=filtered();$("leadCount").textContent=rows.length+" of "+leads.length+" leads";$("totalLeads").textContent=leads.length;$("newLeads").textContent=leads.filter(x=>x.status==="new").length;$("followLeads").textContent=leads.filter(x=>x.status==="follow_up").length;$("interestedLeads").textContent=leads.filter(x=>x.status==="interested").length;$("convertedLeads").textContent=leads.filter(x=>x.status==="converted").length;$("lostLeads").textContent=leads.filter(x=>x.status==="lost").length;
const html=rows.map(x=>'<tr><td><strong>'+esc(x.customerName||"Name not provided")+'</strong><small>'+(x.comment?esc(x.comment.slice(0,75)):"No comment")+'</small></td><td>'+esc(x.phone)+'</td><td>'+status(x.status)+'</td><td>'+esc(x.assignedStaffName||"—")+'</td><td>'+time(x.createdAt)+'</td><td>'+time(x.updatedAt||x.createdAt)+'</td><td><button class="lead-row-action" data-open="'+esc(x.id)+'">View</button></td></tr>').join("");
$("leadRows").innerHTML=html||'<tr><td colspan="7" class="lead-empty">No leads found. Add your first customer lead.</td></tr>';
$("leadCards").innerHTML=rows.map(x=>'<article class="lead-mobile-card"><div class="lead-mobile-card-top"><strong>'+esc(x.customerName||"Name not provided")+'</strong>'+status(x.status)+'</div><p>'+esc(x.phone)+' · '+esc(x.assignedStaffName||"Unassigned")+'</p><div class="lead-mobile-card-foot"><small>'+date(x.updatedAt||x.createdAt)+'</small><button class="lead-row-action" data-open="'+esc(x.id)+'">View details</button></div></article>').join("")||'<div class="lead-empty">No leads found.</div>';
}
function openForm(x=null){
  $("leadForm").reset();$("leadId").value=x?.id||"";
  $("leadName").value=x?.customerName||"";$("leadPhone").value=x?.phone||"";
  $("leadComment").value="";$("leadStatus").value=x?.status||"new";
  $("leadModalTitle").textContent=x?"Edit Lead":"Add New Lead";
  $("assignWrap").hidden=!!x||!can("leads.transfer")||staff.length===0;
  $("leadAssigned").innerHTML=staff.map(s=>'<option value="'+esc(s.uid)+'">'+esc(s.name)+'</option>').join("");
  if(x?.assignedStaffUid)$("leadAssigned").value=x.assignedStaffUid;
  $("leadFormError").textContent="";$("leadModal").hidden=false;
}
function openDetail(id){activeLead=leads.find(x=>x.id===id);if(!activeLead)return;$("detailName").textContent=activeLead.customerName||"Name not provided";$("detailPhone").textContent=activeLead.phone+" · Assigned to "+(activeLead.assignedStaffName||"—");$("editLeadBtn").hidden=!can("leads.edit");$("detailStatus").value=activeLead.status||"new";$("detailStatus").disabled=!can("leads.edit");$("saveDetail").hidden=!can("leads.edit");$("commentForm").hidden=!can("leads.edit");const transferTargets=staff.filter(s=>s.uid!==activeLead.assignedStaffUid);$("transferPanel").hidden=!can("leads.transfer")||(!canViewAll&&activeLead.assignedStaffUid!==auth.currentUser.uid)||transferTargets.length===0;$("transferStaff").innerHTML=transferTargets.map(s=>'<option value="'+esc(s.uid)+'">'+esc(s.name)+'</option>').join("");$("detailComments").innerHTML=(activeLead.comments||[]).slice().reverse().map(c=>'<article class="lead-comment"><strong>'+esc(c.byName||"Team member")+'</strong><small>'+time(c.at)+'</small><p>'+esc(c.text)+'</p></article>').join("")||'<p class="lead-empty">No comments added yet.</p>';$("detailHistory").innerHTML=(activeLead.history||[]).slice().reverse().map(h=>'<div class="lead-history-item"><i></i><div>'+esc(h.type==="transferred"?"Lead transferred":h.type==="status"?"Status changed":h.type==="comment"?"Comment added":h.type==="created"?"Lead created":"Lead updated")+' · '+esc(h.actorName||"Team member")+'<small>'+time(h.at)+(h.type==="transferred"?" · "+esc(h.fromName)+" → "+esc(h.toName):h.type==="status"?" · "+esc(labels[h.from]||h.from)+" → "+esc(labels[h.to]||h.to):"")+'</small></div></div>').join("")||'<p class="lead-empty">No activity yet.</p>';$("leadDetailModal").hidden=false;}
async function load(){try{const d=await api();leads=d.leads||[];staff=d.staff||[];permissions=d.permissions||[];isBoss=!!d.isBoss;canViewAll=!!d.canViewAll;$("newLeadBtn").hidden=!can("leads.create");$("leadStaffFilter").hidden=!canViewAll;$("leadStaffFilter").innerHTML='<option value="all">All staff</option>'+staff.map(s=>'<option value="'+esc(s.uid)+'">'+esc(s.name)+'</option>').join("");render();}catch(e){$("newLeadBtn").hidden=true;$("leadStaffFilter").hidden=true;$("assignWrap").hidden=true;$("transferPanel").hidden=true;$("editLeadBtn").hidden=true;$("saveDetail").hidden=true;$("commentForm").hidden=true;$("leadRows").innerHTML='<tr><td colspan="7" class="lead-empty">'+esc(e.message)+'</td></tr>';$("leadCount").textContent="Access unavailable";}}
$("leadPhone").addEventListener("input",()=>{const normalized=normalizeBdPhone($("leadPhone").value);if(normalized!==$("leadPhone").value)$("leadPhone").value=normalized;});
$("leadPhone").addEventListener("blur",()=>{$("leadPhone").value=normalizeBdPhone($("leadPhone").value);});
$("closeLeadConflict").addEventListener("click",()=>{$("leadConflictAlert").hidden=true;clearTimeout(conflictTimer);});
$("newLeadBtn").addEventListener("click",()=>openForm());$("editLeadBtn").addEventListener("click",()=>{if(activeLead){const x=activeLead;$("leadDetailModal").hidden=true;openForm(x);}});$("closeLeadModal").addEventListener("click",()=>$("leadModal").hidden=true);$("cancelLead").addEventListener("click",()=>$("leadModal").hidden=true);$("closeDetail").addEventListener("click",()=>$("leadDetailModal").hidden=true);$("leadSearch").addEventListener("input",render);$("leadStatusFilter").addEventListener("change",render);$("leadStaffFilter").addEventListener("change",render);$("refreshLeads").addEventListener("click",load);
document.addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)openDetail(b.dataset.open);});
$("leadForm").addEventListener("submit",async e=>{e.preventDefault();const id=$("leadId").value;const phone=normalizeBdPhone($("leadPhone").value);$("leadPhone").value=phone;
const body={action:id?"update":"create",id,customerName:$("leadName").value.trim(),phone,status:$("leadStatus").value,comment:$("leadComment").value.trim()};
if(!validBdPhone(phone)){$("leadFormError").textContent="Enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).";return;}
if(can("leads.transfer")&&!id&&$("leadAssigned").value)body.assignedStaffUid=$("leadAssigned").value;$("saveLead").disabled=true;$("leadFormError").textContent="";try{await api(body);$("leadModal").hidden=true;await load();toast(id?"Lead updated":"Lead created");}catch(e){if(e.status===409){$("leadModal").hidden=true;showLeadConflict(e.message);}else{$("leadFormError").textContent=e.message;}}finally{$("saveLead").disabled=false;}});
$("saveDetail").addEventListener("click",async()=>{if(!activeLead)return;try{await api({action:"update",id:activeLead.id,status:$("detailStatus").value});$("leadDetailModal").hidden=true;await load();toast("Lead updated");}catch(e){toast(e.message);}});
$("commentForm").addEventListener("submit",async e=>{e.preventDefault();if(!activeLead||!$("newComment").value.trim())return;try{await api({action:"update",id:activeLead.id,comment:$("newComment").value});$("newComment").value="";await load();openDetail(activeLead.id);toast("Comment added");}catch(e){toast(e.message);}});
$("transferLeadBtn").addEventListener("click",async()=>{if(!activeLead||!$("transferStaff").value)return;try{await api({action:"transfer",id:activeLead.id,assignedStaffUid:$("transferStaff").value,reason:$("transferReason").value});$("leadDetailModal").hidden=true;await load();toast("Lead transferred successfully");}catch(e){toast(e.message);}});
onAuthStateChanged(auth,async u=>{
  if(!u){location.replace("/login/");return;}
  try{
    const snap=await getDoc(doc(db,"users",u.uid));
    if(!snap.exists()||snap.data().active!==true){location.replace("/login/?error=no-access");return;}
    profile=snap.data();await load();
  }catch(e){
    $("leadCount").textContent="Could not load leads";
    $("leadRows").innerHTML='<tr><td colspan="7" class="lead-empty">'+esc(e.message||"Unable to verify your account. Please refresh.")+'</td></tr>';
    $("leadCards").innerHTML='<div class="lead-empty">'+esc(e.message||"Unable to verify your account. Please refresh.")+'</div>';
  }
});
