# Review of the first version

The first version was a prototype built in August 2025. This is what a full review of it found, what changed, and what is still weak.

## What was wrong

**It didn't work as an app**

- Nothing was saved. A refresh lost every reader, book, badge and stamp.
- The sign-in was fake. It compared what you typed with an email and password printed on the same screen. It protected nothing and suggested otherwise.
- "Find at Library" did nothing when pressed. Scanning a branch code was a button that pretended.
- Events had fixed dates in August and September 2025, with no year, so they never expired.
- Progress was stored separately from the books it came from, so the two could drift apart. In the sample data they already had: one reader was shown as finishing 12 books with two on their list.
- There was no way to correct a mistake: no editing or removing a book or a reader.

**It leaked and it was heavy**

- Every visit called four outside services: a styling script not meant for live sites, two font servers and a library catalogue server for the logo. Each could see who visited, and the page looked broken without them.
- There was no content security policy, so any script from those services had full control of the page.
- It loaded 204 KB of its own JavaScript, plus the styling engine and the fonts.

**Nobody else could use it**

- One council's name, logo, branches, web links and catalogue were written through a single 1,850-line file.
- The web address was fixed in the build settings.
- It needed Node.js, a build and a publishing command to change a word.

**Accessibility gaps**

- Dialogs let the keyboard wander behind them, and lost its place when they closed.
- Some controls were built from plain boxes rather than real checkboxes and buttons.
- Several labels stayed in English when the page was in Chinese.

## What changed

It was rewritten rather than patched. React, Vite and Tailwind are gone, because without a build step anyone who can copy a folder can run it, and there is no supply chain to watch.

- Records are saved on the reader's device, with backup, restore and erase.
- A shared-computer mode forgets the reader when they finish, close the tab or walk away.
- The fake sign-in is gone. So is any need for one.
- All of a library's details sit in one settings file, written by a form.
- Branch stamps use real QR posters read by the phone's own camera.
- Staff can count participation from anonymous slips.
- No request goes to any other website, and a strict policy enforces it.
- The whole reader app is about 117 KB, or 37 KB compressed, and works offline.
- The library in it is fictional. No council name, logo or link is left in the product.

## How it was tested

- 35 automated checks on the logic and the files.
- 31 checks in a real Chromium browser, at 320, 390, 768 and 1280 pixels wide, in both languages: saving, reloading, backup and restore, damaged and hostile files, code typed into every kind of field, the path a parent takes from first book to finished challenge, keyboard position, contrast, target size, sideways scrolling, blocked outside requests, and loading with the network cut.
- A real backup file restored through the browser's own file picker.
- QR codes in all 15 sizes read back correctly by a separate decoder.
- The shared-computer timer, run with a simulated clock.

## What is still weak

- **Not tested in Safari or Firefox,** on a real phone, with a real screen reader user, on paper, with a real barcode scanner, or opened from a USB stick. The accessibility work aims at WCAG 2.2 AA. Nobody has audited it.
- **The Simplified Chinese has not been checked by a native speaker.**
- **Readers can lose their record.** See [Privacy](PRIVACY.md). The backup reminder helps. It doesn't solve it.
- **Staff totals depend on people handing in slips,** and slips can be faked.
- **Stamp codes are visible** to anyone who opens `settings.js`.
- **Stamps belong to the device,** not to each reader in the family.
- **The staff pages are in English only.**
- **There are no automatic checks on pull requests.** Someone has to run them.
- **One person maintains it.**
