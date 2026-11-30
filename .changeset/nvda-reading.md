---
"screen-reader-mirror": minor
---

Add `speak(root, { screenReader: "nvda" })`: the words NVDA says for each press of the Down Arrow in browse mode, line by line, with each line tied to the nodes it speaks. The wording is a model checked against a recording of NVDA 2026.3.1 in Chrome 158; roles the recording has no words for are listed in `unrecorded`. `linearize()` and `interpret()` output is unchanged.
