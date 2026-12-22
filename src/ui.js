import { SNOW_FONTS, getSnowFont, ensureSnowFontLoaded } from './snowWriter.js';

// ============================================================================
// Snowfield Retro OS Floating Pixel-Art Toolbar & Dialogs (Phase 3 Complete)
// ============================================================================

export const DRAWING_TOOLS = [
  { id: 'finger', key: '1', label: '手指' },
  { id: 'mitten', key: '2', label: '手套手指' },
  { id: 'twig', key: '3', label: '树枝' },
  { id: 'catPaw', key: '4', label: '猫爪' },
  { id: 'dogPaw', key: '5', label: '狗爪' },
  { id: 'snowPigeon', key: '6', label: '雪鸽子' },
  { id: 'snowDino', key: '7', label: '雪恐龙' },
  { id: 'pigeonStamp', key: '8', label: '鸽子印章' },
  { id: 'eraser', key: '9', label: '橡皮擦' },
  { id: 'driedFish', key: '0', label: '小鱼干' },
  { id: 'snowWrite', key: '', label: '雪地写字' },
];

export const UTILITY_TOOLS = [
  { id: 'photo', label: '拍照' },
  { id: 'record', label: '开始录像' },
  { id: 'sound', label: '关闭声音' },
  { id: 'daynight', label: '切换为夜晚' },
  { id: 'newsnow', label: '新雪重置' },
];

// Original 16x16 code-authored pixel-art sprites with crisp black outlines (#)
const ICON_PALETTE = {
  '#': '#181D26', // Crisp retro black outline
  w: '#F9FBFE',   // Bright frost white / specular highlight
  s: '#F3D7C2',   // Warm hand peach
  d: '#D9B196',   // Hand shade
  c: '#7D96B5',   // Cool slate blue cuff / accent
  b: '#4E7AC2',   // Vivid retro cobalt blue (mitten cuff / eraser / undo)
  r: '#D94B4B',   // Cozy mitten crimson red
  h: '#F07575',   // Mitten highlight red
  k: '#B03434',   // Mitten shadow red
  m: '#8A5E3B',   // Twig / dog fur medium brown
  n: '#5F3E25',   // Dark wood / dog pad brown
  t: '#C4956A',   // Warm tan highlight
  p: '#F49BB0',   // Cat paw sakura pink pad
  q: '#E37A93',   // Cat paw deeper pink shade
  f: '#F7F1EB',   // Fluffy cat paw cream fur
  g: '#7B95B2',   // Pigeon / dino slate blue-gray
  l: '#B8C9DC',   // Pale sky blue-gray highlight
  v: '#536A85',   // Deeper slate shadow
  o: '#E49047',   // Warm pigeon orange beak & feet
  e: '#E88C9A',   // Retro eraser pink
  j: '#626D7F',   // Camera body slate
  a: '#3C4452',   // Camera dark trim / lens ring
  x: '#E0483E',   // Record red / muted X red
  y: '#F4C54C',   // Warm sun gold
  z: '#E89538',   // Sun ray amber
  u: '#F5E7A8',   // Soft crescent moon yellow
  i: '#7FB2E6',   // Frost snowflake / dried fish sky blue
  M: '#BFE5D3',   // Dried fish mint-green face & little hands
  F: '#F39C7B',   // Dried fish coral belly stripes
  G: '#75C93B',   // Dried fish tiny lime slice green
};

