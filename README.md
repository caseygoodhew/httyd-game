# Skyrift II · The Ember Isles

Open **Skyrift II.html** in a Chromium browser with WebGL enabled. The game, artwork and Three.js are bundled into that file. It runs offline. The first Skyrift stays in `tmp/Skyrift`.

## Your first egg

1. Choose **Take flight** or pick a slot under **Rider profiles**. You start on a Deadly Nadder near the hatchery.
2. Follow the stone arch to Foxglove. Use **Land** over the island or select Foxglove on the map for a guided landing.
3. Turn towards the golden glint. Walk up to the egg and choose **Collect egg**.
4. Select **Hatchery** on the map. Walk to the labelled nest and place your egg. Come back after five minutes to hatch it.
5. Feed the hatchling fish or pigs. It grows up in 30 minutes even while the game is closed. Fish take four minutes off the wait and pigs take ten.

Summon adult dragons from **Dragons**. On land they walk with you. In flight they come alongside for a jump. Adult Minis fly beside you. Use **Pack** to feed your current dragon or choose a baby at the hatchery.

## Controls

| Action | Keyboard | Standard gamepad | Touch |
| --- | --- | --- | --- |
| Turn | A / D | Left stick | Left circle |
| Dive / climb | W / S | Up / down | Up / down |
| Flap or mount | Space | A | Flap or Ride |
| Boost / hover | Shift / Ctrl | RT / LT | Boost / Hover |
| Roll | R | LB | Roll |
| Use breath | Hold F | RB | Hold Fire |
| Land or interact | E | X | Gold prompt |
| Walk | WASD | Left stick | Left circle |
| Map | M | Y | Map icon |
| Dragons / pack | J / I | D-pad up / right | Menu tabs |
| Look around | Drag | Right stick | Drag the sky |
| Pause or return | Esc | Menu or B | Menu or close |

Change inverted flight, camera rolls, sound, time of day, touch controls and detail in **Settings**. High detail adds live water reflections, extra rock relief, foliage shadows and meadow flowers. Turn it off if the game runs slowly. On the map, scroll down for challenges and island requests.

## Saves

Each of the four profiles stores its own dragons, egg locations, nursery, inventory, discoveries, challenge records and settings. Resuming starts a fresh flight near the hatchery. Keep using the same browser profile and file location. Moving the HTML file, using private browsing or clearing site data can make local saves unavailable. Saves do not sync between devices. A warning appears if saving fails.

## Development

Run `node build.cjs` after editing `src/`. No package installation is needed to build. Three.js and its MIT licence are in `vendor/`.

Run `node tests/progress.cjs` for progression checks. With Playwright available to Node and Chrome installed, run `node tests/browser.cjs` for a headless smoke test and `node tests/journey.cjs` for the instrumented journey. Run `node tests/visuals.cjs` to check marker movement, wing trails and house textures. These use isolated sessions and write screenshots in `tmp/`. The journey simulates a controller, multi-touch and time passing. It exercises individual challenge checkpoints, not human playability or real hardware.
