## 2025-05-15 - Tab-Aware Polling in Admin View
**Learning:** Polling multiple large data sets (orders, menu, reservations, tables) every few seconds creates unnecessary network traffic and CPU load, especially when the user is only viewing one tab.
**Action:** Implement tab-aware fetching in `refreshData` to only request resources relevant to the active view. Combine with `document.visibilityState` guards to skip polling entirely when the application is in the background.