const PIXEL_ICONS = {
  // 1. Finger (pointing hand + blue-gray cuff)
  finger: [
    '......##........',
    '.....#ss#.......',
    '.....#ss#.......',
    '.....#ss###.....',
    '.....#ss#s#.#...',
    '...###ss#s##s#..',
    '..#ss#ssss#s#s#.',
    '..#ss#ssssssss#.',
    '...#sssssssssd#.',
    '....#sssssssd#..',
    '....#sssssssd#..',
    '.....#wwwwww#...',
    '.....#cccccc#...',
    '.....#cccccc#...',
    '......######....',
    '................',
  ],

  // 2. Mitten finger (red winter mitten + blue knit cuff)
  mitten: [
    '.....#####......',
    '....#hrrrr#.....',
    '...#hrrrrrk#....',
    '...#hrrrrrk#....',
    '..##rrrrrrk#....',
    '.#hr#rrrrrk#....',
    '.#rr#rrrrrk#....',
    '..#rrrrrrrr#....',
    '...#rrrrrrk#....',
    '....#rrrrk#.....',
    '....#wwwww#.....',
    '....#bbbbb#.....',
    '....#bbbbb#.....',
    '....#bbbbb#.....',
    '.....#####......',
    '................',
  ],

  // 3. Twig (brown slender forked branch)
  twig: [
    '................',
    '...........##...',
    '..........#tm#..',
    '.........#mn#...',
    '........#mn#.##.',
    '.......#mn##tm#.',
    '......#mn#mn#...',
    '.....#tmnmn#....',
    '....#tmnn#......',
    '...#tmn#........',
    '..#tmn#.........',
    '.#mn#...........',
    '.#n#............',
    '..#.............',
    '................',
    '................',
  ],

  // 4. Cat Paw (cute pink toe beans + plump heart main pad)
  catPaw: [
    '................',
    '.....##..##.....',
    '....#wp##wp#....',
    '.##.#pq##pq#.##.',
    '#wp#.##..##.#wp#',
    '#pq#........#pq#',
    '.##...####...##.',
    '.....#wppp#.....',
    '....#wppppq#....',
    '...#pppppppq#...',
    '...#pppppppq#...',
    '...#ppq##qpp#...',
    '....##....##....',
    '................',
    '................',
    '................',
  ],

  // 5. Dog Paw (larger sturdy brown paw + bold pads)
  dogPaw: [
    '.....##..##.....',
    '....#tm##tm#....',
    '.##.#mn##mn#.##.',
    '#tm##mn##mn##tm#',
    '#mn#.##..##.#mn#',
    '#mn#..####..#mn#',
    '.##..#tmmm#..##.',
    '....#tmmmmn#....',
    '...#tmmmmmmn#...',
    '..#tmmmmmmmmn#..',
    '..#mmmnnnmmmn#..',
    '..#mmmn##nmmm#..',
    '...###....###...',
    '................',
    '................',
    '................',
  ],

  // 6. Snow Pigeon (cute blue-gray winter pigeon)
  snowPigeon: [
    '................',
    '....####........',
    '...#lggg#.......',
    '.###g#gg#.......',
    '#oo#gggg#.......',
    '.###lggg###.....',
    '....#lggggg##...',
    '...#lggwwwggg#..',
    '...#lggvvgggg##.',
    '...#ggggvvvvgg#.',
    '....#ggggggvv#..',
    '.....#gggggg#...',
    '......#o##o#....',
    '.....#oo##oo#...',
    '......##..##....',
    '................',
  ],

  // 7. Snow Dino (cute blue-gray standing dinosaur)
  snowDino: [
    '................',
    '...####.........',
    '..#lggg#........',
    '..#g#ggl#.......',
    '..#####g#.......',
    '.....#ggl#......',
    '.....#ggg##.....',
    '....#lgggggl#...',
    '....#gggggggl#..',
    '....#gllllgggg#.',
    '....#ggggggggv#.',
    '....#gg###gg#v#.',
    '....#gg#.#gg##..',
    '....#gg#.#gg#...',
    '....####.####...',
    '................',
  ],

  // 8. Pigeon Stamp (retro wooden handle + slate-blue stamp block)
  pigeonStamp: [
    '................',
    '......####......',
    '.....#tmmm#.....',
    '.....#tmmn#.....',
    '......#mn#......',
    '......#mn#......',
    '.....#tmmn#.....',
    '..############..',
    '.#lggggggggggv#.',
    '.#ggwwgggwwggv#.',
    '.#gggggggggggv#.',
    '.##############.',
    '..#vvvvvvvvvv#..',
    '..############..',
    '................',
    '................',
  ],

  // 9. Eraser (retro pink & blue two-tone block eraser)
  eraser: [
    '................',
    '................',
    '.......#####....',
    '......#eeeew#...',
    '.....#eeeew#b#..',
    '....#eeeew#bb#..',
    '...#eeeew#bbb#..',
    '..#eeeew#bbbb#..',
    '.#eeeew#bbbb#...',
    '.#eeew#bbbb#....',
    '..#ew#bbbb#.....',
    '...##bbbb#......',
    '....#####.......',
    '................',
    '................',
    '................',
  ],

  // 10. Dried Fish Treat (sky-blue & white saury + mint face/hands + coral stripes + lime)
  driedFish: [
    '...........##...',
    '..........#wi#..',
    '.........#wwii#.',
    '........#wMMii#.',
    '.......#wM#M#i#.',
    '......#wwMMMii#.',
    '.....#wwFFwii#..',
    '....#wwwFFii#...',
    '...#wwGFFii#....',
    '...#wwwFii#.....',
    '..###wiii#......',
    '.#ii#iii#.......',
    '.#ii#iii#.......',
    '..###.#ii#......',
    '......#ii#......',
    '.......##.......',
  ],

  // 11. Snow Write Pen (retro cobalt fountain pen with golden nib & snow-writing trail)
  snowWrite: [
    '................',
    '...........###..',
    '..........#iib#.',
    '.........#ibbb#.',
    '........#ibbv#..',
    '.......#iyzv#...',
    '......#ibbb#....',
    '.....#ibbb#.....',
    '....#ibbv#......',
    '...#yyzv#.......',
    '..#wyz##........',
    '..#yz#..........',
    '.#z##...........',
    '.##...##..##....',
    '................',
    '................',
  ],

  // === Utility Group (5 tools) ===

  // 10. Photo Snapshot (retro compact camera)
  photo: [
    '................',
    '................',
    '.....######.....',
    '....#wjjjjj#....',
    '.##############.',
    '#wwjjjjjjjjjwwj#',
    '#jjjj######jjjj#',
    '#jjj#aallaa#jjj#',
    '#jjj#alwwla#jjj#',
    '#jjj#albbba#jjj#',
    '#jjj#aabbaa#jjj#',
    '#jjjj######jjjj#',
    '#aaaaaaaaaaaaaa#',
    '.##############.',
    '................',
    '................',
  ],

  // 11a. Record idle (crisp red circle)
  record: [
    '................',
    '................',
    '.....######.....',
    '...##hxxxxk##...',
    '..#hhxxxxxxxk#..',
    '..#hwwxxxxxxk#..',
    '.#hwwxxxxxxxxk#.',
    '.#hxxxxxxxxxxk#.',
    '.#xxxxxxxxxxxk#.',
    '.#xxxxxxxxxxxk#.',
    '..#xxxxxxxxkk#..',
    '..#kxxxxxxkkk#..',
    '...##kkkkkk##...',
    '.....######.....',
    '................',
    '................',
  ],

  // 11b. Record active (crisp red stop square)
  recordStop: [
    '................',
    '................',
    '................',
    '...##########...',
    '...#hxxxxxxk#...',
    '...#hxxxxxxk#...',
    '...#xxxxxxxx#...',
    '...#xxxxxxxx#...',
    '...#xxxxxxxx#...',
    '...#xxxxxxxx#...',
    '...#xxxxxxxk#...',
    '...#xkkkkkkk#...',
    '...##########...',
    '................',
    '................',
    '................',
  ],

  // 12a. Sound ON (retro speaker + sound waves)
  soundOn: [
    '................',
    '................',
    '......##........',
    '.....#w#...##...',
    '....#wl#.#..##..',
    '.####ll#..#..#..',
    '#wlllgl#..#..#..',
    '#llllgl#..#..#..',
    '#llllgl#..#..#..',
    '#gggvgv#..#..#..',
    '.####gv#..#..#..',
    '....#gv#.#..##..',
    '.....#v#...##...',
    '......##........',
    '................',
    '................',
  ],

  // 12b. Sound OFF (speaker + crisp red X)
  soundOff: [
    '................',
    '................',
    '......##........',
    '.....#w#........',
    '....#wl#.#...#..',
    '.####ll##x#.#x#.',
    '#wlllgl#.#x#x#..',
    '#llllgl#..#x#...',
    '#llllgl#..#x#...',
    '#gggvgv#.#x#x#..',
    '.####gv##x#.#x#.',
    '....#gv#.#...#..',
    '.....#v#........',
    '......##........',
    '................',
    '................',
  ],

  // 13a. Daytime (golden pixel sun)
  sun: [
    '.......##.......',
    '..##...##...##..',
    '..#z#......#z#..',
    '...##.####.##...',
    '.....#wyyy#.....',
    '....#wyyyyz#....',
    '...#yyyyyyyz#...',
    '##.#yyyyyyyz#.##',
    '##.#yyyyyyyz#.##',
    '...#yyzzzzzz#...',
    '....#zzzzzz#....',
    '.....#zzzz#.....',
    '...##.####.##...',
    '..#z#......#z#..',
    '..##...##...##..',
    '.......##.......',
  ],

  // 13b. Nighttime (crescent moon + pixel star)
  moon: [
    '................',
    '.....#####......',
    '...##wuuuu#.....',
    '..#wuuu###..#...',
    '.#wuuu#....#w#..',
    '.#uuuu#.....#...',
    '.#uuuu#.........',
    '.#uuuu#.........',
    '.#uuuu#.........',
    '.#uuuu#....##...',
    '.#uuuu#...#uu#..',
    '..#uuuu###uuu#..',
    '...#uuuuuuuu#...',
    '....##uuuu##....',
    '......####......',
    '................',
  ],

  // 14. New Snow Reset (crisp icy snowflake)
  newSnow: [
    '.......##.......',
    '......#ii#......',
    '..##..#wi#..##..',
    '.#ii#.#ii#.#ii#.',
    '..#ii##ii##ii#..',
    '...#ii#ww#ii#...',
    '.###i#wwww#i###.',
    '#iiiiwwwwwwiiii#',
    '#iiiiwwwwwwiiii#',
    '.###i#wwww#i###.',
    '...#ii#ww#ii#...',
    '..#ii##ii##ii#..',
    '.#ii#.#ii#.#ii#.',
    '..##..#ii#..##..',
    '......#ii#......',
    '.......##.......',
  ],

  // 15. Undo curved arrow (for top-center Undo button)
  undo: [
    '................',
    '................',
    '.....##.........',
    '....#b#.........',
    '...#bb#####.....',
    '..#bbbbbbbb##...',
    '.#bbbbbbbbbbb#..',
    '..#bb#####bbbb#.',
    '...#b#....#bbb#.',
    '....##.....#bb#.',
    '...........#bb#.',
    '..........#bbb#.',
    '.........#bbb#..',
    '.........####...',
    '................',
    '................',
  ],
};

