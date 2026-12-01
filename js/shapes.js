(function () {
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function themeColorAt(theme, u, goldBoost = 0) {
    const t = Math.max(0, Math.min(1, u));
    let r, g, b;
    if (t < 0.5) {
      const k = t * 2;
      r = lerp(theme.left[0], theme.mid[0], k);
      g = lerp(theme.left[1], theme.mid[1], k);
      b = lerp(theme.left[2], theme.mid[2], k);
    } else {
      const k = (t - 0.5) * 2;
      r = lerp(theme.mid[0], theme.right[0], k);
      g = lerp(theme.mid[1], theme.right[1], k);
      b = lerp(theme.mid[2], theme.right[2], k);
    }
    if (goldBoost > 0 && theme.gold) {
      r = lerp(r, theme.gold[0], goldBoost);
      g = lerp(g, theme.gold[1], goldBoost);
      b = lerp(b, theme.gold[2], goldBoost);
    }
    return [r, g, b];
  }

  function sampleDigitPoints(digitStr, count, theme) {
    const off = document.createElement('canvas');
    const w = 560;
    const h = 560;
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');

    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 370px "Segoe UI", "PingFang SC", "Helvetica Neue", Arial, sans-serif';

    ctx.lineWidth = 18;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(digitStr, w / 2, h / 2 + 12);
    const strokeData = ctx.getImageData(0, 0, w, h).data;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(digitStr, w / 2, h / 2 + 12);
    const fillData = ctx.getImageData(0, 0, w, h).data;

    const edgePts = [];
    const fillPts = [];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const idx = (y * w + x) * 4 + 3;
        const sa = strokeData[idx];
        const fa = fillData[idx];
        if (sa > 90 && fa < 130) edgePts.push(x, y);
        else if (fa > 110) fillPts.push(x, y);
      }
    }

    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nEdge = Math.floor(count * 0.32);
    const nFill = Math.floor(count * 0.34);
    const nHalo = Math.floor(count * 0.18);
    const numEdge = Math.floor(edgePts.length / 2);
    const numFill = Math.floor(fillPts.length / 2);
    const scale = 3.1;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nEdge && numEdge > 0) {
        const p = Math.floor(Math.random() * numEdge) * 2;
        const nx = (edgePts[p] / w - 0.5) * 2;
        const ny = -(edgePts[p + 1] / h - 0.5) * 2;
        x = nx * scale + (Math.random() - 0.5) * 0.04;
        y = ny * scale + (Math.random() - 0.5) * 0.04;
        z = (Math.random() - 0.5) * 0.28 + 0.14;
        const u = Math.max(0, Math.min(1, (ny + 0.78) * 0.65 + (nx + 0.6) * 0.22));
        c = themeColorAt(theme, u, Math.random() > 0.76 ? 0.85 : 0.0);
        s = 1.15 + Math.random() * 1.55;
      } else if (i < nEdge + nFill && numFill > 0) {
        const p = Math.floor(Math.random() * numFill) * 2;
        const nx = (fillPts[p] / w - 0.5) * 2;
        const ny = -(fillPts[p + 1] / h - 0.5) * 2;
        x = nx * scale + (Math.random() - 0.5) * 0.06;
        y = ny * scale + (Math.random() - 0.5) * 0.06;
        z = (Math.random() - 0.5) * 0.55;
        const u = Math.max(0, Math.min(1, (nx + 0.7) * 0.55 + (ny + 0.7) * 0.35));
        c = themeColorAt(theme, u, Math.random() > 0.88 ? 0.6 : 0.0);
        s = 0.85 + Math.random() * 1.3;
      } else if (i < nEdge + nFill + nHalo) {
        const isInner = i % 2 === 0;
        const angle = Math.random() * Math.PI * 2;
        const r = (isInner ? 2.68 : 3.22) + (Math.random() - 0.5) * 0.14;
        const rx = Math.cos(angle) * r;
        const ry = Math.sin(angle) * r;
        const tilt = isInner ? 0.32 : -0.26;
        x = rx;
        y = ry * Math.cos(tilt);
        z = ry * Math.sin(tilt) - 0.35;
        const u = (Math.sin(angle) + 1) * 0.5;
        c = themeColorAt(theme, u, isInner ? (Math.random() > 0.72 ? 0.9 : 0.0) : 0.15);
        s = 0.85 + Math.random() * 1.45;
      } else {
        // Full vertical 3D volumetric starfield above & below
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 3.8 + Math.random() * 9.5;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.3;
        y = rad * Math.cos(phi) * 1.1;
        z = rad * Math.sin(phi) * Math.sin(theta) - 1.2;
        c = themeColorAt(theme, Math.random(), Math.random() > 0.72 ? 0.72 : 0.0);
        s = 0.65 + Math.random() * 1.5;
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function sampleTextPoints(text, count, theme, options = {}) {
    if (options.isDigit) {
      return sampleDigitPoints(text, count, theme);
    }

    const off = document.createElement('canvas');
    const chars = [...text];
    const len = Math.max(1, chars.length);
    const w = len > 4 ? 1560 : 1200;
    const h = 420;
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const fontSize = len <= 4 ? 220 : Math.max(135, Math.floor(1180 / len));
    ctx.font = `700 ${fontSize}px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif`;
    if (len > 4) {
      // Evenly space characters so 5-6 char phrases like "老己生日快乐" stay crisp & legible
      const padX = w * 0.09;
      const stepX = (w - padX * 2) / len;
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, padX + stepX * (idx + 0.5), h / 2 + 6);
      });
    } else {
      ctx.fillText(text, w / 2, h / 2 + 6);
    }

    const img = ctx.getImageData(0, 0, w, h).data;
    const candidates = [];
    const stride = len > 4 ? 3 : 3;
    for (let y = 0; y < h; y += stride) {
      for (let x = 0; x < w; x += stride) {
        const a = img[(y * w + x) * 4 + 3];
        if (a > 90) candidates.push(x, y);
      }
    }

    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const numCand = Math.floor(candidates.length / 2);
    const coreCount = Math.floor(count * (len > 4 ? 0.68 : 0.76));
    const scaleX = len > 4 ? 5.85 : 4.95;
    const scaleY = len > 4 ? 1.65 : 1.88;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      if (i < coreCount && numCand > 0) {
        const pick = Math.floor(Math.random() * numCand) * 2;
        const nx = (candidates[pick] / w - 0.5) * 2;
        const ny = -(candidates[pick + 1] / h - 0.5) * 2;
        pos[i3] = nx * scaleX + (Math.random() - 0.5) * 0.032;
        pos[i3 + 1] = ny * scaleY + (Math.random() - 0.5) * 0.032;
        pos[i3 + 2] = (Math.random() - 0.5) * 0.28;

        const u = Math.max(0, Math.min(1, (nx + 0.85) / 1.7));
        const goldBoost = Math.random() > 0.84 ? 0.8 : 0.0;
        const c = themeColorAt(theme, u, goldBoost);
        col[i3] = c[0];
        col[i3 + 1] = c[1];
        col[i3 + 2] = c[2];
        sz[i] = len > 4 ? (0.52 + Math.random() * 0.72) : (0.72 + Math.random() * 1.1);
      } else {
        // Rich vertical upper & lower stardust grains framing the text
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 3.8 + Math.random() * 9.2;
        pos[i3] = rad * Math.sin(phi) * Math.cos(theta) * 1.35;
        pos[i3 + 1] = rad * Math.cos(phi) * 1.12;
        pos[i3 + 2] = rad * Math.sin(phi) * Math.sin(theta) - 1.4;

        const c = themeColorAt(theme, Math.random(), Math.random() > 0.7 ? 0.72 : 0.0);
        col[i3] = c[0];
        col[i3 + 1] = c[1];
        col[i3 + 2] = c[2];
        sz[i] = 0.65 + Math.random() * 1.55;
      }
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  /**
   * FULL-3D VOLUMETRIC UPPER & LOWER NEON GALAXY UNIVERSE (NOT a flat horizontal disc!)
   * Layer A: Radiant Star Core + Vertical Polar Light Pillar (piercing high up & deep down)
   * Layer B: Sweeping 4-Arm Neon Spiral Galaxy
   * Layer C: Vertical Golden-Cyan Double-Helix Stardust River (y = -4.8 .. +4.8)
   * Layer D: Upper & Lower Vertical Neon Aurora Particle Curtains (flowing above & below)
   * Layer E: Full-Sphere 3D Volumetric Sparkling Bokeh Grains above, around, and below
   */
  function buildNeonGalaxy(count, theme) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nPillar = Math.floor(count * 0.11);
    const nSpiral = Math.floor(count * 0.28);
    const nHelix = Math.floor(count * 0.19);
    const nAurora = Math.floor(count * 0.22);
    const arms = 4;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nPillar) {
        // Layer A: Center core + tall vertical golden-cyan light pillar piercing UP & DOWN
        if (i % 3 === 0) {
          const rad = Math.pow(Math.random(), 0.65) * 1.05;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          x = rad * Math.sin(phi) * Math.cos(theta);
          y = rad * Math.cos(phi) * 0.85;
          z = rad * Math.sin(phi) * Math.sin(theta);
          c = themeColorAt(theme, 0.25 + Math.random() * 0.4, 0.72);
          s = 1.2 + Math.random() * 1.8;
        } else {
          // Tall vertical beam from y = -4.8 to +4.8
          const h = (Math.random() - 0.5) * 9.6;
          const beamR = (0.08 + Math.pow(Math.abs(h) / 4.8, 1.4) * 0.65) * Math.sqrt(Math.random());
          const a = Math.random() * Math.PI * 2;
          x = Math.cos(a) * beamR;
          y = h;
          z = Math.sin(a) * beamR;
          const u = (h + 4.8) / 9.6;
          c = themeColorAt(theme, u * 0.6, Math.random() > 0.52 ? 0.85 : 0.15);
          s = 0.9 + Math.random() * 1.6;
        }
      } else if (i < nPillar + nSpiral) {
        // Layer B: Sweeping 4-arm 3D spiral galaxy with thick undulating wave
        const arm = i % arms;
        const dist = 0.65 + Math.pow(Math.random(), 0.74) * 4.15;
        const angle = (arm / arms) * Math.PI * 2 + dist * 1.45 + (Math.random() - 0.5) * (0.28 + dist * 0.11);
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
        const wave = Math.sin(dist * 1.35 + arm * 1.4) * 0.42;
        y = wave + (Math.random() - 0.5) * (0.95 / (1 + dist * 0.25));

        const u = Math.max(0, Math.min(1, 1.0 - (dist - 0.5) / 4.3));
        c = themeColorAt(theme, u, Math.random() > 0.82 ? 0.85 : 0.0);
        s = 0.95 + Math.random() * 1.75;
      } else if (i < nPillar + nSpiral + nHelix) {
        // Layer C: Vertical Double-Helix Golden-Cyan Stardust River spiraling TOP <-> BOTTOM
        const strand = i % 2;
        const t = Math.random(); // 0 bottom -> 1 top
        const yVal = -4.6 + t * 9.2;
        const turns = t * Math.PI * 5.2 + strand * Math.PI;
        // Swells gracefully in middle and flares out at top & bottom
        const rBase = 0.95 + Math.abs(Math.sin(t * Math.PI * 2.0)) * 1.15 + Math.pow(Math.abs(t - 0.5) * 2, 2.0) * 1.3;
        const r = rBase + (Math.random() - 0.5) * 0.34;
        x = Math.cos(turns) * r;
        z = Math.sin(turns) * r;
        y = yVal + (Math.random() - 0.5) * 0.24;

        c = strand === 0
          ? themeColorAt(theme, 0.12 + t * 0.35, Math.random() > 0.45 ? 0.88 : 0.2)
          : themeColorAt(theme, 0.55 + t * 0.45, Math.random() > 0.78 ? 0.7 : 0.0);
        s = 1.05 + Math.random() * 1.75;
      } else if (i < nPillar + nSpiral + nHelix + nAurora) {
        // Layer D: Upper & Lower 3D Vertical Neon Aurora Curtains (both ABOVE and BELOW!)
        const isUpper = i % 2 === 0;
        const angle = Math.random() * Math.PI * 2;
        const waveR = 3.55 + Math.sin(angle * 3.0) * 0.75 + (Math.random() - 0.5) * 0.55;
        x = Math.cos(angle) * waveR;
        z = Math.sin(angle) * waveR;
        // Vertical ribbon strands hanging in upper sky (+1.3 .. +5.0) and lower abyss (-5.0 .. -1.3)
        const vT = Math.random();
        const curtainShift = Math.sin(angle * 4.0) * 0.45;
        y = isUpper
          ? (1.25 + vT * 3.85 + curtainShift)
          : (-1.25 - vT * 3.85 + curtainShift);

        const u = (Math.sin(angle * 2.0 + vT) + 1) * 0.5;
        c = themeColorAt(theme, u, Math.random() > 0.82 ? 0.75 : 0.0);
        s = 0.95 + Math.random() * 1.85;
      } else {
        // Layer E: Full-Sphere 3D Volumetric Sparkling Bokeh Grains (above, around & below!)
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 2.4 + Math.pow(Math.random(), 0.7) * 9.2;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.25;
        y = rad * Math.cos(phi) * 1.15;
        z = rad * Math.sin(phi) * Math.sin(theta);

        c = themeColorAt(theme, Math.random(), Math.random() > 0.65 ? 0.85 : 0.0);
        // Mix of fine stardust and eye-catching glowing bokeh particles
        s = Math.random() > 0.82 ? (2.1 + Math.random() * 2.0) : (0.7 + Math.random() * 1.45);
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function buildCyberTree(count, theme) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nBody = Math.floor(count * 0.46);
    const nRibbon = Math.floor(count * 0.18);
    const nStar = Math.floor(count * 0.06);
    const nRings = Math.floor(count * 0.14);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nBody) {
        const h = Math.random();
        const tierWave = 1 + 0.12 * Math.sin(h * Math.PI * 12);
        const maxR = (1 - h) * 2.25 * tierWave;
        const r = Math.pow(Math.random(), 0.45) * maxR;
        const angle = Math.random() * Math.PI * 2;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = -2.0 + h * 4.15;
        c = themeColorAt(theme, h, Math.random() > 0.85 ? 0.85 : 0.0);
        s = 0.85 + Math.random() * 1.5;
      } else if (i < nBody + nRibbon) {
        const strand = i % 2;
        const t = Math.random();
        const angle = t * Math.PI * 10 + strand * Math.PI;
        const r = (1 - t) * 2.35 + 0.12;
        x = Math.cos(angle) * r + (Math.random() - 0.5) * 0.08;
        z = Math.sin(angle) * r + (Math.random() - 0.5) * 0.08;
        y = -1.95 + t * 4.1 + (Math.random() - 0.5) * 0.07;
        c = strand === 0 ? themeColorAt(theme, 0.95, 0.85) : themeColorAt(theme, 0.1, 0.2);
        s = 1.25 + Math.random() * 1.6;
      } else if (i < nBody + nRibbon + nStar) {
        const angle = Math.random() * Math.PI * 2;
        const pointMod = 0.2 + 0.36 * Math.pow(Math.abs(Math.cos(angle * 2.5)), 2.5);
        const rad = Math.random() * pointMod;
        x = Math.cos(angle) * rad;
        y = 2.35 + Math.sin(angle) * rad;
        z = (Math.random() - 0.5) * 0.18;
        c = theme.gold || [1.0, 0.88, 0.4];
        s = 1.3 + Math.random() * 1.8;
      } else if (i < nBody + nRibbon + nStar + nRings) {
        const ringBand = i % 3;
        const r = [2.7, 3.55, 4.4][ringBand] + (Math.random() - 0.5) * 0.22;
        const angle = Math.random() * Math.PI * 2;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = -2.05 + (Math.random() - 0.5) * 0.16;
        c = themeColorAt(theme, ringBand / 2, 0.2);
        s = 0.8 + Math.random() * 1.4;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 3.2 + Math.random() * 9.2;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.25;
        y = rad * Math.cos(phi) * 1.15;
        z = rad * Math.sin(phi) * Math.sin(theta);
        c = themeColorAt(theme, Math.random(), Math.random() > 0.7 ? 0.72 : 0.0);
        s = 0.65 + Math.random() * 1.5;
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function buildHeartAndRings(count, theme) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nHeart = Math.floor(count * 0.54);
    const nRings = Math.floor(count * 0.24);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nHeart) {
        const t = Math.random() * Math.PI * 2;
        const layer = Math.pow(Math.random(), 0.4);
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        const depth = (Math.random() - 0.5) * 11.5 * Math.sqrt(Math.max(0.14, 1 - layer * 0.52));
        x = (hx / 6.8) * layer + (Math.random() - 0.5) * 0.08;
        y = (hy / 6.8) * layer + 0.15 + (Math.random() - 0.5) * 0.08;
        z = depth / 5.8;

        const u = Math.max(0, Math.min(1, (y + 2.3) / 4.4));
        c = themeColorAt(theme, u, Math.random() > 0.8 ? 0.75 : 0.0);
        s = 0.95 + Math.random() * 1.65;
      } else if (i < nHeart + nRings) {
        const band = i % 3;
        const baseR = [3.1, 3.85, 4.6][band];
        const angle = Math.random() * Math.PI * 2;
        const r = baseR + (Math.random() - 0.5) * 0.2;
        const tilt = band === 0 ? 0.55 : band === 1 ? -0.45 : 0.12;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r * Math.cos(tilt);
        y = Math.sin(angle) * r * Math.sin(tilt);
        c = themeColorAt(theme, (Math.cos(angle) + 1) * 0.5, 0.2);
        s = 0.8 + Math.random() * 1.4;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 3.0 + Math.random() * 9.2;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.25;
        y = rad * Math.cos(phi) * 1.15;
        z = rad * Math.sin(phi) * Math.sin(theta);
        c = themeColorAt(theme, Math.random(), 0.45);
        s = 0.65 + Math.random() * 1.5;
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function buildSaturnPlanet(count, theme) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nCore = Math.floor(count * 0.42);
    const nRings = Math.floor(count * 0.38);
    const tilt = 0.42;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nCore) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const r = 1.72 + (Math.random() - 0.5) * 0.08;
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.cos(phi) * 0.92;
        z = r * Math.sin(phi) * Math.sin(theta);
        const band = 0.5 + 0.5 * Math.sin(y * 3.8);
        c = themeColorAt(theme, band, Math.random() > 0.78 ? 0.72 : 0.0);
        s = 0.95 + Math.random() * 1.5;
      } else if (i < nCore + nRings) {
        const angle = Math.random() * Math.PI * 2;
        const ringT = Math.random();
        const r = ringT < 0.48
          ? 2.25 + ringT * 2.55
          : 3.72 + (ringT - 0.48) * 2.5;
        const rx = Math.cos(angle) * r;
        const ry = (Math.random() - 0.5) * 0.08;
        const rz = Math.sin(angle) * r;
        x = rx;
        y = ry * ct - rz * st;
        z = ry * st + rz * ct;
        c = themeColorAt(theme, (r - 2.2) / 3.0, Math.random() > 0.7 ? 0.6 : 0.0);
        s = 0.8 + Math.random() * 1.45;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 3.0 + Math.random() * 9.5;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.25;
        y = rad * Math.cos(phi) * 1.15;
        z = rad * Math.sin(phi) * Math.sin(theta);
        c = themeColorAt(theme, Math.random(), 0.45);
        s = 0.65 + Math.random() * 1.5;
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function buildNebulaExplosion(count, theme) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    const nArc = Math.floor(count * 0.28);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      let x, y, z, c, s;

      if (i < nArc) {
        const angle = Math.random() * Math.PI * 2;
        const r = 3.1 + Math.random() * 5.2;
        const tilt = (i % 2 === 0 ? 0.55 : -0.55);
        const rx = Math.cos(angle) * r * 1.2;
        const rz = Math.sin(angle) * r;
        x = rx;
        y = rz * Math.sin(tilt) + (Math.random() - 0.5) * 0.6;
        z = rz * Math.cos(tilt);
        c = themeColorAt(theme, (Math.sin(angle * 2) + 1) * 0.5, Math.random() > 0.65 ? 0.78 : 0.0);
        s = 1.0 + Math.random() * 2.1;
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 2.4 + Math.pow(Math.random(), 0.62) * 10.2;
        x = rad * Math.sin(phi) * Math.cos(theta) * 1.3;
        y = rad * Math.cos(phi) * 1.2;
        z = rad * Math.sin(phi) * Math.sin(theta);
        c = themeColorAt(theme, Math.random(), Math.random() > 0.7 ? 0.8 : 0.0);
        s = Math.random() > 0.8 ? (2.4 + Math.random() * 2.5) : (0.85 + Math.random() * 1.7);
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = c[0];
      col[i3 + 1] = c[1];
      col[i3 + 2] = c[2];
      sz[i] = s;
    }

    return { positions: pos, colors: col, sizes: sz };
  }

  function buildMainShape(shapeName, count, theme) {
    if (shapeName === 'tree') return buildCyberTree(count, theme);
    if (shapeName === 'heart') return buildHeartAndRings(count, theme);
    if (shapeName === 'saturn') return buildSaturnPlanet(count, theme);
    return buildNeonGalaxy(count, theme);
  }

  window.StardustShapes = {
    sampleTextPoints,
    buildMainShape,
    buildNebulaExplosion
  };
})();
