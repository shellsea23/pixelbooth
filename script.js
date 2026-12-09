const $ = id => document.getElementById(id);
const video = $('video');
const strip = $('strip');
const sctx = strip.getContext('2d');

// Sukat ng strip
const SHOTS = 4, PW = 240, PH = 180, PAD = 30, GAP = 16, FOOT = 56, B = 10;
strip.width = PW + PAD * 2;
strip.height = PAD * 2 + SHOTS * PH + (SHOTS - 1) * GAP + FOOT;

// Pixel levels: gaano kalaki ang pixels, at ilang kulay
const LEVELS = [
  { name: '8-bit',  block: 12, colors: 4 },
  { name: '16-bit', block: 8,  colors: 8 },
  { name: '32-bit', block: 4,  colors: 16 }
];

// Pixel drawings (1 = may kulay)
const HEART = ["0110110","1111111","1111111","0111110","0011100","0001000"];
const STAR  = ["0001000","0001000","1111111","0111110","0011100","0110110","1100011"];
const SQUARE = ["1111111","1000001","1011101","1010101","1011101","1000001","1111111"];

// Mga template
const TEMPLATES = [
  { name: 'Pink Hearts', bg: '#ffe0e8', c1: '#f06a8c', c2: '#ffffff', icon: HEART,  text: '#c2385f' },
  { name: 'Blue Stars',  bg: '#dff0ff', c1: '#4a90e2', c2: '#ffe66d', icon: STAR,   text: '#2b5fa3' },
  { name: 'Mint Check',  bg: '#e0fff0', c1: '#3cc79a', c2: '#ffffff', icon: SQUARE, text: '#1f8a69' }
];

let shots = [];     // dito nakalagay ang mga kuha mong photo
let level = 1;      // 16-bit ang start
let tIndex = 0;     // Pink Hearts ang start
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- Gumawa ng buttons ----------
LEVELS.forEach((L, i) => {
  const b = document.createElement('button');
  b.textContent = L.name;
  b.onclick = () => { level = i; markActive('levels', i); render(); };
  $('levels').appendChild(b);
});
TEMPLATES.forEach((T, i) => {
  const b = document.createElement('button');
  b.textContent = T.name;
  b.onclick = () => { tIndex = i; markActive('templates', i); render(); };
  $('templates').appendChild(b);
});
function markActive(id, n) {
  [...$(id).children].forEach((b, i) => b.classList.toggle('active', i === n));
}
markActive('levels', level);
markActive('templates', tIndex);

// ---------- START button ----------
$('startBtn').onclick = () => {
  $('home').classList.add('hidden');
  $('booth').classList.remove('hidden');
  render();
};

// ---------- Camera ----------
$('startCam').onclick = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user' }, audio: false
    });
    video.srcObject = stream;
    $('snap').disabled = false;
    $('startCam').disabled = true;
    $('msg').textContent = 'Camera ready! Pindutin ang SNAP 4!';
  } catch (e) {
    $('msg').textContent = 'Ayaw mag-open ng camera 😢 Gamitin mo ang Upload Photo, o buksan ang Full Page View.';
  }
};

// Kunin ang picture at i-crop sa 4:3
function grab(source, sw, sh, mirror) {
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  const x = c.getContext('2d');
  const ratio = PW / PH;
  let cw = sw, ch = sw / ratio;
  if (ch > sh) { ch = sh; cw = sh * ratio; }
  if (mirror) { x.translate(PW, 0); x.scale(-1, 1); }
  x.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, PW, PH);
  return c;
}

// SNAP 4! may countdown
$('snap').onclick = async () => {
  shots = [];
  render();
  $('snap').disabled = true;
  for (let i = 0; i < SHOTS; i++) {
    for (let n = 3; n > 0; n--) { $('count').textContent = n; await wait(1000); }
    $('count').textContent = '📸';
    shots.push(grab(video, video.videoWidth, video.videoHeight, true));
    render();
    await wait(400);
  }
  $('count').textContent = '';
  $('snap').disabled = false;
  $('download').disabled = false;
};

