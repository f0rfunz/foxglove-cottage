# Foxglove Cottage

An interior design game that runs in the browser. You are handed an empty Cotswold stone cottage and seven rooms to decorate, in any order: living room, family room, study, kitchen, sunroom, master bedroom and master bathroom.

## Playing

1. Choose a room from the house map.
2. Pick pieces from the shop in the **grid plan**. One square is one space unit (50 cm), and every piece shows its size in units and its price.
3. Drag pieces to arrange them. The arrows above a selected piece turn it 45°. Basins, showers, bookcases and other wall pieces snap to the nearest wall.
4. Choose a colour and texture for each part of a piece from the details panel. Paint, wallpaper, panelling, floors and fitted carpets are under **Walls & floors**.
5. Switch to the **3D room** for the finishing touches. You can still move, turn and restyle everything there, step inside, or change to lamplight.
6. **Fly through the house** at any time, from the garden gate to every room.

Rooms start empty. **Random generate** fills one with a matching set to start from, and undo brings back what you had.

Shortcuts: `R` turns, arrow keys nudge, `Delete` removes, `Ctrl/Cmd+D` duplicates, `Ctrl/Cmd+Z` undoes, `Esc` deselects. Progress is saved in your browser.

## Running it

There is no build step. Serve the folder with any static server:

    python3 -m http.server 8000

then open <http://localhost:8000>.

## Publishing on GitHub Pages

In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

## How it is put together

| File | What it does |
| --- | --- |
| `js/rooms.js` | Floor plan, windows, doors and the brief for each room |
| `js/catalog-furniture.js`, `js/catalog-decor.js` | Every piece: size, price, colourable parts and its model |
| `js/textures.js`, `js/materials.js` | Fabrics, woods, papers, floors and palettes, all drawn in code |
| `js/placement.js` | Snapping, stacking, turning and overlap checks |
| `js/presets.js` | Layouts and colour schemes behind Random generate |
| `js/house.js`, `js/world.js`, `js/fly.js` | The cottage and garden, the 3D view, the fly-through |
| `js/plan.js`, `js/main.js`, `js/store.js` | Grid plan, interface and input, saving and undo |

## Credits

[three.js](https://threejs.org) (MIT, licence in `vendor/three`). Typefaces Libre Caslon and Cabin (SIL Open Font License).
