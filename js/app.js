(function () {
  const { THEMES, SHAPE_META, loadConfig, saveConfig, buildShareUrl } = window.StardustConfig;
  const Shapes = window.StardustShapes;

  class StardustApp {
    constructor() {
      this.cfg = loadConfig();
      this.appEl = document.getElementById('app');
      this.glCanvas = document.getElementById('gl-canvas');
      this.fxCanvas = document.getElementById('fx-canvas');
      this.blessingsLayer = document.getElementById('blessings-layer');
      this.photoStage = document.getElementById('photo-stage');
      this.closeupBackdrop = document.getElementById('closeup-backdrop');
      this.btnPhotoPrev = document.getElementById('btn-photo-prev');
      this.btnPhotoNext = document.getElementById('btn-photo-next');
      this.closeupCounter = document.getElementById('closeup-counter');

      // HUD elements
      this.brandTitleEl = document.getElementById('brand-title');
      this.brandSubEl = document.getElementById('brand-sub');
      this.topSubtitleEl = document.getElementById('top-subtitle-text');
      this.topToastEl = document.getElementById('top-toast-text');
      this.chapterTagEl = document.getElementById('chapter-tag');
      this.chapterTitleEl = document.getElementById('chapter-title');
      this.chapterDescEl = document.getElementById('chapter-desc');
      this.digitCountEl = document.getElementById('digit-count');
      this.lockPillEl = document.getElementById('lock-pill');
      this.lockTimerEl = document.getElementById('lock-timer-text');
      this.quickActionsEl = document.getElementById('quick-actions');
      this.milestoneBtns = Array.from(document.querySelectorAll('.m-badge'));

      this.guideKickerEl = document.getElementById('guide-kicker');
      this.guideHeadlineEl = document.getElementById('guide-headline');
      this.guideSubEl = document.getElementById('guide-sub');
      this.guideNextValEl = document.getElementById('guide-next-val');
      this.guideNextBtn = document.getElementById('guide-next-btn');

      // Top buttons & Music popover
      this.btnMusicMenu = document.getElementById('btn-music-menu');
      this.musicPopover = document.getElementById('music-popover');
      this.mpCurrentTrack = document.getElementById('mp-current-track');
      this.btnSoundToggle = document.getElementById('btn-sound-toggle');
      this.eqBars = document.getElementById('eq-bars');
      this.eqBarItems = this.eqBars ? Array.from(this.eqBars.querySelectorAll('i')) : [];
      this.iconSoundOff = document.getElementById('icon-sound-off');
      this.btnJumpDrop1 = document.getElementById('btn-jump-drop1');
      this.btnJumpDrop2 = document.getElementById('btn-jump-drop2');
      this.inputLocalMusic = document.getElementById('input-local-music');
      this.inputMusicUrl = document.getElementById('input-music-url');
      this.btnApplyMusicUrl = document.getElementById('btn-apply-music-url');
      this.inputVolume = document.getElementById('input-volume');
      this.mpVolVal = document.getElementById('mp-vol-val');

      this.btnCameraToggle = document.getElementById('btn-camera-toggle');
      this.btnEnableCam = document.getElementById('btn-enable-cam');
      this.cameraWidget = document.getElementById('camera-widget');
      this.btnCustomize = document.getElementById('btn-customize');
      this.btnReset = document.getElementById('btn-reset');

      // Drawer
      this.drawer = document.getElementById('customizer-drawer');
      this.drawerOverlay = document.getElementById('drawer-overlay');
      this.btnCloseDrawer = document.getElementById('btn-close-drawer');
      this.btnApplyCustom = document.getElementById('btn-apply-custom');
      this.btnShareLink = document.getElementById('btn-share-link');
      this.photoEditorList = document.getElementById('photo-editor-list');

      // Core modules
      this.audio = new window.StardustAudio();
      this.engine = new window.StardustEngine(this.glCanvas, this.fxCanvas);
      this.handTracker = new window.HandTracker({
        onCameraControl: pos => this.handleHandCamera(pos),
        onGestureConfirmed: info => this.handleHandGesture(info),
        onSwipeRight: () => this.handleRightSwipe(),
        onWandMove: (nx, ny) => this.handleWandMove(nx, ny)
      });

      // State machine
      this.stage = 'prologue'; // prologue | birthday | chapter1 | chapter2 | nebula
      this.digitsOrder = [4, 3, 2, 1];
      this.collectedCount = 0;
      this.lockRemaining = 0;
      this.wishUsedThisRound = false;
      this.activePhotoIndex = -1;
      this.highlightedPhotoIndex = -1;
      this.isHoveringPhoto = false;
      this.orbitAngle = 0;
      this.photoNodes = [];

      // Timers
      this.stageTimers = [];
      this.lastFrameTime = performance.now();

      // Pointer drag & swipe state
      this.isDragging = false;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragLastX = 0;
      this.dragLastY = 0;
      this.dragStartTime = 0;
      this.dragMoved = 0;
      this.pinchStartDist = 0;

      // Closeup touch swipe state
      this.closeupTouchX = 0;

      // Beat kick counter, galaxy deep-zoom toggle & compact photo ring toggle
      this.kickCount = 0;
      this.ringExpanded = false;
      this.galaxyZoomedIn = false;
      this.closingPhotoIndex = -1;

      this.draftCfg = null;
      this.init();
    }

    init() {
      this.initAudioFromConfig();
      this.applyVisualConfig(false);
      this.buildBlessingsDOM();
      this.buildPhotosDOM();
      this.bindEvents();
      this.enterPrologue();
      this.animate();
    }

    initAudioFromConfig() {
      this.audio.setVolume(this.cfg.musicVolume !== undefined ? this.cfg.musicVolume : 0.82);
      if (this.cfg.customMusicUrl) {
        this.audio.customUrl = this.cfg.customMusicUrl;
        this.audio.customName = this.cfg.customMusicName || '自定义链接音乐';
        this.audio.track = 'custom';
      } else {
        this.audio.track = this.cfg.musicTrack || 'call_your_name';
      }
      this.syncMusicUI();
    }

    syncMusicUI() {
      const on = this.audio.enabled;
      if (this.eqBars) this.eqBars.style.display = on ? 'inline-flex' : 'none';
      this.iconSoundOff.style.display = on ? 'none' : '';
      this.btnSoundToggle.classList.toggle('active', on);
      this.btnSoundToggle.textContent = on ? '开启中' : '已静音';
      this.mpCurrentTrack.textContent = this.audio.getCurrentTrackLabel();

      const volPct = Math.round(this.audio.volume * 100);
      this.inputVolume.value = String(volPct);
      this.mpVolVal.textContent = `${volPct}%`;

      document.querySelectorAll('.mp-track-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.track === this.audio.track);
      });
    }

    clearTimers() {
      this.stageTimers.forEach(id => clearTimeout(id));
      this.stageTimers = [];
    }

    schedule(fn, ms) {
      const id = setTimeout(fn, ms);
      this.stageTimers.push(id);
      return id;
    }

    getTheme() {
      return THEMES[this.cfg.theme] || THEMES.neon;
    }

    getShapeMeta() {
      return SHAPE_META[this.cfg.shape] || SHAPE_META.galaxy;
    }

    applyVisualConfig(refreshParticles = true) {
      const theme = this.getTheme();
      this.appEl.className = theme.className;
      this.brandTitleEl.textContent = this.cfg.brandTitle || '星屑成诗';
      this.brandSubEl.textContent = this.cfg.brandSub || 'STARDUST UNIVERSE';
      this.topSubtitleEl.textContent = this.cfg.subtitle || 'a little universe for you';
      this.engine.setTheme(theme);

      // Anchor pulsing star core nicely per 3D shape
      const anchorMap = { galaxy: 0.08, tree: 2.22, heart: 0.25, saturn: 0.0 };
      this.engine.coreAnchorY = anchorMap[this.cfg.shape] !== undefined ? anchorMap[this.cfg.shape] : 0.08;

      if (refreshParticles) {
        this.buildBlessingsDOM();
        this.buildPhotosDOM();
        this.refreshCurrentStageParticles();
      }
    }

    refreshCurrentStageParticles() {
      const theme = this.getTheme();
      const count = this.engine.count;
      if (this.stage === 'prologue') {
        const displayDigit = this.collectedCount < 4
          ? String(this.digitsOrder[this.collectedCount])
          : '1';
        this.engine.morphTo(Shapes.sampleTextPoints(displayDigit, count, theme, { isDigit: true }));
      } else if (this.stage === 'birthday') {
        this.engine.morphTo(Shapes.sampleTextPoints(this.cfg.greeting || '生日快乐', count, theme));
      } else if (this.stage === 'chapter1') {
        this.engine.morphTo(Shapes.sampleTextPoints(this.cfg.ritual || '新的一岁', count, theme));
      } else if (this.stage === 'chapter2') {
        const meta = this.getShapeMeta();
        this.chapterTitleEl.textContent = meta.title;
        this.engine.morphTo(Shapes.buildMainShape(this.cfg.shape, count, theme));
      } else if (this.stage === 'nebula') {
        this.engine.morphTo(Shapes.buildNebulaExplosion(count, theme));
      }
    }

    buildBlessingsDOM() {
      this.blessingsLayer.innerHTML = '';
      const isMobile = window.innerWidth <= 820;

      const feat = document.createElement('div');
      feat.className = 'blessing-pill featured';
      feat.textContent = this.cfg.recipient || '祝最帅的人：李尔';
      feat.style.left = isMobile ? '50%' : '31%';
      feat.style.top = isMobile ? '28%' : '34%';
      this.blessingsLayer.appendChild(feat);

      const slotsDesktop = [
        [52, 20], [61, 31], [83, 35], [89, 49], [83, 62], [61, 74], [39, 76]
      ];
      const slotsMobile = [
        [50, 20], [22, 36], [78, 36], [20, 67], [80, 67], [30, 75], [72, 75]
      ];
      const slots = isMobile ? slotsMobile : slotsDesktop;

      this.cfg.tags.slice(0, slots.length).forEach((text, i) => {
        const pill = document.createElement('div');
        pill.className = 'blessing-pill';
        pill.textContent = text;
        pill.style.left = slots[i][0] + '%';
        pill.style.top = slots[i][1] + '%';
        pill.style.animationDelay = (i * 0.65) + 's';
        this.blessingsLayer.appendChild(pill);
      });
    }

    buildPhotosDOM() {
      this.photoStage.querySelectorAll('.photo-card').forEach(el => el.remove());
      this.photoNodes = [];

      const total = this.cfg.photos.length;
      // Dynamically distribute any number of photos across 3 vertical 3D tiers (Upper / Middle / Lower)
      const tierCount = total >= 6 ? 3 : (total >= 4 ? 2 : 1);
      const tierBuckets = Array.from({ length: tierCount }, () => []);
      this.cfg.photos.forEach((_, idx) => {
        tierBuckets[idx % tierCount].push(idx);
      });

      const tierConfig = tierCount === 3
        ? [
            { y: 1.72, radius: 3.45, phaseShift: 0.2, speedMul: 0.85 },
            { y: 0.04, radius: 4.35, phaseShift: 0.65, speedMul: 1.05 },
            { y: -1.66, radius: 3.6, phaseShift: 1.15, speedMul: 0.78 }
          ]
        : tierCount === 2
          ? [
              { y: 1.18, radius: 3.55, phaseShift: 0.25, speedMul: 0.92 },
              { y: -1.12, radius: 3.85, phaseShift: 0.85, speedMul: 0.84 }
            ]
          : [{ y: 0.1, radius: 3.6, phaseShift: 0, speedMul: 1.0 }];

      this.cfg.photos.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = 'photo-card';
        card.dataset.index = String(idx);

        const inner = document.createElement('div');
        inner.className = 'photo-card-inner';

        const frame = document.createElement('div');
        frame.className = 'photo-frame';
        const img = document.createElement('img');
        img.src = item.src;
        img.alt = item.caption || `星海回忆 ${idx + 1}`;
        img.draggable = false;
        frame.appendChild(img);

        const cap = document.createElement('div');
        cap.className = 'photo-caption';
        cap.textContent = item.caption || '';

        inner.appendChild(frame);
        inner.appendChild(cap);
        card.appendChild(inner);

        card.addEventListener('pointerenter', () => {
          this.isHoveringPhoto = true;
        });
        card.addEventListener('pointerleave', () => {
          this.isHoveringPhoto = false;
        });

        card.addEventListener('click', e => {
          e.stopPropagation();
          this.audio.unlock();
          if (this.activePhotoIndex === idx) {
            this.closePhotoCloseup();
          } else {
            this.openPhotoCloseup(idx);
          }
        });

        card.addEventListener('touchstart', e => {
          if (this.activePhotoIndex === idx && e.touches.length === 1) {
            this.closeupTouchX = e.touches[0].clientX;
          }
        }, { passive: true });
        card.addEventListener('touchend', e => {
          if (this.activePhotoIndex === idx && e.changedTouches.length === 1) {
            const dx = e.changedTouches[0].clientX - this.closeupTouchX;
            if (Math.abs(dx) > 48) {
              e.stopPropagation();
              this.stepCloseupPhoto(dx < 0 ? 1 : -1);
            }
          }
        });

        this.photoStage.appendChild(card);

        const tIdx = idx % tierCount;
        const posInTier = tierBuckets[tIdx].indexOf(idx);
        const tierLen = tierBuckets[tIdx].length;
        const tSpec = tierConfig[tIdx];

        this.photoNodes.push({
          el: card,
          angleOffset: (Math.PI * 2 * posInTier) / Math.max(1, tierLen) + tSpec.phaseShift,
          radius: tSpec.radius,
          yOffset: tSpec.y,
          speedMul: tSpec.speedMul
        });
      });
    }

    setToast(text) {
      this.topToastEl.textContent = text;
    }

    setQuickActions(items) {
      this.quickActionsEl.innerHTML = '';
      items.forEach(item => {
        const btn = document.createElement('button');
        btn.className = 'quick-chip' + (item.primary ? ' primary' : '');
        btn.textContent = item.label;
        btn.addEventListener('click', e => {
          e.stopPropagation();
          this.audio.unlock();
          item.onClick();
        });
        this.quickActionsEl.appendChild(btn);
      });
    }

    updateMilestonesUI() {
      this.digitCountEl.textContent = `${this.collectedCount}/4`;
      this.milestoneBtns.forEach((btn, idx) => {
        btn.classList.remove('done', 'active-next');
        if (idx < this.collectedCount) {
          btn.classList.add('done');
        } else if (idx === this.collectedCount && this.stage === 'prologue') {
          btn.classList.add('active-next');
        }
      });
    }

    /* ================= STAGE TRANSITIONS ================= */

    enterPrologue() {
      this.clearTimers();
      this.stage = 'prologue';
      this.collectedCount = 0;
      this.lockRemaining = 0;
      this.wishUsedThisRound = false;
      this.activePhotoIndex = -1;
      this.highlightedPhotoIndex = -1;

      this.engine.showMeteors = false;
      this.engine.showHeartFirework = false;
      this.engine.showStarCore = false;
      this.engine.coreIgnited = false;
      this.engine.hideCoreForCloseup = false;

      this.blessingsLayer.classList.remove('visible');
      this.photoStage.classList.remove('visible', 'has-closeup', 'ring-expanded');
      this.ringExpanded = false;
      this.galaxyZoomedIn = false;
      this.closingPhotoIndex = -1;
      this.closeupBackdrop.classList.remove('active');
      this.lockPillEl.style.display = 'none';

      this.engine.setUniverseScale(1.0, 1.0);
      this.engine.setCameraTarget(0.06, 0, this.engine.width < 820 ? 10.6 : 9.2, 0.08);
      this.engine.morphTo(Shapes.sampleTextPoints('4', this.engine.count, this.getTheme(), { isDigit: true }), { swirl: 0.45 });

      this.chapterTagEl.textContent = 'PROLOGUE · 序章';
      this.chapterTitleEl.textContent = '霓虹序曲';
      this.chapterDescEl.textContent = '按 4 → 3 → 2 → 1 的顺序比出或点击数字，激活高饱和星河光环。';
      this.setToast('按 4 → 3 → 2 → 1 顺序点亮霓虹数字（支持手势或点击）');

      this.guideKickerEl.textContent = 'FIRST HAND · STAR TRACK';
      this.guideHeadlineEl.textContent = '等待收集数字 4';
      this.guideSubEl.textContent = '按 4→3→2→1 的顺序比出或点击数字，顺序不对不会触发；收齐后握拳或点击点亮星河。';
      this.guideNextValEl.textContent = '点亮 4';

      this.updateMilestonesUI();
      const meta = this.getShapeMeta();
      this.setQuickActions([
        { label: '✦ 点亮数字 4', primary: true, onClick: () => this.tryCollectDigit(4) },
        { label: `直达 ${meta.noun}`, onClick: () => this.enterChapter2() }
      ]);
    }

    tryCollectDigit(digit) {
      if (this.stage !== 'prologue') return;

      if (this.collectedCount >= 4) {
        this.enterBirthdayReveal();
        return;
      }

      const expected = this.digitsOrder[this.collectedCount];
      if (digit !== expected) {
        this.setToast(`顺序不对哦，当前请先比出或点击数字 ${expected}`);
        return;
      }

      this.audio.playDigitChime(digit);
      this.collectedCount++;
      this.updateMilestonesUI();

      const meta = this.getShapeMeta();
      if (this.collectedCount < 4) {
        const nextDigit = this.digitsOrder[this.collectedCount];
        this.engine.morphTo(
          Shapes.sampleTextPoints(String(nextDigit), this.engine.count, this.getTheme(), { isDigit: true }),
          { swirl: 0.72 }
        );
        this.setToast(`数字 ${digit} 已化为霓虹光环，请继续点亮 ${nextDigit}`);
        this.guideHeadlineEl.textContent = `数字 ${digit} 汇成了星`;
        this.guideSubEl.textContent = `继续按 4→3→2→1 顺序收集下一个数字 ${nextDigit}。`;
        this.guideNextValEl.textContent = `点亮 ${nextDigit}`;
        this.setQuickActions([
          { label: `✦ 点亮数字 ${nextDigit}`, primary: true, onClick: () => this.tryCollectDigit(nextDigit) },
          { label: `直达 ${meta.noun}`, onClick: () => this.enterChapter2() }
        ]);
      } else {
        this.setToast('4/4 个数字已被星河记住，握拳或点击点亮祝福！');
        this.guideHeadlineEl.textContent = '4/4 个数字汇成了星';
        this.guideSubEl.textContent = '现在请握拳（或点击右侧「点亮星河」），开启绚丽祝福星轨。';
        this.guideNextValEl.textContent = '点亮星河';
        this.setQuickActions([
          { label: '✊ 握拳 · 点亮星河', primary: true, onClick: () => this.enterBirthdayReveal() }
        ]);
      }
    }

    enterBirthdayReveal() {
      this.clearTimers();
      this.stage = 'birthday';
      this.collectedCount = 4;
      this.updateMilestonesUI();
      this.audio.playShimmerChord();

      this.engine.showMeteors = true;
      this.engine.showHeartFirework = true;
      this.engine.showStarCore = false;
      this.engine.setCameraTarget(0.03, 0, this.engine.width < 820 ? 13.6 : 10.6, 0.015);
      this.engine.morphTo(
        Shapes.sampleTextPoints(this.cfg.greeting || '生日快乐', this.engine.count, this.getTheme()),
        { swirl: 0.95 }
      );
      this.engine.spawnFirework(0.86, 0.24, 62, true);

      this.blessingsLayer.classList.add('visible');
      this.photoStage.classList.remove('visible');

      this.chapterTagEl.textContent = 'BLESSING · 星轨降临';
      this.chapterTitleEl.textContent = this.cfg.greeting || '老己生日快乐';
      const recipClean = (this.cfg.recipient || '老己，生日快乐！').replace(/[，。！？!,.]+$/, '');
      this.chapterDescEl.textContent = `${recipClean}，这一片霓虹星海与流星雨为你而落。`;
      this.setToast(`✨ ${this.cfg.recipient} · 烛火繁星，烟花升起`);

      this.guideKickerEl.textContent = 'STAR TRACK · REVEAL';
      this.guideHeadlineEl.textContent = '专属霓虹星轨已经为你点亮';
      this.guideSubEl.textContent = '霓虹流星雨与心形烟花正在绽放，即将进入 5 秒星辰仪式。';
      this.guideNextValEl.textContent = '进入第一章';

      this.setQuickActions([
        { label: `进入第一章：${this.cfg.ritual || '新的一岁'} →`, primary: true, onClick: () => this.enterChapter1() }
      ]);

      this.schedule(() => {
        if (this.stage === 'birthday') this.enterChapter1();
      }, 4500);
    }

    enterChapter1() {
      this.clearTimers();
      this.stage = 'chapter1';
      this.lockRemaining = 5.0;
      this.audio.playFireworkBurst();

      this.engine.showMeteors = false;
      this.engine.showHeartFirework = false;
      this.engine.showStarCore = false;
      this.blessingsLayer.classList.remove('visible');
      this.photoStage.classList.remove('visible');

      this.engine.setCameraTarget(0.04, 0, this.engine.width < 820 ? 13.6 : 10.6, 0.02);
      this.engine.morphTo(
        Shapes.sampleTextPoints(this.cfg.ritual || '新的一岁', this.engine.count, this.getTheme()),
        { swirl: 0.85 }
      );

      this.engine.spawnFirework(0.67, 0.42, 72, true);
      this.schedule(() => this.engine.spawnFirework(0.24, 0.56, 62, true), 950);
      this.schedule(() => this.engine.spawnFirework(0.76, 0.36, 68, true), 2100);
      this.schedule(() => this.engine.spawnFirework(0.48, 0.32, 76, true), 3400);

      this.chapterTagEl.textContent = 'CHAPTER I · 星辰仪式';
      this.chapterTitleEl.textContent = `此刻，${this.cfg.ritual || '新的一岁'}`;
      this.chapterDescEl.textContent = '第一场 5 秒星辰仪式正在进行，手势不会打断它。';
      this.setToast(`${this.cfg.ritual || '新的一岁'}，正在为你点亮。这场 5 秒仪式不会被手势打断。`);

      this.lockPillEl.style.display = 'inline-flex';
      this.lockTimerEl.textContent = '星轨锁定: 5.0s';

      this.guideKickerEl.textContent = 'CHAPTER I · RITUAL';
      this.guideHeadlineEl.textContent = `${this.cfg.ritual || '新的一岁'}，正在发光`;
      this.guideSubEl.textContent = '这是一场 5 秒的霓虹星辰仪式，请看着星空把祝愿写完。';
      this.guideNextValEl.textContent = '5s · 星轨锁定';
      this.setQuickActions([]);
    }

    enterChapter2(keepWishState = false) {
      this.clearTimers();
      this.stage = 'chapter2';
      this.lockRemaining = 0;
      this.lockPillEl.style.display = 'none';
      if (!keepWishState) {
        this.collectedCount = 4;
        this.updateMilestonesUI();
      }

      this.blessingsLayer.classList.remove('visible');
      this.engine.showMeteors = false;
      this.engine.showHeartFirework = false;
      this.engine.showStarCore = true;
      this.photoStage.classList.add('visible');

      const camZ = this.engine.width < 820 ? 12.0 : 9.8;
      const rotX = this.cfg.shape === 'galaxy' ? 0.16 : 0.22;
      if (!keepWishState) {
        // Dramatic unfurl & zoom-in animation from compact core (0.42) -> full 3D galaxy (1.0)!
        this.engine.camZ = camZ + 4.8;
        this.engine.setUniverseScale(1.0, 0.42);
      } else {
        this.engine.setUniverseScale(1.0);
      }
      this.galaxyZoomedIn = false;
      this.engine.setCameraTarget(rotX, 0.0, camZ, 0.14);
      this.engine.morphTo(
        Shapes.buildMainShape(this.cfg.shape, this.engine.count, this.getTheme()),
        { swirl: 0.95 }
      );
      this.audio.playShimmerChord();

      const meta = this.getShapeMeta();
      this.chapterTagEl.textContent = 'CHAPTER II · 星海漫游';
      this.chapterTitleEl.textContent = meta.title;
      this.chapterDescEl.textContent = '拖拽旋转靠近；悬停任意照片自动放大高亮，点击特写后可左右切图；点亮星核即可触发超新星礼花。';
      this.updateChapter2Prompts();
    }

    toggleGalaxyZoom() {
      this.galaxyZoomedIn = !this.galaxyZoomedIn;
      const isMob = this.engine.width < 820;
      if (this.galaxyZoomedIn) {
        // Smoothly expand galaxy & dive camera inside the 3D starfield!
        this.engine.setUniverseScale(1.72);
        this.engine.setCameraTarget(0.08, this.engine.targetRotY + 0.32, isMob ? 7.2 : 5.8, 0.22);
        this.setToast('🔍 正在放大穿行立体星河 · 点击星尘亮点即可唤醒隐藏照片');
      } else {
        // Smoothly contract galaxy back to panoramic view!
        this.engine.setUniverseScale(1.0);
        this.engine.setCameraTarget(0.16, this.engine.targetRotY, isMob ? 12.0 : 9.8, 0.14);
        this.setToast('🔭 已缩小回全景立体星河');
      }
      this.updateChapter2Prompts();
    }

    togglePhotoRing() {
      this.ringExpanded = !this.ringExpanded;
      this.photoStage.classList.toggle('ring-expanded', this.ringExpanded);
      this.updateChapter2Prompts();
    }

    updateChapter2Prompts() {
      if (this.activePhotoIndex !== -1) return;
      const meta = this.getShapeMeta();
      const zoomLabel = this.galaxyZoomedIn ? '🔭 缩小星河全景' : '🔍 放大穿行星河';
      const ringLabel = this.ringExpanded ? '✦ 隐回星尘粒子' : '🌟 显影全部照片';

      if (this.stage === 'nebula') {
        this.setToast('超新星霓虹礼花已随鼓点绽放 · 15 张照片已化作星尘亮点融入星海');
        this.guideKickerEl.textContent = 'CHAPTER II · SUPERNOVA';
        this.guideHeadlineEl.textContent = '星河正随音乐放大律动';
        this.guideSubEl.textContent = '照片已隐藏在闪烁的星尘亮点里；触碰或点击亮点，照片会从粒子中放大飞出，关闭时再缩小融回粒子。';
        this.guideNextValEl.textContent = '唤醒照片';
        this.setQuickActions([
          { label: '🖼 从粒子唤醒照片', primary: true, onClick: () => this.openPhotoCloseup(0) },
          { label: ringLabel, onClick: () => this.togglePhotoRing() },
          { label: `🔭 收缩重聚${meta.noun}`, onClick: () => this.enterChapter2(true) }
        ]);
        return;
      }

      if (!this.engine.coreIgnited && !this.wishUsedThisRound) {
        this.setToast(`${meta.noun}已展开 · 15 张照片已隐藏为星尘粒子，可放大星河或点击星尘唤醒照片`);
        this.guideKickerEl.textContent = 'CHAPTER II · 星尘秘境';
        this.guideHeadlineEl.textContent = meta.title;
        this.guideSubEl.textContent = '照片已与发光粒子融为一体；可点击「放大穿行星河」沉浸漫游，点击任意星尘亮点将丝滑放大弹出照片。';
        this.guideNextValEl.textContent = '点亮星核';
        this.setQuickActions([
          { label: '✦ 点亮星核', primary: true, onClick: () => this.igniteStarCore() },
          { label: zoomLabel, onClick: () => this.toggleGalaxyZoom() },
          { label: '🖼 唤醒照片', onClick: () => this.openPhotoCloseup(0) },
          { label: ringLabel, onClick: () => this.togglePhotoRing() }
        ]);
      } else if (this.engine.coreIgnited && !this.wishUsedThisRound) {
        this.setToast('星核耀斑已点亮！向右滑动屏幕，放大星河并卡点释放 Call Your Name 高潮！');
        this.guideKickerEl.textContent = 'SECOND HAND · DROP SYNC';
        this.guideHeadlineEl.textContent = '星核已点亮 · 向右挥手放大绽放';
        this.guideSubEl.textContent = '向右快速滑动屏幕，整片星河将向外放大扩散并卡点进入 Call Your Name 副歌高潮！';
        this.guideNextValEl.textContent = '放大绽放';
        this.setQuickActions([
          { label: '🔥 向右挥手 · 放大绽放', primary: true, onClick: () => this.triggerWishExplosion() },
          { label: zoomLabel, onClick: () => this.toggleGalaxyZoom() },
          { label: '🖼 唤醒照片', onClick: () => this.openPhotoCloseup(0) }
        ]);
      } else {
        this.setToast(`${meta.noun}随音乐律动中 · 可自由放大缩小星河，或从粒子中唤醒照片`);
        this.guideKickerEl.textContent = 'CHAPTER II · 星海漫游';
        this.guideHeadlineEl.textContent = `${meta.noun}已为你重聚`;
        this.guideSubEl.textContent = '照片隐藏在发光粒子中不挡视线；点击放大弹出，关闭时自动缩小飞回原粒子位置。';
        this.guideNextValEl.textContent = '唤醒照片';
        this.setQuickActions([
          { label: '🖼 从粒子唤醒照片', primary: true, onClick: () => this.openPhotoCloseup(0) },
          { label: zoomLabel, onClick: () => this.toggleGalaxyZoom() },
          { label: ringLabel, onClick: () => this.togglePhotoRing() }
        ]);
      }
    }

    igniteStarCore() {
      if (this.stage !== 'chapter2' || this.wishUsedThisRound || this.activePhotoIndex !== -1) return;
      if (this.engine.coreIgnited) return;
      this.engine.coreIgnited = true;
      this.audio.playCoreIgnite();
      this.engine.spawnFirework(0.5, 0.45, 42, true);
      this.updateChapter2Prompts();
    }

    triggerWishExplosion() {
      if (this.stage !== 'chapter2' || this.wishUsedThisRound || this.activePhotoIndex !== -1) return;
      if (!this.engine.coreIgnited) {
        this.igniteStarCore();
        return;
      }
      this.wishUsedThisRound = true;
      this.engine.coreIgnited = false;
      this.stage = 'nebula';
      this.audio.cueDropForSupernova();
      this.audio.playFireworkBurst();

      this.engine.morphTo(
        Shapes.buildNebulaExplosion(this.engine.count, this.getTheme()),
        { swirl: 1.45 }
      );
      // Smoothly expand the entire 3D starfield outward & dive inside!
      this.galaxyZoomedIn = true;
      this.engine.setUniverseScale(1.68);
      this.engine.setCameraTarget(0.14, this.engine.targetRotY + 0.42, this.engine.width < 820 ? 7.8 : 6.4, 0.18);

      this.engine.spawnFirework(0.5, 0.44, 92, true);
      this.schedule(() => this.engine.spawnFirework(0.26, 0.35, 64, true), 340);
      this.schedule(() => this.engine.spawnFirework(0.75, 0.38, 64, true), 680);
      this.schedule(() => this.engine.spawnFirework(0.52, 0.28, 72, true), 1060);

      this.updateChapter2Prompts();
    }

    /* ================= PHOTO CLOSEUP CAROUSEL ================= */

    getPhotoProjectedPos(index) {
      const node = this.photoNodes[index];
      if (!node) return null;
      const expand = (this.stage === 'nebula' ? 1.2 : 1.0) * this.engine.universeScale;
      const a = node.angleOffset + this.orbitAngle * (node.speedMul || 1);
      const r = node.radius * expand;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = (node.yOffset + Math.sin(a * 1.8 + this.engine.time * 0.9) * 0.18) * this.engine.universeScale;
      return this.engine.project3D(x, y, z);
    }

    openPhotoCloseup(index) {
      if (this.stage !== 'chapter2' && this.stage !== 'nebula') return;
      const total = this.photoNodes.length;
      if (index < 0 || index >= total) return;

      const switchingDirectly = this.activePhotoIndex !== -1 && this.activePhotoIndex !== index;
      if (switchingDirectly) {
        const prev = this.photoNodes[this.activePhotoIndex];
        if (prev) prev.el.classList.remove('is-closeup', 'is-closing');
      }

      this.closingPhotoIndex = -1;
      this.activePhotoIndex = index;
      const node = this.photoNodes[index];
      const item = this.cfg.photos[index];

      this.audio.playFlip();
      this.engine.hideCoreForCloseup = true;
      this.photoStage.classList.add('has-closeup');
      this.closeupBackdrop.classList.add('active');
      this.closeupCounter.textContent = `${index + 1} / ${total}`;

      node.el.classList.remove('is-closing');

      if (!switchingDirectly) {
        // Seed start position at the exact 3D star-particle coordinate at tiny scale so it zooms out smoothly!
        const startP = this.getPhotoProjectedPos(index);
        const sx = startP ? startP.x : window.innerWidth * 0.5;
        const sy = startP ? startP.y : window.innerHeight * 0.5;
        node.el.style.transition = 'none';
        node.el.style.left = `${Math.round(sx)}px`;
        node.el.style.top = `${Math.round(sy)}px`;
        node.el.style.transform = 'translate(-50%, -50%) scale(0.06)';
        node.el.style.opacity = '0.6';
        void node.el.offsetWidth;
        node.el.style.transition = '';
        this.engine.addWandSpark(sx, sy);
      } else {
        node.el.style.transition = 'none';
      }

      node.el.classList.add('is-closeup');
      node.el.style.left = `${Math.round(window.innerWidth * 0.5)}px`;
      node.el.style.top = `${Math.round(window.innerHeight * 0.48)}px`;
      node.el.style.transform = 'translate(-50%, -50%) scale(1)';
      node.el.style.opacity = '1';
      if (switchingDirectly) {
        void node.el.offsetWidth;
        node.el.style.transition = '';
      }

      this.setToast(`照片 ${index + 1}/${total} · 点击左右箭头切换，点空白处缩小融回星尘粒子`);
      this.guideKickerEl.textContent = `PHOTO GALLERY · ${index + 1} / ${total}`;
      this.guideHeadlineEl.textContent = `「${item.caption || '星辰回忆'}」`;
      this.guideSubEl.textContent = '支持左右箭头、键盘 ←/→ 或手机滑动切图；点击空白处或再次点击照片，将缩小飞回原来的发光粒子中。';
      this.guideNextValEl.textContent = '融回星尘';

      this.setQuickActions([
        { label: '← 上一张', onClick: () => this.stepCloseupPhoto(-1) },
        { label: '下一张 →', onClick: () => this.stepCloseupPhoto(1) },
        { label: '✦ 缩小融回星尘', primary: true, onClick: () => this.closePhotoCloseup() }
      ]);
    }

    stepCloseupPhoto(delta) {
      if (this.activePhotoIndex === -1) return;
      const total = this.photoNodes.length;
      const nextIdx = (this.activePhotoIndex + delta + total) % total;
      this.openPhotoCloseup(nextIdx);
    }

    closePhotoCloseup(silent = false) {
      if (this.activePhotoIndex === -1) return;
      const idx = this.activePhotoIndex;
      const node = this.photoNodes[idx];
      this.activePhotoIndex = -1;
      this.engine.hideCoreForCloseup = false;
      this.photoStage.classList.remove('has-closeup');
      this.closeupBackdrop.classList.remove('active');

      if (node) {
        node.el.classList.remove('is-closeup');
        if (!silent) {
          // Smoothly shrink & fly the photo right back into its live 3D starlight particle position!
          const targetP = this.getPhotoProjectedPos(idx);
          const tx = targetP ? targetP.x : window.innerWidth * 0.5;
          const ty = targetP ? targetP.y : window.innerHeight * 0.5;
          this.closingPhotoIndex = idx;
          node.el.classList.add('is-closing');
          node.el.style.left = `${Math.round(tx)}px`;
          node.el.style.top = `${Math.round(ty)}px`;
          node.el.style.transform = 'translate(-50%, -50%) scale(0.08)';
          node.el.style.opacity = '0.9';

          setTimeout(() => {
            node.el.classList.remove('is-closing');
            if (this.closingPhotoIndex === idx) this.closingPhotoIndex = -1;
            const endP = this.getPhotoProjectedPos(idx);
            if (endP) {
              this.engine.addWandSpark(endP.x, endP.y);
              this.engine.addWandSpark(endP.x, endP.y);
            }
          }, 580);
        }
      }

      if (!silent) {
        this.audio.playFlip();
        this.setToast('✦ 照片已缩小融回星河粒子…');
        if (this.stage === 'nebula') {
          this.enterChapter2(true);
        } else {
          this.updateChapter2Prompts();
        }
      }
    }

    /* ================= HAND TRACKING CALLBACKS ================= */

    handleHandCamera(pos) {
      if (this.stage === 'chapter2' || this.stage === 'nebula') {
        this.engine.targetRotY = (pos.x - 0.5) * 2.4;
        this.engine.targetRotX = Math.max(-0.2, Math.min(0.95, 0.28 + (pos.y - 0.45) * 0.9));
        this.engine.targetCamZ = Math.max(6.4, Math.min(13.2, 11.4 - pos.size * 11.5));
      }
    }

    handleHandGesture(info) {
      if (this.stage === 'chapter1') return;

      const g = info.active;
      if (this.stage === 'prologue') {
        if (this.collectedCount < 4 && g.count >= 1 && g.count <= 4) {
          this.tryCollectDigit(g.count);
        } else if (this.collectedCount >= 4 && g.type === 'fist') {
          this.enterBirthdayReveal();
        }
        return;
      }

      if (this.stage === 'chapter2' || this.stage === 'nebula') {
        if (this.activePhotoIndex !== -1) {
          if (g.type === 'fist') this.closePhotoCloseup();
          return;
        }
        if (g.type === 'point' && !this.engine.coreIgnited && !this.wishUsedThisRound) {
          this.igniteStarCore();
        } else if (g.type === 'peace') {
          const targetIdx = this.highlightedPhotoIndex !== -1 ? this.highlightedPhotoIndex : 0;
          this.openPhotoCloseup(targetIdx);
        }
      }
    }

    handleRightSwipe() {
      if (this.stage === 'chapter2' && this.engine.coreIgnited && !this.wishUsedThisRound && this.activePhotoIndex === -1) {
        this.triggerWishExplosion();
      }
    }

    handleWandMove(nx, ny) {
      if (this.stage !== 'chapter2' && this.stage !== 'nebula') return;
      const sx = nx * window.innerWidth;
      const sy = ny * window.innerHeight;
      this.engine.addWandSpark(sx, sy);

      let nearest = -1;
      let minDist = 140;
      this.photoNodes.forEach((n, idx) => {
        const rect = n.el.getBoundingClientRect();
        const d = Math.hypot(rect.left + rect.width / 2 - sx, rect.top + rect.height / 2 - sy);
        if (d < minDist) {
          minDist = d;
          nearest = idx;
        }
      });
      this.highlightedPhotoIndex = nearest;
      this.photoNodes.forEach((n, idx) => n.el.classList.toggle('highlighted', idx === nearest));
    }

    /* ================= EVENTS & INTERACTIONS ================= */

    bindEvents() {
      // Milestone buttons
      this.milestoneBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          if (this.stage === 'prologue') this.tryCollectDigit(Number(btn.dataset.digit));
        });
      });

      // Bottom guide NEXT button
      this.guideNextBtn.addEventListener('click', () => {
        this.audio.unlock();
        if (this.stage === 'prologue') {
          if (this.collectedCount < 4) this.tryCollectDigit(this.digitsOrder[this.collectedCount]);
          else this.enterBirthdayReveal();
        } else if (this.stage === 'birthday') {
          this.enterChapter1();
        } else if (this.stage === 'chapter2') {
          if (this.activePhotoIndex !== -1) this.closePhotoCloseup();
          else if (!this.engine.coreIgnited && !this.wishUsedThisRound) this.igniteStarCore();
          else if (this.engine.coreIgnited && !this.wishUsedThisRound) this.triggerWishExplosion();
          else this.openPhotoCloseup(0);
        } else if (this.stage === 'nebula') {
          if (this.activePhotoIndex !== -1) this.closePhotoCloseup();
          else this.openPhotoCloseup(0);
        }
      });

      // Photo closeup prev/next arrows
      this.btnPhotoPrev.addEventListener('click', e => {
        e.stopPropagation();
        this.stepCloseupPhoto(-1);
      });
      this.btnPhotoNext.addEventListener('click', e => {
        e.stopPropagation();
        this.stepCloseupPhoto(1);
      });

      // Music popover toggle & controls
      this.btnMusicMenu.addEventListener('click', e => {
        e.stopPropagation();
        this.audio.unlock();
        const isOpen = this.musicPopover.classList.toggle('open');
        this.btnMusicMenu.classList.toggle('active', isOpen);
        this.musicPopover.setAttribute('aria-hidden', String(!isOpen));
        this.syncMusicUI();
      });

      document.addEventListener('click', e => {
        if (this.musicPopover.classList.contains('open') &&
            !this.musicPopover.contains(e.target) &&
            !this.btnMusicMenu.contains(e.target)) {
          this.musicPopover.classList.remove('open');
          this.btnMusicMenu.classList.remove('active');
        }
      });

      this.btnSoundToggle.addEventListener('click', () => {
        this.audio.toggle();
        this.syncMusicUI();
      });

      if (this.btnJumpDrop1) {
        this.btnJumpDrop1.addEventListener('click', () => {
          this.audio.jumpToChorusDrop(false);
          this.cfg.musicTrack = 'call_your_name';
          this.syncMusicUI();
          this.engine.spawnFirework(0.5, 0.42, 76, true);
          this.setToast('🔥 已空降 Call Your Name 第一段副歌高潮 (01:03)！');
        });
      }
      if (this.btnJumpDrop2) {
        this.btnJumpDrop2.addEventListener('click', () => {
          this.audio.jumpToChorusDrop(true);
          this.cfg.musicTrack = 'call_your_name';
          this.syncMusicUI();
          this.engine.spawnFirework(0.5, 0.42, 76, true);
          this.setToast('⚡ 已空降 Call Your Name 第二段副歌高潮 (02:20)！');
        });
      }

      document.querySelectorAll('.mp-track-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.audio.unlock();
          const key = btn.dataset.track;
          this.cfg.musicTrack = key;
          this.cfg.customMusicUrl = '';
          this.cfg.customMusicName = '';
          this.audio.setEnabled(true);
          this.audio.setTrack(key);
          saveConfig(this.cfg);
          this.syncMusicUI();
          this.setToast(`已切换音乐：${this.audio.getCurrentTrackLabel()}`);
        });
      });

      this.inputLocalMusic.addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const blobUrl = URL.createObjectURL(file);
        this.cfg.customMusicUrl = blobUrl;
        this.cfg.customMusicName = file.name;
        this.cfg.musicTrack = 'custom';
        this.audio.setCustomMusic(blobUrl, file.name);
        this.syncMusicUI();
        this.setToast(`🎵 正在播放你的本地音乐：${file.name}`);
      });

      this.btnApplyMusicUrl.addEventListener('click', () => {
        const url = this.inputMusicUrl.value.trim();
        if (!url) return;
        this.cfg.customMusicUrl = url;
        this.cfg.customMusicName = '在线音频链接';
        this.cfg.musicTrack = 'custom';
        this.audio.setCustomMusic(url, '在线音频链接');
        saveConfig(this.cfg);
        this.syncMusicUI();
        this.setToast('🎵 已切换为自定义在线音乐链接');
      });

      this.inputVolume.addEventListener('input', () => {
        const vol = Number(this.inputVolume.value) / 100;
        this.cfg.musicVolume = vol;
        this.audio.setVolume(vol);
        this.mpVolVal.textContent = `${this.inputVolume.value}%`;
        saveConfig(this.cfg);
      });

      // Camera toggle (panel stays minimized unless toggled open!)
      const toggleCamera = async () => {
        this.audio.unlock();
        const isOpen = this.cameraWidget.classList.toggle('cam-open');
        this.cameraWidget.classList.toggle('mobile-open', isOpen);
        this.btnCameraToggle.classList.toggle('active', isOpen);
        if (!isOpen && this.handTracker.active) {
          this.handTracker.disable();
        } else if (isOpen && !this.handTracker.active && window.innerWidth > 820) {
          await this.handTracker.enable();
        }
      };

      this.btnCameraToggle.addEventListener('click', toggleCamera);
      this.btnEnableCam.addEventListener('click', async () => {
        this.audio.unlock();
        const ok = await this.handTracker.enable();
        this.btnCameraToggle.classList.toggle('active', ok);
      });

      // Reset
      this.btnReset.addEventListener('click', () => {
        this.audio.unlock();
        this.enterPrologue();
      });

      // Backdrop close photo
      this.closeupBackdrop.addEventListener('click', () => this.closePhotoCloseup());

      // Pointer drag / rotate / swipe / Star Core tap on canvas
      this.glCanvas.addEventListener('pointerdown', e => {
        this.audio.unlock();
        this.isDragging = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.dragLastX = e.clientX;
        this.dragLastY = e.clientY;
        this.dragStartTime = performance.now();
        this.dragMoved = 0;
      });

      window.addEventListener('pointermove', e => {
        if (this.stage === 'chapter2' || this.stage === 'nebula') {
          if (Math.random() < 0.38) this.engine.addWandSpark(e.clientX, e.clientY);
        }
        if (!this.isDragging) return;
        const dx = e.clientX - this.dragLastX;
        const dy = e.clientY - this.dragLastY;
        this.dragLastX = e.clientX;
        this.dragLastY = e.clientY;
        this.dragMoved += Math.hypot(dx, dy);

        this.engine.targetRotY += dx * 0.0075;
        this.engine.targetRotX = Math.max(-0.4, Math.min(1.1, this.engine.targetRotX + dy * 0.0055));
      });

      window.addEventListener('pointerup', e => {
        if (!this.isDragging) return;
        this.isDragging = false;

        const dt = performance.now() - this.dragStartTime;
        const totalDx = e.clientX - this.dragStartX;
        const totalDy = Math.abs(e.clientY - this.dragStartY);

        if (
          this.stage === 'chapter2' &&
          this.engine.coreIgnited &&
          !this.wishUsedThisRound &&
          this.activePhotoIndex === -1 &&
          dt < 550 &&
          totalDx > 95 &&
          totalDy < 120
        ) {
          this.triggerWishExplosion();
          return;
        }

        if (this.dragMoved < 14 && this.stage === 'chapter2' && this.activePhotoIndex === -1) {
          if (this.engine.hitTestStarCore(e.clientX, e.clientY)) {
            if (!this.engine.coreIgnited) this.igniteStarCore();
            else this.triggerWishExplosion();
          }
        }
      });

      // Mouse wheel zoom
      this.glCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        this.engine.targetCamZ = Math.max(5.6, Math.min(15.5, this.engine.targetCamZ + e.deltaY * 0.006));
      }, { passive: false });

      // Touch pinch zoom
      this.glCanvas.addEventListener('touchstart', e => {
        if (e.touches.length === 2) {
          this.pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });

      this.glCanvas.addEventListener('touchmove', e => {
        if (e.touches.length === 2 && this.pinchStartDist > 0) {
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const delta = (this.pinchStartDist - dist) * 0.02;
          this.engine.targetCamZ = Math.max(5.6, Math.min(15.5, this.engine.targetCamZ + delta));
          this.pinchStartDist = dist;
        }
      }, { passive: true });

      // Keyboard shortcuts including ArrowLeft/ArrowRight for photo carousel
      window.addEventListener('keydown', e => {
        if (this.drawer.classList.contains('open')) {
          if (e.key === 'Escape') this.closeDrawer();
          return;
        }
        if (this.activePhotoIndex !== -1) {
          if (e.key === 'ArrowLeft') { e.preventDefault(); this.stepCloseupPhoto(-1); return; }
          if (e.key === 'ArrowRight') { e.preventDefault(); this.stepCloseupPhoto(1); return; }
          if (e.key === 'Escape') { this.closePhotoCloseup(); return; }
        }
        if (['4', '3', '2', '1'].includes(e.key) && this.stage === 'prologue') {
          this.tryCollectDigit(Number(e.key));
        } else if (e.key === ' ' && this.stage === 'prologue' && this.collectedCount >= 4) {
          e.preventDefault();
          this.enterBirthdayReveal();
        } else if (e.key.toLowerCase() === 'r') {
          this.enterPrologue();
        }
      });

      // Customizer Drawer Events
      this.btnCustomize.addEventListener('click', () => this.openDrawer());
      this.btnCloseDrawer.addEventListener('click', () => this.closeDrawer());
      this.drawerOverlay.addEventListener('click', () => this.closeDrawer());

      document.querySelectorAll('.theme-card').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.theme-card').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.draftCfg.theme = btn.dataset.theme;
          this.cfg.theme = this.draftCfg.theme;
          this.applyVisualConfig(true);
        });
      });

      document.querySelectorAll('.shape-card').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.shape-card').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.draftCfg.shape = btn.dataset.shape;
          this.cfg.shape = this.draftCfg.shape;
          if (this.stage === 'chapter2') {
            this.engine.targetRotY = 0;
            this.engine.targetRotX = this.cfg.shape === 'galaxy' ? 0.46 : 0.22;
            this.applyVisualConfig(true);
            this.updateChapter2Prompts();
          }
        });
      });

      this.btnApplyCustom.addEventListener('click', () => {
        this.commitDraftConfig();
        this.closeDrawer();
      });

      this.btnShareLink.addEventListener('click', async () => {
        this.commitDraftConfig(false);
        const link = buildShareUrl(this.cfg);
        try {
          await navigator.clipboard.writeText(link);
          this.btnShareLink.textContent = '已复制链接 ✓';
        } catch (_) {
          this.btnShareLink.textContent = '已更新地址栏 ✓';
          window.history.replaceState(null, '', link);
        }
        setTimeout(() => {
          this.btnShareLink.textContent = '复制分享链接';
        }, 2000);
      });

      const addPhotosInput = document.getElementById('input-add-photos');
      if (addPhotosInput) {
        addPhotosInput.addEventListener('change', e => {
          const files = Array.from(e.target.files || []);
          if (!files.length || !this.draftCfg) return;
          files.forEach(file => {
            this.compressImageFile(file, dataUrl => {
              this.draftCfg.photos.push({ src: dataUrl, caption: '步步高升，前程似锦' });
              this.renderPhotoEditorList();
            });
          });
          addPhotosInput.value = '';
        });
      }
    }

    openDrawer() {
      this.musicPopover.classList.remove('open');
      this.btnMusicMenu.classList.remove('active');
      this.draftCfg = {
        ...this.cfg,
        tags: [...this.cfg.tags],
        photos: this.cfg.photos.map(p => ({ ...p }))
      };

      document.querySelectorAll('.theme-card').forEach(b => {
        b.classList.toggle('active', b.dataset.theme === this.draftCfg.theme);
      });
      document.querySelectorAll('.shape-card').forEach(b => {
        b.classList.toggle('active', b.dataset.shape === this.draftCfg.shape);
      });

      document.getElementById('input-recipient').value = this.draftCfg.recipient;
      document.getElementById('input-greeting').value = this.draftCfg.greeting;
      document.getElementById('input-ritual').value = this.draftCfg.ritual;
      document.getElementById('input-subtitle').value = this.draftCfg.subtitle;
      document.getElementById('input-tags').value = this.draftCfg.tags.join('\n');

      this.renderPhotoEditorList();

      this.drawer.classList.add('open');
      this.drawerOverlay.classList.add('open');
      this.drawer.setAttribute('aria-hidden', 'false');
    }

    closeDrawer() {
      this.drawer.classList.remove('open');
      this.drawerOverlay.classList.remove('open');
      this.drawer.setAttribute('aria-hidden', 'true');
    }

    renderPhotoEditorList() {
      this.photoEditorList.innerHTML = '';
      this.draftCfg.photos.forEach((p, idx) => {
        const row = document.createElement('div');
        row.className = 'photo-edit-item';

        const thumb = document.createElement('img');
        thumb.className = 'photo-edit-thumb';
        thumb.src = p.src;

        const fields = document.createElement('div');
        fields.className = 'photo-edit-fields';

        const input = document.createElement('input');
        input.className = 'cfg-input';
        input.type = 'text';
        input.maxLength = 30;
        input.value = p.caption;
        input.placeholder = `照片 ${idx + 1} 配文`;
        input.addEventListener('input', () => {
          this.draftCfg.photos[idx].caption = input.value;
        });

        const label = document.createElement('label');
        label.className = 'photo-upload-label';
        label.textContent = `更换本地图片 #${idx + 1}`;
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.style.display = 'none';
        fileInput.addEventListener('change', e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          this.compressImageFile(file, dataUrl => {
            this.draftCfg.photos[idx].src = dataUrl;
            thumb.src = dataUrl;
          });
        });
        label.appendChild(fileInput);

        fields.appendChild(input);
        fields.appendChild(label);
        row.appendChild(thumb);
        row.appendChild(fields);
        if (this.draftCfg.photos.length > 1) {
          const delBtn = document.createElement('button');
          delBtn.className = 'photo-del-btn';
          delBtn.textContent = '删除';
          delBtn.addEventListener('click', () => {
            this.draftCfg.photos.splice(idx, 1);
            this.renderPhotoEditorList();
          });
          row.appendChild(delBtn);
        }
        this.photoEditorList.appendChild(row);
      });
    }

    compressImageFile(file, callback) {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 420;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          callback(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    commitDraftConfig(jumpPreview = true) {
      this.draftCfg.recipient = document.getElementById('input-recipient').value.trim() || '老己，生日快乐！';
      this.draftCfg.greeting = document.getElementById('input-greeting').value.trim() || '老己生日快乐';
      this.draftCfg.ritual = document.getElementById('input-ritual').value.trim() || '新的一岁';
      this.draftCfg.subtitle = document.getElementById('input-subtitle').value.trim() || 'a little universe for myself';
      const rawTags = document.getElementById('input-tags').value
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      if (rawTags.length) this.draftCfg.tags = rawTags;

      this.cfg = {
        ...this.draftCfg,
        tags: [...this.draftCfg.tags],
        photos: this.draftCfg.photos.map(p => ({ ...p }))
      };
      saveConfig(this.cfg);
      this.applyVisualConfig(true);

      if (jumpPreview && this.stage === 'prologue') {
        this.enterChapter2();
      } else if (this.stage === 'chapter2') {
        this.updateChapter2Prompts();
      }
      this.setToast('✨ 专属霓虹星河定制已保存并生效');
    }

    /* ================= MAIN ANIMATION LOOP ================= */

    updateOrbitingPhotos(dt) {
      if (this.stage !== 'chapter2' && this.stage !== 'nebula') return;
      const speed = this.isHoveringPhoto ? 0.035 : 0.18;
      this.orbitAngle += dt * speed;

      this.photoNodes.forEach((node, idx) => {
        if (idx === this.activePhotoIndex || idx === this.closingPhotoIndex) return;

        const p = this.getPhotoProjectedPos(idx);
        if (!p) {
          node.el.style.opacity = '0';
          return;
        }

        const scale = Math.max(0.55, Math.min(1.18, p.scale * 0.9));
        const depthFade = Math.max(0.48, Math.min(1, 1.36 - (p.depth / 17)));
        const zIndex = Math.max(6, Math.min(13, Math.round(14 - p.depth * 0.42)));

        node.el.style.left = `${p.x}px`;
        node.el.style.top = `${p.y}px`;
        node.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        node.el.style.opacity = this.activePhotoIndex !== -1 ? '0.18' : depthFade.toFixed(3);
        node.el.style.zIndex = String(zIndex);
      });
    }

    animate() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      if (this.stage === 'chapter1') {
        this.lockRemaining = Math.max(0, this.lockRemaining - dt);
        this.lockTimerEl.textContent = `星轨锁定: ${this.lockRemaining.toFixed(1)}s`;
        if (this.lockRemaining <= 0) {
          this.enterChapter2();
        }
      }

      // Real-time EDM kick-drum & chorus drop synergy!
      const beat = this.audio.getBeatMetrics(dt);
      const inDrop = beat.inDrop;
      const baseBoost = (this.stage === 'nebula' || this.engine.coreIgnited)
        ? 1.18
        : (this.stage === 'chapter2' ? 0.72 : 0.48);
      const finalBoost = inDrop ? Math.max(1.22, baseBoost * 1.2) : baseBoost;
      const pulseVal = Math.min(1.25, Math.max(beat.bass, beat.energy) + beat.kickFlash * 0.42);
      this.engine.setBeat(pulseVal, finalBoost);

      // Update live 4-bar audio spectrum in top-right Music button
      if (this.eqBarItems.length === 4 && this.audio.enabled) {
        for (let i = 0; i < 4; i++) {
          const hPct = Math.round(24 + (beat.bands[i] || 0) * 76);
          this.eqBarItems[i].style.height = `${hPct}%`;
        }
      }

      // Kick transient ripples through 3D galaxy + auto-spawns chorus fireworks on heavy drops!
      if (beat.kickTriggered) {
        this.kickCount++;
        this.engine.swirlPulse = Math.max(this.engine.swirlPulse, inDrop ? 0.34 : 0.12);
        if (inDrop && (this.stage === 'chapter2' || this.stage === 'nebula') && this.kickCount % 4 === 0) {
          this.engine.spawnFirework(0.2 + Math.random() * 0.6, 0.22 + Math.random() * 0.36, 48, true);
        }
      }

      this.engine.update(dt);
      this.updateOrbitingPhotos(dt);

      requestAnimationFrame(() => this.animate());
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.stardustApp = new StardustApp();
  });
})();
