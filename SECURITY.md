# Security

## Reporting a problem

If the **Security** tab of this repository shows **Report a vulnerability**, use it. If it doesn't, open an issue that says only that you have found a security problem, with no details, and ask how to send them.

One person maintains this in their own time. There is no promised response time.

## How it is protected

- **No server and no accounts.** There is no database to break into and no password to steal.
- **Text is never treated as code.** Everything readers type, and everything in a backup or settings file, is put on the page as plain text. The code has no way to turn text into HTML, and a test fails if someone adds one.
- **A strict content security policy** in every page blocks scripts written into the page, scripts from other websites, and requests to other websites. Browsers that support Trusted Types enforce the plain-text rule as well.
- **Files are rebuilt, not trusted.** A restored backup is checked field by field. Only known fields come across, with limits on length and number. Unknown contents are dropped.
- **Links are limited** to `https://` and `http://`. Pictures must be files on your own site.
- **No dependencies.** There is no third-party code to go out of date or be tampered with.
- **Spreadsheet export** marks cells so they can't run as formulas.

## What it doesn't protect against

- **Someone using the same browser.** The record isn't encrypted. Anyone who can use that browser profile can read it. That is what the shared-computer choice is for.
- **Other pages at the same web address.** Browsers share saved data between all pages on one address, such as everything under `yourname.github.io`. If other people can publish pages on the same address, give this its own subdomain.
- **Whoever controls your website.** Anyone who can change the files can change what the app does.
- **Cheating.** Slips and stamps are for fun and for counting. `settings.js` is public, so the stamp codes in it can be read by anyone who looks. Don't hang anything valuable on them.
- **Being put inside another site's page.** Blocking that needs a setting on the web server. See [docs/HOSTING.md](docs/HOSTING.md).
- **Restored browser tabs.** In shared mode, a browser set to reopen its last tabs can bring a session back if the reader closed the tab without pressing **Finish and erase**. On library computers, clear browser data between users as you would for any website.

`setup.html` and `tally.html` are public pages. That is safe: they only show the public settings and whatever has been typed into that same browser. You can delete them from the website and run them from a folder instead.

## Supported versions

The latest version on the `main` branch.
