(function () {
  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  function dist2D(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function classifyGesture(lm) {
    const wrist = lm[0];
    const indexUp = dist2D(lm[8], wrist) > dist2D(lm[6], wrist) * 1.14;
    const middleUp = dist2D(lm[12], wrist) > dist2D(lm[10], wrist) * 1.14;
    const ringUp = dist2D(lm[16], wrist) > dist2D(lm[14], wrist) * 1.14;
    const pinkyUp = dist2D(lm[20], wrist) > dist2D(lm[18], wrist) * 1.14;
    const thumbUp = dist2D(lm[4], lm[17]) > dist2D(lm[3], lm[17]) * 1.12;

    const fourCount = (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);

    if (fourCount === 0 && !thumbUp) return { type: 'fist', label: '握拳', count: 0 };
    if (fourCount === 4 && thumbUp) return { type: 'palm', label: '手掌张开', count: 5 };
    if (fourCount === 4) return { type: 'digit', label: '数字 4', count: 4 };
    if (indexUp && middleUp && ringUp && !pinkyUp) return { type: 'digit', label: '数字 3', count: 3 };
    if (indexUp && middleUp && !ringUp && !pinkyUp) return { type: 'peace', label: '双指 / 2', count: 2 };
    if (indexUp && !middleUp && !ringUp && !pinkyUp) return { type: 'point', label: '食指 / 1', count: 1 };
    return { type: 'other', label: '手势识别中', count: fourCount };
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  class HandTracker {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.video = document.getElementById('webcam-video');
      this.canvas = document.getElementById('hand-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.placeholder = document.getElementById('cam-placeholder');
      this.liveDot = document.getElementById('cam-live-dot');
      this.fpsEl = document.getElementById('cam-fps');
      this.detectPill = document.getElementById('cam-detect-pill');
      this.hand1State = document.getElementById('hand1-state');
      this.hand2State = document.getElementById('hand2-state');
      this.hand1Bar = document.getElementById('hand1-bar');
      this.hand2Bar = document.getElementById('hand2-bar');

      this.active = false;
      this.stream = null;
      this.hands = null;
      this.rafId = null;
      this.frameCount = 0;
      this.lastFpsTime = performance.now();

      // Debounce & swipe tracking
      this.holdGesture = '';
      this.holdFrames = 0;
      this.palmHistory = [];
      this.busy = false;
    }

    async enable() {
      if (this.active) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.detectPill.textContent = '● 当前环境不支持摄像头';
        return false;
      }

      this.detectPill.textContent = '● 正在启动摄像头与模型…';
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
          audio: false
        });
        this.video.srcObject = this.stream;
        await this.video.play();

        this.video.classList.add('active');
        this.placeholder.classList.add('hidden');
        this.liveDot.classList.add('on');
        document.getElementById('cam-viewport').classList.add('cam-live');
        this.active = true;

        // Dynamically load MediaPipe Hands from CDN (graceful fallback if offline)
        try {
          await loadScriptOnce('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js');
          if (window.Hands) {
            this.hands = new window.Hands({
              locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
            });
            this.hands.setOptions({
              maxNumHands: 2,
              modelComplexity: 1,
              minDetectionConfidence: 0.65,
              minTrackingConfidence: 0.6
            });
            this.hands.onResults(res => this.onResults(res));
            this.detectPill.textContent = '● 手势识别就绪';
          }
        } catch (_) {
          this.detectPill.textContent = '● 摄像头已开（离线触控模式）';
        }

        this.loop();
        return true;
      } catch (err) {
        this.detectPill.textContent = '● 摄像头权限未授权，使用触控模式';
        return false;
      }
    }

    disable() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
      }
      this.video.srcObject = null;
      this.video.classList.remove('active');
      this.placeholder.classList.remove('hidden');
      this.liveDot.classList.remove('on');
      document.getElementById('cam-viewport').classList.remove('cam-live');
      this.fpsEl.textContent = 'TOUCH MODE';
      this.detectPill.textContent = '● 触控/鼠标就绪';
      this.hand1State.textContent = '拖拽旋转视角';
      this.hand2State.textContent = '点击交互 / 魔法棒';
      this.hand1Bar.style.width = '28%';
      this.hand2Bar.style.width = '28%';
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    async loop() {
      if (!this.active) return;
      this.frameCount++;
      const now = performance.now();
      if (now - this.lastFpsTime >= 600) {
        const fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsTime));
        this.fpsEl.textContent = `${fps} FPS`;
        this.frameCount = 0;
        this.lastFpsTime = now;
      }

      if (this.hands && !this.busy && this.video.readyState >= 2) {
        this.busy = true;
        try {
          await this.hands.send({ image: this.video });
        } catch (_) {}
        this.busy = false;
      }
      this.rafId = requestAnimationFrame(() => this.loop());
    }

    drawSkeleton(lm, strokeColor, dotColor) {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = strokeColor;
      ctx.shadowBlur = 8;

      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = lm[a];
        const pb = lm[b];
        ctx.beginPath();
        // Mirrored horizontally to match mirrored webcam preview
        ctx.moveTo((1 - pa.x) * w, pa.y * h);
        ctx.lineTo((1 - pb.x) * w, pb.y * h);
        ctx.stroke();
      }

      ctx.fillStyle = dotColor;
      for (const p of lm) {
        ctx.beginPath();
        ctx.arc((1 - p.x) * w, p.y * h, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    onResults(results) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const list = results.multiHandLandmarks || [];

      if (list.length === 0) {
        this.detectPill.textContent = '● 等待双手入画';
        this.hand1State.textContent = '未检测';
        this.hand2State.textContent = '未检测';
        this.hand1Bar.style.width = '8%';
        this.hand2Bar.style.width = '8%';
        this.holdFrames = 0;
        return;
      }

      this.detectPill.textContent = list.length >= 2 ? '● 双手已入画' : '● 单手识别中';

      const h1 = list[0];
      const g1 = classifyGesture(h1);
      this.drawSkeleton(h1, '#f9a8d4', '#fff1f2');
      this.hand1State.textContent = g1.label;

      let g2 = null;
      let h2 = null;
      if (list.length >= 2) {
        h2 = list[1];
        g2 = classifyGesture(h2);
        this.drawSkeleton(h2, '#fcd34d', '#fffbeb');
        this.hand2State.textContent = g2.label;
      } else {
        this.hand2State.textContent = '未检测';
        this.hand2Bar.style.width = '8%';
      }

      // First hand palm center controls camera rotation & zoom
      const palm1 = h1[9];
      const handSize = dist2D(h1[0], h1[9]);
      if (this.callbacks.onCameraControl) {
        this.callbacks.onCameraControl({
          x: 1 - palm1.x,
          y: palm1.y,
          size: handSize
        });
      }

      // Hold-frame confirmation for digits & fist (from primary or secondary hand)
      const activeG = g2 || g1;
      const key = `${activeG.type}:${activeG.count}`;
      if (key === this.holdGesture) {
        this.holdFrames = Math.min(20, this.holdFrames + 1);
      } else {
        this.holdGesture = key;
        this.holdFrames = 1;
      }
      const pct = Math.min(100, Math.round((this.holdFrames / 12) * 100));
      this.hand1Bar.style.width = `${Math.max(20, pct)}%`;
      if (g2) this.hand2Bar.style.width = `${Math.max(25, pct)}%`;

      if (this.holdFrames === 12 && this.callbacks.onGestureConfirmed) {
        this.callbacks.onGestureConfirmed({
          primary: g1,
          secondary: g2,
          active: activeG,
          secondaryTip: h2 ? { x: 1 - h2[8].x, y: h2[8].y } : { x: 1 - h1[8].x, y: h1[8].y }
        });
      }

      // Open-palm right swipe detection for wish explosion
      const swipeHand = h2 || h1;
      const swipeGesture = g2 || g1;
      if (swipeGesture.type === 'palm') {
        const mx = 1 - swipeHand[9].x;
        const now = performance.now();
        this.palmHistory.push({ x: mx, t: now });
        this.palmHistory = this.palmHistory.filter(p => now - p.t < 420);
        if (this.palmHistory.length >= 4) {
          const deltaX = this.palmHistory[this.palmHistory.length - 1].x - this.palmHistory[0].x;
          if (deltaX > 0.22) {
            this.palmHistory = [];
            if (this.callbacks.onSwipeRight) this.callbacks.onSwipeRight();
          }
        }
      } else {
        this.palmHistory = [];
      }

      // Continuous two-finger magic wand hover position
      if (g2 && g2.type === 'peace' && this.callbacks.onWandMove) {
        this.callbacks.onWandMove(1 - h2[8].x, h2[8].y);
      }
    }
  }

  window.HandTracker = HandTracker;
})();
