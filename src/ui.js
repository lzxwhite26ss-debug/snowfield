// ============================================================================
// Snowfield Retro OS Floating Pixel-Art Toolbar (Phase 2: 9 Drawing Tools)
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
];

// Original 16x16 code-authored pixel-art sprites with crisp black outlines (#)
const ICON_PALETTE = {
  '#': '#181D26', // Crisp retro black outline
  w: '#F9FBFE',   // Bright frost white / specular highlight
  s: '#F3D7C2',   // Warm hand peach
  d: '#D9B196',   // Hand shade
  c: '#7D96B5',   // Cool slate blue cuff / accent
  b: '#4E7AC2',   // Vivid retro cobalt blue (mitten cuff / eraser)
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
};

function createPixelSvg(grid) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '28');
  svg.setAttribute('height', '28');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('tool-pixel-icon');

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

export class SnowUI {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.activeTool = 'finger';
    this.activeDialog = null;
    this.visible = true;

    this.rootEl = null;
    this.scrollEl = null;
    this.scrollHintBtn = null;
    this.toolButtons = new Map();
  }

  init(mountParent = document.getElementById('app')) {
    if (!mountParent || this.rootEl) return;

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

      const iconSvg = createPixelSvg(PIXEL_ICONS[tool.id]);
      btn.appendChild(iconSvg);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setActiveTool(tool.id);
      });

      this.toolButtons.set(tool.id, btn);
      drawGroup.appendChild(btn);
    }

    // === Right Group: 5 Reserved Utility Placeholders (Phase 3) ===
    const utilityGroup = document.createElement('div');
    utilityGroup.className = 'toolbar-group toolbar-group-utility';
    utilityGroup.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= 5; i++) {
      const slot = document.createElement('span');
      slot.className = 'tool-slot-placeholder';
      slot.dataset.utilitySlot = String(i);
      utilityGroup.appendChild(slot);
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

    // Prevent clicks/touches on toolbar from carving snow underneath
    const blockCanvas = (e) => e.stopPropagation();
    dock.addEventListener('pointerdown', blockCanvas);
    dock.addEventListener('pointermove', blockCanvas);
    dock.addEventListener('pointerup', blockCanvas);
    dock.addEventListener('touchstart', blockCanvas, { passive: true });
    dock.addEventListener('touchmove', blockCanvas, { passive: true });

    mountParent.appendChild(dock);

    this.rootEl = dock;
    this.scrollEl = scroller;
    this.scrollHintBtn = scrollHint;

    this._updateScrollHint = () => {
      if (!this.scrollEl || !this.scrollHintBtn) return;
      const hasMoreRight =
        this.scrollEl.scrollWidth - this.scrollEl.clientWidth - this.scrollEl.scrollLeft > 4;
      this.scrollHintBtn.classList.toggle('is-visible', hasMoreRight);
    };

    this._onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < DRAWING_TOOLS.length && e.key.length === 1) {
        this.setActiveTool(DRAWING_TOOLS[idx].id);
      }
    };

    scroller.addEventListener('scroll', this._updateScrollHint, { passive: true });
    window.addEventListener('resize', this._updateScrollHint);
    window.addEventListener('keydown', this._onKeyDown);

    // Initial check after layout paints
    requestAnimationFrame(this._updateScrollHint);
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
    this.activeDialog = { id: dialogId, options };
  }

  closeDialog() {
    this.activeDialog = null;
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    if (this.rootEl) {
      this.rootEl.style.display = this.visible ? '' : 'none';
    }
  }

  dispose() {
    if (this.scrollEl && this._updateScrollHint) {
      this.scrollEl.removeEventListener('scroll', this._updateScrollHint);
    }
    if (this._updateScrollHint) {
      window.removeEventListener('resize', this._updateScrollHint);
    }
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.toolButtons.clear();
    this.rootEl = null;
    this.scrollEl = null;
    this.scrollHintBtn = null;
    this.activeDialog = null;
  }
}
