# Drive-Thru Dynasty

A browser game for learning the rules and strategy of a restaurant-chain board game.
2–4 players on one device, each human or AI (Easy / Medium / Hard).

Live: https://drive-thru-dynasty.vercel.app

## Files
- `index.html` – page and styles
- `game.js` – everything else: rules engine, AI, screens, org chart, undo-a-hire, Strategy Coach and map zoom

Static site, no build step. Games save in the browser's local storage.

Changes pushed to `main` deploy automatically to Vercel.

## Online play
`online.js` + `api/room.js`. A host creates a room (4-character code); friends join on their own devices.
Game state is kept in Upstash Redis (connected to the Vercel project) and every device polls for changes.
The host's device plays the computer players; restructuring is handed in secretly and revealed together.
