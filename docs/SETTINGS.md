# Settings

Everything a library changes is in `settings.js`. Use the form on `setup.html` to write it. This page is for anyone who would rather edit the file by hand.

## Editing by hand

- Keep every quotation mark, comma and bracket. One missing comma stops the whole file being read, and readers see a message saying so.
- Keep a copy of the last file that worked.
- Open `setup.html` afterwards. It lists any mistakes at the top.

A mistake in one entry only hides that entry. The rest of the site keeps working.

## Words in more than one language

Any wording can be plain text, or one version per language:

```
"libraryName": { "en": "Sampleton Library", "zh-Hans": "样例镇图书馆" }
```

If a language is missing, readers see the first language on your list.

## Each setting

| Setting | What it is |
| --- | --- |
| `id` | A short code for your site. **Set it once.** Readers' records are saved under it. |
| `libraryName` | Your library or school. |
| `challengeName` | The name at the top of every page. |
| `welcome` | The message on the first page. |
| `help` | Where to get help. Shown on the More page. |
| `logo` | A picture in this folder, such as `images/logo.svg`. Empty for none. |
| `colour`, `highlight` | Written like `#1b4d3e`. A main colour that is too light for white text is darkened. |
| `languages` | Codes of the languages to offer. The first is the default. |
| `catalogueSearch` | Your catalogue's search address, with `{query}` where the words go. |
| `slips` | `true` or `false`. Whether readers can make slips for staff. |
| `sharedMinutes` | 2 to 60. When an unused shared computer is erased. Readers get a one-minute warning. |
| `ageGroups` | Each has an `id` and a `name`. |
| `challenges` | `id`, `title`, `description`, `unit` (`books` or `minutes`), `goal`, `badge` (an emoji), `ageGroup` (empty for everyone), `starts` and `ends` (like `2027-01-31`, or empty). |
| `branches` | `code` (the stamp code on the poster) and `name`. Empty list to hide the passport. |
| `books` | `title`, `author`, `description`, `ageGroup`. |
| `clubs` | `name`, `description`, `link`. |
| `events` | `title`, `date`, `time`, `where`, `link`. Hidden the day after. |

Short codes use lower-case letters, numbers and hyphens, up to 30.

**How books get counted.** A challenge that counts `minutes` starts ticked on every new book, because time spent reading counts whatever the book is. A challenge that counts `books` starts unticked, because only the reader knows if a book fits it. Say in the `description` what fits. A book finished before the `starts` day doesn't count.

**Don't reuse a challenge's `id` for a different challenge.** Readers' books are linked to it. Give each year's challenge a new one, such as `summer-2027`.

## The name on a phone's home screen

When someone adds the site to their home screen, the name and icon come from `manifest.webmanifest`. Change `name` and `short_name` there, and replace the icons in `images/` with your own at the same sizes.
