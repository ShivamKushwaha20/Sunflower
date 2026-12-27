(() => {
  "use strict";

  const canvas = document.querySelector("#bouquet");
  const ctx = canvas.getContext("2d", { alpha: false });
  const scene = document.querySelector(".scene");
  const recipient = document.querySelector("#recipient").dataset.name || "you";
  const opening = document.querySelector("#opening");
  const closing = document.querySelector("#closing");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobileViewport = window.innerWidth < 768;
  const glyphs = "abcdefghijklmnopqrstuvwxyz01@#%*=+:.";
  const palette = {
    seedCore: "#2B1608", seedMid: "#5C3317", seedRim: "#9C6214",
    petalShadow: "#C46D00", petalMid: "#F5B400", petalHighlight: "#FFE566",
    petalTip: "#FFF4B8", stemDark: "#1B3B2B", stemBase: "#2E6F40",
    stemLight: "#5A9E66", wrapHi: "#D8D8DF", wrapLo: "#4A4A52",
    ribbonCream: "#F2EDE4", ribbonShade: "#8E8A84",
  };
  const theme = scene.dataset.theme;
  if (theme === "dusk") {
    palette.petalMid = "#E8A447";
    palette.petalHighlight = "#FFD28C";
    palette.petalTip = "#FFE9C7";
  } else if (theme === "moonlight") {
    palette.petalMid = "#C7A968";
    palette.petalHighlight = "#F2E5B8";
    palette.petalTip = "#FFF6D8";
  }

  const flowers = [];
  const points = [];
  const motes = [];
  const blendedColors = new Map();
  let width = 0;
  let height = 0;
  let dpr = 1;
  let scale = 1;
  let rotationX = -0.15;
  let rotationY = 0;
  let velocityX = 0;
  let velocityY = 0;
  let zoom = 1;
  const activePointers = new Map();
  let pointer = null;
  let pinchDistance = 0;
  let lastTap = 0;
  let lastInteraction = performance.now();
  let startTime = performance.now();
  let lastFrame = startTime;
  let captionStart = 0;
  let swing = 0;
  let swingVelocity = 0;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const hexRgb = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const blend = (a, b, t) => {
    const key = `${a}:${b}:${t}`;
    if (!blendedColors.has(key)) {
      const ca = hexRgb(a), cb = hexRgb(b);
      blendedColors.set(key, `rgb(${Math.round(mix(ca[0], cb[0], t))} ${Math.round(mix(ca[1], cb[1], t))} ${Math.round(mix(ca[2], cb[2], t))})`);
    }
    return blendedColors.get(key);
  };
  const addPoint = (x, y, z, color, size = 1, bloom = null, petal = null) => {
    points.push({ x, y, z, color, size, bloom, petal, phase: Math.random() * 6.28 });
  };

  function makeFlower(index, x, y, z, size, tiltX, tiltY, bloomAt) {
    const flower = { index, x, y, z, size, tiltX, tiltY, bloomAt, petalIndices: [] };
    flowers.push(flower);
    const count = isMobileViewport ? (index === 0 ? 120 : 36) : (index === 0 ? 320 : 110);
    for (let n = 0; n < count; n++) {
      const angle = n * 2.399963229728653;
      const radius = Math.sqrt(n / count) * 0.79;
      const edge = radius / 0.79;
      const color = edge > .82 ? palette.seedRim : edge > .42
        ? blend(palette.seedMid, palette.seedRim, (edge - .42) / .4)
        : blend(palette.seedCore, palette.seedMid, edge / .42);
      addPoint(Math.cos(angle) * radius, Math.sin(angle) * radius, .055 * Math.sin(angle * 2), color, .8 + Math.random() * .28, flower);
    }
    const rings = [
      {
        count: isMobileViewport ? (index === 0 ? 12 : 8) : (index === 0 ? 34 : 24),
        length: index === 0 ? 1.4 : 1.45, width: .30, lift: .17,
      },
      {
        count: isMobileViewport ? (index === 0 ? 10 : 6) : (index === 0 ? 27 : 19),
        length: index === 0 ? 1.2 : 1.15, width: .34, lift: .08,
      },
      {
        count: isMobileViewport ? (index === 0 ? 8 : 0) : (index === 0 ? 21 : 0),
        length: 1, width: .35, lift: .02,
      },
    ];
    rings.forEach((ring, ringIndex) => {
      for (let p = 0; p < ring.count; p++) {
        const baseAngle = (p / ring.count) * Math.PI * 2 + ringIndex * .13;
        const petalId = flower.petalIndices.length;
        flower.petalIndices.push({ angle: baseAngle, ring, ringIndex, petalId });
        const steps = isMobileViewport ? 3 : 8;
        for (let u = 0; u <= steps; u++) {
          const t = u / steps;
          const endWidth = Math.sin(Math.PI * Math.pow(t, .82)) * ring.width;
          const sway = Math.sin(p * 12.31 + u * .43) * .012;
          for (const side of [-1, 0, 1]) {
            const r = .70 + t * ring.length;
            const tang = side * endWidth * (.25 + .75 * t) + sway;
            const radial = side === 0 ? r : r - Math.abs(tang) * .22;
            const px = Math.cos(baseAngle) * radial - Math.sin(baseAngle) * tang;
            const py = Math.sin(baseAngle) * radial + Math.cos(baseAngle) * tang;
            const cup = Math.sin(t * Math.PI) * .11 + t * t * -.20 + Math.abs(side) * -.05;
            const shade = clamp(.2 + t * .57 + (side === 0 ? .2 : -.08) + Math.sin(baseAngle * 3) * .07, 0, 1);
            const color = shade > .88 ? palette.petalTip :
              blend(palette.petalShadow, palette.petalMid, shade / .88);
            const pointIndex = points.length;
            addPoint(px, py, cup, color, side === 0 ? 1.06 : .9, flower, petalId);
            points[pointIndex].petalT = t;
            points[pointIndex].petalRing = ringIndex;
            points[pointIndex].side = side;
          }
        }
      }
    });
  }

  function makeLine(a, b, steps, colorA, colorB, size = .85, zOffset = 0) {
    const lineSteps = isMobileViewport ? Math.max(4, Math.round(steps * .38)) : steps;
    for (let i = 0; i <= lineSteps; i++) {
      const t = i / lineSteps;
      const wobble = Math.sin(t * Math.PI * 2 + a[0]) * .025;
      addPoint(mix(a[0], b[0], t) + wobble, mix(a[1], b[1], t), mix(a[2], b[2], t) + zOffset,
        blend(colorA, colorB, t), size);
    }
  }

  function makeLeaf(x, y, z, angle, length, widthLeaf) {
    const leafSteps = isMobileViewport ? 10 : 21;
    const leafSides = isMobileViewport ? [-2, -1, 0, 1, 2] : [-3, -2, -1, 0, 1, 2, 3];
    const maxSide = isMobileViewport ? 2 : 3;
    for (let i = 0; i <= leafSteps; i++) {
      const t = i / leafSteps;
      const half = Math.sin(Math.PI * t) * widthLeaf;
      for (const j of leafSides) {
        const side = j / maxSide;
        const serration = (Math.abs(j) === maxSide ? Math.sin(i * 2.2) * .055 : 0);
        const longitudinal = t * length;
        const lateral = side * (half + serration);
        const px = x + Math.cos(angle) * longitudinal - Math.sin(angle) * lateral;
        const py = y + Math.sin(angle) * longitudinal + Math.cos(angle) * lateral;
        const color = Math.abs(side) < .3 ? palette.stemLight : palette.stemBase;
        addPoint(px, py, z + Math.sin(t * Math.PI) * .08, color, .86);
      }
    }
  }

  function buildBouquet() {
    makeFlower(0, 0, -1.78, .35, 1.17, 0, 0, 0);
    const placements = [
      [-2.65, -1.70, .85, .78, -.30, -.28],
      [-1.40, -3.65, .95, .66, .22, -.2],
      [1.40, -3.65, 1.02, .68, -.2, .22],
      [2.65, -1.70, .80, .78, .28, .29],
      [-1.55, -.15, 1.10, .70, .12, -.3],
      [1.55, -.15, 1.05, .70, -.12, .3],
    ];
    placements.forEach((p, i) => makeFlower(i + 1, ...p, 2.8 + i * .53));

    for (let i = 0; i < 7; i++) {
      const f = flowers[i];
      const baseX = f.x * .25;
      const baseY = 2.75 + (i % 3) * .08;
      makeLine([baseX, baseY, -.2], [f.x, f.y + .5, f.z], 32, palette.stemDark, palette.stemLight, 1);
    }
    makeLeaf(-.12, 1.15, -.06, -2.54, 1.25, .34);
    makeLeaf(.16, 1.45, -.03, -.52, 1.35, .37);
    makeLeaf(-.24, 1.92, -.08, -2.83, .95, .29);
    makeLeaf(.24, 2.13, -.09, -.35, 1.04, .31);
    makeLeaf(-.05, 2.48, -.12, -2.12, .76, .23);
    makeLeaf(.05, 2.52, -.11, -.95, .76, .23);

    const coneTop = 1.05, coneBottom = 3.18, coneHeight = coneBottom - coneTop;
    const coneRows = isMobileViewport ? 12 : 35;
    const conePleats = isMobileViewport ? 23 : 54;
    for (let row = 0; row <= coneRows; row++) {
      const t = row / coneRows;
      const y = coneTop + coneHeight * t;
      const radius = .22 + 1.64 * t;
      for (let col = 0; col <= conePleats; col++) {
        const a = col / conePleats * Math.PI * 2;
        const fold = Math.cos(a * 12) * .055;
        const x = Math.cos(a) * (radius + fold);
        const z = Math.sin(a) * (radius + fold) * .48 + .05;
        const c = Math.cos(a * 12) > 0 ? palette.wrapHi : palette.wrapLo;
        if (row % 2 === 0 || col % 3 === 0) addPoint(x, y, z, c, .76);
      }
    }
    const pleatLines = isMobileViewport ? 12 : 36;
    for (let i = 0; i < pleatLines; i++) {
      const a = i / pleatLines * Math.PI * 2;
      makeLine([Math.cos(a) * .23, 1.14, Math.sin(a) * .12],
        [Math.cos(a) * 1.85, 3.16, Math.sin(a) * .9], isMobileViewport ? 7 : 18, palette.wrapHi, palette.wrapLo, .64);
    }

    // Ribbon knot, paired loops, and tapering tails.
    const knotPoints = isMobileViewport ? 28 : 65;
    for (let i = 0; i < knotPoints; i++) {
      const t = i / (knotPoints - 1);
      const a = t * Math.PI * 2;
      const r = .11 + Math.sin(t * Math.PI * 18) * .018;
      addPoint(Math.cos(a) * r, 2.13 + Math.sin(a) * r * .8, .91, blend(palette.ribbonShade, palette.ribbonCream, t), 1.15);
    }
    for (const sign of [-1, 1]) {
      const loopPoints = isMobileViewport ? 16 : 48;
      for (let i = 0; i <= loopPoints; i++) {
        const t = i / loopPoints;
        const a = t * Math.PI * 2;
        const x = sign * (.16 + Math.sin(a) * .58 * Math.sin(Math.PI * t));
        const y = 2.14 + Math.cos(a) * .32 * Math.sin(Math.PI * t);
        const z = .79 + Math.sin(a) * .12;
        addPoint(x, y, z, blend(palette.ribbonShade, palette.ribbonCream, .3 + .7 * Math.cos(a) ** 2), 1.03);
      }
    }
    makeLine([-.14, 2.13, .78], [-.46, 2.73, .83], 22, palette.ribbonCream, palette.ribbonShade, 1.05);
    makeLine([.14, 2.13, .78], [.49, 2.68, .83], 22, palette.ribbonCream, palette.ribbonShade, 1.05);

    // String and small perforated gift tag.
    makeLine([.02, 2.13, .99], [.24, 2.67, 1.02], 22, palette.ribbonShade, palette.ribbonCream, .75);
    const tagPointStart = points.length;
    const tagRows = isMobileViewport ? 10 : 16;
    const tagCols = isMobileViewport ? 10 : 14;
    for (let row = 0; row <= tagRows; row++) {
      for (let col = 0; col <= tagCols; col++) {
        const x = .24 + (col / tagCols - .5) * .76;
        const y = 2.67 + row / tagRows * .72;
        const edge = row === 0 || row === tagRows || col === 0 || col === tagCols;
        if (edge || (row + col) % 2 === 0) {
          addPoint(x, y, 1.04 + Math.sin(col * .2) * .01,
            edge ? palette.ribbonCream : palette.ribbonShade, edge ? .94 : .62);
        }
      }
    }
    const tagLabelPoints = isMobileViewport ? 18 : 36;
    for (let i = 0; i < tagLabelPoints; i++) {
      const t = (i + .5) / tagLabelPoints;
      addPoint(.24 + (t - .5) * .5, 3.04 + Math.sin(t * Math.PI * 7) * .018, 1.055,
        palette.ribbonCream, .7);
    }
    for (let i = tagPointStart; i < points.length; i++) points[i].tag = true;
  }

  function createMotes() {
    const moteCount = isMobileViewport ? 10 : 62;
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        x: (Math.random() - .5) * 8,
        y: (Math.random() - .5) * 10,
        z: (Math.random() - .5) * 5,
        vx: (Math.random() - .5) * .14,
        vy: -.12 - Math.random() * .2,
        phase: Math.random() * 6.28,
        glyph: "·*+.,✦"[Math.floor(Math.random() * 6)],
        size: .7 + Math.random() * .7,
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / 10, height / 13.3);
  }

  function project(x, y, z, time, point = null) {
    const breeze = reducedMotion ? 0 : Math.sin(time * .00055 + z * 1.4) * .035;
    const sway = time > startTime + 2500 ? breeze : 0;
    x += Math.sin(y * .58 + time * .0007) * sway * Math.max(0, y + 1.8);
    const cosY = Math.cos(rotationY), sinY = Math.sin(rotationY);
    let rx = x * cosY - z * sinY;
    let rz = x * sinY + z * cosY;
    const cosX = Math.cos(rotationX), sinX = Math.sin(rotationX);
    const ry = y * cosX - rz * sinX;
    rz = y * sinX + rz * cosX;
    const cameraZ = 11.6 / zoom;
    const depth = Math.max(3, cameraZ - rz);
    const focalLength = Math.min(width, height) * .93 / scale;
    const perspective = focalLength / depth;
    const cx = width / 2;
    const cy = height * .505;
    const bob = reducedMotion ? 0 : Math.sin(time * .0011 + (point?.phase || 0)) * .012;
    return { x: cx + rx * scale * perspective + (point?.petalT ? point.side * bob * scale : 0),
      y: cy + (ry + bob) * scale * perspective, depth, perspective };
  }

  function bloomProgress(flower, elapsed) {
    return ease((elapsed - flower.bloomAt) / (flower.index === 0 ? 2350 : 1750));
  }

  function render(time) {
    const frameInterval = 1000 / 60;
    if (time - lastFrame < frameInterval) {
      requestAnimationFrame(render);
      return;
    }
    const elapsed = time - startTime;
    const dt = Math.min((time - lastFrame) / 1000, .04);
    lastFrame = time;
    const idle = time - lastInteraction > 3000;
    if (idle && !pointer) {
      rotationY += Math.sin(time * .00022) * .0001;
      rotationX += Math.sin(time * .00017) * .000035;
    }
    rotationX += velocityX;
    rotationY += velocityY;
    velocityX *= .94;
    velocityY *= .94;
    rotationX = clamp(rotationX, -1.05, 1.05);
    swingVelocity += (-swing * 7.5 - swingVelocity * 2.3) * dt;
    swing += swingVelocity * dt;

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    const drawn = [];
    for (const point of points) {
      let progress = point.bloom ? bloomProgress(point.bloom, elapsed) : 1;
      const flower = point.bloom;
      let x = point.x, y = point.y, z = point.z;
      if (point.tag) {
        const dx = x - .24, dy = y - 2.67;
        x = .24 + dx * Math.cos(swing) - dy * Math.sin(swing);
        y = 2.67 + dx * Math.sin(swing) + dy * Math.cos(swing);
      }
      if (flower) {
        const petal = point.petal !== null ? flower.petalIndices[point.petal] : null;
        const centerX = flower.x, centerY = flower.y;
        x *= flower.size;
        y *= flower.size;
        z *= flower.size;
        if (petal) {
          const ringDelay = petal.ringIndex * 130;
          const petalOpen = ease((elapsed - flower.bloomAt - ringDelay) / (flower.index === 0 ? 1600 : 1150));
          const px = Math.cos(petal.angle) * point.x - Math.sin(petal.angle) * point.y;
          const py = Math.sin(petal.angle) * point.x + Math.cos(petal.angle) * point.y;
          const openingScale = .35 + petalOpen * .65;
          x = centerX + px * flower.size * openingScale;
          y = centerY + py * flower.size * openingScale;
          z = flower.z + point.z * flower.size + Math.sin(point.petalT * Math.PI) * .12;
          progress = petalOpen;
        } else {
          x = centerX + point.x * flower.size * progress;
          y = centerY + point.y * flower.size * progress;
          z = flower.z + point.z;
        }
        let ox = x - centerX, oy = y - centerY, oz = z - flower.z;
        const yx = oy * Math.cos(flower.tiltX) - oz * Math.sin(flower.tiltX);
        oz = oy * Math.sin(flower.tiltX) + oz * Math.cos(flower.tiltX);
        oy = yx;
        const xx = ox * Math.cos(flower.tiltY) - oz * Math.sin(flower.tiltY);
        oz = ox * Math.sin(flower.tiltY) + oz * Math.cos(flower.tiltY);
        x = centerX + xx;
        y = centerY + oy;
        z = flower.z + oz;
      }
      const p = project(x, y, z, time, point);
      let opacity = flower ? clamp(progress * 1.3, 0, 1) : ease((elapsed - 2300) / 1400);
      if (flower && elapsed < 2500 && flower.index === 0) opacity *= ease(elapsed / 1400);
      if (flower && flower.index > 0) opacity *= ease((elapsed - flower.bloomAt + 650) / 900);
      if (opacity > .01) drawn.push({
        ...p, color: point.color, size: point.size, opacity, depth: p.depth,
        char: glyphs[Math.floor((point.phase * 17 + elapsed * .014) % glyphs.length)],
        glow: point.color === palette.petalTip,
      });
    }

    // Intro particles converge toward the first bloom before settling into the reveal.
    if (elapsed < 2800) {
      const introCount = isMobileViewport ? 18 : 46;
      for (let i = 0; i < introCount; i++) {
        const p = (i * 17) % introCount;
        const angle = p * 2.399;
        const distance = 4.7 * (1 - ease(elapsed / 2700));
        const x = Math.cos(angle + time * .0001) * distance;
        const y = -1.8 + Math.sin(angle) * distance;
        const q = project(x, y, Math.sin(i) * 1.4, time);
        drawn.push({ ...q, color: i % 4 ? palette.petalMid : palette.petalTip, size: .8 + i % 3 * .2, opacity: .85 * (1 - elapsed / 3000), char: i % 2 ? "*" : "·", glow: true });
      }
    }

    motes.forEach((m) => {
      m.x += (m.vx + Math.sin(time * .0004 + m.phase) * .018) * dt;
      m.y += m.vy * dt;
      if (m.y < -5.3) { m.y = 5.3; m.x = (Math.random() - .5) * 8; }
      const p = project(m.x, m.y, m.z, time);
      drawn.push({ ...p, color: palette.petalHighlight, size: m.size, opacity: clamp(1.7 / p.depth, .08, .65), char: m.glyph, glow: true });
    });

    drawn.sort((a, b) => b.depth - a.depth);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const sizeBatches = new Map();
    for (const p of drawn) {
      const alpha = p.opacity * clamp(7 / p.depth, .25, 1);
      const fontSize = Math.round(clamp((scale * .105 + p.size * .24) * p.perspective, 2.5, 8) * 2) / 2;
      if (!sizeBatches.has(fontSize)) sizeBatches.set(fontSize, { points: [], glow: [] });
      const batch = sizeBatches.get(fontSize);
      const drawable = { ...p, alpha };
      batch.points.push(drawable);
      if (p.glow) batch.glow.push(drawable);
    }
    for (const [fontSize, batch] of sizeBatches) {
      ctx.font = `${fontSize}px monospace`;
      for (const p of batch.points) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fillText(p.char, p.x, p.y);
      }
      if (batch.glow.length) {
        ctx.font = `${fontSize * 1.5}px monospace`;
        for (const p of batch.glow) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * .12;
          ctx.fillText(p.char, p.x, p.y);
        }
      }
    }
    ctx.globalAlpha = 1;

    const reveal = ease((elapsed - 2500) / 1500);
    if (reveal > .01) drawTagText(time, reveal);
    animateCaptions(time);
    requestAnimationFrame(render);
  }

  function drawTagText(time, reveal) {
    const dx = 0, dy = 3.04 - 2.67;
    const p = project(.24 - dy * Math.sin(swing), 2.67 + dy * Math.cos(swing), 1.08, time);
    const alpha = clamp(reveal, 0, 1) * clamp(7 / p.depth, .25, 1);
    const fontSize = clamp(scale * .19 * p.perspective, 6, 10);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = palette.ribbonCream;
    ctx.font = `${fontSize}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`for ${recipient}`, p.x, p.y);
    ctx.globalAlpha = 1;
  }

  function animateCaptions(time) {
    if (!captionStart) captionStart = time + 2600;
    const write = (element, delay, speed) => {
      const full = element.dataset.copy;
      const shown = clamp(Math.floor((time - captionStart - delay) / speed), 0, full.length);
      element.textContent = full.slice(0, shown);
    };
    write(opening, 0, 44);
    write(closing, 1800, 53);
  }

  function replay() {
    startTime = performance.now();
    captionStart = 0;
    opening.textContent = "";
    closing.textContent = "";
    rotationX = -.15;
    rotationY = 0;
    velocityX = velocityY = swing = swingVelocity = 0;
    lastInteraction = startTime;
  }

  function pointerDown(event) {
    canvas.setPointerCapture(event.pointerId);
    const now = performance.now();
    if (lastTap && now - lastTap < 320) replay();
    lastTap = now;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, prevX: event.clientX, prevY: event.clientY };
    lastInteraction = now;
  }
  function pointerMove(event) {
    if (!activePointers.has(event.pointerId)) return;
    const previous = activePointers.get(event.pointerId);
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size > 1) {
      const positions = [...activePointers.values()];
      const distance = Math.hypot(positions[0].x - positions[1].x, positions[0].y - positions[1].y);
      if (pinchDistance) zoom = clamp(zoom * distance / pinchDistance, .72, 1.35);
      pinchDistance = distance;
      lastInteraction = performance.now();
      return;
    }
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.prevX;
    const dy = event.clientY - pointer.prevY;
    velocityY = dx * .0032;
    velocityX = dy * .0028;
    rotationY += velocityY;
    rotationX = clamp(rotationX + velocityX, -1.05, 1.05);
    pointer.prevX = event.clientX;
    pointer.prevY = event.clientY;
    swingVelocity += dx * .00009;
    lastInteraction = performance.now();
  }
  function pointerUp(event) {
    activePointers.delete(event.pointerId);
    pinchDistance = 0;
    if (pointer?.id === event.pointerId) {
      const remaining = activePointers.entries().next().value;
      pointer = remaining
        ? { id: remaining[0], x: remaining[1].x, y: remaining[1].y, prevX: remaining[1].x, prevY: remaining[1].y }
        : null;
    }
    lastInteraction = performance.now();
  }

  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("pointercancel", pointerUp);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom = clamp(zoom * (event.deltaY > 0 ? .93 : 1.07), .72, 1.35);
    lastInteraction = performance.now();
  }, { passive: false });
  document.querySelector("#replay").addEventListener("click", replay);
  window.addEventListener("resize", resize, { passive: true });

  buildBouquet();
  createMotes();
  resize();
  requestAnimationFrame(render);
})();
