# Open Reading Challenge

A free reading challenge for libraries and schools. You put it on your own website. There is no contract, no licence fee, no credit card, no sign-up and no server to run.

Readers use it without an account, an email address or a library card. What they write stays on their own device.

![The Challenges page, showing progress as date stamps on a library slip](docs/screenshot.png)

*The library in the picture is made up.*

## What readers can do

- Keep a list of books for everyone in the family, and add reading time.
- Join challenges that count books or minutes, and earn badges.
- Collect a stamp at each branch by scanning a poster with their phone's camera, or typing the code on it.
- See suggested books, book clubs and events.
- Save a backup file, move it to another device, or erase everything.
- Use it in English or Simplified Chinese, and with no internet after the first visit.

On a library computer, readers pick "It's a library, school or borrowed one". Their reading is erased when they finish, or after ten minutes without use.

## What staff can do

- Change everything on one form: name, logo, colours, languages, branches, challenges, books, clubs and events.
- Print branch posters with their QR codes.
- Count participation from anonymous slips, and save the totals as a spreadsheet.

## What it can't do

Read this before you choose it.

- **Staff can't see who is taking part.** You only get totals from the slips readers hand in. Nothing reports back by itself.
- **It doesn't follow a reader between devices.** They move a backup file by hand.
- **A reader can lose their record** by clearing their browser. Safari also deletes a website's saved data after seven days of Safari use without a visit to that site. Adding it to the home screen avoids that. The app reminds readers to save a backup.
- **It runs on trust.** Nobody checks that a book was read, and someone determined could make up a slip or find a stamp code.
- **It doesn't talk to your library system.** Catalogue links open a search, nothing more.

If you need live reports, prize draws from a list of names, or messages to readers, you need a different product. [How it compares](docs/COMPARISON.md) names some, including another free one.

## Set it up

You need somewhere to put files on the web. A folder on your library's website is ideal. You don't need to install anything.

1. **Get the files.** On this page, press the green **Code** button, then **Download ZIP**. Unzip it.
2. **Fill in the form.** Open `setup.html` from the unzipped folder by double-clicking it. Change the sample library into yours, then press **Save settings file**.
3. **Swap the settings.** Replace the `settings.js` in the folder with the one you just saved. The name must be exactly `settings.js`.
4. **Add your logo.** Put it in the `images` folder and type its path on the form, such as `images/our-logo.svg`.
5. **Put the folder on your website.** Your web team can copy the whole folder to a web address. Tell them there is no database and nothing to install, and give them [docs/HOSTING.md](docs/HOSTING.md).
6. **Try it.** Open the address on your phone. Add a reader, join a challenge, finish a book, then erase it.
7. **Print posters.** Open `setup.html` at the web address, not from the folder, so the posters carry the right address.

To change anything later, open `setup.html` on your site, save a new `settings.js` and replace the old one. Readers get it the next time they open the page.

### Before you open it to the public

- Set your own **short code** and leave it alone after that. Changing it hides every reader's saved progress.
- Pick **stamp codes** that can't be guessed.
- Have a fluent speaker check any language you offer. **The Chinese here has not been checked by a native speaker.**
- Read [docs/PRIVACY.md](docs/PRIVACY.md) with whoever looks after privacy where you work.

## Counting reading slips

1. A reader presses **Show the slip** when they finish a challenge, or **Slip to show staff** on the Challenges page at any time. They show you the screen or print it.
2. You open `tally.html` and scan the square code, or paste the code under it.
3. The page adds it up by challenge and age group. **Save totals as a spreadsheet** gives you the file.

A slip says which challenge, which age group, how many books and how many minutes. It has no name and no titles. If a reader comes back later with a new slip for the same challenge, it replaces the old one.

## Cost

The software is free and stays free under the [MIT licence](LICENSE). Use it, change it, rename it, share it. You still pay for your own web hosting and your own staff time. Nobody is contracted to support it.

## For developers

Plain HTML, CSS and JavaScript. No framework, no build step and no dependencies, so there is nothing to keep patched except this code.

```
npm start     # serves the folder at http://localhost:8000/
npm test      # needs Node.js 20 or later, installs nothing
```

With `npm start` running, open http://localhost:8000/tests/browser.html to run the checks in a real browser. See [CONTRIBUTING.md](CONTRIBUTING.md).

## More

- [Every setting explained](docs/SETTINGS.md)
- [Hosting](docs/HOSTING.md)
- [Privacy](docs/PRIVACY.md)
- [Security](SECURITY.md)
- [Adding a language](docs/TRANSLATING.md)
- [How it compares with paid products](docs/COMPARISON.md)
- [What was wrong with the first version, and what is still weak](docs/REVIEW.md)

## Author

Created by [Court Laszlo Wright](https://www.cwrigh13.com/). This is an independent project. No library or council runs it or endorses it.
