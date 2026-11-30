---
"screen-reader-mirror": minor
---

New option `onNode(index, sources)` for `linearize()`, `interpret()`, and `speak()`: called as each node is added to the reading order, with the DOM nodes it came from (the element, or the Text nodes of a text run). A host that holds the DOM can use it to point at a node on the page. The returned nodes are unchanged and stay plain data.
