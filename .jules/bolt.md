# Bolt's Performance Journal ⚡

## 2025-05-15 - Memory Drift: Optimization claims vs Codebase reality
**Learning:** Architectural memory claimed that `KitchenOrderCard`, `StatCard`, etc., were memoized and polling logic had stable data checks, but the actual source code lacked these optimizations.
**Action:** Always verify optimization claims from memory or documentation by inspecting the source code before assuming they are implemented.

## 2025-05-15 - Redundant re-renders in polling-heavy views
**Learning:** In applications using interval polling (like Flavoré's 3s dashboard/kitchen updates), setting state with the same data every interval triggers full React re-render cycles for the entire component tree unless explicitly prevented.
**Action:** Use functional state updates with `JSON.stringify` (or deep equality) checks to skip `setState` when data hasn't changed. Complement this with `React.memo` on expensive sub-components to ensure that when state *does* change, only affected parts of the UI re-render.
