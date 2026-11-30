# Leo's game prototypes

Small game prototypes.

## Hold the Mine

An isometric tower defense / management game made in Unity 6. You are the soldier in charge of a gold mine under siege: fight in real time, place barricades, soldiers and towers, upgrade them, keep the miners fed and morale high, and survive 10 raider waves coming from the desert, the forest and the road.

### ▶ Play in your browser

**https://leogrzn.github.io/Leo-s-game-prototypes/HoldTheMine/**

Use a desktop browser with keyboard and mouse. Click inside the game once so it gets keyboard focus.

The original Unity WebGL build is still online at **https://leogrzn.github.io/Leo-s-game-prototypes/HoldTheMine-unity/**.

### Controls

| Input | Action |
|---|---|
| WASD (ZQSD on AZERTY) | Move |
| Left click | Shoot |
| R | Reload |
| Shift + click | Select a unit / give an order |
| T | Send the selected soldier |
| E | Build (press again for the next building) |
| 1 / 2 / 3 | Pick a building |
| F | Order food |
| G | Hire a miner |
| V | Upgrade |
| X | Release a soldier |
| H | Select the mine |
| Tab | Next soldier |
| Esc | Pause |

### Open the project in Unity 6

1. Install **Unity 6000.6.9f1** (Unity 6.6) with Unity Hub. Add the **Web Build Support** module if you want to make web builds.
2. Clone this repository, then in Unity Hub choose **Add → Add project from disk** and select the `HoldTheMine/` folder.
3. Open the project. The first import takes a few minutes because `Library/` is not in git.
4. Open `Assets/Scenes/HoldTheMine.unity` and press **Play**.

Useful things in the project:

- `Assets/Config/GameConfig.asset` holds every balance value: prices, health, damage, wave sizes, truck timings, morale effects and upgrade levels.
- **Hold the Mine → Build Game** regenerates the materials, prefabs, scene, NavMesh and UI from `Assets/Scripts/Editor/HoldTheMineBuilder*.cs`. It keeps your config and overwrites the scene.
- **Hold the Mine → Build WebGL** makes a browser build in `HoldTheMine/Builds/WebGL` with compression disabled, which GitHub Pages needs. The published Unity build is in `docs/HoldTheMine-unity/`.

To make the web build from the command line with the [Unity CLI](https://unity.com/):

```bash
unity build HoldTheMine --target WebGL \
  --execute-method HoldTheMine.EditorTools.WebGLBuild.Build \
  --output docs/HoldTheMine-unity --allow-dirty-build
```

## One-Way Ticket

A third-person survival and escape game. Play as Kwame (Ghana) or Brian (Kenya), two men who answered fake job offers and ended up held in a military camp near the front. Survive the cold and hunger, hide contraband from the guards, dodge drones and shelling, and find a way through the fence and the minefield to the forest. The characters are fictional composites; the recruitment pattern is drawn from news reports.

### ▶ Play in your browser

**https://leogrzn.github.io/Leo-s-game-prototypes/OneWayTicket/**

Use a desktop browser with keyboard and mouse. Click inside the game so the mouse can look around (or drag with the left button). The game works with QWERTY and AZERTY keyboards; press H in game for the full help screen.

### Controls

| Input | Action |
|---|---|
| WASD (ZQSD on AZERTY) / arrows | Move |
| Mouse | Look around |
| Shift | Run |
| C | Crouch |
| E | Take an object, talk, hide or take contraband, feed the stove, sleep in your bed at night |
| Hold E | Cut the east fence (needs wire cutters) |
| R | Eat bread |
| Right click + left click (or F) | Aim and shoot drones (needs the rifle and bullets) |
| H | Help |
| P / Esc | Pause |

## Repository layout

| Path | What it is |
|---|---|
| `HoldTheMine/` | Unity 6 project for Hold the Mine |
| `docs/` | GitHub Pages site (served from `main` / `docs`), home page `docs/index.html` |
| `docs/HoldTheMine/` | Hold the Mine, browser version (Three.js) |
| `docs/HoldTheMine-unity/` | Original Unity WebGL build of Hold the Mine |
| `docs/OneWayTicket/` | One-Way Ticket, a single-page web game (Three.js) |
