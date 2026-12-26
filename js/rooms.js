// The floor plan. World axes: +x east, +z south (the front of the house), y up. Metres.
// Openings are placed along a wall by c, the offset from the room's centre.
export const UNIT = 0.5; // one space unit
const win = (wall, c, w, sill, h, o = {}) => ({ wall, c, w, sill, h, type: 'window', ...o });
const door = (wall, c, w = .9, h = 2.05, o = {}) => ({ wall, c, w, sill: 0, h, type: 'door', ...o });
const fin = (wt, wc, ft, fc, l = 'none', lc = '#f2efe6') => ({ wall: { t: wt, c: wc }, floor: { t: ft, c: fc }, lower: { t: l, c: lc }, beams: false });
export const ROOMS = {
  living: { name: 'Living room', code: 'L', cx: -4.7, cz: 2.25, y: 0, W: 6, D: 5.5, H: 2.8, az: .78, open: [win('S', 0, 2.2, .6, 1.75), win('W', -1.75, .9, .6, 1.75), win('W', 1.75, .9, .6, 1.75), door('E', 1.35)], base: fin('paint', '#f2efe6', 'oakplank', '#c69c66'),
    blurb: 'Low windows, evening sun and a gable wall that is asking for a fireplace.',
    brief: [['Somewhere to sit', 'Seating for four', i => i.seats >= 4], ['A gathering point', 'Coffee table or side table', i => i.cat.Tables >= 1], ['Soft underfoot', 'A rug, or fitted carpet', i => i.rug], ['Dress the windows', 'Curtains or blinds at every window', i => i.windows], ['Layered light', 'Two lamps or lights', i => i.lights >= 2], ['Finishing touches', 'Five pictures, plants or ornaments', i => i.deco >= 5]] },
  study: { name: 'Study', code: 'S', cx: -4.7, cz: -2.95, y: 0, W: 6, D: 4.5, H: 2.8, az: 2.36, open: [win('N', -.7, 1.8, .8, 1.5), win('W', 0, 1.2, .8, 1.5), door('E', -.65)], base: fin('paint', '#ebdfc3', 'oakplank', '#7a5133'),
    blurb: 'A quiet room at the back of the house, made for books and long letters.',
    brief: [['A place to work', 'A desk and a chair', i => i.has('partnerdesk', 'writingdesk', 'farmtable') && i.cat.Seating >= 1], ['Walls of books', 'Two bookcases', i => i.books >= 2], ['A reading corner', 'An armchair or sofa', i => i.has('wingback', 'clubchair', 'bergere', 'chesterfield', 'sofa2', 'sofa3', 'rocker', 'slipper')], ['Good light', 'Two lamps or lights', i => i.lights >= 2], ['Dress the windows', 'Curtains or blinds at every window', i => i.windows], ['Finishing touches', 'Four pictures, plants or ornaments', i => i.deco >= 4]] },
  kitchen: { name: 'Kitchen', code: 'K', cx: 4.7, cz: -2.95, y: 0, W: 6, D: 4.5, H: 2.8, az: .75, open: [win('N', .7, 1.8, 1.05, 1.2), win('E', 0, 1.2, 1.05, 1.2), door('W', -.65)], base: fin('paint', '#f2efe6', 'flagstone', '#dcc8a0'),
    blurb: 'The heart of the cottage, with a garden view above the sink.',
    brief: [['Cook', 'A range cooker', i => i.has('rangecooker')], ['Wash up', 'A sink', i => i.has('belfast')], ['Keep it cool', 'A refrigerator', i => i.has('fridge')], ['Prepare', 'Three units or an island', i => i.units >= 3], ['Gather round', 'A table or island with two seats', i => i.table && i.cat.Seating >= 2], ['Finishing touches', 'Four accessories, pictures or plants', i => i.deco >= 4]] },
  family: { name: 'Family room', code: 'F', cx: 4.7, cz: 2.25, y: 0, W: 6, D: 5.5, H: 2.8, az: -.78, open: [win('S', 0, 2.2, .6, 1.75), win('E', -1.75, .9, .6, 1.75), win('E', 1.75, .9, .6, 1.75), door('W', 1.35)], base: fin('paint', '#c3cdb0', 'oakplank', '#c98d4b'),
    blurb: 'Board games, films and muddy dogs. It should forgive everything.',
    brief: [['Room for everyone', 'Seating for five', i => i.seats >= 5], ['A table for games', 'Any table', i => i.cat.Tables >= 1], ['Shelves', 'A bookcase or cabinet', i => i.books >= 1 || i.has('mediacab', 'sideboard')], ['Soft underfoot', 'A rug, or fitted carpet', i => i.rug], ['Dress the windows', 'Curtains or blinds at every window', i => i.windows], ['Finishing touches', 'Six pictures, plants or ornaments', i => i.deco >= 6]] },
  bedroom: { name: 'Master bedroom', code: 'B', cx: -4.7, cz: 2, y: 3.1, W: 6, D: 6, H: 2.6, az: .78, open: [win('S', 0, 1.9, .7, 1.45), win('W', -1.5, .9, .7, 1.45), win('W', 2, .9, .7, 1.45), door('E', 1.4)], base: fin('paint', '#dcb6a3', 'oakplank', '#dcc6a0'),
    blurb: 'Under the front gable, first to catch the morning.',
    brief: [['A proper bed', 'Any bed', i => i.has('bedking', 'fourposter', 'ironbed')], ['Bedside pair', 'Two bedside tables', i => i.count('nightstand', 'lamptable', 'sidetable') >= 2], ['Hang and fold', 'A wardrobe or chest of drawers', i => i.has('wardrobe', 'drawers')], ['Soft underfoot', 'A rug, or fitted carpet', i => i.rug], ['Dress the windows', 'Curtains or blinds at every window', i => i.windows], ['Finishing touches', 'Four pictures, plants or ornaments', i => i.deco >= 4]] },
  bathroom: { name: 'Master bathroom', code: 'T', cx: 4.7, cz: 2.75, y: 3.1, W: 6, D: 4.5, H: 2.6, az: -.78, open: [win('S', 0, 1.9, .7, 1.45), win('E', 1.25, .9, .7, 1.45), door('W', .65)], base: fin('paint', '#f2efe6', 'limestone', '#cfcabc'),
    blurb: 'Space enough for a bath in the middle of the floor. Why not?',
    brief: [['Basin', 'A basin or vanity', i => i.has('pedestal', 'vanity', 'vanity2')], ['Toilet', 'Either cistern will do', i => i.has('toilet', 'toilethigh')], ['Bath', 'Freestanding or built in', i => i.has('clawfoot', 'slipperbath', 'builtbath')], ['Shower', 'Walk-in or corner', i => i.has('shower', 'showercorner')], ['Mirror', 'Any mirror or mirrored cabinet', i => i.mirror], ['Finishing touches', 'Three towels, plants or ornaments', i => i.deco + i.count('towelrail', 'towelstack', 'bathcaddy', 'laundry') >= 3]] },
  sunroom: { name: 'Sunroom', code: 'G', cx: 0, cz: -7.55, y: 0, W: 6, D: 4, H: 2.6, az: .7, glazed: true, open: [win('N', -2, 1.7, .5, 1.95), win('N', 0, 1.7, .5, 1.95), win('N', 2, 1.7, .5, 1.95), win('W', -.95, 1.6, .5, 1.95), win('W', .95, 1.6, .5, 1.95), win('E', -.95, 1.6, .5, 1.95), win('E', .95, 1.6, .5, 1.95), door('S', 0, 1.5, 2.15)], base: fin('tongue', '#f2efe6', 'terracotta', '#b0614a'),
    blurb: 'Glass on three sides. Half garden, half room.',
    brief: [['A sunny seat', 'Seating for three', i => i.seats >= 3], ['Set down your tea', 'Any table', i => i.cat.Tables >= 1], ['Bring the garden in', 'Four plants', i => i.plants >= 4], ['Soft underfoot', 'A rug, or matting', i => i.rug], ['Evening light', 'A lamp or pendant', i => i.lights >= 1], ['Finishing touches', 'Three ornaments or pictures', i => i.deco - i.plants >= 3]] },
};
export const ORDER = ['living', 'family', 'study', 'kitchen', 'sunroom', 'bedroom', 'bathroom'];
for (const id in ROOMS) { ROOMS[id].id = id; ROOMS[id].windows = ROOMS[id].open.map((o, i) => ({ ...o, i })).filter(o => o.type === 'window'); }
export const WALLROT = { N: 0, W: 90, S: 180, E: 270 };
// position on a wall, d metres in from its face
export function onWall(R, wall, c, d = 0) { return wall === 'N' ? [c, -R.D / 2 + d] : wall === 'S' ? [c, R.D / 2 - d] : wall === 'W' ? [-R.W / 2 + d, c] : [R.W / 2 - d, c]; }
export const wallLen = (R, w) => (w === 'N' || w === 'S' ? R.W : R.D);
export const wallC = (w, x, z) => (w === 'N' || w === 'S' ? x : z);
export const units = m => Math.round(m / UNIT * 10) / 10;
