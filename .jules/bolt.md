## 2025-05-15 - Dashboard Optimization Strategy
**Learning:** React dashboards with periodic polling can suffer from significant performance degradation due to redundant network requests and component re-renders. Implementing tab-aware polling combined with visibility guards and stable data checks (JSON stringify comparison) effectively mitigates this. Memoizing expensive analytics calculations is also crucial for maintaining smooth interactions.

**Action:** Always check for periodic polling in dashboard views and apply the "Optimization Trio": Visibility Guards, Tab-Awareness, and Stability Checks.
