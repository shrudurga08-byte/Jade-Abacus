/**
 * G0744: Jade Abacus
 * Core Architecture: Fixed-Timestep Loop, HiDPI Logical Scaling, State Machine,
 * Procedural Imperial Terrace Gardens Renderer, and Modular Jade-Tablet Abacus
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
   * Modular Jade-Tablet Abacus Assembly
   * Renders carved obsidian-jade frame, metallic-jade rods, Heaven/Earth reckoning beam,
   * glowing etched numerals/runes, per-column Target Sum Displays, and interactive beads.
   */
  class JadeAbacus {
    constructor(options = {}) {
      this.columns = options.columns || 9;
      this.width = options.width || 900;
      this.height = options.height || 470;
      this.x = (LOGICAL_WIDTH - this.width) / 2;
      this.y = (LOGICAL_HEIGHT - this.height) / 2 + 28;

      // Internal Structural Geometry
      this.frameThickness = 26;
      this.headerHeight = 54; // Top Target Sum Tablet Bar
      this.beamThickness = 14;
      this.innerLeft = this.x + this.frameThickness;
      this.innerRight = this.x + this.width - this.frameThickness;
      this.innerTop = this.y + this.frameThickness + this.headerHeight;
      this.innerBottom = this.y + this.height - this.frameThickness;
      this.beamY = this.innerTop + 108; // Divides Heaven (upper) & Earth (lower) decks

      this.colSpacing = (this.innerRight - this.innerLeft) / (this.columns + 1);

      // Bead Dimensions
      this.beadRx = 26;
      this.beadRy = 14;
      this.beadStep = 34;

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
        this.rods.push({
          index: c,
          x: rodX,
          rune: PLACE_RUNES[c % PLACE_RUNES.length],
          targetSum: 0,
          currentSum: 0,
          isMatched: false,
          matchGlow: 0,
          // 1 Heaven Bead (value 5): active = pushed down against reckoning bar
          heavenBead: {
            active: false,
            y: this.getHeavenRestY(false),
            targetY: this.getHeavenRestY(false),
            hover: false
          },
          // 4 Earth Beads (value 1 each): active = pushed up against reckoning bar
          earthBeads: Array.from({ length: 4 }, (_, idx) => ({
            index: idx,
            active: false,
            y: this.getEarthRestY(idx, false),
            targetY: this.getEarthRestY(idx, false),
            hover: false
          }))
        });
      }
    }

    getHeavenRestY(active) {
      const topLimit = this.innerTop + this.beadRy + 12;
      const beamLimit = this.beamY - this.beamThickness / 2 - this.beadRy - 4;
      return active ? beamLimit : topLimit;
    }

    getEarthRestY(beadIndex, active) {
      const beamLimit = this.beamY + this.beamThickness / 2 + this.beadRy + 5;
      const bottomLimit = this.innerBottom - this.beadRy - 12;
      if (active) {
        return beamLimit + beadIndex * this.beadStep;
      }
      return bottomLimit - (3 - beadIndex) * this.beadStep;
    }

    /**
     * Generates subtle organic nephrite jade mineral veins on an offscreen canvas.
     */
    bakeJadeVeins() {
      const tex = document.createElement('canvas');
      tex.width = this.width;
      tex.height = this.height;
      const tctx = tex.getContext('2d');
      const rand = createSeededRandom(884219);

      tctx.clearRect(0, 0, this.width, this.height);

      // Clouded Nephrite Mineral Mottling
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

      // Fine Crystalline Fracture Veins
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
     * Configures target cipher sums for each column for the active chamber/level.
     */
    loadChamberCipher(level = 1) {
      const rand = createSeededRandom(9000 + level * 137);
      this.rods.forEach((rod) => {
        // Ensure non-trivial targets (1..9) scaled slightly by level
        const maxVal = Math.min(9, 5 + level);
        rod.targetSum = 1 + Math.floor(rand() * maxVal);
        rod.heavenBead.active = false;
        rod.heavenBead.targetY = this.getHeavenRestY(false);
        rod.earthBeads.forEach((eb, idx) => {
          eb.active = false;
          eb.targetY = this.getEarthRestY(idx, false);
        });
        this.recalculateRod(rod);
      });
    }

    recalculateRod(rod) {
      let sum = rod.heavenBead.active ? 5 : 0;
      for (let i = 0; i < rod.earthBeads.length; i++) {
        if (rod.earthBeads[i].active) sum += 1;
      }
      rod.currentSum = sum;
      rod.isMatched = rod.currentSum === rod.targetSum;
    }

    isAllMatched() {
      return this.rods.every((r) => r.isMatched);
    }

    /**
     * Handles pointer hover for tactile bead glow feedback.
     */
    handlePointerMove(px, py) {
      this.hoveredBead = null;
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        rod.heavenBead.hover = false;

        if (this.hitTestBead(px, py, rod.x, rod.heavenBead.y)) {
          rod.heavenBead.hover = true;
          this.hoveredBead = { rodIndex: c, type: 'heaven' };
        }

        for (let b = 0; b < rod.earthBeads.length; b++) {
          const eb = rod.earthBeads[b];
          eb.hover = false;
          if (this.hitTestBead(px, py, rod.x, eb.y)) {
            eb.hover = true;
            this.hoveredBead = { rodIndex: c, type: 'earth', beadIndex: b };
          }
        }
      }
      return this.hoveredBead !== null;
    }

    /**
     * Handles pointer click to toggle Heaven or Earth beads with authentic soroban cascading.
     */
    handlePointerClick(px, py) {
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];

        // Check Heaven Bead
        if (this.hitTestBead(px, py, rod.x, rod.heavenBead.y)) {
          rod.heavenBead.active = !rod.heavenBead.active;
          rod.heavenBead.targetY = this.getHeavenRestY(rod.heavenBead.active);
          this.recalculateRod(rod);
          return true;
        }

        // Check Earth Beads (Authentic Soroban Push: clicking bead N pushes 0..N up or N..3 down)
        for (let b = 0; b < rod.earthBeads.length; b++) {
          const eb = rod.earthBeads[b];
          if (this.hitTestBead(px, py, rod.x, eb.y)) {
            const activating = !eb.active;
            if (activating) {
              for (let k = 0; k <= b; k++) {
                rod.earthBeads[k].active = true;
                rod.earthBeads[k].targetY = this.getEarthRestY(k, true);
              }
            } else {
              for (let k = b; k < rod.earthBeads.length; k++) {
                rod.earthBeads[k].active = false;
                rod.earthBeads[k].targetY = this.getEarthRestY(k, false);
              }
            }
            this.recalculateRod(rod);
            return true;
          }
        }
      }
      return false;
    }

    hitTestBead(px, py, bx, by) {
      const dx = (px - bx) / (this.beadRx + 4);
      const dy = (py - by) / (this.beadRy + 4);
      return dx * dx + dy * dy <= 1;
    }

    update(dt) {
      this.pulsePhase += dt * 2.6;
      const lerpSpeed = Math.min(1, dt * 18);

      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];

        // Smoothly interpolate bead slide animations
        rod.heavenBead.y += (rod.heavenBead.targetY - rod.heavenBead.y) * lerpSpeed;
        for (let b = 0; b < rod.earthBeads.length; b++) {
          const eb = rod.earthBeads[b];
          eb.y += (eb.targetY - eb.y) * lerpSpeed;
        }

        // Smoothly animate column harmony glow
        const targetGlow = rod.isMatched ? 1 : 0;
        rod.matchGlow += (targetGlow - rod.matchGlow) * Math.min(1, dt * 8);
      }
    }

    render(ctx) {
      ctx.save();

      // 1. Drop Shadow & Ambient Jade Underglow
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

      // Subtle Engraved Sacred Geometry & Watermark Runes in Chamber Backplate
      this.renderBackplateEtchings(ctx);

      // 3. Per-Column Resonance Aura & Vertical Jade-Bronze Rods
      this.renderRodsAndColumnAuras(ctx);

      // 4. Carved Nephrite Jade Outer Frame + Inner Shadows + Mineral Veins
      this.renderCarvedJadeFrame(ctx);

      // 5. Top Target Sum Display Tablet (Above Each Column)
      this.renderTargetSumHeader(ctx);

      // 6. Central Horizontal Reckoning Bar (Heaven / Earth Divider)
      this.renderReckoningBar(ctx);

      // 7. Interactive Carved Jade Beads (Heaven & Earth)
      this.renderAllBeads(ctx);

      ctx.restore();
    }

    renderBackplateEtchings(ctx) {
      ctx.save();
      const centerX = this.x + this.width / 2;
      const centerY = (this.innerTop + this.innerBottom) / 2;

      // Faint Concentric Imperial Astrolabe Rings
      ctx.strokeStyle = 'rgba(46, 229, 157, 0.05)';
      ctx.lineWidth = 1.5;
      [75, 130, 185].forEach((r) => {
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Faint Column Place-Value Watermark Runes on Heaven Deck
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
        // Active Harmony Column Glow when Current Sum === Target Sum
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

        // Cylindrical Carved Jade-Steel Vertical Rod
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

        // Top & Bottom Gold Rod Ferrules (Sockets)
        ctx.fillStyle = '#8c7238';
        ctx.fillRect(rod.x - 6, this.innerTop, 12, 4);
        ctx.fillRect(rod.x - 6, this.innerBottom - 4, 12, 4);
      });
    }

    renderCarvedJadeFrame(ctx) {
      ctx.save();

      // Build Frame Path (Outer Rounded Rect minus Inner Chamber Opening)
      ctx.beginPath();
      this.roundRectPath(ctx, this.x, this.y, this.width, this.height, 12);
      ctx.rect(
        this.innerRight,
        this.innerTop,
        -(this.innerRight - this.innerLeft),
        this.innerBottom - this.innerTop
      );
      ctx.clip('evenodd');

      // Deep Imperial Nephrite Jade Base Gradient
      const jadeGrad = ctx.createLinearGradient(this.x, this.y, this.x + this.width, this.y + this.height);
      jadeGrad.addColorStop(0.0, '#16382b');
      jadeGrad.addColorStop(0.25, '#0f291f');
      jadeGrad.addColorStop(0.55, '#1a4233');
      jadeGrad.addColorStop(0.85, '#0d231b');
      jadeGrad.addColorStop(1.0, '#183b2e');
      ctx.fillStyle = jadeGrad;
      ctx.fillRect(this.x, this.y, this.width, this.height);

      // Overlay Mineral Veins Texture
      ctx.drawImage(this.veinTexture, this.x, this.y);

      // Chiseled Outer Bevel Highlight & Shadow
      ctx.strokeStyle = 'rgba(125, 245, 192, 0.35)';
      ctx.lineWidth = 2;
      this.roundRectPath(ctx, this.x + 1, this.y + 1, this.width - 2, this.height - 2, 11);
      ctx.stroke();

      // Etched Glowing Runic Border Trim along Frame
      this.renderFrameEtchedRunes(ctx);

      ctx.restore();

      // Inner Shadow Cast by Carved Stone Frame onto the Abacus Recess
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        this.innerLeft,
        this.innerTop,
        this.innerRight - this.innerLeft,
        this.innerBottom - this.innerTop
      );
      ctx.clip();

      // Top Inner Shadow
      const topShadow = ctx.createLinearGradient(0, this.innerTop, 0, this.innerTop + 18);
      topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topShadow;
      ctx.fillRect(this.innerLeft, this.innerTop, this.innerRight - this.innerLeft, 18);

      // Left & Right Inner Shadows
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

      // Gold-Inlaid Corner Brackets (Imperial Brass Mounts)
      this.renderCornerMounts(ctx);
    }

    renderFrameEtchedRunes(ctx) {
      const glowPulse = 0.45 + Math.sin(this.pulsePhase) * 0.18;
      ctx.save();
      ctx.strokeStyle = `rgba(46, 229, 157, ${glowPulse.toFixed(3)})`;
      ctx.lineWidth = 1;

      // Double Engraved Groove Lines on Left & Right Pillars
      const leftMid = this.x + this.frameThickness * 0.5;
      const rightMid = this.x + this.width - this.frameThickness * 0.5;
      [leftMid, rightMid].forEach((mx) => {
        ctx.beginPath();
        ctx.moveTo(mx, this.y + 36);
        ctx.lineTo(mx, this.y + this.height - 36);
        ctx.stroke();

        // Etched Diamond Seals along Pillars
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

      // Bottom Rail Glowing Etched Seal
      const bottomMidY = this.y + this.height - this.frameThickness * 0.5;
      ctx.font = '600 12px monospace';
      ctx.fillStyle = `rgba(46, 229, 157, ${(glowPulse + 0.15).toFixed(3)})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '❖  G0744 // IMPERIAL RECKONING TABLET  ❖',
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

        // Corner Rivet
        ctx.fillStyle = '#2ee59d';
        ctx.beginPath();
        ctx.arc(11, 11, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });
      ctx.restore();
    }

    /**
     * Renders the recessed Target Sum Display bar at the top of each column
     * with glowing Chinese numerals, Arabic digits, and active column readout.
     */
    renderTargetSumHeader(ctx) {
      const headerTop = this.y + this.frameThickness - 4;
      const headerHeight = this.headerHeight;

      ctx.save();

      // Recessed Obsidian Header Channel
      ctx.fillStyle = '#080e0c';
      ctx.fillRect(this.innerLeft, headerTop, this.innerRight - this.innerLeft, headerHeight);

      // Gold Divider Trim Separating Header from Abacus Chamber
      const trimGrad = ctx.createLinearGradient(this.innerLeft, 0, this.innerRight, 0);
      trimGrad.addColorStop(0.0, '#6e5623');
      trimGrad.addColorStop(0.5, '#d6b66b');
      trimGrad.addColorStop(1.0, '#6e5623');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(this.innerLeft, this.innerTop - 4, this.innerRight - this.innerLeft, 4);

      // Per-Column Target Sum Cartouche
      const slotW = 58;
      const slotH = 44;

      this.rods.forEach((rod) => {
        const sx = rod.x - slotW / 2;
        const sy = headerTop + 4;
        const matched = rod.isMatched;

        // Cartouche Recessed Stone Plate
        ctx.fillStyle = matched ? 'rgba(22, 68, 49, 0.92)' : 'rgba(13, 23, 19, 0.95)';
        this.roundRectPath(ctx, sx, sy, slotW, slotH, 5);
        ctx.fill();

        // Glowing Etched Border (Turns Bright Jade when Column Sum Matches Target)
        ctx.strokeStyle = matched ? '#2ee59d' : 'rgba(200, 169, 98, 0.45)';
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

        // Glowing Etched Chinese Numeral (Target Value)
        const numeral = IMPERIAL_DIGITS[rod.targetSum] || '零';
        ctx.save();
        ctx.font = '700 20px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? '#a6ffd9' : '#2ee59d';
        ctx.shadowColor = matched ? 'rgba(46, 229, 157, 0.9)' : 'rgba(46, 229, 157, 0.45)';
        ctx.shadowBlur = matched ? 10 : 6;
        ctx.fillText(numeral, rod.x - 10, sy + slotH * 0.5 + 1);
        ctx.restore();

        // Compact Arabic Target vs Current Readout on Right Side of Cartouche
        ctx.font = '700 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = matched ? '#ffffff' : '#c8a962';
        ctx.fillText(String(rod.targetSum), rod.x + 15, sy + 15);

        ctx.font = '10px monospace';
        ctx.fillStyle = matched ? '#7affc9' : '#6e8a7f';
        ctx.fillText(`[${rod.currentSum}]`, rod.x + 15, sy + 31);
      });

      ctx.restore();
    }

    /**
     * Renders the central horizontal Reckoning Bar dividing Heaven (5) and Earth (1) beads.
     */
    renderReckoningBar(ctx) {
      const barLeft = this.innerLeft;
      const barWidth = this.innerRight - this.innerLeft;
      const barTop = this.beamY - this.beamThickness / 2;

      ctx.save();

      // Cast Drop Shadow Below Beam
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(barLeft, barTop + this.beamThickness, barWidth, 7);

      // Carved Obsidian-Jade Beam Body
      const beamGrad = ctx.createLinearGradient(0, barTop, 0, barTop + this.beamThickness);
      beamGrad.addColorStop(0.0, '#364f45');
      beamGrad.addColorStop(0.25, '#192b24');
      beamGrad.addColorStop(0.75, '#0e1a15');
      beamGrad.addColorStop(1.0, '#070d0b');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(barLeft, barTop, barWidth, this.beamThickness);

      // Imperial Gold Inlay Strip Running Down Center of Beam
      ctx.fillStyle = '#c8a962';
      ctx.fillRect(barLeft, this.beamY - 1.5, barWidth, 3);

      // Unit Reference Dots (Traditional Suanpan White/Jade Alignment Pips on Every 3rd Rod)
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
      this.rods.forEach((rod) => {
        // Render Heaven Bead (Value 5)
        this.renderCarvedBead(
          ctx,
          rod.x,
          rod.heavenBead.y,
          rod.heavenBead.active,
          rod.heavenBead.hover,
          true
        );

        // Render Earth Beads (Value 1 each)
        rod.earthBeads.forEach((eb) => {
          this.renderCarvedBead(ctx, rod.x, eb.y, eb.active, eb.hover, false);
        });
      });
    }

    /**
     * Renders an individual biconcave-style carved jade abacus bead with specular
     * translucency, inner shadow, etched ring, and active/hover luminescence.
     */
    renderCarvedBead(ctx, cx, cy, isActive, isHovered, isHeaven) {
      const rx = this.beadRx;
      const ry = this.beadRy;

      ctx.save();

      // Contact Shadow on Rod/Backplate
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, rx * 0.94, ry * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer Glow if Active (Counted toward Sum) or Hovered
      if (isActive || isHovered) {
        ctx.shadowColor = isActive
          ? 'rgba(46, 229, 157, 0.75)'
          : 'rgba(200, 169, 98, 0.65)';
        ctx.shadowBlur = isActive ? 14 : 10;
      }

      // 3D Nephrite Jade Radial Gradient
      const beadGrad = ctx.createRadialGradient(
        cx - rx * 0.32,
        cy - ry * 0.38,
        2,
        cx,
        cy,
        rx * 1.15
      );

      if (isActive) {
        beadGrad.addColorStop(0.0, '#a8ffda');
        beadGrad.addColorStop(0.3, '#2ee59d');
        beadGrad.addColorStop(0.75, '#136e4b');
        beadGrad.addColorStop(1.0, '#072e1f');
      } else if (isHeaven) {
        // Slightly richer imperial emerald-gold tint for Heaven (5-value) beads
        beadGrad.addColorStop(0.0, '#62bfa0');
        beadGrad.addColorStop(0.35, '#1c6b50');
        beadGrad.addColorStop(0.8, '#0e3b2c');
        beadGrad.addColorStop(1.0, '#061a13');
      } else {
        beadGrad.addColorStop(0.0, '#52a889');
        beadGrad.addColorStop(0.35, '#175941');
        beadGrad.addColorStop(0.8, '#0b3023');
        beadGrad.addColorStop(1.0, '#051710');
      }

      ctx.fillStyle = beadGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Reset shadow before crisp line work
      ctx.shadowBlur = 0;

      // Crisp Rim Outline
      ctx.strokeStyle = isActive
        ? '#9cffd6'
        : isHovered
          ? '#e3c778'
          : 'rgba(46, 229, 157, 0.42)';
      ctx.lineWidth = isActive || isHovered ? 1.8 : 1.2;
      ctx.stroke();

      // Carved Equatorial Ridge Groove (Signature Suanpan Bi-conical Profile)
      ctx.strokeStyle = isActive ? 'rgba(6, 36, 24, 0.55)' : 'rgba(4, 15, 11, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - rx + 3, cy);
      ctx.quadraticCurveTo(cx, cy + 3.5, cx + rx - 3, cy);
      ctx.stroke();

      // Specular Jade Rim Highlight
      ctx.strokeStyle = 'rgba(215, 255, 238, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, rx * 0.72, ry * 0.45, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Central Rod Borehole Collar (Brass/Gold Inlay for Heaven Beads)
      if (isHeaven) {
        ctx.fillStyle = isActive ? '#ffe399' : '#9c7f3e';
        ctx.fillRect(cx - 5, cy - 2, 10, 4);
      }

      ctx.restore();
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
      this.abacus = new JadeAbacus({ columns: 9, width: 900, height: 470 });

      // Atmospheric & Environment State
      this.ambientPulse = 0;
      this.offscreenBg = null;
      this.fogLayers = [];
      this.particles = [];
      this.lanterns = [
        { x: 115, y: 405, phase: 0.0 },
        { x: 1165, y: 405, phase: 2.3 }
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

    /**
     * Maintains 1280x720 logical coordinates while scaling backing buffer for HiDPI displays.
     */
    configureCanvasScaling() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = LOGICAL_WIDTH * dpr;
      this.canvas.height = LOGICAL_HEIGHT * dpr;

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
    }

    /**
     * Converts client mouse coordinates into 1280x720 logical canvas space.
     */
    screenToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
        y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
      };
    }

    /**
     * Pre-renders static architectural layers (night sky, distant mountains, pagodas,
     * terrace stonework, moss tiles, and balustrades) to an offscreen 1280x720 canvas.
     */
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

      // Subtle Stars in Upper Sky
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

      // 5. Carved Stone Balustrades Along Terrace Edge
      this.drawStoneBalustrade(bctx, horizonY);

      // 6. Stone Lantern Pillars (Toro) on Left & Right Terrace Flanks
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
      // Interactive Bead Hover & Click on Canvas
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

      // Debug/Prototype state shortcuts during development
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

    /**
     * Deterministic fixed-timestep logic update
     * @param {number} dt - Fixed delta time in seconds (1/60s)
     */
    update(dt) {
      this.ambientPulse += dt * 2.2;

      // Update Drifting Fog Layers
      for (let i = 0; i < this.fogLayers.length; i++) {
        const fog = this.fogLayers[i];
        fog.x += fog.speed * dt;
        if (fog.speed > 0 && fog.x > LOGICAL_WIDTH) {
          fog.x = -fog.width;
        } else if (fog.speed < 0 && fog.x + fog.width < 0) {
          fog.x = LOGICAL_WIDTH;
        }
      }

      // Update Ambient Firefly & Ash Particles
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

    /**
     * Render pass in 1280x720 logical space
     * @param {number} alpha - Sub-step interpolation factor [0..1]
     */
    render(alpha) {
      const ctx = this.ctx;

      // 1. Blit Pre-baked Imperial Terrace Gardens Backdrop
      ctx.drawImage(this.offscreenBg, 0, 0);

      // 2. Render Drifting Mist & Fog Layers
      this.renderFogLayers(ctx);

      // 3. Render Dynamic Stone Lantern Glows & Eerie Jade Luminescence
      this.renderAtmosphericLighting(ctx);

      // 4. Render Active Gameplay Jade-Tablet Abacus
      if (this.currentState === GameState.PLAYING) {
        this.abacus.render(ctx);

        ctx.fillStyle = '#8aa69b';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          'CLICK BEADS TO MATCH TARGET SUMS (HEAVEN = 5, EARTH = 1)  |  [DEV: 1 = WIN, 2 = FAIL]',
          LOGICAL_WIDTH / 2,
          LOGICAL_HEIGHT - 16
        );
      }

      // 5. Render Foreground Firefly & Ash Particles + Vignette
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

      // A. Warm Amber-Gold Flickering Lantern Glows (Stone Toro)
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

      // B. Eerie Jade Luminescence Radiating from Center Altar / Abacus
      const jadePulse = 0.85 + Math.sin(this.ambientPulse * 1.1) * 0.15;
      const centerX = LOGICAL_WIDTH / 2;
      const centerY = LOGICAL_HEIGHT / 2 + 28;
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