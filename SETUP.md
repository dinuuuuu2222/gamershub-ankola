# GAMERSHUB – ANKOLA: setup and deployment

One Next.js app, one Supabase project. Customer site and `/admin` are the same codebase, deployment and database.

## 1. Create the database (10 minutes)
1. Create a free project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/001_schema.sql`, click **Run**. This creates every table, the booking/points/referral/reward functions, row-level security, the avatar bucket and starter data (ranks, 3 sessions, 3 rewards, settings).
3. **Authentication → URL Configuration**: set *Site URL* to your live address (use `http://localhost:3000` while testing) and add `https://YOURDOMAIN/auth/callback` and `http://localhost:3000/auth/callback` to *Redirect URLs*. Password reset and email confirmation links depend on this.
4. **Authentication → Providers → Email**: keep "Confirm email" on for production. For testing you can turn it off.
5. Supabase's built-in email sender is heavily rate-limited. Before launch add your own SMTP under **Project Settings → Authentication → SMTP**.

## 2. Run it locally
```bash
npm install
cp .env.example .env.local     # paste Project URL + anon key from Supabase → Settings → API
npm run dev                    # http://localhost:3000
```
Use only the **anon** key. Never put the `service_role` key anywhere in this project; the app does not need it.

## 3. Create your admin account
1. Register normally at `/register` using the owner's email.
2. Open `supabase/002_make_admin.sql`, put that email in, run it in the SQL Editor.
3. Go to `/admin` and sign in. Only an account with role `admin` gets in; everyone else is signed out again.

## 4. Deploy (Vercel)
1. Push this folder to a GitHub repo and import it in Vercel.
2. Add the two environment variables from `.env.example`.
3. Deploy, then update Supabase *Site URL* and *Redirect URLs* (step 1.3) to the live domain.

## 5. Test before opening to customers
- Register two customers; confirm neither can open `/admin/dashboard`.
- As customer A book a slot; as customer B try the same slot when the session has 1 seat (it must be refused). Try two browsers at once.
- In `/admin/bookings` confirm, then **Complete** the booking: points appear in the customer's wallet and the first completion pays the referral.
- Redeem a reward, then approve and reject another (rejection refunds points).
- In the browser console, try `supabase.from('wallets').update(...)` as a customer: it must fail.

## How the rules work
- **Points** change only inside database functions. Customers have read-only access to their wallet; there is no insert/update permission at all.
- **Bookings** are created by `book_session`, which locks the session/date, re-checks capacity, hours, blocked dates and overlap, so double bookings are impossible even with simultaneous requests.
- **Referrals**: a code is entered at sign-up; one referral per new account; the reward is paid once, when the new customer's first booking is marked completed. A referrer with 5+ rewards in 24 hours is auto-flagged for your review.
- **Admin security** is enforced in three places: middleware (must be signed in), the `/admin` layout (server-side role check) and the database (`is_admin()` inside every admin function and policy).
- **Leaderboard** ranks by lifetime points (or hours, switchable in Admin → Leaderboard). Spending points never lowers rank.
- Every important admin action and every booking/points/referral event is written to `activity_logs`.

## Known limits
- No online payments; prices are display-only.
- Booking times use India time (Asia/Kolkata).
- Customers who register while "Confirm email" is on must confirm before logging in.
- This project was syntax-checked but not run end to end, because the build environment had no internet. Expect to spend a little time on the test list above.
