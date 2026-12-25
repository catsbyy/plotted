# <img src="./public/plotted-icon.svg" alt="" width="32" height="32" style="vertical-align:middle"> Plotted

Turn any chess game into a poster. Import a game or paste a PGN, pick a style, download your art.

![Plotted](./screenshots/hero.png)

[Try it live](https://plottedart.com/)

---

## Examples

| Neon                                                        | Ink on Paper                                              |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| ![Neon style](./screenshots/square-neon-poster-example.png) | ![Ink style](./screenshots/square-ink-poster-example.png) |

| Blueprint                                                             | Watercolour                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ![Blueprint style](./screenshots/square-blueprint-poster-example.png) | ![Watercolour style](./screenshots/square-watercolour-poster-example.png) |

| Monochrome                                                              | Retro                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Monochrome style](./screenshots/square-monochrome-poster-example.png) | ![Retro style](./screenshots/square-retro-poster-example.png) |

---

## Drawing Animation Preview

<img src="./screenshots/drawing-animation.gif" width="500" />

## Themes

| Dark mode                             | Light mode                                    |
| ------------------------------------- | --------------------------------------------- |
| ![Dark theme](./screenshots/hero.png) | ![Light theme](./screenshots/light-theme.png) |

## Features

- **Game import** — load a game from a Chess.com or Lichess link, or enter a username and pick one from the list
- **8 visual styles** — Neon, Ink on Paper, Blueprint, Watercolour, Monochrome, Retro, Gold, and Custom with your own background, White and Black colours — each previewed on your own game
- **Light & dark themes** — switch between clean minimal light mode and immersive dark mode
- **Animated playback** — progressive line drawing with full timeline control:

  - Play / Pause
  - Scrub through moves like a video
  - 4 playback speeds: _Slow, Normal, Fast, Very Fast_

- **4 export formats** — Square (2048×2048), Portrait (A4 print), Landscape (wallpaper), Phone (wallpaper with room for the clock)
- **Either side of the board** — show the game from Black's side; games picked from a player's list use their side automatically
- **Move visualisation** — line weight and colour encode piece type and game phase
- **Special markers** — captures, castling, and checkmate highlighted distinctly
- **High-res PNG export** — download at full resolution, or at double size for print
- **Copy & share** — put the poster on the clipboard or send it to another app, where the browser supports it

- **Poster mode** includes:
  - Player names
  - Opening
  - Result
  - Full move notation
- **Custom text** — edit the title, player names and caption, hide the move list, or remove all text for a clean graphic

---

## How to use

1. **Add a game** — paste a Chess.com or Lichess link, find a game by username, or paste a PGN
2. **Choose a style and format** — experiment with visual themes and output shapes
3. **Play the game** — watch moves unfold as an animation
4. **Download** — click _Download PNG_ to save the full-resolution artwork, or copy / share the image

---

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Tech stack

|             |                         |
| ----------- | ----------------------- |
| Framework   | Next.js 15 (App Router) |
| Language    | TypeScript              |
| Styling     | Tailwind CSS            |
| Chess logic | chess.js                |
| Rendering   | HTML Canvas API         |

---

## License

MIT
