# Offset Sports News

A spoiler-safe sports news site for fans who watch games on demand. Pick the last game day you have watched, and the site shows only news, game results and standings from before that point. The NHL comes first.

Live site: https://barte.github.io/offset-sports-news/

## How the cutoff works

You choose the last game day you have watched. Content is shown only until the first game of the next game day starts. Until you set a cutoff, nothing is shown. The cutoff only moves when you change it, and it is stored in your browser, not on a server.

## Development

Requires Node 24 (see `.nvmrc`).

```
npm install
npm run dev                                    # local dev server
npm test                                       # unit tests
npm run lint                                   # Prettier and ESLint
npm run check                                  # type check

# preview the GitHub Pages build (served under a sub-path)
BASE_PATH=/offset-sports-news npm run build
BASE_PATH=/offset-sports-news npm run preview
```

## License

MIT. See [LICENSE](LICENSE).
