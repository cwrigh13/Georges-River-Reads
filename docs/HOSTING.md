# Hosting

For whoever looks after the website. This is a folder of static files: HTML, CSS, JavaScript and images. No database, no server-side code, no scheduled jobs, no environment settings, no outbound connections.

## Any web server

Copy the folder to a web address served over **https**. Offline use and phone installation only work over https. You can leave out `tests/`, `docs/` and the `.md` files.

All paths are relative, so any folder works.

**Give it its own address if you can**, such as `reading.yourlibrary.example`. Browsers share saved data between every page on the same address.

### Recommended headers

The pages already carry a content security policy. Two protections only work as server headers, so add these if you can.

```
Content-Security-Policy: frame-ancestors 'self'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

`frame-ancestors 'self'` stops other sites showing the app inside their pages. If you mean to embed it, for example in a school's learning system, list that address there too.

Don't cache `settings.js` or `sw.js` for long. `Cache-Control: no-cache` is a good choice for both.

If the server doesn't know the `.webmanifest` file type, set it to `application/manifest+json`.

### Checking for problems

Open `setup.html` on the site. If `settings.js` has mistakes, they are listed at the top.

## GitHub Pages

Free, and enough for this. From [GitHub's instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site):

1. Fork this repository to your own GitHub account.
2. Under the repository name, click **Settings**.
3. In the "Code, planning, and automation" section of the sidebar, click **Pages**.
4. Under "Build and deployment", under "Source", select **Deploy from a branch**.
5. Choose the `main` branch and the root folder, then click **Save**.

GitHub Pages can't set the headers above, and everything you publish under `yourname.github.io` shares one address. A custom domain solves the second problem.

## A USB stick, or a computer with no internet

The pages are written to open straight from a folder: double-click `index.html`. This has **not been tested in every browser**, so try it on the actual computer first. Offline installation and QR posters don't apply there. How long a browser keeps saved data for files opened this way varies.

## Library computers

- Tell readers to choose the shared option. It is also the safe choice when they aren't sure.
- Keep clearing browser data between sessions, as you do now.
- To always start fresh, set the browser to private browsing for this address.

## Updating

Replace every file except `settings.js` and your own pictures in `images/`. Readers' records are in their browsers and aren't touched.

## Removing it

Delete the folder. Nothing is left on your side. Readers' copies stay on their devices until they clear them.
