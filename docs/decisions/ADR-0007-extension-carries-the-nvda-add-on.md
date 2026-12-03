---
id: ADR-0007
title: The extension carries the NVDA add-on as a separate file under its own licence
status: accepted # by the maintainer on 2026-12-03, once the add-on's repository was public
date: 2026-12-02
---

# ADR-0007: The extension carries the NVDA add-on

## Status

accepted, 2026-12-03. The operator's answer on 2026-12-02 to JNY-011's question: yes, the
extension hands over the NVDA add-on, the add-on stays a GPL tool, and the tool stays MIT. On
2026-12-03 the operator made the add-on's repository public
(https://github.com/Koshux/screen-reader-mirror-nvda), published release `v0.2.0` with the
built file, and accepted this record.

## Context

Getting NVDA's real words needs two parts: the browser extension (MIT, this repository) and an
NVDA add-on (GPL-2 or later, its own repository, because an NVDA add-on runs inside NVDA and
uses its API). Today a developer has to find and fetch the add-on by themselves. JNY-011 asks
for that to be a few clicks from inside the tool.

ADR-0002 keeps this project MIT. Putting GPL code into MIT code would not be allowed. Shipping
a GPL program as a separate, unmodified file next to an MIT program is: the GPL calls it an
aggregate, and each work keeps its own licence.

## Decision

1. The extension package holds one built add-on file, `screenReaderMirror-<version>.nvda-addon`,
   unchanged from the add-on repository's build. The panel offers it as a download. Nothing
   in the extension imports, runs, or links to its code.
2. Beside it: the add-on's licence text (`COPYING`), and a notice naming the add-on, its
   version, its licence, and the public address of its source. The panel shows the same notice
   where it offers the file.
3. The file is checked in with its SHA-256. A test fails if the file and the recorded sum
   differ, or if the version in the file's own manifest is not the one the panel names.
4. The add-on's source stays in its own repository. No add-on source file is copied into this
   one. The protocol between the two is described in specs here, and each side is written from
   that description.
5. This does not happen until the add-on's repository is public. The GPL requires the source
   to be available to anyone who is given the built file. Until then the panel points to where
   the add-on will be and carries no file.
6. Who updates it: the operator builds the add-on from a tagged commit and replaces the file
   and its sum in one commit. Agents do not build or replace it.

## Alternatives considered

- **Link to the add-on's release page and carry nothing.** Simpler for licensing, and the
  fallback if a store refuses the bundled file. Rejected as the first choice: it sends the
  developer out of the tool, and the version they fetch may not match the extension.
- **The NVDA Add-on Store only.** The right place in the long run, and not excluded. It adds a
  review queue the project does not control and still leaves the developer to find it.
- **Relicense the add-on as MIT.** Not possible: it is written against NVDA's GPL API.
- **Put the add-on's source in this repository.** Mixes a GPL work into an MIT repository and
  makes it easy to copy code between them by accident.

## Consequences

- **Good:** one place to get both parts; the versions match; the licences stay separate and
  stated.
- **Bad / cost:** a binary file in the repository and in the extension package. Its integrity
  rests on the recorded sum and on the operator's build. A browser store may question an
  extension that carries a file for another program; if it does, decision 1 falls back to the
  link and the rest stands.
- **Follow-ups:** the add-on's public repository (operator); a release tag there for each file
  carried here; the NVDA Add-on Store listing, later.