// Upload (kung ayaw gumana ng camera)
$('upload').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.onload = () => {
    if (shots.length >= SHOTS) shots = [];
    shots.push(grab(img, img.width, img.height, false));
    render();
    $('download').disabled = false;
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(f);
  e.target.value = '';
};

// ---------- PIXEL MAGIC ✨ ----------
// 1) paliitin ang picture  2) bawasan ang kulay  3) palakihin ulit (walang blur)
function pixelate(src, block, colors) {
  const w = Math.round(PW / block);
  const h = Math.round(PH / block);
  const tiny = document.createElement('canvas');
  tiny.width = w; tiny.height = h;
  const t = tiny.getContext('2d');
  t.drawImage(src, 0, 0, w, h);
  const data = t.getImageData(0, 0, w, h);
  const p = data.data;
  const step = 255 / (colors - 1);
  for (let i = 0; i < p.length; i += 4) {
    for (let c = 0; c < 3; c++) p[i + c] = Math.round(p[i + c] / step) * step;
  }
  t.putImageData(data, 0, 0);
  return tiny;
}

// ---------- Pixel frame ----------
function drawBitmap(map, x, y, s, color) {
  sctx.fillStyle = color;
  map.forEach((row, r) => [...row].forEach((v, c) => {
    if (v === '1') sctx.fillRect(x + c * s, y + r * s, s, s);
  }));
}

function drawFrame(T) {
  const w = strip.width, h = strip.height;
  sctx.fillStyle = T.bg;
  sctx.fillRect(0, 0, w, h);

  // pixel border (salitan ang kulay)
  for (let x = 0, i = 0; x < w; x += B, i++) {
    sctx.fillStyle = i % 2 ? T.c1 : T.c2;
    sctx.fillRect(x, 0, B, B);
    sctx.fillRect(x, h - B, B, B);
  }
  for (let y = 0, i = 0; y < h; y += B, i++) {
    sctx.fillStyle = i % 2 ? T.c1 : T.c2;
    sctx.fillRect(0, y, B, B);
    sctx.fillRect(w - B, y, B, B);
  }

  // footer: 5 pixel icons + pangalan
  const fy = h - PAD - FOOT + 14;
  for (let k = 0; k < 5; k++) drawBitmap(T.icon, 30 + k * 54, fy, 3, T.c1);
  sctx.fillStyle = T.text;
  sctx.font = "12px 'Press Start 2P', monospace";
  sctx.textAlign = 'center';
  sctx.fillText('PIXELBOOTH', w / 2, fy + 52);
}

// ---------- Iguhit ang buong strip ----------
function render() {
  const T = TEMPLATES[tIndex];
  const L = LEVELS[level];
  sctx.imageSmoothingEnabled = false;
  drawFrame(T);
  for (let i = 0; i < SHOTS; i++) {
    const y = PAD + i * (PH + GAP);
    sctx.fillStyle = '#fff';
    sctx.fillRect(PAD - 4, y - 4, PW + 8, PH + 8);
    if (shots[i]) {
      sctx.drawImage(pixelate(shots[i], L.block, L.colors), PAD, y, PW, PH);
    } else {
      sctx.fillStyle = '#ececec';
      sctx.fillRect(PAD, y, PW, PH);
      sctx.fillStyle = '#999';
      sctx.font = "10px 'Press Start 2P', monospace";
      sctx.textAlign = 'center';
      sctx.fillText('photo ' + (i + 1), PAD + PW / 2, y + PH / 2);
    }
  }
}

// ---------- DOWNLOAD ----------
$('download').onclick = () => {
  const a = document.createElement('a');
  a.download = 'pixelbooth-strip.png';
  a.href = strip.toDataURL('image/png');
  a.click();
};

render();