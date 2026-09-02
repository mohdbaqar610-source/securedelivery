# Secure Delivery JWT Authentication

Secure Delivery now uses email/password authentication backed by signed JWT sessions. The JWT is stored in the `app_session_id` HttpOnly cookie and is verified on every tRPC request. The existing `protectedProcedure` contract remains unchanged, so account and order procedures continue to receive `ctx.user`.

## Required Railway configuration

Set `SECURE_DELIVERY_JWT_SECRET` to a long random value of at least 32 characters. Keep `DATABASE_URL` server-side. Existing Resend variables remain required for order notifications: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ORDER_OWNER_EMAIL`.

The application does not require `VITE_OAUTH_PORTAL_URL`, `VITE_APP_ID`, or an OAuth callback for login. Existing legacy OAuth files remain in the repository for historical compatibility but are not registered by the runtime entrypoint. The older built-in `JWT_SECRET` variable is supported as a fallback, but `SECURE_DELIVERY_JWT_SECRET` is the recommended deployment variable.

## Authentication behavior

Registration accepts a name, email, and password of at least eight characters. Login returns a public user object and sets a seven-day signed JWT cookie. Logout clears the cookie. The `passwordHash` column stores only a bcrypt password hash; it is never returned by `auth.me` and is never placed in the JWT.

The session cookie uses `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` on HTTPS requests. Order request validation and owner email generation intentionally exclude the submitted card number, expiry, and CVV from persistence and notifications.

## Deployment checklist

1. Apply the additive Drizzle migration `drizzle/0012_fancy_bloodscream.sql` to the Railway database.
2. Add or rotate `JWT_SECRET` in Railway Variables, then redeploy.
3. Open `/account`, create a test account, refresh the page, and confirm the session remains active.
4. Save delivery details, place a test order, and confirm that the order history still belongs only to the signed-in account.
5. Confirm that order email content contains no card number, expiry, or CVV fields.

Changing `SECURE_DELIVERY_JWT_SECRET` invalidates all existing JWT sessions, which is a safe way to force a global logout after a security event.
