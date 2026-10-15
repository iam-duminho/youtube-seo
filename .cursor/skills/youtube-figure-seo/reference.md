# Reference

## Limits

| Item | Limit |
| --- | --- |
| Title | 100 characters |
| Description | 5,000 characters |
| Hashtags | 15 |
| Tags field | 500 characters |
| Chapter gap | 10 seconds |
| First chapter | `0:00` |
| Default length | `8:00` |
| Minimum length | 30 seconds |

## Files

| Path | Role |
| --- | --- |
| `src/lib/suggest.ts` | Pipeline |
| `src/lib/extract.ts` | Product page parser |
| `src/lib/fetch-page.ts` | Public-page fetch |
| `src/lib/copy.ts` | Template and bridge draft |
| `src/lib/chapters.ts` | Time points |
| `src/lib/title-case.ts` | Title capitalization |
| `src/lib/cursor-bridge.ts` | Sole AI caller |
| `src/app/api/suggest/route.ts` | `POST /api/suggest` |
| `cli/suggest.ts` | Legacy CLI |

## Request body

`POST /api/suggest`

```json
{
  "url": "https://www.goodsmile.com/en/product/8731",
  "language": "en",
  "duration": "8:00",
  "times": "0:00 Introduction\n1:30 Packaging and box",
  "html": "<!doctype html>...",
  "bridge": { "apiKey": "", "baseUrl": "", "model": "" }
}
```

`html` is optional and capped at 2,000,000 bytes. When it is present, the route parses that page and does not fetch `url`. Empty bridge fields fall through to the server environment. No key means the template is the result.

The response is both languages:

```json
{ "vi": { "title": "", "description": "" }, "en": { "title": "", "description": "" } }
```

Each value is a full suggestion. The page shows title and description in two columns, Vietnamese then English. Error text from this route is Vietnamese. The CLI still returns one language from `--lang`.

## Commands

```bash
npm run dev
npm test
npm run cli -- --url "<url>" --lang en
docker compose up --build
docker compose --profile cli run --rm cli --url "<url>" --lang vi
```
