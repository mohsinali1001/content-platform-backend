# PROJECT_CONTEXT: Content Publishing and Subscription Platform ("Inkwell")

## 1. Overview
Medium-style university lab app (Air University FSD OEL). Admins publish Markdown articles; readers browse them; Premium articles need an active (simulated) subscription.

## 2. Assignment requirements
- FR-01 register/login/logout. FR-02 admin and reader roles, enforced by the API.
- FR-03 article create/edit/delete/draft/publish/unpublish, free or premium.
- FR-04 Markdown editor, preview and safe rendering.
- FR-05 published-only listing, slug pages, search by title/description, category filter.
- FR-06 free readers get only a preview of premium articles. FR-07 view plan, simulated upgrade.
- Out of scope: real payments, social login, uploads, recommendations, TypeScript, Redux, Docker.

## 3. Stack
Frontend: React 19, Vite 8, JavaScript, Tailwind CSS 4, React Router 7, fetch, react-markdown 10, remark-gfm 4.
Backend: Node, Express 5 (CommonJS), MongoDB, Mongoose 9, bcryptjs, jsonwebtoken, cors, dotenv.

## 4-6. Architecture and folders
Two repositories: content-platform-backend-main and content-platform-frontend-main.

Backend: server.js (env check, DB, listen); src/app.js; src/config (env, db); src/routes/index.js (all routes);
src/controllers (auth, articles, admin, subscription); src/services/access.js (premium rules, preview);
src/middleware (auth, error); src/models; src/utils/http.js; scripts/seedAdmin.js; tests/api.test.js.
Express 5 forwards errors thrown in async handlers to the error middleware.

Frontend: src/App.jsx (routes); api/client.js (only fetch call) and api/index.js (services);
context (auth state); components; hooks/useFetch.js; pages (Home, Articles, ArticleDetail, AuthPage, Account, admin/Dashboard, admin/Editor).

## 7. Schemas (all have createdAt, updatedAt)
- users: name, email (unique, lowercase), passwordHash (not selected by default), role admin|reader.
- articles: title (150), slug (unique, unchanged on edit), description (300), coverImage (optional http/https), content (Markdown), category (40), tags (max 10), accessLevel free|premium, status draft|published, author -> User.
- subscriptions: user (unique), plan free|premium, status active|expired|cancelled, startDate, endDate.
Title, description, content and category are required, for drafts too.

## 8. API (base /api)
Success: { success:true, data, message }. Error: { success:false, message, errors? }.
Auth header: Authorization: Bearer <token>.

| Method and path | Access | Body or query | data |
|---|---|---|---|
| POST /auth/register | public | name, email, password (8-72) | token, user |
| POST /auth/login | public | email, password | token, user |
| GET /auth/me | signed in | - | user |
| GET /articles | public | page, limit (max 50, default 9), search, category | items (no content), pagination{page,limit,total,totalPages} |
| GET /articles/categories | public | - | categories[] (published only) |
| GET /articles/:slug | public, optional token | - | article with content, locked, lockReason? |
| GET /admin/articles | admin | page, limit | items, pagination |
| GET /admin/articles/:id | admin | - | article |
| POST /admin/articles | admin | title, description, content, category, coverImage, tags[], accessLevel, status | article |
| PUT /admin/articles/:id | admin | same as POST (full replacement) | article |
| DELETE /admin/articles/:id | admin | - | null |
| PATCH /admin/articles/:id/status | admin | status | article |
| GET /subscription/me | reader | - | subscription |
| POST /subscription/upgrade | reader | - | subscription (409 if already active) |

user = {id,name,email,role,createdAt}. subscription = {plan,status,startDate,endDate,isPremiumActive,durationDays,simulated:true}.
Statuses: 400 validation, 401 bad/missing token, 403 wrong role, 404, 409 duplicate, 500.

## 9. Authentication
JWT (HS256, default 1 day) stored in localStorage and sent as a bearer token. Logout deletes it in the browser (no server revocation). Role is read from the database on each request. On 401 the frontend clears the token. Passwords use bcrypt cost 12. Registration always creates a reader.
Limitation: script injection could read localStorage.

## 10. Premium authorization
Full premium content only for admins, or plan=premium AND status=active AND endDate in the future, checked on every request. Otherwise the API sends a preview: whole Markdown blocks up to 600 characters and never more than a third of the article; lockReason is login_required or subscription_required. Lists never include content. Responses are Cache-Control: no-store. Expiry is recorded when the subscription is next read.

## 11. Environment variables (names only)
Backend: PORT, MONGODB_URI, MONGODB_DB, JWT_SECRET (32+ chars), JWT_EXPIRES_IN, CLIENT_ORIGIN (comma-separated), PREMIUM_DURATION_DAYS, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI_TEST.
Frontend: VITE_API_BASE_URL.

## 12-13. Setup and run
Needs Node 20.19+ or 22.12+, and MongoDB (Atlas or local).
Backend: npm ci; copy .env.example to .env and edit; npm run seed:admin; npm run dev (http://localhost:5000).
Frontend: npm ci; copy .env.example to .env; npm run dev (http://localhost:5173).

## 14. Implemented
All of FR-01 to FR-07, admin seed, pagination, responsive UI, loading/empty/error states.

## 15. Remaining
Confirm against MongoDB Atlas; lab PDF and demo video; deployment (not requested).

## 16. Known limitations
No login rate limiting, password reset or token revocation. No UI or endpoint to cancel a subscription. Displayed date is the creation date, not the publish date. Search is a simple case-insensitive match. npm audit reports 2 moderate issues via nodemon (development only). No automated frontend tests in the repository.

## 17. Testing results (23 December 2026, local MongoDB 8, Node 22)
- Backend `npm test`: 14 of 14 passed.
- Frontend lint: 0 warnings. Production build: passed.
- One-off Chromium end-to-end run: 21 of 21 passed (login, admin CRUD and publishing, search, filter, Markdown, preview, registration, upgrade, 375px width, invalid token, error state).
- Fixed during testing: a scroll effect that crashed the app on navigation.
- Not tested: Atlas, Firefox, Safari, physical phones.

## 18. Deployment notes
Set the environment variables on the host; set CLIENT_ORIGIN to the frontend URL and VITE_API_BASE_URL to the API URL before building. The static host must serve index.html for all routes. Use HTTPS. Allow the server's IP in Atlas.
