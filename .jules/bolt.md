## 2026-06-27 - [Polling Optimization with Stable Data Checks]
**Learning:** High-frequency polling (3s interval) in the dashboard and kitchen views caused redundant React re-renders even when backend data was static. React's default state setter behavior triggers a re-render on every call with a new object/array reference.
**Action:** Use functional state updates with `JSON.stringify` deep equality checks to bail out of state updates when data is unchanged. Combine with `React.memo` for child components in these high-frequency contexts to maximize render efficiency.
