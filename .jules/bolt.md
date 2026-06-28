## 2025-05-23 - [Polling Re-render Pattern]
**Learning:** React components using `setInterval` for polling will re-render every interval if the state setter is called with a new array/object reference from `fetch()`, even if the data content is identical.
**Action:** Use functional state updates with `JSON.stringify` (or a deep equality helper) to check for data changes before updating state. This preserves the state reference and prevents the entire component tree from re-rendering on every poll.
