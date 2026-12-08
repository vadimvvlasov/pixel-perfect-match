// Lovable's TanStack Start shell. The app itself is fieldsr-demo's `web/` (an SPA): see AGENTS.md.
// It renders in the browser only (src/routes/index.tsx), so this file is just the HTML document and the error pages.
import { createRootRoute, HeadContent, Link, Outlet, Scripts, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { ru } from "@/i18n/ru";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const BUTTON =
  "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Страница не найдена</h2>
        <div className="mt-6">
          <Link to="/" className={`${BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}>
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Не удалось загрузить страницу</h1>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className={`${BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}
          >
            Повторить
          </button>
          <a href="/" className={`${BUTTON} border border-input bg-background text-foreground hover:bg-accent`}>
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: ru.title },
      { name: "description", content: ru.subtitle },
      { property: "og:title", content: ru.title },
      { property: "og:description", content: ru.subtitle },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: Outlet, // the app brings its own QueryClientProvider and Toaster (src/App.tsx)
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
