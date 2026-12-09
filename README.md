# Pulse

An Instagram-style feed that mixes articles, videos and Shorts from 90 blogs and 90 YouTube channels across nine topics:

- 🤖 AI
- 🧭 Product
- 💻 Tech
- 🌍 Geopolitics
- 🏆 Sports
- ⛏️ Metals & Mining
- 📊 Business Cases
- 🇮🇳 Indian Politics
- 💰 Finance

There are no AI calls, no accounts and no build step. Every post opens the original article or video.

## Install it on your phone

- **iPhone (Safari):** open the site, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** tap **Install** in the top bar, or use ⋮ → **Install app**.

Once installed it opens full screen from its own icon. Long-press the icon for shortcuts to AI, Shorts, Sports and Saved.

## What's in the feed

- **Articles:** posts with the article's own picture. When an article has no picture, it gets a styled text card.
- **Videos:** tap the thumbnail and the video plays right in the feed. View counts appear where Instagram shows likes.
- **Shorts:** a row of Shorts appears after every 8 posts. Tap one to open a full-screen player. Swipe up or tap **Next** to move on; Like, Save and Share sit on the side. The **Shorts** filter shows them all as a grid.
- **Filters:** the topic chips, plus **Everything / Articles / Videos / Shorts**.
- **For you** takes turns between topics and between articles and videos, so no single topic or format takes over.
- **Trending:** when several sources cover the same story, their posts merge into one post. It gets a 🔥 badge and "Also on" links to each version.
- **Points and upvotes:** Hacker News points and Hugging Face upvotes appear where Instagram shows likes.
- **Top stories:** a row of the biggest stories and videos from the last 36 hours.
- **New to you first:** the app remembers, on this device and for 7 days, which posts you have scrolled past. Each refresh starts with posts you haven't seen, newest first. Posts you've seen, and anything older than a week, sit below a "You're all caught up" divider.
- **Refreshing:** pull down or tap refresh to fetch what's new. Reopening the app after 5 minutes or more refreshes it automatically.

## Sources

The full list is in `index.html`, inside the `<script id="sources">` block. Each topic has 10 blogs and 10 YouTube channels.

The Metals & Mining topic includes three Google News searches, for zinc market news, lead market news and LME base metals. Their posts link through Google News to the original publisher, whose name appears as "via …".

To add a blog, add `{"id", "name", "topic", "site", "url"}`. The topic must be one of `ai`, `pm`, `tech`, `geo`, `sports`, `metals`, `biz`, `india` or `fin`.

To add a YouTube channel, use `"kind":"yt"` and the channel feed URL: `https://www.youtube.com/feeds/videos.xml?channel_id=UC…`. The `av` field is optional and holds the channel picture.

Run `python3 scrape.py` to check that a new source parses.

## How the scraping works

A GitHub Action runs `scrape.py` every 15 minutes and commits a fresh `feed.json`, and the page loads that snapshot instantly.

GitHub's own timer is unreliable on new repos and can skip hours. To get around that, each run keeps scraping every 15 minutes for about 5.5 hours and then starts the next run itself. A backup timer restarts the chain if it ever stops. Runs on public repos are free.

On refresh, the page then tries to scrape every source live from your browser and merges whatever arrives on top of the snapshot. YouTube and most news sites block direct browser requests, so a live refresh mostly comes from a free relay, which limits how many requests it accepts. The snapshot is what keeps the feed full.

For fully live scraping, use the free Cloudflare Worker in `worker.js`:

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Worker**.
2. Paste in `worker.js` and deploy it.
3. In `index.html`, set `const PROXY = "https://<worker>.workers.dev/?url=";`.

The Worker only relays the feed hosts it lists.

## Files

| File | What it does |
|---|---|
| `index.html` | The whole app, including the source list |
| `scrape.py` | The snapshot scraper. It uses only the Python standard library. |
| `feed.json` | The latest snapshot |
| `manifest.webmanifest`, `sw.js`, `icons/` | Make the site installable and let it work offline from the last snapshot |
| `.github/workflows/scrape.yml` | The scheduled scrape |
| `worker.js` | An optional live proxy |

## Notes

- Likes and saves are stored on your phone and stay for as long as the app is installed. Use **Back up** in Saved or Liked to download them as a file, and **Restore** to load that file back, for example on a new phone or after reinstalling.
- Some channels don't allow their videos to be played outside YouTube. For those, use **Watch on YouTube**.
