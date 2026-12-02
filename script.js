/**
 * G0744: Jade Abacus
 * Core Architecture: Fixed-Timestep Loop, HiDPI Logical Scaling, State Machine,
 * Procedural Imperial Terrace Gardens Renderer, Jade-Tablet Abacus, and
 * Polarity-Based Spring-Physics Bead Entities
 */

(function () {
  'use strict';

  // Logical Resolution Constants
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;

  // Fixed-Timestep Simulation Constants (60 Hz)
  const FIXED_FPS = 60;
  const FIXED_DT = 1 / FIXED_FPS;
  const MAX_FRAME_DELTA = 0.25;

  // Game State Enum
  const GameState = Object.freeze({
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
  });

  // Bead Polarity Constants
  const Polarity = Object.freeze({
    YANG: 'YANG', // Positive (+) / Crimson-Amber
    YIN: 'YIN'    // Negative (-) / Cyan-Jade
  });

  // Traditional Chinese Numerals (0–9) & Imperial Place-Value Runes
  const IMPERIAL_DIGITS = Object.freeze(['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']);
  const PLACE_RUNES = Object.freeze(['京', '兆', '億', '萬', '仟', '佰', '拾', '壹', '分']);

  // Deterministic PRNG (Mulberry32)
  function createSeededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Individual Interactive Bead Entity
   * Models underdamped harmonic spring physics along a vertical rod,
   * numerical magnitude (1, 2, 5), and Yin/Yang polarity rendering.
   */
  class Bead {
    constructor({ rodIndex, deck, slotIndex, value, polarity, restY, activeY, rx, ry }) {
      this.rodIndex = rodIndex;
      this.deck = deck; // 'HEAVEN' or 'EARTH'
      this.slotIndex = slotIndex;
      this.value = value; // Magnitude: 1, 2, or 5
      this.polarity = polarity; // Polarity.YIN or Polarity.YANG

      this.restY = restY;
      this.activeY = activeY;
      this.y = restY;
      this.targetY = restY;
      this.vy = 0;

      // Underdamped Spring Constants for Tactile Stone/Jade Clack
      this.stiffness = 340;
      this.damping = 21;

      this.rx = rx;
      this.ry = ry;

      this.active = false;
      this.hover = false;
      this.impactPulse = 0;
      this.phase = (rodIndex * 0.7 + slotIndex * 1.1) % (Math.PI * 2);
    }

    get signedValue() {
      if (!this.active) return 0;
      return this.polarity === Polarity.YANG ? this.value : -this.value;
    }

    setState(isActive, impulse = 0) {
      if (this.active !== isActive) {
        this.active = isActive;
        this.targetY = this.active ? this.activeY : this.restY;
        this.vy += impulse;
      }
    }

    reset(restY, activeY) {
      this.restY = restY;
      this.activeY = activeY;
      this.active = false;
      this.hover = false;
      this.y = restY;
      this.targetY = restY;
      this.vy = 0;
      this.impactPulse = 0;
    }

    hitTest(px, py, rodX) {
      const dx = (px - rodX) / (this.rx + 5);
      const dy = (py - this.y) / (this.ry + 5);
      return dx * dx + dy * dy <= 1;
    }

    update(dt) {
      this.phase += dt * 3.1;
      if (this.impactPulse > 0) {
        this.impactPulse = Math.max(0, this.impactPulse - dt * 3.2);
      }

      // Harmonic Spring Integration: F = -k * x - c * v
      const displacement = this.targetY - this.y;
      const springForce = displacement * this.stiffness;
      const dampingForce = -this.vy * this.damping;
      const accel = springForce + dampingForce;

      this.vy += accel * dt;
      this.y += this.vy * dt;

      // Trigger subtle impact flash when snapping into destination
      if (Math.abs(displacement) < 1.2 && Math.abs(this.vy) > 18) {
        this.impactPulse = Math.min(1, Math.abs(this.vy) / 140);
      }

      if (Math.abs(displacement) < 0.08 && Math.abs(this.vy) < 0.25) {
        this.y = this.targetY;
        this.vy = 0;
      }
    }

    render(ctx, rodX) {
      const isYin = this.polarity === Polarity.YIN;
      const rx = this.rx;
      const ry = this.ry;
      const cy = this.y;
      const pulse = 0.72 + 0.28 * Math.sin(this.phase);

      ctx.save();

      // 1. Contact Drop Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.beginPath();
      ctx.ellipse(rodX, cy + 4.5, rx * 0.94, ry * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Polarity Aura (Amplified when Active, Hovered, or Snapping)
      const auraStrength = this.active
        ? 0.42 + this.impactPulse * 0.35
        : this.hover
          ? 0.28
          : 0.12;

      const auraRadius = rx * (this.active ? 1.75 : 1.4);
      const auraGrad = ctx.createRadialGradient(rodX, cy, rx * 0.3, rodX, cy, auraRadius);
      if (isYin) {
        auraGrad.addColorStop(0, `rgba(46, 229, 215, ${(auraStrength * pulse).toFixed(3)})`);
        auraGrad.addColorStop(0.6, `rgba(20, 165, 130, ${(auraStrength * 0.45).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        auraGrad.addColorStop(0, `rgba(255, 118, 64, ${(auraStrength * pulse).toFixed(3)})`);
        auraGrad.addColorStop(0.6, `rgba(217, 62, 62, ${(auraStrength * 0.45).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(rodX, cy, auraRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Distinct Geometric Silhouette:
      //    - YIN (Negative / Cyan-Jade): Chamfered Octagonal Jade Prism
      //    - YANG (Positive / Crimson-Amber): Fluted Biconical Amber-Ruby Ellipsoid
      this.traceBeadShape(ctx, rodX, cy, rx, ry, isYin);

      const bodyGrad = ctx.createRadialGradient(
        rodX - rx * 0.32,
        cy - ry * 0.42,
        2,
        rodX,
        cy,
        rx * 1.18
      );

      if (isYin) {
        // Cyan-Jade Mineral Palette
        if (this.active) {
          bodyGrad.addColorStop(0.0, '#c4fff9');
          bodyGrad.addColorStop(0.28, '#2ee5c8');
          bodyGrad.addColorStop(0.72, '#0f6e68');
          bodyGrad.addColorStop(1.0, '#052b29');
        } else {
          bodyGrad.addColorStop(0.0, '#5ec7bd');
          bodyGrad.addColorStop(0.35, '#165e59');
          bodyGrad.addColorStop(0.8, '#0a3330');
          bodyGrad.addColorStop(1.0, '#041716');
        }
      } else {
        // Crimson-Amber Sunstone Palette
        if (this.active) {
          bodyGrad.addColorStop(0.0, '#ffe2b0');
          bodyGrad.addColorStop(0.28, '#ff7b39');
          bodyGrad.addColorStop(0.72, '#9e2626');
          bodyGrad.addColorStop(1.0, '#3b0a0a');
        } else {
          bodyGrad.addColorStop(0.0, '#d97a54');
          bodyGrad.addColorStop(0.35, '#7a2520');
          bodyGrad.addColorStop(0.8, '#421110');
          bodyGrad.addColorStop(1.0, '#1f0606');
        }
      }

      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // 4. Crisp Rim Outline
      ctx.strokeStyle = this.active
        ? isYin
          ? '#a6fff4'
          : '#ffbe73'
        : this.hover
          ? '#e8d292'
          : isYin
            ? 'rgba(46, 229, 200, 0.5)'
            : 'rgba(245, 118, 72, 0.5)';
      ctx.lineWidth = this.active || this.hover ? 1.8 : 1.25;
      ctx.stroke();

      // 5. Internal Facet / Equatorial Groove
      ctx.strokeStyle = 'rgba(5, 10, 9, 0.55)';
      ctx.lineWidth = 1;
      if (isYin) {
        // Inner Inscribed Octagon Line
        this.traceBeadShape(ctx, rodX, cy, rx * 0.76, ry * 0.68, true);
        ctx.stroke();
      } else {
        // Curved Sun-Ridge Arc
        ctx.beginPath();
        ctx.moveTo(rodX - rx + 4, cy);
        ctx.quadraticCurveTo(rodX, cy + 4, rodX + rx - 4, cy);
        ctx.stroke();
      }

      // 6. Glowing Polarity Rune & Numerical Value Inscription
      //    Yin uses '陰' + '-N', Yang uses '陽' + '+N'
      const runeChar = isYin ? '陰' : '陽';
      const valLabel = isYin ? `-${this.value}` : `+${this.value}`;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = isYin ? 'rgba(60, 255, 230, 0.9)' : 'rgba(255, 145, 70, 0.9)';
      ctx.shadowBlur = this.active ? 8 : 4;

      // Polarity Rune on Left Half of Bead
      ctx.font = '700 11px serif';
      ctx.fillStyle = this.active
        ? '#ffffff'
        : isYin
          ? 'rgba(155, 255, 240, 0.85)'
          : 'rgba(255, 205, 155, 0.85)';
      ctx.fillText(runeChar, rodX - 8, cy + 0.5);

      // Signed Value Badge on Right Half of Bead
      ctx.font = '700 11px monospace';
      ctx.fillStyle = this.active
        ? isYin
          ? '#9efffa'
          : '#ffe49e'
        : isYin
          ? 'rgba(125, 235, 220, 0.85)'
          : 'rgba(255, 175, 120, 0.85)';
      ctx.fillText(valLabel, rodX + 9, cy + 0.5);
      ctx.restore();

      ctx.restore();
    }

    traceBeadShape(ctx, cx, cy, rx, ry, isYin) {
      ctx.beginPath();
      if (isYin) {
        // Chamfered Octagonal Jade Tablet Prism
        const cutX = rx * 0.34;
        const cutY = ry * 0.42;
        ctx.moveTo(cx - rx + cutX, cy - ry);
        ctx.lineTo(cx + rx - cutX, cy - ry);
        ctx.lineTo(cx + rx, cy - ry + cutY);
        ctx.lineTo(cx + rx, cy + ry - cutY);
        ctx.lineTo(cx + rx - cutX, cy + ry);
        ctx.lineTo(cx - rx + cutX, cy + ry);
        ctx.lineTo(cx - rx, cy + ry - cutY);
        ctx.lineTo(cx - rx, cy - ry + cutY);
        ctx.closePath();
      } else {
        // Fluted Yang Sunstone Ellipsoid with Pointed Lateral Tips
        ctx.moveTo(cx - rx, cy);
        ctx.quadraticCurveTo(cx - rx * 0.55, cy - ry * 1.12, cx, cy - ry);
        ctx.quadraticCurveTo(cx + rx * 0.55, cy - ry * 1.12, cx + rx, cy);
        ctx.quadraticCurveTo(cx + rx * 0.55, cy + ry * 1.12, cx, cy + ry);
        ctx.quadraticCurveTo(cx - rx * 0.55, cy + ry * 1.12, cx - rx, cy);
        ctx.closePath();
      }
    }
  }

  /**
   * Modular Jade-Tablet Abacus Assembly
   * Manages carved obsidian-jade frame, vertical rods, Heaven/Earth reckoning beam,
   * top Target Sum Displays, bottom Real-Time Current Column Sum Readouts, and
   * interactive Yin/Yang Bead entities.
   */
  class JadeAbacus {
    constructor(options = {}) {
      this.columns = options.columns || 9;
      this.width = options.width || 920;
      this.height = options.height || 505;
      this.x = (LOGICAL_WIDTH - this.width) / 2;
      this.y = (LOGICAL_HEIGHT - this.height) / 2 + 24;

      // Internal Structural Geometry
      this.frameThickness = 24;
      this.headerHeight = 52; // Top Target Sum Tablet Bar
      this.footerHeight = 46; // Bottom Current Column Sum Bar
      this.beamThickness = 14;

      this.innerLeft = this.x + this.frameThickness;
      this.innerRight = this.x + this.width - this.frameThickness;
      this.innerTop = this.y + this.frameThickness + this.headerHeight;
      this.innerBottom = this.y + this.height - this.frameThickness - this.footerHeight;
      this.beamY = this.innerTop + 106; // Divides Heaven (upper) & Earth (lower) decks

      this.colSpacing = (this.innerRight - this.innerLeft) / (this.columns + 1);

      // Bead Dimensions
      this.beadRx = 27;
      this.beadRy = 14;
      this.beadStep = 33;

      // Procedural Vein Texture Cache
      this.veinTexture = this.bakeJadeVeins();

      // Column State Data
      this.rods = [];
      this.pulsePhase = 0;
      this.hoveredBead = null;

      this.initRods();
    }

    initRods() {
      this.rods = [];
      for (let c = 0; c < this.columns; c++) {
        const rodX = this.innerLeft + this.colSpacing * (c + 1);
        const rod = {
          index: c,
          x: rodX,
          rune: PLACE_RUNES[c % PLACE_RUNES.length],
          targetSum: 0,
          currentSum: 0,
          isMatched: false,
          matchGlow: 0,
          sumPulse: 0,
          beads: []
        };

        // 1 Heaven Bead (Value 5) + 4 Earth Beads (Values: 2, 1, 1, 2)
        const heavenBead = new Bead({
          rodIndex: c,
          deck: 'HEAVEN',
          slotIndex: 0,
          value: 5,
          polarity: Polarity.YANG,
          restY: this.getHeavenRestY(false),
          activeY: this.getHeavenRestY(true),
          rx: this.beadRx,
          ry: this.beadRy
        });

        const earthValues = [2, 1, 1, 2];
        const earthBeads = earthValues.map(
          (val, idx) =>
            new Bead({
              rodIndex: c,
              deck: 'EARTH',
              slotIndex: idx,
              value: val,
              polarity: idx % 2 === 0 ? Polarity.YANG : Polarity.YIN,
              restY: this.getEarthRestY(idx, false),
              activeY: this.getEarthRestY(idx, true),
              rx: this.beadRx,
              ry: this.beadRy
            })
        );

        rod.heavenBead = heavenBead;
        rod.earthBeads = earthBeads;
        rod.beads = [heavenBead, ...earthBeads];

        this.rods.push(rod);
      }
    }

    getHeavenRestY(active) {
      const topLimit = this.innerTop + this.beadRy + 12;
      const beamLimit = this.beamY - this.beamThickness / 2 - this.beadRy - 5;
      return active ? beamLimit : topLimit;
    }

    getEarthRestY(beadIndex, active) {
      const beamLimit = this.beamY + this.beamThickness / 2 + this.beadRy + 6;
      const bottomLimit = this.innerBottom - this.beadRy - 12;
      if (active) {
        return beamLimit + beadIndex * this.beadStep;
      }
      return bottomLimit - (3 - beadIndex) * this.beadStep;
    }

    /**
     * Generates organic nephrite jade mineral veins on an offscreen canvas.
     */
    bakeJadeVeins() {
      const tex = document.createElement('canvas');
      tex.width = this.width;
      tex.height = this.height;
      const tctx = tex.getContext('2d');
      const rand = createSeededRandom(884219);

      tctx.clearRect(0, 0, this.width, this.height);

      for (let i = 0; i < 42; i++) {
        const vx = rand() * this.width;
        const vy = rand() * this.height;
        const vr = 24 + rand() * 75;
        const grad = tctx.createRadialGradient(vx, vy, 2, vx, vy, vr);
        grad.addColorStop(0, 'rgba(46, 229, 157, 0.08)');
        grad.addColorStop(0.6, 'rgba(20, 110, 74, 0.04)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        tctx.fillStyle = grad;
        tctx.beginPath();
        tctx.arc(vx, vy, vr, 0, Math.PI * 2);
        tctx.fill();
      }

      for (let v = 0; v < 28; v++) {
        let cx = rand() * this.width;
        let cy = rand() * this.height;
        tctx.strokeStyle =
          rand() < 0.45 ? 'rgba(130, 255, 200, 0.14)' : 'rgba(6, 14, 11, 0.35)';
        tctx.lineWidth = rand() < 0.3 ? 1.4 : 0.8;
        tctx.beginPath();
        tctx.moveTo(cx, cy);

        const segments = 4 + Math.floor(rand() * 5);
        for (let s = 0; s < segments; s++) {
          cx += (rand() - 0.5) * 48;
          cy += (rand() - 0.5) * 48;
          tctx.lineTo(cx, cy);
        }
        tctx.stroke();
      }

      return tex;
    }

    /**
     * Generates solvable Yin/Yang polarity bead configurations and target sums
     * for each column in the current chamber.
     */
    loadChamberCipher(level = 1) {
      const rand = createSeededRandom(9000 + level * 137);

      this.rods.forEach((rod) => {
        // Assign balanced Yin/Yang polarities across the column's beads
        rod.heavenBead.polarity = rand() < 0.65 ? Polarity.YANG : Polarity.YIN;
        rod.heavenBead.reset(this.getHeavenRestY(false), this.getHeavenRestY(true));

        let yinCount = rod.heavenBead.polarity === Polarity.YIN ? 1 : 0;
        let yangCount = rod.heavenBead.polarity === Polarity.YANG ? 1 : 0;

        rod.earthBeads.forEach((eb, idx) => {
          // Ensure every column contains both Yin and Yang beads
          if (idx === 3 && yinCount === 0) {
            eb.polarity = Polarity.YIN;
          } else if (idx === 3 && yangCount === 0) {
            eb.polarity = Polarity.YANG;
          } else {
            eb.polarity = rand() < 0.5 ? Polarity.YANG : Polarity.YIN;
          }

          if (eb.polarity === Polarity.YIN) yinCount++;
          else yangCount++;

          eb.reset(this.getEarthRestY(idx, false), this.getEarthRestY(idx, true));
        });

        // Pick a guaranteed-solvable non-zero target sum by sampling a valid active subset
        const heavenActive = rand() < 0.55;
        const earthActiveCount = Math.floor(rand() * 5); // 0..4 contiguous earth beads
        let target = heavenActive ? rod.heavenBead.signedValueWhenActive() : 0;
        for (let k = 0; k < earthActiveCount; k++) {
          const eb = rod.earthBeads[k];
          target += eb.polarity === Polarity.YANG ? eb.value : -eb.value;
        }

        // Avoid 0 as target so player must always engage beads
        if (target === 0) {
          target =
            rod.earthBeads[0].polarity === Polarity.YANG
              ? rod.earthBeads[0].value
              : -rod.earthBeads[0].value;
        }

        rod.targetSum = target;
        this.recalculateRod(rod, false);
      });
    }

    recalculateRod(rod, triggerPulse = true) {
      const prevSum = rod.currentSum;
      let sum = 0;
      for (let i = 0; i < rod.beads.length; i++) {
        sum += rod.beads[i].signedValue;
      }
      rod.currentSum = sum;
      rod.isMatched = rod.currentSum === rod.targetSum;

      if (triggerPulse && prevSum !== sum) {
        rod.sumPulse = 1.0;
      }
    }

    isAllMatched() {
      return this.rods.every((r) => r.isMatched);
    }

    handlePointerMove(px, py) {
      this.hoveredBead = null;
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let i = 0; i < rod.beads.length; i++) {
          const bead = rod.beads[i];
          bead.hover = false;
          if (bead.hitTest(px, py, rod.x)) {
            bead.hover = true;
            this.hoveredBead = bead;
          }
        }
      }
      return this.hoveredBead !== null;
    }

    /**
     * Toggles Heaven or Earth beads with spring impulses and soroban cascading.
     */
    handlePointerClick(px, py) {
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];

        // 1. Check Heaven Bead
        const hb = rod.heavenBead;
        if (hb.hitTest(px, py, rod.x)) {
          const nextState = !hb.active;
          hb.setState(nextState, nextState ? 210 : -210);
          this.recalculateRod(rod, true);
          return true;
        }

        // 2. Check Earth Beads (Authentic Soroban Cascading Push with Staggered Spring Impulse)
        for (let b = 0; b < rod.earthBeads.length; b++) {
          const eb = rod.earthBeads[b];
          if (eb.hitTest(px, py, rod.x)) {
            const activating = !eb.active;
            if (activating) {
              for (let k = 0; k <= b; k++) {
                rod.earthBeads[k].setState(true, -220 - (b - k) * 35);
              }
            } else {
              for (let k = b; k < rod.earthBeads.length; k++) {
                rod.earthBeads[k].setState(false, 220 + (k - b) * 35);
              }
            }
            this.recalculateRod(rod, true);
            return true;
          }
        }
      }
      return false;
    }

    update(dt) {
      this.pulsePhase += dt * 2.6;

      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];

        // Update Spring Physics on All Beads in Column
        for (let i = 0; i < rod.beads.length; i++) {
          rod.beads[i].update(dt);
        }

        // Decay Current Sum Readout Pop Animation
        if (rod.sumPulse > 0) {
          rod.sumPulse = Math.max(0, rod.sumPulse - dt * 3.5);
        }

        // Smoothly Animate Column Harmony Glow
        const targetGlow = rod.isMatched ? 1 : 0;
        rod.matchGlow += (targetGlow - rod.matchGlow) * Math.min(1, dt * 8);
      }
    }

    render(ctx) {
      ctx.save();

      // 1. Drop Shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#070c0a';
      this.roundRectPath(ctx, this.x, this.y, this.width, this.height, 12);
      ctx.fill();
      ctx.restore();

      // 2. Recessed Obsidian Tablet Chamber Background
      const recessGrad = ctx.createLinearGradient(0, this.innerTop, 0, this.innerBottom);
      recessGrad.addColorStop(0.0, '#070d0b');
      recessGrad.addColorStop(0.5, '#0c1612');
      recessGrad.addColorStop(1.0, '#060b09');
      ctx.fillStyle = recessGrad;
      ctx.fillRect(
        this.innerLeft,
        this.innerTop,
        this.innerRight - this.innerLeft,
        this.innerBottom - this.innerTop
      );

      // Subtle Engraved Sacred Geometry & Watermark Runes
      this.renderBackplateEtchings(ctx);

      // 3. Per-Column Resonance Aura & Vertical Jade-Bronze Rods
      this.renderRodsAndColumnAuras(ctx);

      // 4. Carved Nephrite Jade Outer Frame + Inner Shadows + Mineral Veins
      this.renderCarvedJadeFrame(ctx);

      // 5. Top Target Sum Display Tablet (Above Each Column)
      this.renderTargetSumHeader(ctx);

      // 6. Bottom Real-Time Current Column Sum Display (Beneath Each Rod)
      this.renderCurrentSumFooter(ctx);

      // 7. Central Horizontal Reckoning Bar (Heaven / Earth Divider)
      this.renderReckoningBar(ctx);

      // 8. Interactive Yin/Yang Bead Entities
      this.renderAllBeads(ctx);

      ctx.restore();
    }

    renderBackplateEtchings(ctx) {
      ctx.save();
      const centerX = this.x + this.width / 2;
      const centerY = (this.innerTop + this.innerBottom) / 2;

      ctx.strokeStyle = 'rgba(46, 229, 157, 0.05)';
      ctx.lineWidth = 1.5;
      [75, 130, 185].forEach((r) => {
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.font = '600 22px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      this.rods.forEach((rod) => {
        ctx.fillStyle =
          rod.matchGlow > 0.05
            ? `rgba(46, 229, 157, ${(0.08 + rod.matchGlow * 0.14).toFixed(3)})`
            : 'rgba(118, 145, 134, 0.07)';
        ctx.fillText(rod.rune, rod.x, (this.innerTop + this.beamY) * 0.5);
      });

      ctx.restore();
    }

    renderRodsAndColumnAuras(ctx) {
      const deckHeight = this.innerBottom - this.innerTop;

      this.rods.forEach((rod) => {
        if (rod.matchGlow > 0.01) {
          const auraGrad = ctx.createLinearGradient(
            rod.x - 32,
            this.innerTop,
            rod.x + 32,
            this.innerTop
          );
          const alpha = (0.22 * rod.matchGlow).toFixed(3);
          auraGrad.addColorStop(0, 'rgba(46, 229, 157, 0)');
          auraGrad.addColorStop(0.5, `rgba(46, 229, 157, ${alpha})`);
          auraGrad.addColorStop(1, 'rgba(46, 229, 157, 0)');
          ctx.fillStyle = auraGrad;
          ctx.fillRect(rod.x - 32, this.innerTop, 64, deckHeight);
        }

        const rodWidth = 7;
        const rodGrad = ctx.createLinearGradient(
          rod.x - rodWidth / 2,
          0,
          rod.x + rodWidth / 2,
          0
        );
        rodGrad.addColorStop(0.0, '#0a1410');
        rodGrad.addColorStop(0.35, rod.isMatched ? '#36d695' : '#254a3c');
        rodGrad.addColorStop(0.65, rod.isMatched ? '#8effcf' : '#4a7c68');
        rodGrad.addColorStop(1.0, '#08100d');

        ctx.fillStyle = rodGrad;
        ctx.fillRect(rod.x - rodWidth / 2, this.innerTop, rodWidth, deckHeight);

        ctx.fillStyle = '#8c7238';
        ctx.fillRect(rod.x - 6, this.innerTop, 12, 4);
        ctx.fillRect(rod.x - 6, this.innerBottom - 4, 12, 4);
      });
    }

    renderCarvedJadeFrame(ctx) {
      ctx.save();

      ctx.beginPath();
      this.roundRectPath(ctx, this.x, this.y, this.width, this.height, 12);
      ctx.rect(
        this.innerRight,
        this.innerTop,
        -(this.innerRight - this.innerLeft),
        this.innerBottom - this.innerTop
      );
      ctx.clip('evenodd');

      const jadeGrad = ctx.createLinearGradient(
        this.x,
        this.y,
        this.x + this.width,
        this.y + this.height
      );
      jadeGrad.addColorStop(0.0, '#16382b');
      jadeGrad.addColorStop(0.25, '#0f291f');
      jadeGrad.addColorStop(0.55, '#1a4233');
      jadeGrad.addColorStop(0.85, '#0d231b');
      jadeGrad.addColorStop(1.0, '#183b2e');
      ctx.fillStyle = jadeGrad;
      ctx.fillRect(this.x, this.y, this.width, this.height);

      ctx.drawImage(this.veinTexture, this.x, this.y);

      ctx.strokeStyle = 'rgba(125, 245, 192, 0.35)';
      ctx.lineWidth = 2;
      this.roundRectPath(ctx, this.x + 1, this.y + 1, this.width - 2, this.height - 2, 11);
      ctx.stroke();

      this.renderFrameEtchedRunes(ctx);

      ctx.restore();

      // Inner Shadows Cast by Frame onto Abacus Chamber
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        this.innerLeft,
        this.innerTop,
        this.innerRight - this.innerLeft,
        this.innerBottom - this.innerTop
      );
      ctx.clip();

      const topShadow = ctx.createLinearGradient(0, this.innerTop, 0, this.innerTop + 18);
      topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topShadow;
      ctx.fillRect(this.innerLeft, this.innerTop, this.innerRight - this.innerLeft, 18);

      const leftShadow = ctx.createLinearGradient(this.innerLeft, 0, this.innerLeft + 14, 0);
      leftShadow.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
      leftShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = leftShadow;
      ctx.fillRect(this.innerLeft, this.innerTop, 14, this.innerBottom - this.innerTop);

      const rightShadow = ctx.createLinearGradient(this.innerRight - 14, 0, this.innerRight, 0);
      rightShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      rightShadow.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
      ctx.fillStyle = rightShadow;
      ctx.fillRect(this.innerRight - 14, this.innerTop, 14, this.innerBottom - this.innerTop);

      ctx.restore();

      this.renderCornerMounts(ctx);
    }

    renderFrameEtchedRunes(ctx) {
      const glowPulse = 0.45 + Math.sin(this.pulsePhase) * 0.18;
      ctx.save();
      ctx.strokeStyle = `rgba(46, 229, 157, ${glowPulse.toFixed(3)})`;
      ctx.lineWidth = 1;

      const leftMid = this.x + this.frameThickness * 0.5;
      const rightMid = this.x + this.width - this.frameThickness * 0.5;
      [leftMid, rightMid].forEach((mx) => {
        ctx.beginPath();
        ctx.moveTo(mx, this.y + 36);
        ctx.lineTo(mx, this.y + this.height - 36);
        ctx.stroke();

        for (let py = this.y + 75; py <= this.y + this.height - 75; py += 64) {
          ctx.fillStyle = `rgba(46, 229, 157, ${(glowPulse * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(mx, py - 6);
          ctx.lineTo(mx + 4, py);
          ctx.lineTo(mx, py + 6);
          ctx.lineTo(mx - 4, py);
          ctx.closePath();
          ctx.fill();
        }
      });

      const bottomMidY = this.y + this.height - this.frameThickness * 0.5;
      ctx.font = '600 11px monospace';
      ctx.fillStyle = `rgba(46, 229, 157, ${(glowPulse + 0.15).toFixed(3)})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '❖  陰 YIN (- / CYAN-JADE)   •   G0744 POLARITY TABLET   •   陽 YANG (+ / CRIMSON-AMBER)  ❖',
        this.x + this.width / 2,
        bottomMidY
      );

      ctx.restore();
    }

    renderCornerMounts(ctx) {
      const size = 28;
      const corners = [
        { cx: this.x, cy: this.y, sx: 1, sy: 1 },
        { cx: this.x + this.width, cy: this.y, sx: -1, sy: 1 },
        { cx: this.x, cy: this.y + this.height, sx: 1, sy: -1 },
        { cx: this.x + this.width, cy: this.y + this.height, sx: -1, sy: -1 }
      ];

      ctx.save();
      corners.forEach(({ cx, cy, sx, sy }) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);

        const brassGrad = ctx.createLinearGradient(0, 0, size, size);
        brassGrad.addColorStop(0, '#e3c778');
        brassGrad.addColorStop(0.5, '#a88741');
        brassGrad.addColorStop(1, '#5e491c');

        ctx.fillStyle = brassGrad;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.quadraticCurveTo(0, 0, 10, 0);
        ctx.lineTo(size, 0);
        ctx.lineTo(size, 7);
        ctx.lineTo(7, 7);
        ctx.lineTo(7, size);
        ctx.lineTo(0, size);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#2ee59d';
        ctx.beginPath();
        ctx.arc(11, 11, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });
      ctx.restore();
    }

    /**
     * Renders the Target Sum Display at the top of each column.
     */
    renderTargetSumHeader(ctx) {
      const headerTop = this.y + this.frameThickness - 4;
      const headerHeight = this.headerHeight;

      ctx.save();

      ctx.fillStyle = '#080e0c';
      ctx.fillRect(this.innerLeft, headerTop, this.innerRight - this.innerLeft, headerHeight);

      const trimGrad = ctx.createLinearGradient(this.innerLeft, 0, this.innerRight, 0);
      trimGrad.addColorStop(0.0, '#6e5623');
      trimGrad.addColorStop(0.5, '#d6b66b');
      trimGrad.addColorStop(1.0, '#6e5623');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(this.innerLeft, this.innerTop - 4, this.innerRight - this.innerLeft, 4);

      const slotW = 62;
      const slotH = 42;

      this.rods.forEach((rod) => {
        const sx = rod.x - slotW / 2;
        const sy = headerTop + 4;
        const matched = rod.isMatched;
        const isNegTarget = rod.targetSum < 0;
        const absTarget = Math.min(9, Math.abs(rod.targetSum));

        ctx.fillStyle = matched ? 'rgba(22, 68, 49, 0.94)' : 'rgba(13, 23, 19, 0.96)';
        this.roundRectPath(ctx, sx, sy, slotW, slotH, 5);
        ctx.fill();

        ctx.strokeStyle = matched
          ? '#2ee59d'
          : isNegTarget
            ? 'rgba(46, 229, 200, 0.5)'
            : 'rgba(245, 128, 72, 0.5)';
        ctx.lineWidth = matched ? 1.8 : 1;
        ctx.stroke();

        if (matched) {
          ctx.save();
          ctx.shadowColor = 'rgba(46, 229, 157, 0.75)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#7affc9';
          ctx.stroke();
          ctx.restore();
        }

        // Etched Chinese Numeral (with 負 prefix if negative)
        const numeral = IMPERIAL_DIGITS[absTarget] || '零';
        ctx.save();
        ctx.font = '700 18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? '#a6ffd9' : isNegTarget ? '#4df0dc' : '#ff995e';
        ctx.shadowColor = matched
          ? 'rgba(46, 229, 157, 0.9)'
          : isNegTarget
            ? 'rgba(46, 229, 200, 0.5)'
            : 'rgba(255, 118, 64, 0.5)';
        ctx.shadowBlur = matched ? 10 : 5;
        ctx.fillText(numeral, rod.x - 13, sy + slotH * 0.5 + 1);
        ctx.restore();

        // Signed Arabic Target Number
        const signedStr = rod.targetSum > 0 ? `+${rod.targetSum}` : `${rod.targetSum}`;
        ctx.font = '700 13px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? '#ffffff' : isNegTarget ? '#8af7ea' : '#ffc299';
        ctx.fillText(signedStr, rod.x + 14, sy + slotH * 0.5 + 1);
      });

      ctx.restore();
    }

    /**
     * Renders the real-time Current Column Sum display beneath each vertical rod.
     */
    renderCurrentSumFooter(ctx) {
      const footerTop = this.innerBottom;
      const footerHeight = this.footerHeight;

      ctx.save();

      // Recessed Obsidian Footer Channel
      ctx.fillStyle = '#070c0a';
      ctx.fillRect(this.innerLeft, footerTop, this.innerRight - this.innerLeft, footerHeight);

      // Gold Divider Trim Separating Abacus Chamber from Footer Readout
      const trimGrad = ctx.createLinearGradient(this.innerLeft, 0, this.innerRight, 0);
      trimGrad.addColorStop(0.0, '#59451b');
      trimGrad.addColorStop(0.5, '#b89852');
      trimGrad.addColorStop(1.0, '#59451b');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(this.innerLeft, footerTop, this.innerRight - this.innerLeft, 3);

      const slotW = 62;
      const slotH = 34;

      this.rods.forEach((rod) => {
        const sx = rod.x - slotW / 2;
        const sy = footerTop + 7;
        const matched = rod.isMatched;
        const sum = rod.currentSum;

        // Subtle Pop Scale on Value Change
        const scale = 1 + rod.sumPulse * 0.14;

        ctx.save();
        ctx.translate(rod.x, sy + slotH / 2);
        ctx.scale(scale, scale);
        ctx.translate(-rod.x, -(sy + slotH / 2));

        // Recessed Stone Readout Cell
        ctx.fillStyle = matched
          ? 'rgba(20, 66, 48, 0.95)'
          : sum < 0
            ? 'rgba(10, 32, 32, 0.95)'
            : sum > 0
              ? 'rgba(36, 16, 14, 0.95)'
              : 'rgba(12, 20, 17, 0.95)';
        this.roundRectPath(ctx, sx, sy, slotW, slotH, 5);
        ctx.fill();

        ctx.strokeStyle = matched
          ? '#2ee59d'
          : sum < 0
            ? 'rgba(46, 229, 200, 0.45)'
            : sum > 0
              ? 'rgba(255, 118, 64, 0.45)'
              : 'rgba(118, 145, 134, 0.25)';
        ctx.lineWidth = matched ? 1.8 : 1;
        ctx.stroke();

        // Real-Time Signed Current Column Sum Readout
        const formattedSum = sum > 0 ? `+${sum}` : `${sum}`;
        ctx.font = '700 15px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (matched) {
          ctx.fillStyle = '#9effd6';
          ctx.shadowColor = 'rgba(46, 229, 157, 0.9)';
          ctx.shadowBlur = 8;
        } else if (sum < 0) {
          ctx.fillStyle = '#4df0dc';
        } else if (sum > 0) {
          ctx.fillStyle = '#ff995e';
        } else {
          ctx.fillStyle = '#769186';
        }

        ctx.fillText(formattedSum, rod.x, sy + slotH * 0.5 + 1);
        ctx.restore();
      });

      ctx.restore();
    }

    renderReckoningBar(ctx) {
      const barLeft = this.innerLeft;
      const barWidth = this.innerRight - this.innerLeft;
      const barTop = this.beamY - this.beamThickness / 2;

      ctx.save();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(barLeft, barTop + this.beamThickness, barWidth, 7);

      const beamGrad = ctx.createLinearGradient(0, barTop, 0, barTop + this.beamThickness);
      beamGrad.addColorStop(0.0, '#364f45');
      beamGrad.addColorStop(0.25, '#192b24');
      beamGrad.addColorStop(0.75, '#0e1a15');
      beamGrad.addColorStop(1.0, '#070d0b');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(barLeft, barTop, barWidth, this.beamThickness);

      ctx.fillStyle = '#c8a962';
      ctx.fillRect(barLeft, this.beamY - 1.5, barWidth, 3);

      this.rods.forEach((rod, idx) => {
        if ((this.columns - 1 - idx) % 3 === 0) {
          ctx.fillStyle = '#2ee59d';
          ctx.beginPath();
          ctx.arc(rod.x, this.beamY, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.restore();
    }

    renderAllBeads(ctx) {
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let i = 0; i < rod.beads.length; i++) {
          rod.beads[i].render(ctx, rod.x);
        }
      }
    }

    roundRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  // Helper method on Bead prototype for target generation
  Bead.prototype.signedValueWhenActive = function () {
    return this.polarity === Polarity.YANG ? this.value : -this.value;
  };

  class JadeAbacusEngine {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      this.ctx = this.canvas.getContext('2d', { alpha: false });

      // State Management
      this.currentState = GameState.MENU;
      this.previousState = null;

      // Timing Accumulators
      this.lastTimestamp = 0;
      this.accumulator = 0;
      this.elapsedTime = 0;
      this.rafId = null;

      // Core Game Session Telemetry
      this.session = {
        level: 1,
        maxLevels: 5,
        score: 0,
        integrity: 100
      };

      // Core Jade-Tablet Abacus Instance
      this.abacus = new JadeAbacus({ columns: 9, width: 920, height: 505 });

      // Atmospheric & Environment State
      this.ambientPulse = 0;
      this.offscreenBg = null;
      this.fogLayers = [];
      this.particles = [];
      this.lanterns = [
        { x: 105, y: 405, phase: 0.0 },
        { x: 1175, y: 405, phase: 2.3 }
      ];

      // Cache UI Elements
      this.ui = {
        hud: document.getElementById('hud'),
        hudLevel: document.getElementById('hud-level'),
        hudScore: document.getElementById('hud-score'),
        hudIntegrity: document.getElementById('hud-integrity'),
        overlays: {
          [GameState.MENU]: document.getElementById('overlay-menu'),
          [GameState.LEVEL_COMPLETE]: document.getElementById('overlay-level-complete'),
          [GameState.GAME_OVER]: document.getElementById('overlay-game-over'),
          [GameState.VICTORY]: document.getElementById('overlay-victory')
        }
      };

      this.init();
    }

    init() {
      this.configureCanvasScaling();
      window.addEventListener('resize', () => this.configureCanvasScaling());

      this.bakeStaticEnvironment();
      this.initAtmosphere();

      this.bindUIEvents();
      this.bindInputEvents();
      this.setState(GameState.MENU);
      this.startLoop();
    }

    configureCanvasScaling() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = LOGICAL_WIDTH * dpr;
      this.canvas.height = LOGICAL_HEIGHT * dpr;

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
    }

    screenToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
        y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
      };
    }

    bakeStaticEnvironment() {
      this.offscreenBg = document.createElement('canvas');
      this.offscreenBg.width = LOGICAL_WIDTH;
      this.offscreenBg.height = LOGICAL_HEIGHT;
      const bctx = this.offscreenBg.getContext('2d', { alpha: false });
      const rand = createSeededRandom(7442026);

      // 1. Misty Moonlit Night Sky Gradient
      const skyGrad = bctx.createLinearGradient(0, 0, 0, 500);
      skyGrad.addColorStop(0.0, '#050807');
      skyGrad.addColorStop(0.45, '#0b1613');
      skyGrad.addColorStop(0.8, '#132620');
      skyGrad.addColorStop(1.0, '#1a332b');
      bctx.fillStyle = skyGrad;
      bctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      for (let i = 0; i < 65; i++) {
        const sx = rand() * LOGICAL_WIDTH;
        const sy = rand() * 270;
        const radius = rand() < 0.8 ? 1 : 1.6;
        bctx.fillStyle = `rgba(210, 238, 226, ${(0.15 + rand() * 0.45).toFixed(2)})`;
        bctx.beginPath();
        bctx.arc(sx, sy, radius, 0, Math.PI * 2);
        bctx.fill();
      }

      // Pale Imperial Moon & Halo
      const moonX = 975;
      const moonY = 148;
      const moonHalo = bctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 195);
      moonHalo.addColorStop(0.0, 'rgba(216, 243, 232, 0.35)');
      moonHalo.addColorStop(0.35, 'rgba(110, 180, 155, 0.12)');
      moonHalo.addColorStop(1.0, 'rgba(11, 22, 19, 0)');
      bctx.fillStyle = moonHalo;
      bctx.beginPath();
      bctx.arc(moonX, moonY, 195, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = '#dceee6';
      bctx.beginPath();
      bctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = 'rgba(130, 165, 152, 0.22)';
      bctx.beginPath();
      bctx.arc(moonX - 10, moonY - 6, 11, 0, Math.PI * 2);
      bctx.arc(moonX + 12, moonY + 9, 8, 0, Math.PI * 2);
      bctx.fill();

      // 2. Layered Distant Mountain Ridges
      this.drawMountainRange(bctx, 365, 78, '#0b1411', 1.1);
      this.drawMountainRange(bctx, 415, 58, '#08100d', 2.4);

      // 3. Distant Pagoda Silhouettes & Pine Clusters
      this.drawPagodaSilhouette(bctx, 245, 435, 0.85, 5, '#070d0b');
      this.drawPagodaSilhouette(bctx, 1060, 445, 0.62, 4, '#09110e');
      this.drawPineCluster(bctx, 75, 465, 1.0, '#070c0a');
      this.drawPineCluster(bctx, 365, 468, 0.75, '#080e0c');
      this.drawPineCluster(bctx, 1185, 465, 0.9, '#070c0a');

      // 4. Weathered Moss-Covered Terrace Garden Tiles
      const horizonY = 485;
      const floorGrad = bctx.createLinearGradient(0, horizonY, 0, LOGICAL_HEIGHT);
      floorGrad.addColorStop(0, '#0c1411');
      floorGrad.addColorStop(0.45, '#111c18');
      floorGrad.addColorStop(1, '#090e0c');
      bctx.fillStyle = floorGrad;
      bctx.fillRect(0, horizonY, LOGICAL_WIDTH, LOGICAL_HEIGHT - horizonY);

      this.drawTerraceTiles(bctx, horizonY, LOGICAL_HEIGHT, rand);

      // 5. Carved Stone Balustrades
      this.drawStoneBalustrade(bctx, horizonY);

      // 6. Stone Lantern Pillars (Toro)
      this.lanterns.forEach((lantern) => {
        this.drawStoneLanternStructure(bctx, lantern.x, lantern.y);
      });
    }

    drawMountainRange(ctx, baseY, amplitude, color, phaseOffset) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_HEIGHT);
      for (let x = 0; x <= LOGICAL_WIDTH; x += 16) {
        const n1 = Math.sin(x * 0.0045 + phaseOffset) * amplitude;
        const n2 = Math.cos(x * 0.011 - phaseOffset * 1.7) * (amplitude * 0.42);
        const n3 = Math.sin(x * 0.025 + phaseOffset) * (amplitude * 0.15);
        ctx.lineTo(x, baseY - Math.abs(n1 + n2) + n3);
      }
      ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    drawPagodaSilhouette(ctx, centerX, baseY, scale, tiers, color) {
      ctx.save();
      ctx.translate(centerX, baseY);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;

      const totalHeight = tiers * 44;
      ctx.fillRect(-2, -totalHeight - 46, 4, 48);
      for (let r = 0; r < 5; r++) {
        ctx.fillRect(-6, -totalHeight - 36 + r * 6, 12, 2);
      }

      for (let t = 0; t < tiers; t++) {
        const tierY = -t * 42;
        const bodyW = 68 - t * 8;
        const bodyH = 26;
        const roofW = bodyW + 46;

        ctx.fillRect(-bodyW / 2, tierY - bodyH, bodyW, bodyH);

        const roofBaseY = tierY - bodyH;
        ctx.beginPath();
        ctx.moveTo(-roofW / 2 - 10, roofBaseY - 6);
        ctx.quadraticCurveTo(-roofW * 0.25, roofBaseY + 3, 0, roofBaseY - 16);
        ctx.quadraticCurveTo(roofW * 0.25, roofBaseY + 3, roofW / 2 + 10, roofBaseY - 6);
        ctx.lineTo(roofW / 2, roofBaseY + 4);
        ctx.lineTo(-roofW / 2, roofBaseY + 4);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    drawPineCluster(ctx, x, y, scale, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;

      ctx.beginPath();
      ctx.moveTo(-8, 25);
      ctx.quadraticCurveTo(-14, -20, 4, -55);
      ctx.lineTo(12, -55);
      ctx.quadraticCurveTo(-4, -20, 6, 25);
      ctx.closePath();
      ctx.fill();

      const pads = [
        { px: -28, py: -35, rx: 38, ry: 12 },
        { px: 22, py: -48, rx: 34, ry: 11 },
        { px: -6, py: -68, rx: 44, ry: 14 }
      ];
      pads.forEach((p) => {
        ctx.beginPath();
        ctx.ellipse(p.px, p.py, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }

    drawTerraceTiles(ctx, topY, bottomY, rand) {
      const vanishX = LOGICAL_WIDTH / 2;
      const vanishY = 230;
      const rows = 9;
      const rowYs = [];

      for (let r = 0; r <= rows; r++) {
        const t = r / rows;
        const eased = Math.pow(t, 1.38);
        rowYs.push(topY + eased * (bottomY - topY));
      }

      const cols = 16;
      for (let r = 0; r < rows; r++) {
        const y0 = rowYs[r];
        const y1 = rowYs[r + 1];
        const rowShift = (r % 2) * 0.5;

        for (let c = -cols / 2 - 2; c <= cols / 2 + 2; c++) {
          const normL = (c + rowShift) / (cols / 2);
          const normR = (c + 1 + rowShift) / (cols / 2);

          const spread0 = (y0 - vanishY) * 1.45;
          const spread1 = (y1 - vanishY) * 1.45;

          const x0L = vanishX + normL * spread0;
          const x0R = vanishX + normR * spread0;
          const x1L = vanishX + normL * spread1;
          const x1R = vanishX + normR * spread1;

          const shade = 14 + Math.floor(rand() * 8);
          ctx.fillStyle = `rgb(${shade}, ${shade + 9}, ${shade + 6})`;
          ctx.beginPath();
          ctx.moveTo(x0L, y0);
          ctx.lineTo(x0R, y0);
          ctx.lineTo(x1R, y1);
          ctx.lineTo(x1L, y1);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#060a08';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(65, 110, 92, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0L + 2, y0 + 1.5);
          ctx.lineTo(x0R - 2, y0 + 1.5);
          ctx.stroke();

          if (rand() < 0.28) {
            const cx = (x0L + x1R) * 0.5 + (rand() - 0.5) * 20;
            const cy = (y0 + y1) * 0.5;
            ctx.strokeStyle = '#050807';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + (rand() - 0.5) * 24, cy + (rand() - 0.5) * 12);
            ctx.lineTo(cx + (rand() - 0.5) * 32, cy + (rand() - 0.5) * 18);
            ctx.stroke();
          }

          if (rand() < 0.55) {
            const mossX = x0L + rand() * (x0R - x0L);
            const mossY = y0 + (rand() < 0.65 ? 1 : (y1 - y0) * rand());
            const mossRx = 8 + rand() * 22;
            const mossRy = 2.5 + rand() * 5;

            ctx.fillStyle = rand() < 0.5 ? 'rgba(22, 66, 47, 0.68)' : 'rgba(32, 92, 64, 0.52)';
            ctx.beginPath();
            ctx.ellipse(mossX, mossY, mossRx, mossRy, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    drawStoneBalustrade(ctx, horizonY) {
      const railTopY = horizonY - 46;
      const railBottomY = horizonY - 6;

      ctx.fillStyle = '#131f1b';
      ctx.fillRect(0, railBottomY, LOGICAL_WIDTH, 10);
      ctx.strokeStyle = '#070c0a';
      ctx.strokeRect(0, railBottomY, LOGICAL_WIDTH, 10);

      ctx.fillStyle = '#182722';
      ctx.fillRect(0, railTopY, LOGICAL_WIDTH, 8);
      ctx.fillRect(0, railBottomY - 8, LOGICAL_WIDTH, 8);

      const spacing = 44;
      for (let x = 20; x < LOGICAL_WIDTH; x += spacing) {
        const isPost = (x - 20) % (spacing * 5) === 0;

        if (isPost) {
          ctx.fillStyle = '#1b2c26';
          ctx.fillRect(x - 11, railTopY - 14, 22, railBottomY - railTopY + 14);
          ctx.strokeStyle = '#080e0c';
          ctx.strokeRect(x - 11, railTopY - 14, 22, railBottomY - railTopY + 14);

          ctx.fillStyle = '#243a32';
          ctx.beginPath();
          ctx.moveTo(x - 13, railTopY - 14);
          ctx.lineTo(x, railTopY - 26);
          ctx.lineTo(x + 13, railTopY - 14);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(26, 78, 55, 0.7)';
          ctx.beginPath();
          ctx.ellipse(x, railBottomY, 13, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#15221e';
          ctx.fillRect(x - 5, railTopY + 8, 10, railBottomY - railTopY - 16);
          ctx.fillStyle = '#1e302a';
          ctx.beginPath();
          ctx.ellipse(x, (railTopY + railBottomY) * 0.5, 7, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawStoneLanternStructure(ctx, x, fireboxY) {
      ctx.fillStyle = '#15221d';
      ctx.strokeStyle = '#070b09';
      ctx.lineWidth = 1.5;

      ctx.fillRect(x - 26, fireboxY + 72, 52, 14);
      ctx.strokeRect(x - 26, fireboxY + 72, 52, 14);

      ctx.fillRect(x - 10, fireboxY + 20, 20, 52);
      ctx.strokeRect(x - 10, fireboxY + 20, 20, 52);

      ctx.fillRect(x - 22, fireboxY + 14, 44, 7);

      ctx.fillRect(x - 16, fireboxY - 14, 5, 28);
      ctx.fillRect(x + 11, fireboxY - 14, 5, 28);

      ctx.beginPath();
      ctx.moveTo(x - 32, fireboxY - 14);
      ctx.quadraticCurveTo(x - 14, fireboxY - 22, x, fireboxY - 34);
      ctx.quadraticCurveTo(x + 14, fireboxY - 22, x + 32, fireboxY - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, fireboxY - 38, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    initAtmosphere() {
      this.fogLayers = [
        { x: 0, y: 390, width: 1280, height: 115, speed: 14, alpha: 0.16 },
        { x: -420, y: 445, width: 1480, height: 130, speed: 24, alpha: 0.13 },
        { x: 200, y: 530, width: 1360, height: 165, speed: -18, alpha: 0.11 }
      ];

      this.particles = [];
      const totalParticles = 54;
      for (let i = 0; i < totalParticles; i++) {
        const isFirefly = i < 34;
        this.particles.push({
          type: isFirefly ? 'firefly' : 'ash',
          x: Math.random() * LOGICAL_WIDTH,
          y: Math.random() * LOGICAL_HEIGHT,
          vx: isFirefly ? (Math.random() - 0.5) * 18 : 12 + Math.random() * 20,
          vy: isFirefly ? -6 - Math.random() * 14 : -18 - Math.random() * 24,
          radius: isFirefly ? 1.6 + Math.random() * 1.8 : 1.0 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          freq: 1.5 + Math.random() * 2.5
        });
      }
    }

    bindUIEvents() {
      document.getElementById('btn-start').addEventListener('click', () => {
        this.resetSession();
        this.setState(GameState.PLAYING);
      });

      document.getElementById('btn-next-level').addEventListener('click', () => {
        if (this.session.level < this.session.maxLevels) {
          this.session.level += 1;
          this.abacus.loadChamberCipher(this.session.level);
          this.setState(GameState.PLAYING);
        } else {
          this.setState(GameState.VICTORY);
        }
      });

      document.getElementById('btn-retry').addEventListener('click', () => {
        this.resetSession();
        this.setState(GameState.PLAYING);
      });

      document.getElementById('btn-restart').addEventListener('click', () => {
        this.resetSession();
        this.setState(GameState.MENU);
      });
    }

    bindInputEvents() {
      this.canvas.addEventListener('mousemove', (e) => {
        if (this.currentState !== GameState.PLAYING) {
          this.canvas.style.cursor = 'default';
          return;
        }
        const pt = this.screenToLogical(e.clientX, e.clientY);
        const hovering = this.abacus.handlePointerMove(pt.x, pt.y);
        this.canvas.style.cursor = hovering ? 'pointer' : 'default';
      });

      this.canvas.addEventListener('click', (e) => {
        if (this.currentState !== GameState.PLAYING) return;
        const pt = this.screenToLogical(e.clientX, e.clientY);
        const moved = this.abacus.handlePointerClick(pt.x, pt.y);

        if (moved && this.abacus.isAllMatched()) {
          this.session.score += 250 * this.session.level;
          this.updateHUD();
          this.setState(GameState.LEVEL_COMPLETE);
        }
      });

      window.addEventListener('keydown', (e) => {
        if (this.currentState !== GameState.PLAYING) return;

        if (e.key === '1') {
          this.session.score += 250;
          this.updateHUD();
          this.setState(GameState.LEVEL_COMPLETE);
        } else if (e.key === '2') {
          this.session.integrity = 0;
          this.updateHUD();
          this.setState(GameState.GAME_OVER);
        }
      });
    }

    resetSession() {
      this.session.level = 1;
      this.session.score = 0;
      this.session.integrity = 100;
      this.abacus.loadChamberCipher(1);
      this.updateHUD();
    }

    setState(newState) {
      if (!Object.values(GameState).includes(newState)) {
        throw new Error(`Invalid GameState transition: ${newState}`);
      }

      this.previousState = this.currentState;
      this.currentState = newState;

      if (this.currentState === GameState.PLAYING) {
        this.ui.hud.classList.remove('hidden');
        this.updateHUD();
      } else {
        this.ui.hud.classList.add('hidden');
        this.canvas.style.cursor = 'default';
      }

      Object.entries(this.ui.overlays).forEach(([stateKey, panel]) => {
        if (stateKey === this.currentState) {
          panel.classList.remove('hidden');
        } else {
          panel.classList.add('hidden');
        }
      });
    }

    updateHUD() {
      this.ui.hudLevel.textContent = String(this.session.level).padStart(2, '0');
      this.ui.hudScore.textContent = String(this.session.score).padStart(4, '0');
      this.ui.hudIntegrity.textContent = `${Math.max(0, this.session.integrity)}%`;
    }

    startLoop() {
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        this.rafId = requestAnimationFrame(tick);

        let frameDelta = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;

        if (frameDelta > MAX_FRAME_DELTA) {
          frameDelta = MAX_FRAME_DELTA;
        }

        this.accumulator += frameDelta;

        while (this.accumulator >= FIXED_DT) {
          this.update(FIXED_DT);
          this.accumulator -= FIXED_DT;
          this.elapsedTime += FIXED_DT;
        }

        const alpha = this.accumulator / FIXED_DT;
        this.render(alpha);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    update(dt) {
      this.ambientPulse += dt * 2.2;

      for (let i = 0; i < this.fogLayers.length; i++) {
        const fog = this.fogLayers[i];
        fog.x += fog.speed * dt;
        if (fog.speed > 0 && fog.x > LOGICAL_WIDTH) {
          fog.x = -fog.width;
        } else if (fog.speed < 0 && fog.x + fog.width < 0) {
          fog.x = LOGICAL_WIDTH;
        }
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.phase += p.freq * dt;

        if (p.type === 'firefly') {
          p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.8) * 10) * dt;
        } else {
          p.x += (p.vx + Math.sin(p.phase * 0.6) * 8) * dt;
          p.y += p.vy * dt;
        }

        if (p.x < -16) p.x = LOGICAL_WIDTH + 16;
        if (p.x > LOGICAL_WIDTH + 16) p.x = -16;
        if (p.y < -16) {
          p.y = LOGICAL_HEIGHT + 12;
          p.x = Math.random() * LOGICAL_WIDTH;
        }
      }

      if (this.currentState === GameState.PLAYING) {
        this.abacus.update(dt);
      }
    }

    render(alpha) {
      const ctx = this.ctx;

      // 1. Pre-baked Imperial Terrace Gardens Backdrop
      ctx.drawImage(this.offscreenBg, 0, 0);

      // 2. Drifting Mist & Fog Layers
      this.renderFogLayers(ctx);

      // 3. Stone Lantern Glows & Eerie Jade Luminescence
      this.renderAtmosphericLighting(ctx);

      // 4. Active Gameplay Jade-Tablet Abacus
      if (this.currentState === GameState.PLAYING) {
        this.abacus.render(ctx);
      }

      // 5. Foreground Firefly & Ash Particles + Vignette
      this.renderParticles(ctx);
      this.renderVignette(ctx);
    }

    renderFogLayers(ctx) {
      ctx.save();
      for (let i = 0; i < this.fogLayers.length; i++) {
        const fog = this.fogLayers[i];
        const centerX = fog.x + fog.width * 0.5;
        const centerY = fog.y + fog.height * 0.5;

        const grad = ctx.createRadialGradient(
          centerX,
          centerY,
          fog.height * 0.1,
          centerX,
          centerY,
          fog.width * 0.52
        );
        grad.addColorStop(0.0, `rgba(128, 188, 166, ${fog.alpha})`);
        grad.addColorStop(0.55, `rgba(62, 118, 98, ${(fog.alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1.0, 'rgba(10, 15, 13, 0)');

        ctx.fillStyle = grad;
        ctx.fillRect(fog.x, fog.y, fog.width, fog.height);
      }
      ctx.restore();
    }

    renderAtmosphericLighting(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      this.lanterns.forEach((lantern) => {
        const flicker =
          0.88 +
          Math.sin(this.ambientPulse * 2.4 + lantern.phase) * 0.08 +
          Math.cos(this.ambientPulse * 5.7 + lantern.phase) * 0.04;
        const radius = 175 * flicker;

        ctx.fillStyle = `rgba(255, 212, 128, ${(0.85 * flicker).toFixed(2)})`;
        ctx.fillRect(lantern.x - 10, lantern.y - 11, 20, 22);

        const lanternGrad = ctx.createRadialGradient(
          lantern.x,
          lantern.y,
          4,
          lantern.x,
          lantern.y,
          radius
        );
        lanternGrad.addColorStop(0.0, `rgba(255, 205, 110, ${(0.52 * flicker).toFixed(3)})`);
        lanternGrad.addColorStop(0.3, `rgba(218, 155, 62, ${(0.22 * flicker).toFixed(3)})`);
        lanternGrad.addColorStop(0.7, `rgba(130, 92, 42, ${(0.06 * flicker).toFixed(3)})`);
        lanternGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = lanternGrad;
        ctx.beginPath();
        ctx.arc(lantern.x, lantern.y, radius, 0, Math.PI * 2);
        ctx.fill();

        const poolGrad = ctx.createRadialGradient(
          lantern.x,
          lantern.y + 110,
          10,
          lantern.x,
          lantern.y + 110,
          140
        );
        poolGrad.addColorStop(0.0, `rgba(215, 165, 78, ${(0.18 * flicker).toFixed(3)})`);
        poolGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.ellipse(lantern.x, lantern.y + 110, 140, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      const jadePulse = 0.85 + Math.sin(this.ambientPulse * 1.1) * 0.15;
      const centerX = LOGICAL_WIDTH / 2;
      const centerY = LOGICAL_HEIGHT / 2 + 24;
      const jadeRadius = 480 * jadePulse;

      const jadeAura = ctx.createRadialGradient(
        centerX,
        centerY,
        25,
        centerX,
        centerY,
        jadeRadius
      );
      jadeAura.addColorStop(0.0, `rgba(46, 229, 157, ${(0.24 * jadePulse).toFixed(3)})`);
      jadeAura.addColorStop(0.45, `rgba(24, 145, 98, ${(0.12 * jadePulse).toFixed(3)})`);
      jadeAura.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = jadeAura;
      ctx.beginPath();
      ctx.arc(centerX, centerY, jadeRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    renderParticles(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const pulse = 0.45 + 0.55 * Math.sin(p.phase);

        if (p.type === 'firefly') {
          const glowRadius = p.radius * 5.5;
          const grad = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, glowRadius);
          grad.addColorStop(0.0, `rgba(175, 255, 210, ${(0.95 * pulse).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(46, 229, 157, ${(0.55 * pulse).toFixed(3)})`);
          grad.addColorStop(1.0, 'rgba(46, 229, 157, 0)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(210, 195, 165, ${(0.28 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    renderVignette(ctx) {
      const vig = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_WIDTH * 0.34,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_WIDTH * 0.72
      );
      vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1.0, 'rgba(4, 7, 6, 0.65)');

      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }
  }

  // Bootstrap Engine on DOM Ready
  window.addEventListener('DOMContentLoaded', () => {
    window.game = new JadeAbacusEngine('gameCanvas');
  });
})();