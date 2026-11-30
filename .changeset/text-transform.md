---
"screen-reader-mirror": patch
---

Text and names follow CSS `text-transform` (SPEC-008). A link written "Become a member" and styled `uppercase` now reads "BECOME A MEMBER", as browsers give it to a screen reader, in both the default and `browser: "chrome"`. `uppercase`, `lowercase`, and `capitalize` are applied piece by piece and by language; text from `aria-label`, `alt`, `title`, `placeholder`, and an input's `value` is left as written.
