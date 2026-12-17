# Same-Day Courier Tips

Independent static same-day delivery tips page by Ronnie Patterson. Not operated by that courier service.

## Bookmark medallion

The tips page has a bookmark medallion. Current browsers do not let a page add a bookmark by itself. On a computer the medallion shows Ctrl+D or ⌘D. On a phone it opens the share menu when the browser allows that, and it explains the bookmark steps. It never says the page was bookmarked unless the visitor's own browser did it, and this page cannot see that.

Anonymous totals are kept for medallion views, medallion uses, share-menu opens, and later visits from the same browser (a return after 30 minutes). There are no cookies, no personal data, and no third-party analytics. The totals are on [bookmark-stats.html](bookmark-stats.html).

On Vercel those totals are one private Blob file, `bookmark-stats.json`. Connect a private Blob store to this project for Preview and Production. The store is recognized from `BLOB_STORE_ID` (OIDC) or `BLOB_READ_WRITE_TOKEN`. The Hobby plan includes Blob inside a free allowance and does not charge past that allowance. A local preview writes `data/bookmark-stats.json` instead, and that file is not committed.

`npm test` checks the bookmark behavior, that the tips page links to the courier directory and does not name Rapid, and that the directory lists each tracked courier link. `npm run build` runs those checks and copies the static files into `public/` for Vercel. A `directory/index.html` file is what makes `https://same-day-courier-tips.vercel.app/directory` load without an `.html` suffix. The count API stays in `api/` and is not part of that folder.
