# Same-Day Courier Tips

Independent static same-day delivery tips page by Ronnie Patterson. Not operated by that courier service.

## Bookmark medallion

The tips page has a bookmark medallion. Current browsers do not let a page add a bookmark by itself. On a computer the medallion shows Ctrl+D or ⌘D. On a phone it opens the share menu when the browser allows that, and it explains the bookmark steps. It never says the page was bookmarked unless the visitor's own browser did it, and this page cannot see that.

Anonymous totals are kept for medallion views, medallion uses, share-menu opens, and later visits from the same browser (a return after 30 minutes). There are no cookies, no personal data, and no third-party analytics. The totals are on [bookmark-stats.html](bookmark-stats.html).

On Vercel those totals are one private Blob file, `bookmark-stats.json`. Connect a private Blob store to this project for Preview and Production. The store is recognized from `BLOB_STORE_ID` (OIDC) or `BLOB_READ_WRITE_TOKEN`. The Hobby plan includes Blob inside a free allowance and does not charge past that allowance. A local preview writes `data/bookmark-stats.json` instead, and that file is not committed.

`npm test` checks the bookmark behavior, that the tips page links to the courier directory and does not name Rapid, that the featured reels load every Short from `site-config.json`, and that the directory lists each tracked courier link. `npm run build` runs those checks and copies the static files into `public/` for Vercel. A `directory/index.html` file is what makes `https://same-day-courier-tips.vercel.app/directory` load without an `.html` suffix. The count API stays in `api/` and is not part of that folder.

## Featured reels

The top of the tips page is a 9:16 player for the channel's YouTube Shorts. It rotates every 7.5 seconds, shows the tip title and count, and can be paused. Rotation also pauses when a visitor plays a video, uses the controls or thumbnail strip, hovers or focuses the hero, hides the tab, or has reduced motion turned on. Play loads that Short inside the frame from YouTube's privacy-enhanced embed. Previous and Next arrows sit on the left and right of the player, and those arrows, the buttons below the player, and the Left/Right keys start the next Short immediately after that click or key press. The page itself does not autoplay a Short on first load. Watch on YouTube opens the same Short.

## Reusing this template for another channel

Copy this project and edit [`site-config.json`](site-config.json). The hero, primary button, disclosure line, channel links, and rotating Shorts all come from that file. `reels.js` reads the video id from each full YouTube Shorts URL.

| Field | Replace with |
| --- | --- |
| `channelName` | Channel name shown on the YouTube links |
| `channelUrl` | Full channel URL, such as `https://www.youtube.com/@YourChannel` |
| `heroHeading` | Main heading |
| `heroSubheading` | One short sentence under the heading |
| `primaryCta.label` | Primary button text |
| `primaryCta.href` | Primary button link. This page uses `/directory` |
| `disclosure` | Listing sentence shown by the button and in the page body |
| `rotationMs` | Optional milliseconds each tip stays up. `7500` is 7.5 seconds. Values outside 3000–60000 fall back to 7500 |
| `shorts` | List of `{ "url", "title" }`. `url` is a full Shorts link: `https://www.youtube.com/shorts/<id>`. `title` is optional |

A minimal file is a `shorts` array of those URLs. Also update the `<title>` and social description in `index.html`, and the lower About story if the channel is not Ronnie's. Leave `directory/index.html` unchanged unless the new channel should not share this directory.

`npm run build` copies `site-config.json` and `reels.js` into `public/` for static Vercel hosting.
