# Georges River Reads

A prototype reading-challenge app for families, built as a concept for Georges River Libraries. It is a prototype only, not an official council service.

Everything in the app is sample data held in memory. There is no back end, no database and no real library account integration. Refreshing the page resets it.

## What it does

- Sign in with a demo account (see below). Sign-in is a hard-coded check in the browser, not real authentication.
- Switch between family members (sample readers) and add a new reader.
- Start reading a book, log minutes against it, and mark it finished.
- Join reading challenges and see progress towards each goal.
- See badges for completed challenges.
- Explorer passport: collect stamps for visiting library branches. Scanning is simulated with a button per branch; the camera is not used.
- Browse recommended books, book clubs and upcoming events (all sample content).
- Switch the interface between English and Simplified Chinese. The Chinese text has not been reviewed by a native speaker.

## Planned, not built

- Real sign-in linked to a library card.
- Saving progress between visits.
- Real event and catalogue data.
- QR code scanning with the device camera.

## Demo login

- Email: `demo@example.com`
- Password: `password123`

## Run it locally

Requires Node.js 18 or later.

```
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173/).

Other scripts:

- `npm run build` builds the static site into `dist/`.
- `npm run preview` serves the built site at http://localhost:4173/Georges-River-Reads/.
- `npm run typecheck` runs the TypeScript compiler without emitting files.

## Publish to GitHub Pages

GitHub Actions is not used. The site is published from the `gh-pages` branch.

1. Run `npm run deploy`. This builds the site and pushes `dist/` to the `gh-pages` branch.
2. In the repository, go to Settings, Pages, and set the source to "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.

The site is then served at https://cwrigh13.github.io/Georges-River-Reads/.

## Tech

React 18 and TypeScript, built with Vite. Styling uses the Tailwind CSS Play CDN loaded in `index.html`, so the page needs internet access to style correctly. The Work Sans font loads from Google Fonts and the logo loads from the library catalogue server.

## Author

Built by [Court Laszlo Wright](https://www.cwrigh13.com/).

## Licence

MIT. See [LICENSE](LICENSE).
