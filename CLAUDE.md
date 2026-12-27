# Starship Simulator

A 3D simulator of SpaceX's Starship. Plain JavaScript modules, Three.js and WebGL2, no build step for the page.

## Always
- **Every push to `main` goes live** once its checks pass, on GitHub Pages, the only host for this project.
- Run `node test.mjs` before every commit.
- Never commit personal details: names, email addresses, paths on the owner's PC.
- Many lines are very long: make small, exact replacements, never reformat a file.

## Read what the task needs, before you start on it
| Task | Read |
|---|---|
| Find your way in the code, add a file | `docs/architecture.md` |
| Change anything in `app/`, `world.js`, drawing, cameras or settings | `docs/traps.md` |
| Models, physics, effects, sound | `docs/accuracy.md` |
| Use somebody else's model, picture or data | `docs/credits.md` |
| Buttons, panels, keys, on-screen text | `docs/interface.md` |
| Test in a browser | `docs/testing.md` |
| Run, publish | `docs/running.md` |

When a change makes one of these wrong, correct it in the same commit. New knowledge goes in the matching document, not in this file.
