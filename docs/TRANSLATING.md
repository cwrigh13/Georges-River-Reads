# Adding a language

You need a fluent speaker and a text editor. Machine translation is a start, not a finish.

1. Copy `app/lang/en.js` and name the copy after the language's code, such as `ar.js` for Arabic or `ne.js` for Nepali.
2. In the copy, change `RC.languages.en` to `RC.languages.ar`. Codes with a hyphen are written `RC.languages['zh-Hans']`.
3. Set `name` to the language's own name, `tag` to its code, and `dir` to `rtl` if it is written right to left.
4. Translate the words between the quotation marks. Leave the names on the left, and leave anything in curly brackets such as `{title}`. You can move the brackets within the sentence.
5. Some lines come in forms such as `books_one` and `books_other`. Languages differ: Chinese only needs `_other`, while Arabic also uses `_zero`, `_two`, `_few` and `_many`. Add the ones your language needs.
6. Add the file to `index.html`, `setup.html`, `tally.html` and their three copies in `tests/`, next to the other languages.
7. Run `npm test`. It names anything missing.
8. Tick the language on `setup.html` and translate your own library's words there.

## State of the languages here

| Language | Checked by a fluent speaker |
| --- | --- |
| English (Australian) | Yes |
| Simplified Chinese | **No** |

The staff pages, `setup.html` and `tally.html`, are in English only.
