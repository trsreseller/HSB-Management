# HSB Management

A responsive Firebase-powered management workspace. The current milestone is the Boss / Main Admin panel. The Moderator panel will be developed after the Boss panel's core workflows are completed.

## Current features
- Firebase Email/Password authentication.
- Boss-only entry using the users/{uid} profile with role: "boss" and active: true.
- Responsive desktop dashboard and mobile app-style navigation.
- Product catalogue: add, edit, delete, search, enable/disable products, image URL, SKU, minimum order amount, variants and description. Moderators enter their own selling price and delivery charge on each order.
- Orders workspace: list, search, filter, view customer/order details with product images, and update order status (pending, confirmed, processing, shipped, delivered, cancelled).
- Dashboard overview: order count, product count, submitted order value and pending count.

## Firebase collections

### users/{uid}
The Main Admin profile is created manually in Firebase Console:
- email: string
- role: string, exactly boss
- active: boolean, true

### products/{productId}
Product documents created by the Boss panel:
- name: string
- sku: string
- minimumOrderAmount: number (minimum allowed moderator-entered selling price)
- imageUrl: string
- variants: array of strings
- description: string
- active: boolean
- createdAt, updatedAt: Firestore timestamps

### orders/{orderId} — planned Moderator submission format
The upcoming Moderator panel will submit:
- orderNumber: string
- moderatorUid, moderatorName, moderatorEmail
- customer: object with name, phone, address, note
- items: array containing productId, name, imageUrl, sku, minimumOrderAmount, sellingPrice, deliveryCharge, variant, quantity, subtotal
- total: number
- status: pending by default
- createdAt: Firestore server timestamp

The Boss panel currently reads order documents and supports common field-name fallbacks for display. The Moderator panel and its submission flow are not yet implemented.

## Run
Publish this repository with GitHub Pages (Deploy from branch: main, folder: / (root)). Open the published site and sign in with the authorised Boss account.

Firebase configuration is in app.js. Firebase client configuration is intended for browser use; access control must remain enforced by Firestore Security Rules.
