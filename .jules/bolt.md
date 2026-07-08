## 2025-05-27 - Polling and Re-render Optimization in Admin Dashboard

**Learning:** High-frequency polling components (like dashboards) often trigger redundant React re-renders and network requests by fetching data that isn't currently needed for the active view or by updating state with identical data. Standard polling logic often ignores whether the document is even visible.

**Action:** Always implement:
1. **Tab-aware fetching:** Only fetch entities relevant to the active view.
2. **Visibility guard:** Skip polling intervals when `document.visibilityState === 'hidden'`.
3. **State-change guard:** Use `JSON.stringify` or deep comparison before setting new state from polled data to prevent reconciliation of identical data.
4. **Memoization:** Ensure all summary/derived data from polled sets are wrapped in `useMemo`.
