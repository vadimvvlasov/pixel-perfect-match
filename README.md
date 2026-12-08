# fieldsr-demo: design sandbox

«Поля по клику»: pick a point on the map and a season, get the field boundaries of the 10 km grid cell.

This Lovable project holds a copy of the app's UI (`web/` of fieldsr-demo) inside Lovable's TanStack Start shell,
with the whole backend mocked in the browser (`?scenario=` picks a case). The real app, its Worker and the runner
live in the fieldsr-demo repository; designs from here are ported back there. See `AGENTS.md`.

```bash
npm install
npm run dev        # the app with the mock backend
npm test           # unit tests
npm run typecheck
```
