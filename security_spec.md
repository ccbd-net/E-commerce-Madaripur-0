# Security Specification — E-commerce Madaripur

## Data Invariants
1. Only `zayembhuiya74@gmail.com` with `email_verified == true` is Super Admin. No user can self-assign or be promoted to `admin`.
2. Non-admin users can only toggle or hold `customer` or `seller` roles when modified by Super Admin.
3. Products (`products/{productId}`) must have valid `shopId`, `ownerUid`, `price >= 0`, `stock >= 0`, and `imageUrl` <= 150,000 characters (supporting Canvas-compressed JPEG data URLs on Firebase Spark plan without paid Storage).
4. Shops (`shops/{shopId}`) allow `logoUrl`/`coverUrl` <= 150,000 characters and optional validated `lat` (`-90..90`) / `lng` (`-180..180`).
5. Orders (`orders/{orderId}`) and `seller_orders/{sellerOrderId}` allow optional validated `customerLat`/`customerLng`, enforce `customerUid == request.auth.uid` on create, and restrict reads to owner, shop owner, or Super Admin.
6. All `createdAt` / `updatedAt` timestamps on Firestore writes are verified against `request.time`.

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Non-admin creating `/users/{uid}` with `role: "admin"`.
2. User updating own `/users/{uid}` to elevate `role` from `"customer"` to `"admin"` or `"seller"`.
3. Spoofed admin email with `email_verified: false` reading `/audit_logs`.
4. Unauthenticated user listing `/users` or `/orders`.
5. Customer reading another customer's `/orders/{orderId}`.
6. Shadow field injection (`isVerified: true`) on `/products/{id}` create or update.
7. Oversized `imageUrl` (> 150,000 chars) on `/products/{id}`.
8. Invalid `lat: 999` or `lng: -200` on `/shops/{id}`.
9. Non-owner seller modifying another seller's `/shops/{id}` or `/products/{id}`.
10. Seller deleting an `/orders/{orderId}` record.
11. ID poisoning with special characters or > 128 chars in document ID.
12. Customer modifying `/orders/{orderId}` `total` or `status` after creation.
