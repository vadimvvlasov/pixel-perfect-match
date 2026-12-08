import { describe, expect, it } from "vitest";

// Every backend call goes through services/api: only its http/ folder may call fetch or name an /api/ path.
// (Tests are exempt: they stub fetch and name routes.)
const sources = import.meta.glob(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}", "!/src/test/**"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export function violations(files: Record<string, string>): string[] {
  return Object.entries(files)
    .filter(([path]) => !path.startsWith("/src/services/api/http/") && path !== "/src/server.ts") // server.ts: Lovable's SSR shell
    .flatMap(([path, text]) =>
      text.split("\n").flatMap((line, i) => (/\bfetch\s*\(|["'`]\/api\//.test(line) ? [`${path}:${i + 1}: ${line.trim()}`] : [])),
    );
}

describe("services/api guard", () => {
  it("sees the app's sources", () => {
    expect(Object.keys(sources)).toContain("/src/App.tsx");
    expect(Object.keys(sources)).toContain("/src/services/api/http/HttpFieldsApi.ts");
  });

  it("no fetch( and no /api/ path outside services/api/http/", () => {
    expect(violations(sources)).toEqual([]);
  });

  it("would catch one", () => {
    expect(violations({ "/src/App.tsx": 'const r = await fetch("/api/me");' })).toHaveLength(1);
    expect(violations({ "/src/x.ts": "const url = `/api/jobs/${id}`;" })).toHaveLength(1);
    expect(violations({ "/src/services/api/http/HttpFieldsApi.ts": 'fetch("/api/me")' })).toEqual([]);
  });
});
