(function () {
  const STORAGE_KEY = 'stardust_neon_universe_v5';

  const THEMES = {
    neon: {
      name: '霓虹星河',
      className: 'theme-neon',
      left: [0.02, 0.84, 1.0],
      mid: [0.68, 0.28, 1.0],
      right: [1.0, 0.24, 0.64],
      gold: [1.0, 0.84, 0.34],
      ring: [0.35, 0.86, 1.0],
      meteor: ['#00e5ff', '#c084fc', '#ff4fa3', '#ffd166'],
      heart: '#ff4fa3',
      shockwave: '#38bdf8'
    },
    cyber: {
      name: '赛博极光',
      className: 'theme-cyber',
      left: [0.0, 1.0, 0.72],
      mid: [0.12, 0.74, 1.0],
      right: [0.78, 0.26, 1.0],
      gold: [0.98, 0.94, 0.42],
      ring: [0.22, 0.96, 0.84],
      meteor: ['#00ffb3', '#38bdf8', '#c084fc', '#fde047'],
      heart: '#2dd4bf',
      shockwave: '#34d399'
    },
    sakura: {
      name: '绯樱粉金',
      className: 'theme-sakura',
      left: [1.0, 0.26, 0.58],
      mid: [1.0, 0.58, 0.82],
      right: [1.0, 0.68, 0.28],
      gold: [1.0, 0.9, 0.52],
      ring: [1.0, 0.66, 0.86],
      meteor: ['#ff3d8b', '#fda4af', '#fb923c', '#fde68a'],
      heart: '#ff3d8b',
      shockwave: '#f472b6'
    },
    gold: {
      name: '鎏金星火',
      className: 'theme-gold',
      left: [1.0, 0.78, 0.14],
      mid: [1.0, 0.48, 0.18],
      right: [1.0, 0.28, 0.52],
      gold: [1.0, 0.94, 0.62],
      ring: [1.0, 0.82, 0.32],
      meteor: ['#facc15', '#fb923c', '#f472b6', '#fef08a'],
      heart: '#fbbf24',
      shockwave: '#fde047'
    }
  };

  const SHAPE_META = {
    galaxy: { name: '🌌 立体极光星河', title: '点亮立体霓虹星河', noun: '立体星河' },
    tree: { name: '🎄 赛博星光树', title: '点亮赛博星光树', noun: '星光树' },
    heart: { name: '💖 霓虹星光心', title: '把星辰藏进心跳', noun: '星光爱心' },
    saturn: { name: '🪐 霓虹土星环', title: '漫游专属土星光环', noun: '土星环' }
  };

  // All 15 personal photos paired with inspiring career-rising blessings
  const DEFAULT_PHOTOS = [
    { src: 'photos/photo_01.jpg', caption: '龙腾虎跃，青云直上' },
    { src: 'photos/photo_02.jpg', caption: '携手同行，合作共赢' },
    { src: 'photos/photo_03.jpg', caption: '锋芒初露，前程似锦' },
    { src: 'photos/photo_04.jpg', caption: '鸿运当头，宏图大展' },
    { src: 'photos/photo_05.jpg', caption: '御风而行，扶摇直上' },
    { src: 'photos/photo_06.jpg', caption: '一路疾驰，步步高升' },
    { src: 'photos/photo_07.jpg', caption: '向阳而生，乘风破浪' },
    { src: 'photos/photo_08.jpg', caption: '从容蓄力，厚积薄发' },
    { src: 'photos/photo_09.jpg', caption: '前路坦荡，势不可挡' },
    { src: 'photos/photo_10.jpg', caption: '灵动生辉，财源广进' },
    { src: 'photos/photo_11.jpg', caption: '得遇贵人，万事顺遂' },
    { src: 'photos/photo_12.jpg', caption: '花开锦绣，前途光明' },
    { src: 'photos/photo_13.jpg', caption: '满枝繁花，一路生花' },
    { src: 'photos/photo_14.jpg', caption: '锦礼相伴，蒸蒸日上' },
    { src: 'photos/photo_15.jpg', caption: '星火相聚，再创辉煌' }
  ];

  const DEFAULT_CONFIG = {
    theme: 'neon',
    shape: 'galaxy',
    brandTitle: '老己生日快乐',
    brandSub: 'STARDUST UNIVERSE',
    recipient: '老己，生日快乐！',
    greeting: '老己生日快乐',
    ritual: '新的一岁',
    subtitle: 'a little universe for myself',
    musicTrack: 'call_your_name',
    musicVolume: 0.82,
    customMusicUrl: '',
    customMusicName: '',
    tags: [
      '致永远向上的老己：扶摇直上，步步高升。',
      '青云直上',
      '宏图大展',
      '步步高升',
      '乘风破浪',
      '财源广进',
      '再创辉煌'
    ],
    photos: DEFAULT_PHOTOS.map(p => ({ ...p }))
  };

  function cloneDefaults() {
    return {
      ...DEFAULT_CONFIG,
      tags: [...DEFAULT_CONFIG.tags],
      photos: DEFAULT_PHOTOS.map(p => ({ ...p }))
    };
  }

  function loadConfig() {
    let cfg = cloneDefaults();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          cfg = { ...cfg, ...parsed };
          if (!THEMES[cfg.theme]) cfg.theme = 'neon';
          if (!SHAPE_META[cfg.shape]) cfg.shape = 'galaxy';
          if (!Array.isArray(cfg.tags) || !cfg.tags.length) cfg.tags = [...DEFAULT_CONFIG.tags];
          if (!Array.isArray(cfg.photos) || !cfg.photos.length) {
            cfg.photos = DEFAULT_PHOTOS.map(p => ({ ...p }));
          }
        }
      }
    } catch (_) {}

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('theme') && THEMES[params.get('theme')]) cfg.theme = params.get('theme');
      if (params.get('shape') && SHAPE_META[params.get('shape')]) cfg.shape = params.get('shape');
      if (params.get('recipient')) cfg.recipient = params.get('recipient').slice(0, 24);
      if (params.get('greeting')) cfg.greeting = params.get('greeting').slice(0, 8);
      if (params.get('ritual')) cfg.ritual = params.get('ritual').slice(0, 8);
      if (params.get('subtitle')) cfg.subtitle = params.get('subtitle').slice(0, 40);
      if (params.get('musicTrack')) cfg.musicTrack = params.get('musicTrack');
      if (params.get('musicUrl')) cfg.customMusicUrl = params.get('musicUrl');
      if (params.get('tags')) {
        const list = params.get('tags').split('|').map(s => s.trim()).filter(Boolean);
        if (list.length) cfg.tags = list;
      }
    } catch (_) {}

    return cfg;
  }

  function saveConfig(cfg) {
    try {
      const toStore = { ...cfg };
      if (toStore.customMusicUrl && toStore.customMusicUrl.startsWith('blob:')) {
        toStore.customMusicUrl = '';
        toStore.customMusicName = '';
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch (_) {}
  }

  function buildShareUrl(cfg) {
    const url = new URL(window.location.href);
    url.searchParams.set('theme', cfg.theme);
    url.searchParams.set('shape', cfg.shape);
    url.searchParams.set('recipient', cfg.recipient);
    url.searchParams.set('greeting', cfg.greeting);
    url.searchParams.set('ritual', cfg.ritual);
    url.searchParams.set('subtitle', cfg.subtitle);
    url.searchParams.set('musicTrack', cfg.musicTrack);
    if (cfg.customMusicUrl && !cfg.customMusicUrl.startsWith('blob:')) {
      url.searchParams.set('musicUrl', cfg.customMusicUrl);
    } else {
      url.searchParams.delete('musicUrl');
    }
    url.searchParams.set('tags', cfg.tags.join('|'));
    return url.toString();
  }

  window.StardustConfig = {
    THEMES,
    SHAPE_META,
    DEFAULT_PHOTOS,
    loadConfig,
    saveConfig,
    buildShareUrl
  };
})();
