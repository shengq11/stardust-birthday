(function () {
  const VERT_SRC = `
    attribute vec3 aPosition;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aPhase;

    uniform mat4 uMVP;
    uniform float uTime;
    uniform float uPointScale;
    uniform float uBeat;
    uniform float uBeatBoost;
    uniform float uUniverseScale;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec3 p = aPosition * uUniverseScale;

      // Living vertical cosmic flow + gentle 3D drift
      float driftY = sin(uTime * 1.15 + aPhase) * 0.055;
      float driftX = cos(uTime * 0.85 + aPhase * 1.3) * 0.025;
      p.y += driftY;
      p.x += driftX;

      // Real-time music beat breathing & vertical expansion
      float beatPulse = uBeat * uBeatBoost;
      p *= 1.0 + beatPulse * 0.085;
      p.y += sin(aPhase * 3.0 + uTime * 2.2) * beatPulse * 0.14;

      vec4 clipPos = uMVP * vec4(p, 1.0);
      gl_Position = clipPos;

      float depth = max(1.15, clipPos.w);
      float twinkle = 0.78 + 0.36 * sin(uTime * 2.9 + aPhase * 2.4);
      float beatSize = 1.0 + beatPulse * 0.42;
      gl_PointSize = clamp((aSize * uPointScale * twinkle * beatSize) / depth, 1.5, 42.0);

      vec3 boosted = aColor * (0.96 + 0.22 * sin(uTime * 1.8 + aPhase) + beatPulse * 0.32);
      vColor = clamp(boosted, 0.0, 1.3);
      vAlpha = clamp(twinkle * (1.22 - depth * 0.024), 0.24, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 c = gl_PointCoord - vec2(0.5);
      float d = length(c);
      if (d > 0.5) discard;

      // Crisp star core + rich neon halo tuned to avoid additive white blowout
      float core = exp(-d * d * 34.0);
      float innerBloom = exp(-d * d * 9.5) * 0.65;
      float outerHalo = pow(max(0.0, 1.0 - d * 2.0), 2.0) * 0.38;
      float intensity = clamp(core * 0.88 + innerBloom + outerHalo, 0.0, 1.0);

      vec3 neonCol = clamp(vColor, 0.0, 1.0) * 1.08;
      vec3 finalCol = mix(neonCol, vec3(1.0), core * 0.16);

      gl_FragColor = vec4(finalCol, intensity * vAlpha * 0.68);
    }
  `;

  function makePerspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0
    ]);
  }

  function multiplyMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[0 * 4 + row] * b[col * 4 + 0] +
          a[1 * 4 + row] * b[col * 4 + 1] +
          a[2 * 4 + row] * b[col * 4 + 2] +
          a[3 * 4 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  function makeViewMatrix(rotX, rotY, camZ) {
    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    const cy = Math.cos(rotY), sy = Math.sin(rotY);

    const rY = new Float32Array([
      cy, 0, -sy, 0,
      0, 1, 0, 0,
      sy, 0, cy, 0,
      0, 0, 0, 1
    ]);
    const rX = new Float32Array([
      1, 0, 0, 0,
      0, cx, sx, 0,
      0, -sx, cx, 0,
      0, 0, 0, 1
    ]);
    const tr = new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, -camZ, 1
    ]);
    return multiplyMat4(tr, multiplyMat4(rX, rY));
  }

  class StardustEngine {
    constructor(glCanvas, fxCanvas) {
      this.glCanvas = glCanvas;
      this.fxCanvas = fxCanvas;
      this.fxCtx = fxCanvas.getContext('2d');

      this.isMobile = window.innerWidth <= 820;
      this.count = this.isMobile ? 16000 : 28000;

      this.pos = new Float32Array(this.count * 3);
      this.targetPos = new Float32Array(this.count * 3);
      this.col = new Float32Array(this.count * 3);
      this.targetCol = new Float32Array(this.count * 3);
      this.size = new Float32Array(this.count);
      this.targetSize = new Float32Array(this.count);
      this.phase = new Float32Array(this.count);

      for (let i = 0; i < this.count; i++) {
        this.pos[i * 3] = (Math.random() - 0.5) * 14;
        this.pos[i * 3 + 1] = (Math.random() - 0.5) * 12;
        this.pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
        this.col[i * 3] = 0.2;
        this.col[i * 3 + 1] = 0.82;
        this.col[i * 3 + 2] = 1.0;
        this.size[i] = 1.1;
        this.phase[i] = Math.random() * Math.PI * 2;
      }

      // Camera state
      this.rotY = 0;
      this.rotX = 0.14;
      this.targetRotY = 0;
      this.targetRotX = 0.14;
      this.camZ = 9.8;
      this.targetCamZ = 9.8;
      this.autoSpinSpeed = 0;
      this.swirlPulse = 0;

      // Beat reactivity & smooth galaxy zoom-scale animation
      this.beatEnergy = 0;
      this.beatBoost = 0.45;
      this.universeScale = 1.0;
      this.targetUniverseScale = 1.0;

      // Scene FX state
      this.theme = window.StardustConfig.THEMES.neon;
      this.showMeteors = false;
      this.showHeartFirework = false;
      this.showStarCore = false;
      this.hideCoreForCloseup = false;
      this.coreIgnited = false;
      this.coreAnchorY = 0.08;
      this.coreScreenPos = null;

      this.meteors = [];
      this.fireworks = [];
      this.shockwaves = [];
      this.wandSparks = [];
      this.morphStreaks = [];

      this.time = 0;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.mvp = new Float32Array(16);

      this.useWebGL = this.initWebGL();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    initWebGL() {
      const gl = this.glCanvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        powerPreference: 'high-performance'
      });
      if (!gl) return false;
      this.gl = gl;

      const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return false;

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

      this.prog = prog;
      gl.useProgram(prog);

      this.locPos = gl.getAttribLocation(prog, 'aPosition');
      this.locCol = gl.getAttribLocation(prog, 'aColor');
      this.locSize = gl.getAttribLocation(prog, 'aSize');
      this.locPhase = gl.getAttribLocation(prog, 'aPhase');
      this.uMVP = gl.getUniformLocation(prog, 'uMVP');
      this.uTime = gl.getUniformLocation(prog, 'uTime');
      this.uPointScale = gl.getUniformLocation(prog, 'uPointScale');
      this.uBeat = gl.getUniformLocation(prog, 'uBeat');
      this.uBeatBoost = gl.getUniformLocation(prog, 'uBeatBoost');
      this.uUniverseScale = gl.getUniformLocation(prog, 'uUniverseScale');

      this.bufPos = gl.createBuffer();
      this.bufCol = gl.createBuffer();
      this.bufSize = gl.createBuffer();
      this.bufPhase = gl.createBuffer();

      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPhase);
      gl.bufferData(gl.ARRAY_BUFFER, this.phase, gl.STATIC_DRAW);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.disable(gl.DEPTH_TEST);
      return true;
    }

    compileShader(gl, type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.glCanvas.width = Math.floor(this.width * this.dpr);
      this.glCanvas.height = Math.floor(this.height * this.dpr);
      this.fxCanvas.width = Math.floor(this.width * this.dpr);
      this.fxCanvas.height = Math.floor(this.height * this.dpr);

      if (this.useWebGL) {
        this.gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
      }
    }

    setTheme(themeObj) {
      this.theme = themeObj;
    }

    setBeat(energy, boost = 0.5) {
      this.beatEnergy = energy;
      this.beatBoost = boost;
    }

    setUniverseScale(targetScale, immediateScale = null) {
      if (immediateScale !== null) {
        this.universeScale = immediateScale;
      }
      this.targetUniverseScale = targetScale;
    }

    morphTo(cloud, options = {}) {
      this.targetPos.set(cloud.positions);
      this.targetCol.set(cloud.colors);
      this.targetSize.set(cloud.sizes);
      this.swirlPulse = options.swirl !== undefined ? options.swirl : 0.55;
      this.spawnMorphStreaks(28);
    }

    spawnMorphStreaks(count = 24) {
      const palette = this.theme.meteor;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 6.5;
        this.morphStreaks.push({
          x: this.width * (0.35 + Math.random() * 0.3),
          y: this.height * (0.35 + Math.random() * 0.3),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          color: palette[i % palette.length]
        });
      }
    }

    setCameraTarget(rotX, rotY, camZ, autoSpin = 0) {
      this.targetRotX = rotX;
      this.targetRotY = rotY;
      this.targetCamZ = camZ;
      this.autoSpinSpeed = autoSpin;
    }

    spawnFirework(nx, ny, burstCount = 72, withRing = true) {
      const cx = nx * this.width;
      const cy = ny * this.height;
      const palette = this.theme.meteor;
      for (let i = 0; i < burstCount; i++) {
        const angle = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.14;
        const speed = 2.0 + Math.random() * 6.4;
        this.fireworks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.011 + Math.random() * 0.011,
          color: palette[i % palette.length]
        });
      }
      if (withRing) {
        this.shockwaves.push({
          x: cx,
          y: cy,
          r: 12,
          maxR: Math.min(this.width, this.height) * (0.18 + Math.random() * 0.14),
          alpha: 0.95,
          color: this.theme.shockwave
        });
      }
    }

    addWandSpark(x, y) {
      const palette = this.theme.meteor;
      for (let i = 0; i < 3; i++) {
        this.wandSparks.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5 - 0.45,
          life: 1,
          size: 2.0 + Math.random() * 3.0,
          color: palette[i % palette.length]
        });
      }
    }

    project3D(x, y, z) {
      const m = this.mvp;
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const cz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw <= 0.1) return null;
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      return {
        x: (ndcX * 0.5 + 0.5) * this.width,
        y: (0.5 - ndcY * 0.5) * this.height,
        depth: cw,
        scale: Math.max(0.32, Math.min(1.85, 9.6 / cw)),
        ndcZ: cz / cw
      };
    }

    hitTestStarCore(clientX, clientY) {
      if (!this.showStarCore || this.hideCoreForCloseup || !this.coreScreenPos) return false;
      const d = Math.hypot(clientX - this.coreScreenPos.x, clientY - this.coreScreenPos.y);
      return d <= 52;
    }

    update(dt) {
      this.time += dt;

      this.targetRotY += this.autoSpinSpeed * dt;
      this.rotY += (this.targetRotY - this.rotY) * Math.min(1, dt * 4.2);
      this.rotX += (this.targetRotX - this.rotX) * Math.min(1, dt * 4.2);
      this.camZ += (this.targetCamZ - this.camZ) * Math.min(1, dt * 3.2);
      this.universeScale += (this.targetUniverseScale - this.universeScale) * Math.min(1, dt * 2.8);

      const aspect = Math.max(0.4, this.width / Math.max(1, this.height));
      const fov = this.width < 820 ? (60 * Math.PI) / 180 : (48 * Math.PI) / 180;
      const proj = makePerspective(fov, aspect, 0.1, 80);
      const view = makeViewMatrix(this.rotX, this.rotY, this.camZ);
      this.mvp = multiplyMat4(proj, view);

      const morphEase = Math.min(1, dt * 3.9);
      const swirl = this.swirlPulse;
      this.swirlPulse *= Math.pow(0.08, dt);

      const pos = this.pos;
      const tPos = this.targetPos;
      const col = this.col;
      const tCol = this.targetCol;
      const sz = this.size;
      const tSz = this.targetSize;

      for (let i = 0; i < this.count; i++) {
        const i3 = i * 3;
        pos[i3] += (tPos[i3] - pos[i3]) * morphEase;
        pos[i3 + 1] += (tPos[i3 + 1] - pos[i3 + 1]) * morphEase;
        pos[i3 + 2] += (tPos[i3 + 2] - pos[i3 + 2]) * morphEase;

        if (swirl > 0.01) {
          const px = pos[i3];
          const pz = pos[i3 + 2];
          const ang = swirl * 0.072;
          pos[i3] = px * Math.cos(ang) - pz * Math.sin(ang);
          pos[i3 + 2] = px * Math.sin(ang) + pz * Math.cos(ang);
        }

        col[i3] += (tCol[i3] - col[i3]) * morphEase;
        col[i3 + 1] += (tCol[i3 + 1] - col[i3 + 1]) * morphEase;
        col[i3 + 2] += (tCol[i3 + 2] - col[i3 + 2]) * morphEase;
        sz[i] += (tSz[i] - sz[i]) * morphEase;
      }

      this.renderParticles();
      this.renderFX(dt);
    }

    renderParticles() {
      if (this.useWebGL) {
        const gl = this.gl;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(this.prog);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPos);
        gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.locPos);
        gl.vertexAttribPointer(this.locPos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufCol);
        gl.bufferData(gl.ARRAY_BUFFER, this.col, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.locCol);
        gl.vertexAttribPointer(this.locCol, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSize);
        gl.bufferData(gl.ARRAY_BUFFER, this.size, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.locSize);
        gl.vertexAttribPointer(this.locSize, 1, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPhase);
        gl.enableVertexAttribArray(this.locPhase);
        gl.vertexAttribPointer(this.locPhase, 1, gl.FLOAT, false, 0, 0);

        gl.uniformMatrix4fv(this.uMVP, false, this.mvp);
        gl.uniform1f(this.uTime, this.time);
        const baseScale = (this.width < 820 ? 32 : 40) * this.dpr;
        gl.uniform1f(this.uPointScale, baseScale);
        gl.uniform1f(this.uBeat, this.beatEnergy);
        gl.uniform1f(this.uBeatBoost, this.beatBoost);
        gl.uniform1f(this.uUniverseScale, this.universeScale);

        gl.drawArrays(gl.POINTS, 0, this.count);
      } else {
        const ctx = this.glCanvas.getContext('2d');
        if (!ctx) return;
        ctx.save();
        ctx.scale(this.dpr, this.dpr);
        ctx.clearRect(0, 0, this.width, this.height);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.count; i += 5) {
          const i3 = i * 3;
          const p = this.project3D(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2]);
          if (!p) continue;
          const r = Math.min(255, Math.floor(this.col[i3] * 255));
          const g = Math.min(255, Math.floor(this.col[i3 + 1] * 255));
          const b = Math.min(255, Math.floor(this.col[i3 + 2] * 255));
          const rad = Math.max(1.0, this.size[i] * p.scale * 1.5);
          ctx.fillStyle = `rgba(${r},${g},${b},0.72)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    renderFX(dt) {
      const ctx = this.fxCtx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Vibrant Neon Meteor Rain
      if (this.showMeteors && this.meteors.length < 90 && Math.random() < 0.78) {
        const palette = this.theme.meteor;
        this.meteors.push({
          x: Math.random() * this.width,
          y: -30 - Math.random() * 120,
          vx: (Math.random() - 0.5) * 1.1,
          vy: 3.8 + Math.random() * 5.0,
          len: 32 + Math.random() * 44,
          w: 1.8 + Math.random() * 2.6,
          alpha: 0.65 + Math.random() * 0.35,
          color: palette[Math.floor(Math.random() * palette.length)]
        });
      }

      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.x += m.vx;
        m.y += m.vy;
        if (!this.showMeteors) m.alpha -= dt * 1.5;
        if (m.y > this.height + 60 || m.alpha <= 0) {
          this.meteors.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 8, m.y - m.len);
        grad.addColorStop(0, m.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = m.alpha;
        ctx.strokeStyle = grad;
        ctx.lineWidth = m.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 6, m.y - m.len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 2. Morph Energy Streaks
      for (let i = this.morphStreaks.length - 1; i >= 0; i--) {
        const s = this.morphStreaks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.life -= dt * 1.8;
        if (s.life <= 0) {
          this.morphStreaks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.life * 0.85;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 5, s.y - s.vy * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 3. Top-right Neon Heart Firework
      if (this.showHeartFirework) {
        const hx = this.width * (this.width < 820 ? 0.84 : 0.90);
        const hy = this.height * 0.23;
        const pulse = 1 + Math.sin(this.time * 3.1) * 0.07 + this.beatEnergy * 0.14;
        const scale = (this.width < 820 ? 2.2 : 3.3) * pulse;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.shadowColor = this.theme.heart;
        ctx.shadowBlur = 28;
        ctx.strokeStyle = this.theme.heart;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let t = 0; t <= Math.PI * 2 + 0.1; t += 0.08) {
          const px = 16 * Math.pow(Math.sin(t), 3) * (scale * 0.35);
          const py = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * (scale * 0.35);
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 79, 163, 0.24)';
        ctx.fill();
        ctx.fillStyle = '#fff5fb';
        ctx.beginPath();
        ctx.arc(0, 2, scale * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Radial Starburst Fireworks
      for (let i = this.fireworks.length - 1; i >= 0; i--) {
        const f = this.fireworks[i];
        f.x += f.vx;
        f.y += f.vy;
        f.vx *= 0.975;
        f.vy = f.vy * 0.975 + 0.035;
        f.life -= f.decay;
        if (f.life <= 0) {
          this.fireworks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, f.life);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x - f.vx * 3.8, f.y - f.vy * 3.8);
        ctx.stroke();
      }

      // 5. Shockwave Rings
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.r += (s.maxR - s.r) * 0.08 + 1.8;
        s.alpha -= dt * 0.88;
        if (s.alpha <= 0) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 6. Radiant Vertical Light Pillar & Pulsing Star Core (beat-reactive!)
      if (this.showStarCore && !this.hideCoreForCloseup) {
        this.drawStarCore(ctx);
      } else {
        this.coreScreenPos = null;
      }

      // 7. Magic Wand Sparkle Trail
      for (let i = this.wandSparks.length - 1; i >= 0; i--) {
        const w = this.wandSparks[i];
        w.x += w.vx;
        w.y += w.vy;
        w.life -= dt * 1.9;
        if (w.life <= 0) {
          this.wandSparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = w.life;
        ctx.fillStyle = w.color;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.size * w.life, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawStarCore(ctx) {
      const p = this.project3D(0, this.coreAnchorY, 0);
      if (!p) {
        this.coreScreenPos = null;
        return;
      }
      this.coreScreenPos = { x: p.x, y: p.y };

      const beatK = this.beatEnergy * this.beatBoost;
      const pulse = 0.88 + 0.16 * Math.sin(this.time * (this.coreIgnited ? 7.5 : 3.2)) + beatK * 0.35;
      const baseR = (this.coreIgnited ? 60 : 32) * p.scale * pulse;
      const c1 = this.coreIgnited ? '#ffd166' : this.theme.meteor[0];
      const c2 = this.coreIgnited ? '#ff4fa3' : this.theme.meteor[1];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Tall Vertical Golden-Cyan Polar Light Beam piercing UP & DOWN (matches approved preview!)
      const pillarH = Math.min(this.height * 0.56, (this.coreIgnited ? 420 : 280) * p.scale * (1 + beatK * 0.4));
      const pillarW = (this.coreIgnited ? 28 : 16) * p.scale * (1 + beatK * 0.25);
      const beamGrad = ctx.createLinearGradient(p.x, p.y - pillarH, p.x, p.y + pillarH);
      beamGrad.addColorStop(0, 'rgba(0, 229, 255, 0)');
      beamGrad.addColorStop(0.28, 'rgba(0, 229, 255, 0.28)');
      beamGrad.addColorStop(0.45, 'rgba(255, 209, 102, 0.45)');
      beamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
      beamGrad.addColorStop(0.55, 'rgba(255, 209, 102, 0.45)');
      beamGrad.addColorStop(0.72, 'rgba(168, 85, 247, 0.28)');
      beamGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, pillarW, pillarH, 0, 0, Math.PI * 2);
      ctx.fill();

      // Atmospheric bloom halo
      const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, baseR * 2.1);
      halo.addColorStop(0, '#ffffff');
      halo.addColorStop(0.22, c1);
      halo.addColorStop(0.55, c2);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = this.coreIgnited ? 0.92 : 0.68;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, baseR * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // 4-point diamond star flare rays
      const rayLen = baseR * (this.coreIgnited ? 2.5 : 1.45);
      ctx.globalAlpha = this.coreIgnited ? 0.95 : 0.76;
      const drawRay = (angle, len, thick) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);
        const g = ctx.createLinearGradient(-len, 0, len, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, '#ffffff');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawRay(0, rayLen, this.coreIgnited ? 3.2 : 1.9);
      drawRay(Math.PI / 2, rayLen * 1.35, this.coreIgnited ? 3.2 : 1.9);
      if (this.coreIgnited) {
        drawRay(Math.PI / 4, rayLen * 0.68, 1.8);
        drawRay(-Math.PI / 4, rayLen * 0.68, 1.8);
      }

      if (!this.coreIgnited) {
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(this.time * 4);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22 + Math.sin(this.time * 3) * 4 + beatK * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  window.StardustEngine = StardustEngine;
})();
