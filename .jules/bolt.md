## 2025-05-15 - Visibility-Aware Polling and Stable State Updates

**Learning:** High-frequency polling (e.g., every 3 seconds) in Dashboard and Kitchen views triggers redundant React re-renders and expensive Recharts redraws even when the backend data is identical or the tab is inactive (backgrounded). React's default state update behavior triggers a re-render even if the new object is structurally identical to the old one but has a new reference.

**Action:**
1. Use `document.visibilityState === 'visible'` to guard polling intervals, but **always allow the initial fetch** (using a `hasFetchedOnce` flag) to ensure background tabs eventually show data when focused.
2. Implement deep-comparison checks (e.g., `JSON.stringify` or deep equality) within functional state updates (`setState(prev => ...)`). Only return a new state object if the data has actually changed, preserving reference stability and skipping unnecessary render cycles.
3. Combine with `React.memo` on leaf components. **Crucially**, ensure all callback props are stabilized with `useCallback` and avoid passing inline arrow functions in the render loop, which bypasses memoization.
