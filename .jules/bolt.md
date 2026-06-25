## 2025-05-15 - [Redundant Re-renders in Polling]
**Learning:** The application uses 3-second interval polling for orders and reservations. Without data-change checks, this causes the entire Dashboard and Kitchen views to re-render every 3 seconds, even when data is static, leading to high CPU usage and sluggish UI.
**Action:** Always implement stable data comparison (e.g., JSON.stringify check) in polling functions before updating state to ensure re-renders only occur when data actually changes.
