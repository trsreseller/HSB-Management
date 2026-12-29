import {doc,getDoc} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import {generateOrderInvoiceJpg} from "/invoice-generator.js?v=20261229-08";

const defaultBranding={companyName:"HomeStyle BD",logoUrl:"",thankYouMessage:"Thank you for shopping with HomeStyle BD.",phone:"",email:"",address:""};

// Always read the latest Admin-managed branding before generating an invoice.
export async function downloadStaffOrderInvoice(order,db){
 if(!order||!db)throw new Error("Order details are not available.");
 const snap=await getDoc(doc(db,"settings","invoiceBranding"));
 const data=snap.exists()?snap.data():{};
 const branding={
  companyName:String(data.companyName||defaultBranding.companyName),
  logoUrl:String(data.logoUrl||""),
  thankYouMessage:String(data.thankYouMessage||defaultBranding.thankYouMessage),
  phone:String(data.phone||""),
  email:String(data.email||""),
  address:String(data.address||"")
 };
 return generateOrderInvoiceJpg(order,branding);
}
