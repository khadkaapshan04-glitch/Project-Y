## 2026-07-02 - Visibility-Aware Polling & Stable State Updates
**Learning:** High-frequency polling (every 3-4s) in dashboard and kitchen views was triggering redundant React re-renders because 'fetch' returns new object references even if the underlying data is identical. It also wasted resources when the tab was in the background.
**Action:** Implement 'document.visibilityState' guards to skip background polling and 'JSON.stringify' comparison checks before setting state to prevent unnecessary re-renders. Always ensure an initial 'force' fetch occurs regardless of visibility.
