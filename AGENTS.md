<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## What this project is

The design sandbox of **fieldsr-demo** («Поля по клику»): field boundaries by click on a satellite map. `src/` is a copy
of the real app's `web/src/` (a Vite SPA), synced on 2026-12-08; designs made here are ported back into `web/` as
diffs of the same files, so keep the file layout and names.

## Rules

- **Lovable's shell, the app inside it.** TanStack Start is only the shell: `src/routes/__root.tsx` (the HTML document,
  error pages), `src/routes/index.tsx` (renders `<App />` in the browser only, `ssr: false`, with `MockFieldsApi`),
  `src/routes/[_]design.tsx`, `src/router.tsx`, `src/start.ts`, `src/server.ts`. Everything else is the app. Do not add
  routes for app screens: the app navigates by the URL hash (`src/lib/route.ts`): tabs «Расчёт» / «Посчитано» /
  «Мои расчёты», a job or result detail.
- **The backend is always the mock** (`src/services/api/mock/MockFieldsApi.ts`), picked by `?scenario=` (see
  `SCENARIOS`). It must behave like the real Worker: `openapi.yaml` is the API contract; new API types go into
  `src/services/api/types.ts` and `FieldsApi.ts`, then the mock.
- **Every backend call goes through `src/services/api/`**: components use `useApi()` and the hooks in
  `src/hooks/queries.ts`; only `services/api/http/` calls `fetch` (`services/api/guard.test.ts`). Errors are the classes
  of `services/api/errors.ts`, not HTTP statuses.
- **Only `MapView` touches MapLibre** (behind `MapHandle`); large GeoJSON stays out of React state.
- Every UI string is in `src/i18n/ru.ts` (Russian); design tokens and component styles in `src/styles.css`
  (Tailwind v4, CSS-first); `/_design` shows them.
- A variant (`sen2sr-da`, `tci-da`, `fieldsr-cpu`) is the API's word; a React prop holding one is `variantId`
  (`variant` is shadcn's style prop). The UI calls it «Способ расчёта».
- Pure logic lives in `src/lib/` with unit tests next to it (`npm test`); keep them passing.
- Share lead schemas between the form and mock service boundary so validation rules cannot diverge; consent and honeypot remain form-only, preserving the API contract.

- Keep EntryPage stateless and server-renderable with native links, disclosure and POST key form, so its markup can be copied to the owner’s Worker.
- Preview the public demo at /demo using the existing app and guest mock; About stays in hash navigation rather than becoming an app route.