function createPixelSvg(grid, size = 28, className = 'tool-pixel-icon') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(className);

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const fill = ICON_PALETTE[ch];
      if (!fill) continue;
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', String(x));
      rect.setAttribute('y', String(y));
      rect.setAttribute('width', '1');
      rect.setAttribute('height', '1');
      rect.setAttribute('fill', fill);
      svg.appendChild(rect);
    }
  }
  return svg;
}

function createBlueScrollTriangleSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 10 12');
  svg.setAttribute('width', '10');
  svg.setAttribute('height', '12');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');

  // Crisp pixel-art right-pointing blue triangle with dark outline
  const pixels = [
    [1, 1, '#181D26'], [2, 1, '#181D26'],
    [1, 2, '#181D26'], [2, 2, '#4A83D6'], [3, 2, '#181D26'],
    [1, 3, '#181D26'], [2, 3, '#72A6F0'], [3, 3, '#4A83D6'], [4, 3, '#181D26'],
    [1, 4, '#181D26'], [2, 4, '#72A6F0'], [3, 4, '#4A83D6'], [4, 4, '#4A83D6'], [5, 4, '#181D26'],
    [1, 5, '#181D26'], [2, 5, '#72A6F0'], [3, 5, '#4A83D6'], [4, 5, '#4A83D6'], [5, 5, '#4A83D6'], [6, 5, '#181D26'],
    [1, 6, '#181D26'], [2, 6, '#4A83D6'], [3, 6, '#4A83D6'], [4, 6, '#4A83D6'], [5, 6, '#3669B8'], [6, 6, '#181D26'],
    [1, 7, '#181D26'], [2, 7, '#4A83D6'], [3, 7, '#4A83D6'], [4, 7, '#3669B8'], [5, 7, '#181D26'],
    [1, 8, '#181D26'], [2, 8, '#4A83D6'], [3, 8, '#3669B8'], [4, 8, '#181D26'],
    [1, 9, '#181D26'], [2, 9, '#3669B8'], [3, 9, '#181D26'],
    [1, 10, '#181D26'], [2, 10, '#181D26'],
  ];

  for (const [x, y, fill] of pixels) {
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', String(x));
    r.setAttribute('y', String(y));
    r.setAttribute('width', '1');
    r.setAttribute('height', '1');
    r.setAttribute('fill', fill);
    svg.appendChild(r);
  }
  return svg;
}

