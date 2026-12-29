# Contributing

Librarians, teachers, translators and developers are all welcome. You don't need to write code: a clear issue about what confused a reader is useful.

## Ground rules

These are what the project is for, so a change that breaks one won't go in.

1. No accounts, and no request for a reader's email, card number or full name.
2. Nothing is sent to, or loaded from, another website.
3. No dependencies and no build step. The files in the repository are the files on the web.
4. Text goes on the page with `RC.h()`, never as HTML.
5. It works with a keyboard, at 320 pixels wide, and with text at 4.5 to 1 contrast or better.

## Making a change

1. Fork the repository and make a branch.
2. Run `npm start` and open http://localhost:8000/.
3. Run `npm test`, then open http://localhost:8000/tests/browser.html. Both should pass. Browsers keep an old copy of the site for offline use, so reload twice if a change doesn't show.
4. Open a pull request that says what a reader or librarian will notice.

There is no automatic checking on pull requests, so say which browsers you tried.

## Where things are

| File | What it does |
| --- | --- |
| `settings.js` | Everything a library changes |
| `index.html`, `app/reader.js` | What readers use |
| `setup.html`, `app/setup.js` | The form that writes `settings.js` |
| `tally.html`, `app/tally.js` | Counting slips |
| `app/core.js` | The rules: cleaning text, checking files, working out progress. No page access |
| `app/ui.js` | Building the page safely, dialogs, files |
| `app/qr.js` | QR codes |
| `app/lang/` | One file per language |
| `sw.js` | Working offline |
| `tests/` | Checks |

A new setting goes in the `SCHEMA` list in `app/core.js`. That one entry adds it to the checking and to the setup form.

## Changing the name

The software's name is set in `app/product.js`. The pages read it from there, and a test fails if it is written into any other app file. It also appears as the heading of `README.md` and as `name` in `package.json`.

## Conduct

Be decent. Criticise the work, not the person. Anything abusive is removed.

## Licence

Contributions are made under the [MIT licence](LICENSE).
