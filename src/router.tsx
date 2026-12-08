import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// The app keeps its own QueryClient (src/App.tsx) and its own navigation in the URL hash (src/lib/route.ts).
export const getRouter = () => createRouter({ routeTree, scrollRestoration: true });
