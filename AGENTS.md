# Project rules

- The app runs on TanStack Start (file routes in `src/routes/`, root shell in `src/routes/__root.tsx`, Tailwind v4 config in `src/styles.css`). Why: required to add a mobile app in this project; do not reintroduce React Router, `index.html` or `tailwind.config.ts`.
- Routing imports in existing pages go through `src/lib/router-compat.tsx`. Why: it keeps React Router-style calls (`navigate("/path")`) working on TanStack Router.
- Server-side logic the app itself calls lives in `src/lib/*.functions.ts` server functions guarded by `requireSignedInUser` (`src/lib/session-bearer.ts`). Why: they spend AI credits or act for a user, so they must reject signed-out callers.
- Endpoints called from outside the app (the iPhone Shortcut's `quick-expense`) stay as Supabase edge functions at their existing URL. Why: the user has that URL saved on their phone.
- Colour tokens stay bare HSL triplets read as `hsl(var(--token))`. Why: carried over unchanged from the original design so the look did not shift.
- Offline support comes from `vite-plugin-pwa` (`generateSW`, configured in `vite.config.ts`) and is registered only by `src/lib/register-sw.ts`. Why: that wrapper keeps the worker out of dev, iframes and Lovable previews; never hand-write `public/sw.js` or register a worker elsewhere.
