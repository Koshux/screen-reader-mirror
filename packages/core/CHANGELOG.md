# screen-reader-mirror

## 0.7.0

### Minor Changes

- adaf205: New option `onNode(index, sources)` for `linearize()`, `interpret()`, and `speak()`: called as each node is added to the reading order, with the DOM nodes it came from (the element, or the Text nodes of a text run). A host that holds the DOM can use it to point at a node on the page. The returned nodes are unchanged and stay plain data.

## 0.6.1

### Patch Changes

- 98654b4: `speak()` is closer to NVDA on real pages, from a second recording: white space at the edges of a flex item or a link is no longer read, a region named by a heading inside it does not say the name twice, and a link to the page itself is a "same page" link.

## 0.6.0

### Minor Changes

- e5e08c6: Add `speak(root, { screenReader: "nvda" })`: the words NVDA says for each press of the Down Arrow in browse mode, line by line, with each line tied to the nodes it speaks. The wording is a model checked against a recording of NVDA 2026.3.1 in Chrome 158; roles the recording has no words for are listed in `unrecorded`. `linearize()` and `interpret()` output is unchanged.

## 0.5.2

### Patch Changes

- ec59bec: Text and names follow CSS `text-transform` (SPEC-008). A link written "Become a member" and styled `uppercase` now reads "BECOME A MEMBER", as browsers give it to a screen reader, in both the default and `browser: "chrome"`. `uppercase`, `lowercase`, and `capitalize` are applied piece by piece and by language; text from `aria-label`, `alt`, `title`, `placeholder`, and an input's `value` is left as written.

## 0.5.1

### Patch Changes

- 8b25766: Names read once, and two more Chrome differences (SPEC-007). Inside a button, tab, option, checkbox, radio, or switch named from its content, text that went into the name is no longer read again when it sits inside a nested list or `<details>` (both modes; WAI-ARIA 1.2 presentational children). With `browser: "chrome"`, an `<a>` without `href` that has an `onclick`, `onmousedown`, or `onmouseup` attribute is a link, so `clickable-not-button` no longer fires on it there, and a name puts a space around an image, a control, or a child named by `alt` or `aria-label`, as Chrome does.

## 0.5.0

### Minor Changes

- 70f75c5: New `interpret(root, options)`: the same reading order as `linearize()`, plus visual-versus-semantic mismatches (text that looks like a heading, elements that look like a table, an element that looks clickable with no button or link role, a field with no label), each with the signals it rests on. `linearize()` output does not change.

### Patch Changes

- ff67cf3: `looks-like-heading`: the bold-only rule no longer fires when the longer text that follows is in the same block after a `<br>`, such as a label over its value (`<strong>Due</strong><br>18 Dec`).

## 0.4.0

### Minor Changes

- 7763508: The default reading now follows the W3C specifications (AccName 1.2, HTML-AAM, WAI-ARIA 1.2, ARIA in HTML, SVG-AAM 1.0), and a new option, `browser: "chrome"`, reads the page as Chrome does where the two differ (SPEC-006, ADR-0005). Any other `browser` value throws a `RangeError`. What changes in the default, and stays as before with `browser: "chrome"`:
  
  - A table Chrome takes for layout is now a `table` with rows and cells.
  - `<tbody>` is now a `rowgroup`.
  - A table row is now named from its content.
  - The text of a label for a checkbox or radio is now read as text as well as the control's name.
  - An `<svg>` root is now a `graphics-document` whose content is read; Chrome mode makes one with nothing readable inside an `img`, and now also gives an unnamed one with only shapes an empty `img` node, as Chrome does.
  - A `<th>` without `scope` now follows HTML's table model and can be a plain `cell`.
  - Text inside an SVG `<defs>` or `<symbol>` is not read; Chrome mode reads it.
  
  In both modes: an SVG shape, `g`, `use`, or `image` named by a `title` child or ARIA is now a node (`graphics-symbol`, `group`, `graphics-object`, `img`), SVG `<text>` is read as its own line, and a `<br>` separates the words on either side of it in a name. Chrome mode also names a `<dt>` from its content and applies the three Chrome differences the fidelity follow-ups pinned: names from content leave out the text of a status, group, table, or landmark; an empty associated label gives no name; and `role="region"` does not scope a header or footer.

## 0.3.1

### Patch Changes

- 0f814e5: A header or footer inside main or sectioning content is now a `sectionheader` or `sectionfooter`, as HTML-AAM maps it, and a sectioning root such as a blockquote or figure no longer changes the scope of a header, footer, or aside. Text runs end where the computed display starts a new line, so flex and grid items are read separately. A form field whose associated label is empty is named by its title, then its placeholder, as HTML-AAM says. The layout-table rules read style through the `getComputedStyle` option.

## 0.3.0

### Minor Changes

- 4fb46de: Show live regions: every node that is a live region carries a `live` field with its politeness, whether it is atomic, the relevant changes, and whether it is busy. A live region with no role of its own now appears as a `generic` node, even when empty, and `<output>` has the role `status`. The `LiveRegion` type is exported.

## 0.2.0

### Minor Changes

- 4315d50: Read the composed tree: open shadow roots, slots, and same-origin frames are now in the reading order, nodes are marked with `ref.shadow` and `ref.frame`, cross-origin frames appear as a `document` node flagged `unreachable`, and a new `getShadowRoot` option lets a host supply closed shadow roots.

## 0.1.2

### Patch Changes

- a5d0372: Fidelity: bare text is emitted as runs (inline formatting no longer splits a line); details and summary are a group and a button with closed content hidden; list-box selects expose their options and optgroups; scope-less th follows the browser row-header heuristic; caption is a caption node and names its table; a focusable unnamed svg stays in the tree.
- 5acab5a: Fidelity against Chrome: thead and tfoot are row groups and tbody is not exposed; rows are named by the author only; borderless header-less tables with one row or column, or no cell borders, are treated as layout; every form is exposed as a form; dt, dd, and blockquote get their roles; a placeholder names a field as a last resort; label text for checkboxes and radios is read only as the control name; progress and meter are leaves.

## 0.1.1

### Patch Changes

- 3e756ce: Discoverability: richer npm keywords (screen reader, accessibility testing, reading order, accessible name, NVDA / JAWS / VoiceOver, …) and a clearer package description. No code change.

## 0.1.0

### Minor Changes

- 494bb7c: First real `linearize(root, options?)`: the screen-reader reading order of a DOM subtree — depth-first, with WAI-ARIA roles (conditional implicit roles, multi-token `role` fallbacks), AccName 1.2 accessible names, heading levels, assistive-tech-hidden subtrees pruned, and `unnamed` / `missingAlt` flags. Nested elements inside links, headings and table cells stay in the reading order.
