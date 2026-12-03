(() => {
  'use strict';

  /* ============================================================================
     1. STORAGE & MULTI-PROFILE ARCHIVIST ACCOUNT SYSTEM
  ============================================================================ */
  const STORAGE_KEY = 'jade_abacus_profiles_v2';
  const ACTIVE_KEY = 'jade_abacus_active_id_v2';

  const DEFAULT_SETTINGS = {
    musicVol: 55,
    sfxVol: 75,
    difficulty: 'normal',
    colorblind: true,
    largeUI: false,
    reducedMotion: false
  };

  const SEALS_CATALOG = [
    { id: 'first_balance', icon: '⚖️', title: 'First Equilibrium', desc: 'Balance Terrace I before the ledger locks.' },
    { id: 'bridge_architect', icon: '⚡', title: 'Polarity Architect', desc: 'Forge a stable Yang-Yin spirit bridge.' },
    { id: 'stone_survivor', icon: '🪨', title: 'Unbroken Jade', desc: 'Complete Terrace II amid cracking counterweights.' },
    { id: 'wraith_banisher', icon: '✨', title: 'Soul Ward', desc: 'Banish a Wraith Scribe using Spirit Pulse [F].' },
    { id: 'shard_collector', icon: '💎', title: 'Imperial Treasurer', desc: 'Gather 10 or more Jade Shards across runs.' },
    { id: 'grand_archivist', icon: '👑', title: 'Grand Sage of the Vault', desc: 'Conquer Terrace III: The Emperor’s Vault.' }
  ];

  function createProfileObject(name, avatar, pin = '', isGuest = false) {
    return {
      id: isGuest ? 'guest' : 'prof_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      name: name.trim() || 'Wandering Scribe',
      avatar: avatar || '🐉',
      pin: pin || '',
      isGuest,
      unlockedLevel: 1,
      clearedLevels: [],
      highScore: 0,
      totalShards: 0,
      seals: [],
      settings: { ...DEFAULT_SETTINGS }
    };
  }

  let profiles = [];
  let activeProfile = null;
  let pendingPinProfile = null;

  function loadProfiles() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      profiles = raw ? JSON.parse(raw) : [];
    } catch (e) {
      profiles = [];
    }
  }

  function saveProfiles() {
    if (!activeProfile || activeProfile.isGuest) return;
    const idx = profiles.findIndex(p => p.id === activeProfile.id);
    if (idx >= 0) profiles[idx] = activeProfile;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
      localStorage.setItem(ACTIVE_KEY, activeProfile.id);
    } catch (e) {}
  }

  function unlockSeal(sealId) {
    if (!activeProfile) return;
    if (!activeProfile.seals.includes(sealId)) {
      activeProfile.seals.push(sealId);
      saveProfiles();
      const seal = SEALS_CATALOG.find(s => s.id === sealId);
      if (seal) showToast(`🏅 Imperial Seal Unlocked: ${seal.title}`);
    }
  }

  function getArchivistRank(p) {
    if (p.clearedLevels.includes(3)) return 'Grand Imperial Sage';
    if (p.clearedLevels.includes(2)) return 'Master of Ledgers';
    if (p.clearedLevels.includes(1)) return 'Adept Calculator';
    return 'Novice Scribe';
  }

  /* ============================================================================
     2. PROCEDURAL WEB AUDIO ENGINE (DARK ORIENTAL SYNTHESIS)
  ============================================================================ */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.droneOsc = null;
      this.droneGain = null;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.startDrone();
    }

    startDrone() {
      if (!this.ctx || this.droneOsc) return;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 73.42; // D2 haunting drone
      osc2.type = 'triangle';
      osc2.frequency.value = 110.0; // A2 fifth
      gain.gain.value = 0.001;
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc2.start();
      this.droneOsc = osc;
      this.droneGain = gain;
      this.updateVolumes();
    }

    updateVolumes() {
      if (!this.ctx || !this.droneGain) return;
      const mVol = this.muted ? 0 : (activeProfile?.settings.musicVol ?? 55) / 100;
      this.droneGain.gain.setTargetAtTime(mVol * 0.045, this.ctx.currentTime, 0.1);
    }

    playTone(freq, type = 'sine', duration = 0.16, volScale = 0.25, slideTo = null) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      const sVol = ((activeProfile?.settings.sfxVol ?? 75) / 100) * volScale;
      if (sVol <= 0.001) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(sVol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playBeadClick(isYang) {
      this.playTone(isYang ? 620 : 480, 'triangle', 0.09, 0.28, isYang ? 820 : 390);
    }

    playBridgeLock() {
      this.playTone(523.25, 'sine', 0.28, 0.3, 1046.5);
      setTimeout(() => this.playTone(783.99, 'triangle', 0.32, 0.22), 70);
    }

    playJump() {
      this.playTone(190, 'sine', 0.15, 0.18, 340);
    }

    playShard() {
      this.playTone(987.77, 'sine', 0.18, 0.24, 1318.5);
    }

    playPulse() {
      this.playTone(260, 'sawtooth', 0.42, 0.26, 880);
    }

    playStoneCrash() {
      this.playTone(110, 'sawtooth', 0.35, 0.35, 38);
    }

    playHurt() {
      this.playTone(165, 'sawtooth', 0.28, 0.32, 65);
    }

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 'triangle', 0.38, 0.28), i * 110);
      });
    }
  }

  const audio = new SoundEngine();

  /* ============================================================================
     3. LEVEL DEFINITIONS (3 IMPERIAL TERRACES)
  ============================================================================ */
  const LEVELS = [
    {
      id: 1,
      name: 'Terrace I: Moonlit Courtyard',
      subtitle: 'Two-Node Introductory Abacus • No Falling Stones',
      timeLimit: 95,
      counterweights: false,
      wraithCount: 0,
      platforms: [
        { x: 40, y: 540, w: 300, h: 40 },
        { x: 540, y: 540, w: 340, h: 40 }
      ],
      portal: { x: 810, y: 468, w: 46, h: 72 },
      spawn: { x: 100, y: 480 },
      columns: [
        {
          x: 385, topY: 165, botY: 525, beamY: 345, target: 6,
          beads: [
            { polarity: 1, value: 5, above: false },
            { polarity: -1, value: 1, above: false },
            { polarity: 1, value: 2, above: true }
          ]
        },
        {
          x: 495, topY: 165, botY: 525, beamY: 345, target: 4,
          beads: [
            { polarity: -1, value: 5, above: false },
            { polarity: 1, value: 3, above: true },
            { polarity: 1, value: 1, above: false }
          ]
        }
      ],
      shards: [
        { x: 230, y: 495 },
        { x: 440, y: 295 },
        { x: 680, y: 495 }
      ]
    },
    {
      id: 2,
      name: 'Terrace II: Sunken Hall of Ledgers',
      subtitle: 'Four-Node Dual Abyss • Cracking Stone Counterweights',
      timeLimit: 115,
      counterweights: true,
      cwInterval: 4.6,
      wraithCount: 0,
      platforms: [
        { x: 30, y: 550, w: 210, h: 40 },
        { x: 420, y: 550, w: 140, h: 40 },
        { x: 740, y: 550, w: 200, h: 40 }
      ],
      portal: { x: 875, y: 478, w: 46, h: 72 },
      spawn: { x: 80, y: 490 },
      columns: [
        {
          x: 275, topY: 165, botY: 535, beamY: 350, target: 5,
          beads: [
            { polarity: 1, value: 5, above: false },
            { polarity: -1, value: 2, above: true },
            { polarity: 1, value: 2, above: false }
          ]
        },
        {
          x: 375, topY: 165, botY: 535, beamY: 350, target: 3,
          beads: [
            { polarity: -1, value: 3, above: false },
            { polarity: 1, value: 4, above: false },
            { polarity: -1, value: 1, above: true }
          ]
        },
        {
          x: 600, topY: 165, botY: 535, beamY: 350, target: 6,
          beads: [
            { polarity: 1, value: 5, above: false },
            { polarity: 1, value: 1, above: false },
            { polarity: -1, value: 2, above: true }
          ]
        },
        {
          x: 700, topY: 165, botY: 535, beamY: 350, target: 2,
          beads: [
            { polarity: -1, value: 5, above: false },
            { polarity: 1, value: 3, above: false },
            { polarity: -1, value: 1, above: false }
          ]
        }
      ],
      shards: [
        { x: 325, y: 310 },
        { x: 490, y: 495 },
        { x: 650, y: 310 },
        { x: 800, y: 495 }
      ]
    },
    {
      id: 3,
      name: 'Terrace III: The Emperor’s Vault',
      subtitle: 'Five-Node Grand Abacus • Counterweights & Wraith Scribes',
      timeLimit: 130,
      counterweights: true,
      cwInterval: 3.7,
      wraithCount: 2,
      platforms: [
        { x: 25, y: 555, w: 175, h: 40 },
        { x: 440, y: 555, w: 110, h: 40 },
        { x: 785, y: 555, w: 175, h: 40 }
      ],
      portal: { x: 900, y: 483, w: 46, h: 72 },
      spawn: { x: 65, y: 495 },
      columns: [
        {
          x: 230, topY: 165, botY: 540, beamY: 350, target: 4,
          beads: [
            { polarity: 1, value: 5, above: false },
            { polarity: -1, value: 1, above: false },
            { polarity: 1, value: 2, above: true }
          ]
        },
        {
          x: 315, topY: 165, botY: 540, beamY: 350, target: 5,
          beads: [
            { polarity: -1, value: 2, above: false },
            { polarity: 1, value: 5, above: false },
            { polarity: 1, value: 2, above: true }
          ]
        },
        {
          x: 400, topY: 165, botY: 540, beamY: 350, target: 3,
          beads: [
            { polarity: 1, value: 4, above: false },
            { polarity: -1, value: 1, above: false },
            { polarity: -1, value: 2, above: true }
          ]
        },
        {
          x: 590, topY: 165, botY: 540, beamY: 350, target: 6,
          beads: [
            { polarity: 1, value: 5, above: false },
            { polarity: 1, value: 2, above: false },
            { polarity: -1, value: 1, above: false }
          ]
        },
        {
          x: 745, topY: 165, botY: 540, beamY: 350, target: 4,
          beads: [
            { polarity: -1, value: 3, above: false },
            { polarity: 1, value: 5, above: false },
            { polarity: -1, value: 1, above: false }
          ]
        }
      ],
      shards: [
        { x: 272, y: 300 },
        { x: 495, y: 495 },
        { x: 668, y: 300 },
        { x: 840, y: 495 }
      ]
    }
  ];

  /* ============================================================================
     4. CANVAS ENGINE & GAMEPLAY STATE
  ============================================================================ */
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const VIRTUAL_W = 980;
  const VIRTUAL_H = 640;

  let gameState = 'LOGIN';
  let currentLevelIdx = 0;
  let state = null;
  let keys = {};
  let pointer = { x: 0, y: 0, down: false, draggedBead: null };
  let lastTime = 0;
  let toastTimeout = null;

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function screenToVirtual(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIRTUAL_W,
      y: ((clientY - rect.top) / rect.height) * VIRTUAL_H
    };
  }

  function resizeCanvas() {
    canvas.width = VIRTUAL_W;
    canvas.height = VIRTUAL_H;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function initLevel(levelIdx) {
    currentLevelIdx = levelIdx;
    const def = LEVELS[levelIdx];
    const isCursed = activeProfile?.settings.difficulty === 'cursed';

    const columns = def.columns.map((col, cIdx) => {
      const beads = col.beads.map((b, bIdx) => {
        const slotOffset = (bIdx - 1) * 34;
        const targetY = b.above ? col.beamY - 58 + slotOffset * 0.55 : col.beamY + 66 + slotOffset * 0.65;
        return {
          id: `${cIdx}_${bIdx}`,
          colIdx: cIdx,
          beadIdx: bIdx,
          polarity: b.polarity,
          value: b.value,
          above: b.above,
          x: col.x,
          y: targetY,
          targetY,
          lockedBridge: false
        };
      });
      return {
        ...col,
        idx: cIdx,
        beads,
        currentSum: 0,
        balanced: false
      };
    });

    const wraiths = [];
    for (let i = 0; i < def.wraithCount; i++) {
      wraiths.push({
        x: 340 + i * 320,
        y: 260 + i * 70,
        vx: (i % 2 === 0 ? 1 : -1) * 75,
        vy: 0,
        phase: i * 1.7,
        stunTimer: 0
      });
    }

    state = {
      level: def,
      timeLeft: isCursed ? Math.floor(def.timeLimit * 0.78) : def.timeLimit,
      score: 0,
      shardsCollected: 0,
      shake: 0,
      pulseCooldown: 0,
      pulseWave: 0,
      cwTimer: def.cwInterval || 4.5,
      counterweights: [],
      particles: [],
      bridges: [],
      wraiths,
      shards: def.shards.map(s => ({ ...s, collected: false, bob: Math.random() * 6 })),
      columns,
      allBalanced: false,
      player: {
        x: def.spawn.x,
        y: def.spawn.y,
        w: 26,
        h: 42,
        vx: 0,
        vy: 0,
        hp: 100,
        maxHp: 100,
        grounded: false,
        facing: 1,
        animTime: 0,
        invuln: 0
      }
    };

    recalculateAbacus();
    updateHUD();
  }

  function spawnParticles(x, y, color, count = 14, speed = 130) {
    if (!state) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        color,
        size: 2.5 + Math.random() * 3
      });
    }
  }

  function recalculateAbacus() {
    if (!state) return;
    let balancedCount = 0;

    state.columns.forEach(col => {
      col.beads.forEach(b => (b.lockedBridge = false));
    });
    state.bridges = [];

    for (let c = 0; c < state.columns.length - 1; c++) {
      const colA = state.columns[c];
      const colB = state.columns[c + 1];

      for (const bA of colA.beads) {
        for (const bB of colB.beads) {
          if (bA.polarity !== bB.polarity && Math.abs(bA.y - bB.y) <= 24) {
            const bridgeY = (bA.y + bB.y) * 0.5;
            bA.lockedBridge = true;
            bB.lockedBridge = true;
            state.bridges.push({
              x1: colA.x,
              x2: colB.x,
              y: bridgeY,
              w: colB.x - colA.x,
              h: 12
            });
            unlockSeal('bridge_architect');
          }
        }
      }
    }

    state.columns.forEach(col => {
      let sum = 0;
      col.beads.forEach((b, idx) => {
        if (!pointer.draggedBead || pointer.draggedBead.id !== b.id) {
          const slotOffset = (idx - 1) * 32;
          b.targetY = b.above ? col.beamY - 62 + slotOffset * 0.55 : col.beamY + 68 + slotOffset * 0.62;
        }
        if (b.above) {
          sum += b.polarity * b.value;
        }
      });
      col.currentSum = sum;
      col.balanced = sum === col.target;
      if (col.balanced) balancedCount++;
    });

    state.allBalanced = balancedCount === state.columns.length;
  }

  function toggleBeadPosition(bead) {
    if (!bead) return;
    bead.above = !bead.above;
    audio.playBeadClick(bead.polarity === 1);
    const prevBridges = state.bridges.length;
    recalculateAbacus();
    if (state.bridges.length > prevBridges) {
      audio.playBridgeLock();
      spawnParticles(bead.x + 45, bead.y, '#6ee7b7', 16, 110);
    } else {
      spawnParticles(bead.x, bead.y, bead.polarity === 1 ? '#fbbf24' : '#38bdf8', 8, 70);
    }
  }

  /* ============================================================================
     5. UPDATE LOOP (PHYSICS, COUNTERWEIGHTS, WRAITH AI, COLLISIONS)
  ============================================================================ */
  function update(dt) {
    if (gameState !== 'PLAYING' || !state) return;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      triggerGameOver('The Stone Ledger Locked', 'Time expired before all abacus columns reached equilibrium.');
      return;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.pulseCooldown > 0) state.pulseCooldown = Math.max(0, state.pulseCooldown - dt);
    if (state.pulseWave > 0) state.pulseWave = Math.max(0, state.pulseWave - dt * 2.2);

    state.columns.forEach(col => {
      col.beads.forEach(b => {
        if (pointer.draggedBead && pointer.draggedBead.id === b.id) {
          b.y = Math.max(col.topY + 18, Math.min(col.botY - 18, pointer.y));
          const nowAbove = b.y < col.beamY;
          if (nowAbove !== b.above) {
            b.above = nowAbove;
            audio.playBeadClick(b.polarity === 1);
            recalculateAbacus();
          }
        } else {
          b.y += (b.targetY - b.y) * Math.min(1, dt * 16);
        }
      });
    });

    if (state.level.counterweights) {
      state.cwTimer -= dt;
      if (state.cwTimer <= 0) {
        state.cwTimer = state.level.cwInterval || 4.2;
        const targetCol = state.columns[Math.floor(Math.random() * state.columns.length)];
        state.counterweights.push({
          x: targetCol.x,
          y: 72,
          vy: 0,
          colIdx: targetCol.idx,
          telegraph: 1.15
        });
      }
    }

    for (let i = state.counterweights.length - 1; i >= 0; i--) {
      const cw = state.counterweights[i];
      if (cw.telegraph > 0) {
        cw.telegraph -= dt;
        if (Math.random() < 0.45) {
          spawnParticles(cw.x + (Math.random() - 0.5) * 26, cw.y + 18, '#94a3b8', 1, 35);
        }
      } else {
        cw.vy += 760 * dt;
        cw.y += cw.vy * dt;

        const p = state.player;
        if (Math.abs(cw.x - (p.x + p.w / 2)) < 24 && Math.abs(cw.y - (p.y + p.h / 2)) < 28) {
          damagePlayer(25);
          audio.playStoneCrash();
          spawnParticles(cw.x, cw.y, '#ef4444', 18, 150);
          state.counterweights.splice(i, 1);
          continue;
        }

        const col = state.columns[cw.colIdx];
        if (col && cw.y >= col.beamY - 12) {
          audio.playStoneCrash();
          if (!activeProfile?.settings.reducedMotion) state.shake = 10;
          spawnParticles(cw.x, col.beamY, '#cbd5e1', 20, 140);

          const vulnerable = col.beads.find(b => b.above && !b.lockedBridge);
          if (vulnerable) {
            vulnerable.above = false;
            recalculateAbacus();
            showToast('⚠ Cracking Counterweight displaced an unbridged bead!');
          }
          state.counterweights.splice(i, 1);
        }
      }
    }

    state.wraiths.forEach(w => {
      w.phase += dt * 3;
      if (w.stunTimer > 0) {
        w.stunTimer -= dt;
        return;
      }
      const p = state.player;
      const dx = (p.x + p.w / 2) - w.x;
      const dy = (p.y + p.h / 2) - w.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 260) {
        w.x += (dx / (dist || 1)) * 92 * dt;
        w.y += (dy / (dist || 1)) * 68 * dt;
      } else {
        w.x += w.vx * dt;
        w.y += Math.sin(w.phase) * 32 * dt;
        if (w.x < 140 || w.x > VIRTUAL_W - 140) w.vx *= -1;
      }

      if (dist < 28) {
        damagePlayer(20);
      }
    });

    const p = state.player;
    p.animTime += dt;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    let moveDir = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) moveDir -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) moveDir += 1;

    if (moveDir !== 0) {
      p.vx = moveDir * 235;
      p.facing = moveDir;
    } else {
      p.vx *= Math.pow(0.001, dt);
    }

    if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW']) && p.grounded) {
      p.vy = -450;
      p.grounded = false;
      audio.playJump();
    }

    p.vy += 1080 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(12, Math.min(VIRTUAL_W - p.w - 12, p.x));

    p.grounded = false;
    const solids = [
      ...state.level.platforms,
      ...state.bridges.map(br => ({ x: br.x1 - 12, y: br.y - 6, w: br.w + 24, h: 14 }))
    ];

    for (const plat of solids) {
      if (
        p.vy >= 0 &&
        p.x + p.w - 4 > plat.x &&
        p.x + 4 < plat.x + plat.w &&
        p.y + p.h >= plat.y &&
        p.y + p.h <= plat.y + plat.h + p.vy * dt + 10
      ) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.grounded = true;
      }
    }

    if (p.y > VIRTUAL_H + 30) {
      damagePlayer(35);
      if (p.hp > 0) {
        p.x = state.level.spawn.x;
        p.y = state.level.spawn.y;
        p.vx = 0;
        p.vy = 0;
        showToast('Fell into the Imperial Abyss! Spirit vitality lost.');
      }
    }

    state.shards.forEach(s => {
      s.bob += dt * 3.5;
      if (!s.collected && Math.hypot((p.x + p.w / 2) - s.x, (p.y + p.h / 2) - s.y) < 30) {
        s.collected = true;
        state.shardsCollected++;
        state.score += 250;
        audio.playShard();
        spawnParticles(s.x, s.y, '#fde68a', 15, 110);
        if (activeProfile) {
          activeProfile.totalShards++;
          if (activeProfile.totalShards >= 10) unlockSeal('shard_collector');
          saveProfiles();
        }
      }
    });

    const port = state.level.portal;
    if (
      state.allBalanced &&
      p.x + p.w > port.x &&
      p.x < port.x + port.w &&
      p.y + p.h > port.y &&
      p.y < port.y + port.h
    ) {
      triggerVictory();
      return;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    updateHUD();
  }

  function damagePlayer(amount) {
    if (!state || state.player.invuln > 0) return;
    state.player.hp = Math.max(0, state.player.hp - amount);
    state.player.invuln = 1.1;
    audio.playHurt();
    if (!activeProfile?.settings.reducedMotion) state.shake = 8;
    updateHUD();

    if (state.player.hp <= 0) {
      triggerGameOver('Spirit Extinguished', 'The terrace curses overwhelmed your Archivist lantern.');
    }
  }

  function triggerSpiritPulse() {
    if (!state || gameState !== 'PLAYING' || state.pulseCooldown > 0) return;
    state.pulseCooldown = 4.0;
    state.pulseWave = 1.0;
    audio.playPulse();

    const px = state.player.x + state.player.w / 2;
    const py = state.player.y + state.player.h / 2;
    spawnParticles(px, py, '#34d399', 24, 180);

    let banished = 0;
    state.wraiths.forEach(w => {
      if (Math.hypot(w.x - px, w.y - py) < 220) {
        w.stunTimer = 5.5;
        w.x += (w.x >= px ? 1 : -1) * 110;
        banished++;
      }
    });

    if (banished > 0) {
      state.score += banished * 300;
      unlockSeal('wraith_banisher');
      showToast(`✨ Spirit Pulse banished ${banished} Wraith Scribe(s)!`);
    }
  }

  function triggerVictory() {
    gameState = 'VICTORY';
    audio.playVictory();
    const timeBonus = Math.floor(state.timeLeft) * 15;
    const totalScore = state.score + 1000 + timeBonus;

    unlockSeal('first_balance');
    if (state.level.id === 2) unlockSeal('stone_survivor');
    if (state.level.id === 3) unlockSeal('grand_archivist');

    if (activeProfile) {
      if (!activeProfile.clearedLevels.includes(state.level.id)) {
        activeProfile.clearedLevels.push(state.level.id);
      }
      if (state.level.id < LEVELS.length) {
        activeProfile.unlockedLevel = Math.max(activeProfile.unlockedLevel, state.level.id + 1);
      }
      activeProfile.highScore = Math.max(activeProfile.highScore, totalScore);
      saveProfiles();
    }

    openStateModal(
      'TERRACE SEALED IN HARMONY',
      `${state.level.name} Cleared!`,
      'All jade columns reached equilibrium and your Archivist crossed the spirit bridges before the ledger locked.',
      `Score: ${totalScore}  •  Time Bonus: +${timeBonus}  •  Shards: ${state.shardsCollected}`,
      [
        ...(currentLevelIdx < LEVELS.length - 1
          ? [{ label: `▶ Proceed to Terrace ${currentLevelIdx + 2}`, primary: true, fn: () => startPlaying(currentLevelIdx + 1) }]
          : []),
        { label: '↻ Replay Terrace', primary: currentLevelIdx === LEVELS.length - 1, fn: () => startPlaying(currentLevelIdx) },
        { label: '⛩ Return to Main Menu', primary: false, fn: showMainMenu }
      ]
    );
  }

  function triggerGameOver(title, desc) {
    gameState = 'GAMEOVER';
    openStateModal(
      'LEDGER SEALED',
      title,
      desc,
      `Terrace: ${state.level.name}  •  Shards Gathered: ${state.shardsCollected}`,
      [
        { label: '↻ Instant Restart [R]', primary: true, fn: () => startPlaying(currentLevelIdx) },
        { label: '⛩ Return to Main Menu', primary: false, fn: showMainMenu }
      ]
    );
  }

  /* ============================================================================
     6. RENDERING PIPELINE (MOONLIT IMPERIAL TERRACE GARDENS)
  ============================================================================ */
  function render() {
    ctx.save();
    if (state && state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_H);
    skyGrad.addColorStop(0, '#040a08');
    skyGrad.addColorStop(0.55, '#091914');
    skyGrad.addColorStop(1, '#030605');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    const moonX = 760, moonY = 125;
    const halo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 175);
    halo.addColorStop(0, 'rgba(167, 243, 208, 0.34)');
    halo.addColorStop(0.5, 'rgba(16, 185, 129, 0.09)');
    halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 175, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d1fae5';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(7, 20, 16, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(140, 310);
    ctx.lineTo(310, 460);
    ctx.lineTo(520, 270);
    ctx.lineTo(740, 450);
    ctx.lineTo(980, 330);
    ctx.lineTo(980, 640);
    ctx.lineTo(0, 640);
    ctx.closePath();
    ctx.fill();

    drawPagodaSilhouette(135, 295, 0.85);
    drawPagodaSilhouette(845, 315, 0.72);

    if (!state) {
      ctx.restore();
      return;
    }

    state.level.platforms.forEach(plat => {
      const pGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      pGrad.addColorStop(0, '#1e293b');
      pGrad.addColorStop(1, '#090d14');
      ctx.fillStyle = pGrad;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      ctx.fillStyle = '#10b981';
      ctx.fillRect(plat.x, plat.y, plat.w, 4);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      for (let bx = plat.x + 14; bx < plat.x + plat.w - 14; bx += 42) {
        ctx.fillRect(bx, plat.y - 16, 6, 16);
      }
    });

    const port = state.level.portal;
    ctx.save();
    ctx.strokeStyle = state.allBalanced ? '#34d399' : '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(port.x, port.y, port.w, port.h);
    ctx.fillStyle = state.allBalanced ? '#059669' : '#334155';
    ctx.fillRect(port.x - 8, port.y - 8, port.w + 16, 8);

    if (state.allBalanced) {
      const pGlow = ctx.createRadialGradient(
        port.x + port.w / 2, port.y + port.h / 2, 4,
        port.x + port.w / 2, port.y + port.h / 2, 55
      );
      pGlow.addColorStop(0, 'rgba(52, 211, 153, 0.75)');
      pGlow.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = pGlow;
      ctx.fillRect(port.x - 15, port.y - 15, port.w + 30, port.h + 30);

      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 11px Inter';
      ctx.textAlign = 'center';
      ctx.fillText('ENTER', port.x + port.w / 2, port.y - 14);
    }
    ctx.restore();

    const firstCol = state.columns[0];
    const lastCol = state.columns[state.columns.length - 1];

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(firstCol.x - 36, firstCol.topY, (lastCol.x - firstCol.x) + 72, firstCol.botY - firstCol.topY);

    ctx.fillStyle = '#065f46';
    ctx.fillRect(firstCol.x - 36, firstCol.beamY - 4, (lastCol.x - firstCol.x) + 72, 8);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(firstCol.x - 36, firstCol.beamY - 1, (lastCol.x - firstCol.x) + 72, 2);

    state.columns.forEach(col => {
      ctx.fillStyle = col.balanced ? 'rgba(52, 211, 153, 0.55)' : 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(col.x - 2, col.topY, 4, col.botY - col.topY);

      const badgeW = 68, badgeH = 38;
      const bx = col.x - badgeW / 2;
      const by = col.topY - 46;

      ctx.fillStyle = col.balanced ? 'rgba(6, 78, 59, 0.92)' : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = col.balanced ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 1.8;
      roundRect(ctx, bx, by, badgeW, badgeH, 8, true, true);

      ctx.textAlign = 'center';
      ctx.font = '700 10px Inter';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`GOAL ${col.target}`, col.x, by + 13);

      ctx.font = '700 14px JetBrains Mono';
      ctx.fillStyle = col.balanced ? '#6ee7b7' : '#fde68a';
      ctx.fillText(`${col.currentSum}`, col.x, by + 30);
    });

    state.bridges.forEach(br => {
      const bGrad = ctx.createLinearGradient(br.x1, br.y, br.x2, br.y);
      bGrad.addColorStop(0, '#f59e0b');
      bGrad.addColorStop(0.5, '#6ee7b7');
      bGrad.addColorStop(1, '#38bdf8');

      ctx.save();
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 14;
      ctx.fillStyle = bGrad;
      roundRect(ctx, br.x1 - 10, br.y - 6, br.w + 20, 12, 6, true, false);
      ctx.restore();
    });

    const showGlyphs = activeProfile?.settings.colorblind ?? true;
    state.columns.forEach(col => {
      col.beads.forEach(b => {
        const isYang = b.polarity === 1;
        const bw = 44, bh = 24;
        const x = b.x - bw / 2;
        const y = b.y - bh / 2;

        ctx.save();
        if (b.lockedBridge) {
          ctx.shadowColor = '#34d399';
          ctx.shadowBlur = 12;
        }

        const grad = ctx.createLinearGradient(x, y, x, y + bh);
        if (isYang) {
          grad.addColorStop(0, '#fbbf24');
          grad.addColorStop(1, '#b45309');
        } else {
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(1, '#0369a1');
        }

        ctx.fillStyle = grad;
        ctx.strokeStyle = b.lockedBridge ? '#ecfdf5' : (isYang ? '#fef3c7' : '#e0f2fe');
        ctx.lineWidth = b.lockedBridge ? 2.2 : 1.2;
        roundRect(ctx, x, y, bw, bh, 11, true, true);

        ctx.fillStyle = '#040706';
        ctx.font = '800 12px JetBrains Mono';
        ctx.textAlign = 'center';
        const signStr = isYang ? `+${b.value}` : `-${b.value}`;
        const label = showGlyphs ? `${isYang ? '☀' : '☾'}${signStr}` : signStr;
        ctx.fillText(label, b.x, b.y + 4);
        ctx.restore();
      });
    });

    state.counterweights.forEach(cw => {
      ctx.save();
      if (cw.telegraph > 0) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cw.x, cw.y + 20);
        ctx.lineTo(cw.x, 360);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const jitterX = cw.telegraph > 0 ? (Math.random() - 0.5) * 4 : 0;
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      roundRect(ctx, cw.x - 18 + jitterX, cw.y - 18, 36, 36, 6, true, true);

      ctx.strokeStyle = '#fca5a5';
      ctx.beginPath();
      ctx.moveTo(cw.x - 8 + jitterX, cw.y - 12);
      ctx.lineTo(cw.x + 2 + jitterX, cw.y);
      ctx.lineTo(cw.x - 5 + jitterX, cw.y + 12);
      ctx.stroke();
      ctx.restore();
    });

    state.shards.forEach(s => {
      if (s.collected) return;
      const sy = s.y + Math.sin(s.bob) * 5;
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(s.x, sy - 11);
      ctx.lineTo(s.x + 8, sy);
      ctx.lineTo(s.x, sy + 11);
      ctx.lineTo(s.x - 8, sy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    state.wraiths.forEach(w => {
      ctx.save();
      ctx.globalAlpha = w.stunTimer > 0 ? 0.35 : 0.88;
      const wGrad = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, 26);
      wGrad.addColorStop(0, '#f87171');
      wGrad.addColorStop(0.6, '#7f1d1d');
      wGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(w.x - 7, w.y - 4, 4, 4);
      ctx.fillRect(w.x + 3, w.y - 4, 4, 4);
      ctx.restore();
    });

    const p = state.player;
    ctx.save();
    if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    if (state.pulseWave > 0) {
      const r = (1 - state.pulseWave) * 220;
      ctx.strokeStyle = `rgba(52, 211, 153, ${state.pulseWave})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y + p.h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#065f46';
    roundRect(ctx, p.x + 3, p.y + 12, p.w - 6, p.h - 12, 6, true, false);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(p.x + 4, p.y + 24, p.w - 8, 4);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + 9, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y + 6);
    ctx.lineTo(p.x + p.w / 2, p.y - 4);
    ctx.lineTo(p.x + p.w + 5, p.y + 6);
    ctx.closePath();
    ctx.fill();

    const lx = p.x + (p.facing === 1 ? p.w + 7 : -7);
    const ly = p.y + 18 + Math.sin(p.animTime * 5) * 3;
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    state.particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function drawPagodaSilhouette(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(12, 32, 25, 0.72)';
    for (let tier = 0; tier < 3; tier++) {
      const ty = tier * 36;
      const w = 64 + tier * 22;
      ctx.beginPath();
      ctx.moveTo(-w / 2, ty);
      ctx.quadraticCurveTo(0, ty - 14, w / 2, ty);
      ctx.lineTo(w / 2 - 10, ty + 10);
      ctx.lineTo(-w / 2 + 10, ty + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-w / 4, ty + 10, w / 2, 26);
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  /* ============================================================================
     7. UI / HUD / LOGIN & MODAL CONTROLLERS
  ============================================================================ */
  function hideAllScreens() {
    ['screen-login', 'screen-pin', 'screen-menu', 'screen-levels', 'screen-seals', 'screen-settings', 'screen-state']
      .forEach(id => document.getElementById(id).classList.add('hidden'));
  }

  function applySettingsToDOM() {
    if (!activeProfile) return;
    const s = activeProfile.settings;
    document.body.classList.toggle('large-ui', !!s.largeUI);
    document.getElementById('set-music').value = s.musicVol;
    document.getElementById('set-sfx').value = s.sfxVol;
    document.getElementById('set-diff').value = s.difficulty;
    document.getElementById('set-colorblind').checked = s.colorblind;
    document.getElementById('set-largeui').checked = s.largeUI;
    document.getElementById('set-reducedmotion').checked = s.reducedMotion;
    audio.updateVolumes();
  }

  function renderProfileList() {
    const listEl = document.getElementById('profile-list');
    listEl.innerHTML = '';

    if (profiles.length === 0) {
      listEl.innerHTML = `<div class="empty-profiles">
        No inscribed Archivists yet. Create a seal on the right or enter as Guest.
      </div>`;
      return;
    }

    profiles.forEach(prof => {
      const card = document.createElement('div');
      card.className = 'profile-card';
      card.innerHTML = `
        <div class="profile-summary">
          <div class="avatar-badge">${prof.avatar}</div>
          <div>
            <div style="font-weight:700;font-size:0.95rem;">
              ${prof.name} ${prof.pin ? '<span title="PIN Protected" class="gold-text" style="font-size:0.78rem;">🔒</span>' : ''}
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              ${getArchivistRank(prof)} • High Score: ${prof.highScore}
            </div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button class="btn btn-primary btn-sm">Sign In</button>
          <button class="btn btn-danger btn-sm del-prof" title="Delete Profile">🗑</button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.del-prof')) {
          e.stopPropagation();
          profiles = profiles.filter(p => p.id !== prof.id);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
          renderProfileList();
          showToast('Archivist record removed.');
          return;
        }
        attemptLogin(prof);
      });

      listEl.appendChild(card);
    });
  }

  function attemptLogin(prof) {
    audio.init();
    if (prof.pin && prof.pin.length === 4) {
      pendingPinProfile = prof;
      document.getElementById('pin-avatar').textContent = prof.avatar;
      document.getElementById('pin-title').textContent = `Verify ${prof.name}`;
      document.getElementById('pin-verify-input').value = '';
      document.getElementById('screen-pin').classList.remove('hidden');
      document.getElementById('pin-verify-input').focus();
      return;
    }
    completeLogin(prof);
  }

  function completeLogin(prof) {
    activeProfile = prof;
    if (!prof.isGuest) saveProfiles();
    applySettingsToDOM();
    showMainMenu();
    showToast(`Welcome back, ${prof.name}`);
  }

  function showMainMenu() {
    gameState = 'MENU';
    hideAllScreens();
    document.getElementById('hud-layer').classList.add('hidden');
    document.getElementById('screen-menu').classList.remove('hidden');

    if (!activeProfile) return;
    document.getElementById('menu-avatar').textContent = activeProfile.avatar;
    document.getElementById('menu-username').textContent = activeProfile.name;
    document.getElementById('menu-rank').textContent = getArchivistRank(activeProfile);
    document.getElementById('menu-stats-line').textContent =
      `Terraces Cleared: ${activeProfile.clearedLevels.length}/3 • Best Score: ${activeProfile.highScore} • Shards: ${activeProfile.totalShards}`;

    const nextLvl = Math.min(LEVELS.length, activeProfile.unlockedLevel);
    document.getElementById('btn-play-continue').firstElementChild.textContent = `▶ Enter Terrace ${nextLvl}`;
    document.getElementById('menu-level-badge').textContent = `${activeProfile.unlockedLevel} / 3 UNLOCKED`;
    document.getElementById('menu-seals-badge').textContent = `${activeProfile.seals.length} / ${SEALS_CATALOG.length}`;
    document.getElementById('menu-diff-label').textContent =
      activeProfile.settings.difficulty === 'cursed' ? 'Cursed (Hard)' : 'Archivist (Normal)';
  }

  function startPlaying(levelIdx) {
    audio.init();
    hideAllScreens();
    document.getElementById('hud-layer').classList.remove('hidden');
    initLevel(levelIdx);
    gameState = 'PLAYING';
  }

  function updateHUD() {
    if (!state || !activeProfile) return;
    document.getElementById('hud-avatar').textContent = activeProfile.avatar;
    document.getElementById('hud-username').textContent = activeProfile.name.toUpperCase();
    document.getElementById('hud-hp-bar').style.width = `${(state.player.hp / state.player.maxHp) * 100}%`;
    document.getElementById('hud-shards').textContent = state.shardsCollected;
    document.getElementById('hud-score').textContent = state.score;

    const balanced = state.columns.filter(c => c.balanced).length;
    document.getElementById('hud-terrace').textContent = `TERRACE ${state.level.id}`;
    const balEl = document.getElementById('hud-balanced');
    balEl.textContent = state.allBalanced ? 'ALL BALANCED • ENTER GATE!' : `${balanced} / ${state.columns.length} BALANCED`;
    balEl.style.color = state.allBalanced ? '#34d399' : '#ecfdf5';

    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.floor(state.timeLeft % 60);
    const timerEl = document.getElementById('hud-timer');
    timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    timerEl.style.color = state.timeLeft <= 15 ? '#ef4444' : '#fde68a';

    const pulseBtn = document.getElementById('hud-btn-pulse');
    pulseBtn.disabled = state.pulseCooldown > 0;
    pulseBtn.textContent = state.pulseCooldown > 0 ? `✨ ${state.pulseCooldown.toFixed(1)}s` : '✨ Pulse [F]';
  }

  function openStateModal(kicker, title, desc, statsText, buttons) {
    document.getElementById('state-kicker').textContent = kicker;
    document.getElementById('state-title').textContent = title;
    document.getElementById('state-desc').textContent = desc;

    const statsEl = document.getElementById('state-stats');
    if (statsText) {
      statsEl.textContent = statsText;
      statsEl.classList.remove('hidden');
    } else {
      statsEl.classList.add('hidden');
    }

    const actionsEl = document.getElementById('state-actions');
    actionsEl.innerHTML = '';
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.className = `btn ${b.primary ? 'btn-primary' : ''}`;
      btn.textContent = b.label;
      btn.onclick = b.fn;
      actionsEl.appendChild(btn);
    });

    document.getElementById('screen-state').classList.remove('hidden');
  }

  /* ============================================================================
     8. EVENT LISTENERS (INPUTS, BUTTONS, POINTER DRAGGING)
  ============================================================================ */
  let selectedAvatar = '🐉';
  document.querySelectorAll('.avatar-option').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.avatar-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedAvatar = opt.dataset.avatar;
    });
  });

  document.getElementById('btn-create-profile').addEventListener('click', () => {
    const name = document.getElementById('reg-name').value.trim();
    const pin = document.getElementById('reg-pin').value.trim();
    if (!name) {
      showToast('Please enter an Archivist Name.');
      return;
    }
    if (pin && !/^\d{4}$/.test(pin)) {
      showToast('Cipher PIN must be exactly 4 digits or left blank.');
      return;
    }
    const newProf = createProfileObject(name, selectedAvatar, pin, false);
    profiles.unshift(newProf);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    document.getElementById('reg-name').value = '';
    document.getElementById('reg-pin').value = '';
    completeLogin(newProf);
  });

  document.getElementById('btn-guest-login').addEventListener('click', () => {
    completeLogin(createProfileObject('Wandering Guest', '🏮', '', true));
  });

  document.getElementById('btn-pin-cancel').addEventListener('click', () => {
    pendingPinProfile = null;
    document.getElementById('screen-pin').classList.add('hidden');
  });

  document.getElementById('btn-pin-submit').addEventListener('click', () => {
    const entered = document.getElementById('pin-verify-input').value.trim();
    if (pendingPinProfile && entered === pendingPinProfile.pin) {
      const prof = pendingPinProfile;
      pendingPinProfile = null;
      document.getElementById('screen-pin').classList.add('hidden');
      completeLogin(prof);
    } else {
      showToast('❌ Incorrect Cipher PIN.');
    }
  });

  document.getElementById('btn-switch-user').addEventListener('click', () => {
    gameState = 'LOGIN';
    hideAllScreens();
    renderProfileList();
    document.getElementById('screen-login').classList.remove('hidden');
  });

  document.getElementById('btn-play-continue').addEventListener('click', () => {
    const idx = Math.min(LEVELS.length - 1, (activeProfile?.unlockedLevel || 1) - 1);
    startPlaying(idx);
  });

  document.getElementById('btn-open-levels').addEventListener('click', () => {
    const grid = document.getElementById('level-cards-container');
    grid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const unlocked = (activeProfile?.unlockedLevel || 1) >= lvl.id;
      const cleared = activeProfile?.clearedLevels.includes(lvl.id);
      const card = document.createElement('div');
      card.className = `level-card ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div>
          <div class="jade-text" style="font-size:0.75rem;font-weight:700;">TERRACE 0${lvl.id} ${cleared ? '✓' : ''}</div>
          <h3 style="font-size:1.02rem;margin:4px 0;">${lvl.name.replace(/^Terrace [I]+:\s*/, '')}</h3>
          <p style="font-size:0.8rem;color:var(--text-muted);line-height:1.4;">${lvl.subtitle}</p>
        </div>
        <button class="btn ${unlocked ? 'btn-primary' : ''} full-width" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? 'Enter Terrace' : '🔒 Locked'}
        </button>
      `;
      if (unlocked) {
        card.querySelector('button').onclick = () => startPlaying(idx);
      }
      grid.appendChild(card);
    });
    document.getElementById('screen-levels').classList.remove('hidden');
  });

  document.getElementById('btn-open-seals').addEventListener('click', () => {
    const container = document.getElementById('seals-container');
    container.innerHTML = '';
    SEALS_CATALOG.forEach(seal => {
      const unlocked = activeProfile?.seals.includes(seal.id);
      const item = document.createElement('div');
      item.className = `seal-item ${unlocked ? 'unlocked' : ''}`;
      item.innerHTML = `
        <div style="font-size:1.65rem;opacity:${unlocked ? 1 : 0.35};">${seal.icon}</div>
        <div>
          <div style="font-weight:700;font-size:0.9rem;color:${unlocked ? 'var(--gold-glow)' : 'var(--text-muted)'};">
            ${seal.title} ${unlocked ? '✓' : ''}
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);">${seal.desc}</div>
        </div>
      `;
      container.appendChild(item);
    });
    document.getElementById('screen-seals').classList.remove('hidden');
  });

  document.getElementById('btn-open-settings').addEventListener('click', () => {
    applySettingsToDOM();
    document.getElementById('screen-settings').classList.remove('hidden');
  });

  document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      ['screen-levels', 'screen-seals', 'screen-settings'].forEach(id =>
        document.getElementById(id).classList.add('hidden')
      );
      if (gameState === 'MENU') showMainMenu();
    });
  });

  ['set-music', 'set-sfx', 'set-diff', 'set-colorblind', 'set-largeui', 'set-reducedmotion'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
      if (!activeProfile) return;
      activeProfile.settings.musicVol = Number(document.getElementById('set-music').value);
      activeProfile.settings.sfxVol = Number(document.getElementById('set-sfx').value);
      activeProfile.settings.difficulty = document.getElementById('set-diff').value;
      activeProfile.settings.colorblind = document.getElementById('set-colorblind').checked;
      activeProfile.settings.largeUI = document.getElementById('set-largeui').checked;
      activeProfile.settings.reducedMotion = document.getElementById('set-reducedmotion').checked;
      saveProfiles();
      applySettingsToDOM();
    });
  });

  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  document.getElementById('hud-btn-pulse').addEventListener('click', triggerSpiritPulse);
  document.getElementById('hud-btn-mute').addEventListener('click', (e) => {
    audio.muted = !audio.muted;
    audio.updateVolumes();
    e.target.textContent = audio.muted ? '🔇' : '🔊';
  });
  document.getElementById('hud-btn-help').addEventListener('click', () => {
    showToast('Align Yang (+Gold) & Yin (-Cyan) beads across adjacent rods to build bridges!');
  });
  document.getElementById('hud-btn-restart').addEventListener('click', () => startPlaying(currentLevelIdx));
  document.getElementById('hud-btn-pause').addEventListener('click', togglePause);

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      openStateModal(
        'LEDGER PAUSED',
        'Sanctuary Suspended',
        'Adjust your strategy before the stone counterweights resume falling.',
        null,
        [
          { label: '▶ Resume Terrace', primary: true, fn: () => { document.getElementById('screen-state').classList.add('hidden'); gameState = 'PLAYING'; } },
          { label: '↻ Restart Terrace', primary: false, fn: () => startPlaying(currentLevelIdx) },
          { label: '⛩ Return to Main Menu', primary: false, fn: showMainMenu }
        ]
      );
    } else if (gameState === 'PAUSED') {
      document.getElementById('screen-state').classList.add('hidden');
      gameState = 'PLAYING';
    }
  }

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
      togglePause();
    }
    if (gameState !== 'PLAYING' || !state) return;

    if (e.code === 'KeyR') startPlaying(currentLevelIdx);
    if (e.code === 'KeyF') triggerSpiritPulse();

    if (e.code === 'KeyE' || e.code === 'KeyQ') {
      const px = state.player.x + state.player.w / 2;
      let nearestCol = null;
      let minDist = 75;
      state.columns.forEach(col => {
        const d = Math.abs(col.x - px);
        if (d < minDist) {
          minDist = d;
          nearestCol = col;
        }
      });
      if (nearestCol) {
        const wantAbove = e.code === 'KeyE';
        const candidate = nearestCol.beads.find(b => b.above !== wantAbove);
        if (candidate) toggleBeadPosition(candidate);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  function handlePointerDown(clientX, clientY) {
    if (gameState !== 'PLAYING' || !state) return;
    const pt = screenToVirtual(clientX, clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.down = true;

    for (const col of state.columns) {
      for (const b of col.beads) {
        if (Math.abs(pt.x - b.x) <= 28 && Math.abs(pt.y - b.y) <= 18) {
          pointer.draggedBead = b;
          return;
        }
      }
    }
  }

  function handlePointerMove(clientX, clientY) {
    const pt = screenToVirtual(clientX, clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
  }

  function handlePointerUp() {
    if (pointer.draggedBead) {
      recalculateAbacus();
      pointer.draggedBead = null;
    }
    pointer.down = false;
  }

  canvas.addEventListener('mousedown', e => handlePointerDown(e.clientX, e.clientY));
  window.addEventListener('mousemove', e => handlePointerMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', handlePointerUp);

  canvas.addEventListener('touchstart', e => {
    if (e.touches.length > 0) handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (e.touches.length > 0) handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchend', handlePointerUp);

  /* ============================================================================
     9. BOOTSTRAP APPLICATION
  ============================================================================ */
  loadProfiles();
  renderProfileList();
  requestAnimationFrame(gameLoop);
})();