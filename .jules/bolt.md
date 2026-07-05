## 2025-05-27 - Optimizing Polling and Re-renders in AdminView

**Learning:**
In dashboard-heavy applications with high-frequency polling (4s), components often suffer from redundant re-renders even when the server data is unchanged. Additionally, fetching the entire database state (orders, menu, reservations, tables) on every poll is inefficient when only one tab is visible.

**Action:**
1. Implement **Tab-Aware Polling**: Pass the active tab ID to the data fetcher and conditionally fetch only relevant resources.
2. Implement **Stable State Updates**: Use `JSON.stringify` comparison inside functional state setters to skip updating the state if the incoming data is identical to the current state.
3. Implement **Visibility-Aware Polling**: Check `document.visibilityState === 'visible'` inside the polling loop to stop background activity.
4. Implement **Memoization**: Wrap expensive derived data (like chart aggregations) in `useMemo` to ensure they only re-run when the relevant data actually changes.