function formatTimestampFilename(prefix, ext) {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${prefix}-${stamp}.${ext}`;
}

function triggerBlobDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function createZoomGlyphSvg(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 9 9');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');

  const fill = '#181D26';
  const hBar = document.createElementNS(ns, 'rect');
  hBar.setAttribute('x', '1');
  hBar.setAttribute('y', '4');
  hBar.setAttribute('width', '7');
  hBar.setAttribute('height', '1');
  hBar.setAttribute('fill', fill);
  svg.appendChild(hBar);

  if (kind === 'plus') {
    const vBar = document.createElementNS(ns, 'rect');
    vBar.setAttribute('x', '4');
    vBar.setAttribute('y', '1');
    vBar.setAttribute('width', '1');
    vBar.setAttribute('height', '7');
    vBar.setAttribute('fill', fill);
    svg.appendChild(vBar);
  }
  return svg;
}

function stopPropagationAll(el) {
  const stop = (e) => e.stopPropagation();
  el.addEventListener('pointerdown', stop);
  el.addEventListener('pointermove', stop);
  el.addEventListener('pointerup', stop);
  el.addEventListener('touchstart', stop, { passive: true });
  el.addEventListener('touchmove', stop, { passive: true });
}

export class SnowUI {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.activeTool = 'finger';
    this.activeDialog = null;
    this.visible = true;

    this.mountParent = null;
    this.rootEl = null;
    this.scrollEl = null;
    this.scrollHintBtn = null;
    this.undoBtn = null;
    this.zoomControlEl = null;
    this.zoomTrackEl = null;
    this.zoomFillEl = null;
    this.zoomThumbEl = null;
    this.zoomInBtn = null;
    this.zoomOutBtn = null;
    this.dialogBackdropEl = null;
    this._activeObjectUrl = null;

    this.toolButtons = new Map();
    this.utilityButtons = new Map();

    this.isRecording = false;
    this.soundEnabled = true;
    this.isNight = false;

    this.zoomMin = typeof callbacks.zoomMin === 'number' ? callbacks.zoomMin : 0.48;
    this.zoomMax = typeof callbacks.zoomMax === 'number' ? callbacks.zoomMax : 1.60;
    this.zoomDefault = typeof callbacks.zoomDefault === 'number' ? callbacks.zoomDefault : 1.0;
    this.zoomValue = this.zoomDefault;
    this._zoomDragPointerId = null;

    this.layoutMode = 'desktop';
    this.isLandscape = false;
    this._orientationTimers = [];
  }

  init(mountParent = document.getElementById('app')) {
    if (!mountParent || this.rootEl) return;
    this.mountParent = mountParent;

    const dock = document.createElement('nav');
    dock.id = 'snowfield-toolbar';
    dock.className = 'snowfield-toolbar';
    dock.setAttribute('aria-label', '雪原绘画工具栏');

    const scroller = document.createElement('div');
    scroller.className = 'toolbar-scroll-track';

    // === Left Group: 9 Drawing Tools ===
    const drawGroup = document.createElement('div');
    drawGroup.className = 'toolbar-group toolbar-group-draw';
    drawGroup.setAttribute('role', 'group');
    drawGroup.setAttribute('aria-label', '绘画工具');

    for (const tool of DRAWING_TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `tool-btn-${tool.id}`;
      btn.className = 'tool-btn';
      btn.dataset.toolId = tool.id;
      // Accessibility label without title attribute (strictly no hover tooltip text)
      btn.setAttribute('aria-label', tool.label);
      btn.setAttribute('aria-pressed', tool.id === this.activeTool ? 'true' : 'false');

      if (tool.id === this.activeTool) {
        btn.classList.add('is-active');
      }

      btn.appendChild(createPixelSvg(PIXEL_ICONS[tool.id]));

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setActiveTool(tool.id);
        if (tool.id === 'snowWrite' && typeof this.callbacks.onSnowWriteOpen === 'function') {
          this.callbacks.onSnowWriteOpen();
        }
      });

      this.toolButtons.set(tool.id, btn);
      drawGroup.appendChild(btn);
    }

    // === Right Group: 5 Utility Tools ===
    const utilityGroup = document.createElement('div');
    utilityGroup.className = 'toolbar-group toolbar-group-utility';
    utilityGroup.setAttribute('role', 'group');
    utilityGroup.setAttribute('aria-label', '功能工具');

    const initialIcons = {
      photo: PIXEL_ICONS.photo,
      record: PIXEL_ICONS.record,
      sound: PIXEL_ICONS.soundOn,
      daynight: PIXEL_ICONS.sun,
      newsnow: PIXEL_ICONS.newSnow,
    };

    for (const util of UTILITY_TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `tool-btn-${util.id}`;
      btn.className = 'tool-btn tool-btn-utility';
      btn.dataset.utilityId = util.id;
      btn.setAttribute('aria-label', util.label);
      if (util.id === 'record' || util.id === 'sound' || util.id === 'daynight') {
        btn.setAttribute('aria-pressed', util.id === 'sound' ? 'true' : 'false');
      }

      btn.appendChild(createPixelSvg(initialIcons[util.id]));

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._handleUtilityClick(util.id);
      });

      this.utilityButtons.set(util.id, btn);
      utilityGroup.appendChild(btn);
    }

    scroller.appendChild(drawGroup);
    scroller.appendChild(utilityGroup);

    // Narrow-screen right-edge blue triangle scroll hint
    const scrollHint = document.createElement('button');
    scrollHint.type = 'button';
    scrollHint.id = 'toolbar-scroll-hint';
    scrollHint.className = 'toolbar-scroll-hint';
    scrollHint.setAttribute('aria-label', '向右查看更多工具');
    scrollHint.appendChild(createBlueScrollTriangleSvg());
    scrollHint.addEventListener('click', (e) => {
      e.stopPropagation();
      scroller.scrollBy({ left: 132, behavior: 'smooth' });
    });

    dock.appendChild(scroller);
    dock.appendChild(scrollHint);
    stopPropagationAll(dock);

    // === Top-Center Pixel Undo Button (shown only after New Snow reset) ===
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.id = 'snowfield-undo-btn';
    undoBtn.className = 'snowfield-undo-btn';
    undoBtn.setAttribute('aria-label', '撤销清空');
    undoBtn.appendChild(createPixelSvg(PIXEL_ICONS.undo, 16, 'undo-pixel-icon'));
    const undoText = document.createElement('span');
    undoText.textContent = 'UNDO';
    undoBtn.appendChild(undoText);
    undoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.callbacks.onUndo === 'function') {
        this.callbacks.onUndo();
      }
    });
    stopPropagationAll(undoBtn);

    // === Right-Side Retro Pixel Zoom Slider (Map Zoom + Proportional Brush Scaling) ===
    const zoomControl = document.createElement('div');
    zoomControl.id = 'snowfield-zoom-control';
    zoomControl.className = 'snowfield-zoom-control';
    zoomControl.setAttribute('role', 'group');
    zoomControl.setAttribute('aria-label', '地图与笔触缩放');

    const zoomInBtn = document.createElement('button');
    zoomInBtn.type = 'button';
    zoomInBtn.id = 'snowfield-zoom-in';
    zoomInBtn.className = 'zoom-step-btn';
    zoomInBtn.setAttribute('aria-label', '放大地图');
    zoomInBtn.appendChild(createZoomGlyphSvg('plus'));
    zoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._stepZoom(1);
    });

    const zoomTrackWrap = document.createElement('div');
    zoomTrackWrap.className = 'zoom-track-wrap';

    const zoomTrack = document.createElement('div');
    zoomTrack.id = 'snowfield-zoom-track';
    zoomTrack.className = 'zoom-track';
    zoomTrack.setAttribute('role', 'slider');
    zoomTrack.setAttribute('tabindex', '0');
    zoomTrack.setAttribute('aria-label', '地图缩放滑杆');
    zoomTrack.setAttribute('aria-orientation', 'vertical');
    zoomTrack.setAttribute('aria-valuemin', String(Math.round(this.zoomMin * 100)));
    zoomTrack.setAttribute('aria-valuemax', String(Math.round(this.zoomMax * 100)));
    zoomTrack.setAttribute('aria-valuenow', String(Math.round(this.zoomValue * 100)));

    const zoomFill = document.createElement('div');
    zoomFill.className = 'zoom-track-fill';

    const zoomDefaultTick = document.createElement('div');
    zoomDefaultTick.className = 'zoom-default-tick';
    zoomDefaultTick.style.bottom = `${this._zoomToNorm(this.zoomDefault) * 100}%`;

    const zoomThumb = document.createElement('div');
    zoomThumb.id = 'snowfield-zoom-thumb';
    zoomThumb.className = 'zoom-thumb';

    zoomTrack.appendChild(zoomFill);
    zoomTrack.appendChild(zoomDefaultTick);
    zoomTrack.appendChild(zoomThumb);
    zoomTrackWrap.appendChild(zoomTrack);

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.type = 'button';
    zoomOutBtn.id = 'snowfield-zoom-out';
    zoomOutBtn.className = 'zoom-step-btn';
    zoomOutBtn.setAttribute('aria-label', '缩小地图');
    zoomOutBtn.appendChild(createZoomGlyphSvg('minus'));
    zoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._stepZoom(-1);
    });

    const updateZoomFromClientY = (clientY, snapDefault = false) => {
      const rect = zoomTrack.getBoundingClientRect();
      if (rect.height <= 1) return;
      const norm = Math.max(0, Math.min(1, (rect.bottom - clientY) / rect.height));
      let nextZoom = this._normToZoom(norm);
      if (snapDefault && Math.abs(nextZoom - this.zoomDefault) < 0.022) {
        nextZoom = this.zoomDefault;
      }
      this._applyZoom(nextZoom, true);
    };

    zoomTrackWrap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._zoomDragPointerId = e.pointerId;
      zoomControl.classList.add('is-dragging');
      if (typeof zoomTrackWrap.setPointerCapture === 'function') {
        try {
          zoomTrackWrap.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture failure
        }
      }
      updateZoomFromClientY(e.clientY, true);
    });

    zoomTrackWrap.addEventListener('pointermove', (e) => {
      if (this._zoomDragPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateZoomFromClientY(e.clientY, true);
    });

    const endZoomDrag = (e) => {
      if (this._zoomDragPointerId !== e.pointerId) return;
      e.stopPropagation();
      this._zoomDragPointerId = null;
      zoomControl.classList.remove('is-dragging');
      if (typeof zoomTrackWrap.hasPointerCapture === 'function' && zoomTrackWrap.hasPointerCapture(e.pointerId)) {
        try {
          zoomTrackWrap.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors
        }
      }
    };

    zoomTrackWrap.addEventListener('pointerup', endZoomDrag);
    zoomTrackWrap.addEventListener('pointercancel', endZoomDrag);
    zoomTrackWrap.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._applyZoom(this.zoomDefault, true);
    });

    zoomTrack.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        this._stepZoom(1);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        this._stepZoom(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        this._applyZoom(this.zoomDefault, true);
      }
    });

    zoomControl.appendChild(zoomInBtn);
    zoomControl.appendChild(zoomTrackWrap);
    zoomControl.appendChild(zoomOutBtn);
    stopPropagationAll(zoomControl);

    mountParent.appendChild(dock);
    mountParent.appendChild(zoomControl);
    mountParent.appendChild(undoBtn);

    this.rootEl = dock;
    this.scrollEl = scroller;
    this.scrollHintBtn = scrollHint;
    this.undoBtn = undoBtn;
    this.zoomControlEl = zoomControl;
    this.zoomTrackEl = zoomTrack;
    this.zoomFillEl = zoomFill;
    this.zoomThumbEl = zoomThumb;
    this.zoomInBtn = zoomInBtn;
    this.zoomOutBtn = zoomOutBtn;

    this._renderZoomVisual();

    this._updateScrollHint = () => {
      if (!this.scrollEl || !this.scrollHintBtn) return;
      const hasMoreRight =
        this.scrollEl.scrollWidth - this.scrollEl.clientWidth - this.scrollEl.scrollLeft > 4;
      this.scrollHintBtn.classList.toggle('is-visible', hasMoreRight);
    };

    this._onViewportUpdate = () => {
      this.updateLayoutState();
      this._updateScrollHint();
    };

    this._onOrientationChange = () => {
      this._onViewportUpdate();
      // iOS / Android browsers often finalize innerWidth/innerHeight asynchronously after rotation
      for (const delay of [90, 260]) {
        const tid = setTimeout(() => {
          this._onViewportUpdate();
        }, delay);
        this._orientationTimers.push(tid);
      }
    };

    // Keyboard shortcuts: Escape closes dialog; 1-9 & 0 switch drawing tools (strictly NO Ctrl+Z!)
    this._onKeyDown = (e) => {
      if (e.key === 'Escape' && this.isDialogOpen()) {
        e.preventDefault();
        this.closeDialog();
        return;
      }
      if (this.isDialogOpen()) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const matched = DRAWING_TOOLS.find((t) => t.key === e.key);
      if (matched) {
        this.setActiveTool(matched.id);
      }
    };

    scroller.addEventListener('scroll', this._updateScrollHint, { passive: true });
    window.addEventListener('resize', this._onViewportUpdate);
    window.addEventListener('orientationchange', this._onOrientationChange);
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === 'function') {
      window.screen.orientation.addEventListener('change', this._onOrientationChange);
    }
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', this._onViewportUpdate);
    }
    window.addEventListener('keydown', this._onKeyDown);

    this.updateLayoutState();
    requestAnimationFrame(this._onViewportUpdate);
  }

  _zoomToNorm(zoom) {
    const minL = Math.log(this.zoomMin);
    const maxL = Math.log(this.zoomMax);
    const curL = Math.log(Math.max(this.zoomMin, Math.min(this.zoomMax, zoom)));
    return Math.max(0, Math.min(1, (curL - minL) / (maxL - minL)));
  }

  _normToZoom(norm) {
    const t = Math.max(0, Math.min(1, norm));
    const minL = Math.log(this.zoomMin);
    const maxL = Math.log(this.zoomMax);
    return Math.exp(minL + (maxL - minL) * t);
  }

  _renderZoomVisual() {
    const pct = this._zoomToNorm(this.zoomValue) * 100;
    if (this.zoomFillEl) {
      this.zoomFillEl.style.height = `${pct}%`;
    }
    if (this.zoomThumbEl) {
      this.zoomThumbEl.style.bottom = `${pct}%`;
    }
    if (this.zoomTrackEl) {
      this.zoomTrackEl.setAttribute('aria-valuenow', String(Math.round(this.zoomValue * 100)));
    }
    if (this.zoomInBtn) {
      this.zoomInBtn.disabled = this.zoomValue >= this.zoomMax - 0.004;
    }
    if (this.zoomOutBtn) {
      this.zoomOutBtn.disabled = this.zoomValue <= this.zoomMin + 0.004;
    }
  }

  _applyZoom(zoom, emitCallback = true) {
    const clamped = Math.max(this.zoomMin, Math.min(this.zoomMax, zoom));
    this.zoomValue = clamped;
    this._renderZoomVisual();
    if (emitCallback && typeof this.callbacks.onZoomChange === 'function') {
      this.callbacks.onZoomChange(clamped);
    }
  }

  _stepZoom(dir) {
    const norm = this._zoomToNorm(this.zoomValue);
    const nextNorm = Math.max(0, Math.min(1, norm + dir * 0.14));
    let nextZoom = this._normToZoom(nextNorm);
    if (Math.abs(nextZoom - this.zoomDefault) < 0.045) {
      nextZoom = this.zoomDefault;
    }
    this._applyZoom(nextZoom, true);
  }

  setZoom(zoom) {
    this._applyZoom(zoom, false);
  }

  /**
   * Detects desktop vs mobile portrait vs mobile landscape so rotated phones automatically
   * keep the toolbar cleanly anchored at the bottom and the zoom slider neatly on the right.
   */
  updateLayoutState() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isLandscape = w > h;
    const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const minSide = Math.min(w, h);
    const isMobileViewport = minSide <= 600 || (isCoarse && minSide <= 820);

    const nextMode = isMobileViewport
      ? isLandscape
        ? 'mobile-landscape'
        : 'mobile-portrait'
      : 'desktop';

    const prevMode = this.layoutMode;
    this.isLandscape = isLandscape;
    this.layoutMode = nextMode;

    const orientationLabel = isLandscape ? 'landscape' : 'portrait';
    document.documentElement.dataset.orientation = orientationLabel;
    document.documentElement.dataset.deviceLayout = nextMode;
    if (this.mountParent) {
      this.mountParent.dataset.orientation = orientationLabel;
      this.mountParent.dataset.deviceLayout = nextMode;
    }

    if (prevMode !== nextMode && typeof this.callbacks.onLayoutChange === 'function') {
      this.callbacks.onLayoutChange({
        mode: nextMode,
        isLandscape,
        isMobile: isMobileViewport,
        width: w,
        height: h,
      });
    }

    return nextMode;
  }

  getLayoutMode() {
    return this.layoutMode;
  }

  setToolCooldown(toolId, locked) {
    const btn = this.toolButtons.get(toolId);
    if (!btn) return;
    btn.classList.toggle('is-cooldown', Boolean(locked));
  }

  _handleUtilityClick(id) {
    if (id === 'photo' && typeof this.callbacks.onPhoto === 'function') {
      this.callbacks.onPhoto();
    } else if (id === 'record' && typeof this.callbacks.onRecordToggle === 'function') {
      this.callbacks.onRecordToggle();
    } else if (id === 'sound' && typeof this.callbacks.onSoundToggle === 'function') {
      this.callbacks.onSoundToggle();
    } else if (id === 'daynight' && typeof this.callbacks.onDayNightToggle === 'function') {
      this.callbacks.onDayNightToggle();
    } else if (id === 'newsnow' && typeof this.callbacks.onReset === 'function') {
      this.callbacks.onReset();
    }
  }

  _setButtonIcon(btn, grid) {
    if (!btn) return;
    btn.replaceChildren(createPixelSvg(grid));
  }

  setRecording(recording) {
    this.isRecording = Boolean(recording);
    const btn = this.utilityButtons.get('record');
    if (!btn) return;
    btn.classList.toggle('is-recording', this.isRecording);
    btn.setAttribute('aria-pressed', this.isRecording ? 'true' : 'false');
    btn.setAttribute('aria-label', this.isRecording ? '停止录像' : '开始录像');
    this._setButtonIcon(btn, this.isRecording ? PIXEL_ICONS.recordStop : PIXEL_ICONS.record);
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = Boolean(enabled);
    const btn = this.utilityButtons.get('sound');
    if (!btn) return;
    btn.setAttribute('aria-pressed', this.soundEnabled ? 'true' : 'false');
    btn.setAttribute('aria-label', this.soundEnabled ? '关闭声音' : '开启声音');
    this._setButtonIcon(btn, this.soundEnabled ? PIXEL_ICONS.soundOn : PIXEL_ICONS.soundOff);
  }

  setNight(isNight) {
    this.isNight = Boolean(isNight);
    const btn = this.utilityButtons.get('daynight');
    if (!btn) return;
    btn.setAttribute('aria-pressed', this.isNight ? 'true' : 'false');
    btn.setAttribute('aria-label', this.isNight ? '切换为白天' : '切换为夜晚');
    this._setButtonIcon(btn, this.isNight ? PIXEL_ICONS.moon : PIXEL_ICONS.sun);
  }

  showUndo(visible) {
    if (!this.undoBtn) return;
    this.undoBtn.classList.toggle('is-visible', Boolean(visible));
  }

  isDialogOpen() {
    return Boolean(this.dialogBackdropEl);
  }

  _createRetroWindow(titleText) {
    this.closeDialog();

    const backdrop = document.createElement('div');
    backdrop.id = 'snowfield-dialog-backdrop';
    backdrop.className = 'retro-dialog-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', titleText);
    stopPropagationAll(backdrop);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.closeDialog();
      }
    });

    const win = document.createElement('div');
    win.className = 'retro-dialog';

    const titlebar = document.createElement('div');
    titlebar.className = 'retro-dialog-titlebar';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'retro-dialog-title';
    titleSpan.textContent = titleText;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'retro-dialog-close';
    closeBtn.className = 'retro-dialog-close';
    closeBtn.setAttribute('aria-label', '关闭窗口');
    closeBtn.textContent = 'X';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeDialog();
    });

    titlebar.appendChild(titleSpan);
    titlebar.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'retro-dialog-body';

    win.appendChild(titlebar);
    win.appendChild(body);
    backdrop.appendChild(win);

    (this.mountParent || document.body).appendChild(backdrop);
    this.dialogBackdropEl = backdrop;

    return { backdrop, win, body, closeBtn };
  }

  openPhotoDialog(blob) {
    const filename = formatTimestampFilename('snowfield', 'png');
    const url = URL.createObjectURL(blob);
    const { body, closeBtn } = this._createRetroWindow('SNAPSHOT.PNG');
    this._activeObjectUrl = url;
    this.activeDialog = { id: 'photo', filename };

    const frame = document.createElement('div');
    frame.className = 'retro-media-frame';

    const img = document.createElement('img');
    img.className = 'retro-photo-preview';
    img.src = url;
    img.alt = '雪原快照预览';
    frame.appendChild(img);

    const actions = document.createElement('div');
    actions.className = 'retro-dialog-actions';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.id = 'retro-dialog-save';
    saveBtn.className = 'retro-btn';
    saveBtn.textContent = 'Save';
    saveBtn.setAttribute('aria-label', '保存照片');
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerBlobDownload(url, filename);
    });

    actions.appendChild(saveBtn);
    body.appendChild(frame);
    body.appendChild(actions);

    requestAnimationFrame(() => saveBtn.focus());
    return closeBtn;
  }

  openVideoDialog(blob, mimeType = 'video/webm') {
    const isMp4 = typeof mimeType === 'string' && mimeType.includes('mp4');
    const ext = isMp4 ? 'mp4' : 'webm';
    const titleText = isMp4 ? 'RECORDING.MP4' : 'RECORDING.WEBM';
    const filename = formatTimestampFilename('snowfield', ext);
    const url = URL.createObjectURL(blob);

    const { body } = this._createRetroWindow(titleText);
    this._activeObjectUrl = url;
    this.activeDialog = { id: 'video', filename };

    const frame = document.createElement('div');
    frame.className = 'retro-media-frame';

    const video = document.createElement('video');
    video.className = 'retro-video-preview';
    video.src = url;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.controls = true;
    video.setAttribute('aria-label', '雪原录像预览');
    frame.appendChild(video);

    const actions = document.createElement('div');
    actions.className = 'retro-dialog-actions';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.id = 'retro-dialog-save';
    saveBtn.className = 'retro-btn';
    saveBtn.textContent = 'Save';
    saveBtn.setAttribute('aria-label', '保存录像');
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerBlobDownload(url, filename);
    });

    actions.appendChild(saveBtn);
    body.appendChild(frame);
    body.appendChild(actions);

    video.play().catch(() => {});
    requestAnimationFrame(() => saveBtn.focus());
  }

  openMessageDialog(titleText, messageText) {
    const { body, closeBtn } = this._createRetroWindow(titleText);
    this.activeDialog = { id: 'message', titleText };

    const msg = document.createElement('p');
    msg.className = 'retro-message-text';
    msg.textContent = messageText;

    const actions = document.createElement('div');
    actions.className = 'retro-dialog-actions';

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'retro-btn';
    okBtn.textContent = 'OK';
    okBtn.setAttribute('aria-label', '确定');
    okBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeDialog();
    });

    actions.appendChild(okBtn);
    body.appendChild(msg);
    body.appendChild(actions);

    requestAnimationFrame(() => closeBtn.focus());
  }

  openWriteDialog({
    defaultText = '',
    defaultFont = 'handwriting',
    defaultAngle = 0,
    defaultSize = 1.0,
    onConfirm,
  } = {}) {
    const { win, body } = this._createRetroWindow('SNOW WRITE');
    win.classList.add('retro-dialog-write');
    this.activeDialog = { id: 'write' };

    let selectedFont = getSnowFont(defaultFont).id;
    let angleDeg = Math.round(Math.max(-45, Math.min(45, defaultAngle)));
    let sizePct = Math.round(Math.max(50, Math.min(180, defaultSize * 100)));

    // 1. Live snow-carving preview canvas
    const previewFrame = document.createElement('div');
    previewFrame.className = 'retro-media-frame write-preview-frame';

    const previewCanvas = document.createElement('canvas');
    previewCanvas.id = 'snow-write-preview';
    previewCanvas.className = 'write-preview-canvas';
    previewCanvas.width = 560;
    previewCanvas.height = 172;
    previewCanvas.setAttribute('aria-label', '雪地文字预览');
    previewFrame.appendChild(previewCanvas);

    // 2. Text input box
    const input = document.createElement('textarea');
    input.id = 'snow-write-input';
    input.className = 'retro-write-input';
    input.rows = 2;
    input.maxLength = 32;
    input.placeholder = '输入想写在雪地上的字...';
    input.value = defaultText;
    input.setAttribute('aria-label', '雪地文字内容');
    input.spellcheck = false;

    // 3. Three selectable fonts: 手写体 / 正楷 / 微软雅黑
    const fontRow = document.createElement('div');
    fontRow.className = 'write-font-row';
    fontRow.setAttribute('role', 'group');
    fontRow.setAttribute('aria-label', '字体选择');

    const fontBtns = new Map();
    for (const f of SNOW_FONTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `snow-font-${f.id}`;
      btn.className = 'write-font-btn';
      btn.dataset.fontId = f.id;
      btn.textContent = f.label;
      btn.style.fontFamily = f.cssFamily;
      btn.setAttribute('aria-label', f.label);
      const active = f.id === selectedFont;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      fontBtns.set(f.id, btn);
      fontRow.appendChild(btn);
    }

    // 4. Angle & Size sliders
    const slidersBox = document.createElement('div');
    slidersBox.className = 'write-sliders-grid';

    const buildSliderRow = ({ id, label, min, max, step, value, formatVal, resetVal, onChange }) => {
      const row = document.createElement('div');
      row.className = 'write-slider-row';

      const lbl = document.createElement('span');
      lbl.className = 'write-slider-label';
      lbl.textContent = label;

      const range = document.createElement('input');
      range.type = 'range';
      range.id = id;
      range.className = 'retro-range-input';
      range.min = String(min);
      range.max = String(max);
      range.step = String(step);
      range.value = String(value);
      range.setAttribute('aria-label', label);

      const valBtn = document.createElement('button');
      valBtn.type = 'button';
      valBtn.className = 'write-slider-value';
      valBtn.textContent = formatVal(value);
      valBtn.setAttribute('aria-label', `重置${label}`);

      range.addEventListener('input', (e) => {
        e.stopPropagation();
        const v = Number(range.value);
        valBtn.textContent = formatVal(v);
        onChange(v);
      });

      valBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        range.value = String(resetVal);
        valBtn.textContent = formatVal(resetVal);
        onChange(resetVal);
      });

      row.appendChild(lbl);
      row.appendChild(range);
      row.appendChild(valBtn);
      return row;
    };

    const renderPreview = () => {
      const ctx = previewCanvas.getContext('2d');
      if (!ctx) return;
      const w = previewCanvas.width;
      const h = previewCanvas.height;

      // Soft daytime snowfield swatch background with subtle pixel grain
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#E6ECF5';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let gx = 8; gx < w; gx += 22) {
        for (let gy = 8; gy < h; gy += 18) {
          if ((gx * 7 + gy * 13) % 5 === 0) {
            ctx.fillRect(gx, gy, 3, 3);
          }
        }
      }

      const rawText = input.value.trim();
      const displayLines = (rawText || '冬日雪原')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .filter((l) => l.trim().length > 0)
        .slice(0, 3);

      const font = getSnowFont(selectedFont);
      const basePx = Math.round(44 * (sizePct / 100));
      const fontPx = Math.max(20, Math.min(72, basePx));
      const lineH = fontPx * 1.2;

      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate((angleDeg * Math.PI) / 180);
      if (font.handSlant) {
        ctx.transform(1, 0, font.handSlant, 1, 0, 0);
      }

      ctx.font = `${font.weight} ${fontPx}px ${font.cssFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Auto-shrink preview slightly only if text would overflow preview canvas edges
      let maxW = 1;
      for (const line of displayLines) {
        maxW = Math.max(maxW, ctx.measureText(line).width);
      }
      const totalH = displayLines.length * lineH;
      const fit = Math.min(1, (w * 0.84) / maxW, (h * 0.80) / Math.max(1, totalH));
      if (fit < 1) {
        ctx.scale(fit, fit);
      }

      const isPlaceholder = rawText.length === 0;
      const alpha = isPlaceholder ? 0.36 : 0.95;

      for (let i = 0; i < displayLines.length; i++) {
        const y = (i - (displayLines.length - 1) * 0.5) * lineH;
        const line = displayLines[i];

        // Carved snow illusion: soft blue-gray inner shadow + bright frost rim highlight
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(2.5, fontPx * 0.08);
        ctx.strokeStyle = '#97ACC6';
        ctx.strokeText(line, -1.5, y - 1.5);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(line, 1.5, y + 1.5);

        ctx.fillStyle = isPlaceholder ? '#7F94AE' : '#5E7694';
        ctx.fillText(line, 0, y);
      }
      ctx.restore();
    };

    const angleRow = buildSliderRow({
      id: 'snow-write-angle',
      label: '角度',
      min: -45,
      max: 45,
      step: 1,
      value: angleDeg,
      formatVal: (v) => `${v > 0 ? '+' : ''}${v}°`,
      resetVal: 0,
      onChange: (v) => {
        angleDeg = v;
        renderPreview();
      },
    });

    const sizeRow = buildSliderRow({
      id: 'snow-write-size',
      label: '大小',
      min: 50,
      max: 180,
      step: 5,
      value: sizePct,
      formatVal: (v) => `${v}%`,
      resetVal: 100,
      onChange: (v) => {
        sizePct = v;
        renderPreview();
      },
    });

    slidersBox.appendChild(angleRow);
    slidersBox.appendChild(sizeRow);

    for (const [id, btn] of fontBtns.entries()) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedFont = id;
        for (const [otherId, otherBtn] of fontBtns.entries()) {
          const isSel = otherId === id;
          otherBtn.classList.toggle('is-selected', isSel);
          otherBtn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
        }
        renderPreview();
        ensureSnowFontLoaded(id).then(() => {
          if (this.activeDialog && this.activeDialog.id === 'write') {
            renderPreview();
          }
        });
      });
    }

    // 5. Confirm action button
    const actions = document.createElement('div');
    actions.className = 'retro-dialog-actions';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.id = 'snow-write-confirm';
    confirmBtn.className = 'retro-btn retro-btn-primary';
    confirmBtn.textContent = '确认写字';
    confirmBtn.setAttribute('aria-label', '确认写在雪地上');

    const syncConfirmState = () => {
      confirmBtn.disabled = input.value.trim().length === 0;
    };

    const submit = () => {
      const text = input.value.trim();
      if (!text) return;
      const payload = {
        text,
        fontId: selectedFont,
        angleDeg,
        sizeScale: sizePct / 100,
      };
      this.closeDialog();
      if (typeof onConfirm === 'function') {
        onConfirm(payload);
      }
    };

    input.addEventListener('input', () => {
      syncConfirmState();
      renderPreview();
    });

    input.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });

    confirmBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      submit();
    });

    actions.appendChild(confirmBtn);

    body.appendChild(previewFrame);
    body.appendChild(input);
    body.appendChild(fontRow);
    body.appendChild(slidersBox);
    body.appendChild(actions);

    syncConfirmState();
    renderPreview();
    ensureSnowFontLoaded(selectedFont).then(() => {
      if (this.activeDialog && this.activeDialog.id === 'write') {
        renderPreview();
      }
    });

    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  setActiveTool(toolId) {
    if (!this.toolButtons.has(toolId)) return;
    this.activeTool = toolId;

    for (const [id, btn] of this.toolButtons.entries()) {
      const isSelected = id === toolId;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    }

    if (typeof this.callbacks.onToolChange === 'function') {
      this.callbacks.onToolChange(toolId);
    }
  }

  getActiveTool() {
    return this.activeTool;
  }

  openDialog(dialogId, options = {}) {
    if (dialogId === 'photo' && options.blob) {
      this.openPhotoDialog(options.blob);
    } else if (dialogId === 'video' && options.blob) {
      this.openVideoDialog(options.blob, options.mimeType);
    } else {
      this.openMessageDialog(options.title || 'NOTICE', options.message || '');
    }
  }

  closeDialog() {
    if (this.dialogBackdropEl) {
      const video = this.dialogBackdropEl.querySelector('video');
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      if (this.dialogBackdropEl.parentNode) {
        this.dialogBackdropEl.parentNode.removeChild(this.dialogBackdropEl);
      }
      this.dialogBackdropEl = null;
    }
    if (this._activeObjectUrl) {
      URL.revokeObjectURL(this._activeObjectUrl);
      this._activeObjectUrl = null;
    }
    this.activeDialog = null;
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    const displayVal = this.visible ? '' : 'none';
    if (this.rootEl) {
      this.rootEl.style.display = displayVal;
    }
    if (this.zoomControlEl) {
      this.zoomControlEl.style.display = displayVal;
    }
  }

  dispose() {
    this.closeDialog();
    for (const tid of this._orientationTimers) {
      clearTimeout(tid);
    }
    this._orientationTimers.length = 0;

    if (this.scrollEl && this._updateScrollHint) {
      this.scrollEl.removeEventListener('scroll', this._updateScrollHint);
    }
    if (this._onViewportUpdate) {
      window.removeEventListener('resize', this._onViewportUpdate);
      if (window.visualViewport && typeof window.visualViewport.removeEventListener === 'function') {
        window.visualViewport.removeEventListener('resize', this._onViewportUpdate);
      }
    }
    if (this._onOrientationChange) {
      window.removeEventListener('orientationchange', this._onOrientationChange);
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.removeEventListener === 'function') {
        window.screen.orientation.removeEventListener('change', this._onOrientationChange);
      }
    }
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    if (this.zoomControlEl && this.zoomControlEl.parentNode) {
      this.zoomControlEl.parentNode.removeChild(this.zoomControlEl);
    }
    if (this.undoBtn && this.undoBtn.parentNode) {
      this.undoBtn.parentNode.removeChild(this.undoBtn);
    }
    this.toolButtons.clear();
    this.utilityButtons.clear();
    this.rootEl = null;
    this.scrollEl = null;
    this.scrollHintBtn = null;
    this.undoBtn = null;
    this.zoomControlEl = null;
    this.zoomTrackEl = null;
    this.zoomFillEl = null;
    this.zoomThumbEl = null;
    this.zoomInBtn = null;
    this.zoomOutBtn = null;
    this.activeDialog = null;
  }
}
