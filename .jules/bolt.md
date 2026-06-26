## 2025-05-24 - Optimization of Dashboard Polling
**Learning:** In applications using frequent polling (e.g., 3s intervals), React state updates with new object references from API calls trigger full re-renders even if data is identical. Using `JSON.stringify` deep equality checks in functional state updates is a simple but effective way to prevent this.
**Action:** Always check if polled data has actually changed before updating state in high-frequency update views.
>>>>>>> REPLACE
