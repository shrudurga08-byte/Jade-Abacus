/**
 * G0744: Jade Abacus
 * Production-Audited Engine Architecture:
 *  - Fixed-Timestep 60 Hz Simulation Loop with Delta Clamping & Clean Teardown
 *  - HiDPI Logical Resolution Scaling (1280x720) with Pre-Baked Offscreen Environments
 *  - Deterministic Solvability Verification for Stage I (2-Node) & Stage II (4-Node)
 *  - 2D AABB Rod Chain-Sliding Physics & Circle-to-Box Counterweight Collision Solver
 *  - Unified Mouse/Touch Drag-and-Snap + Full Keyboard-Only Playability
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

  // Traditional Chinese Numerals (0–9), Place-Value Runes, and Stage Numerals
  const IMPERIAL_DIGITS = Object.freeze(['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']);
  const PLACE_RUNES = Object.freeze(['京', '兆', '億', '萬', '仟', '佰', '拾', '壹', '分']);
  const ROMAN_STAGES = Object.freeze(['I', 'II', 'III', 'IV', 'V']);

  /**
   * Deterministic Mulberry32 PRNG for consistent stonework, moss, and mineral veins.
   */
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
   * 2D Spatial Collision Primitives (AABB & Circle-to-Box)
   */
  const Collision2D = Object.freeze({
    intersectAABB(a, b) {
      const dx = (a.x + a.w * 0.5) - (b.x + b.w * 0.5);
      const dy = (a.y + a.h * 0.5) - (b.y + b.h * 0.5);
      const combinedHalfW = (a.w + b.w) * 0.5;
      const combinedHalfH = (a.h + b.h) * 0.5;

      const overlapX = combinedHalfW - Math.abs(dx);
      const overlapY = combinedHalfH - Math.abs(dy);

      if (overlapX <= 0 || overlapY <= 0) {
        return { hit: false, overlapX: 0, overlapY: 0, signX: 0, signY: 0 };
      }

      return {
        hit: true,
        overlapX,
        overlapY,
        signX: dx >= 0 ? 1 : -1,
        signY: dy >= 0 ? 1 : -1
      };
    },

    intersectCircleAABB(circle, box) {
      const closestX = Math.max(box.x, Math.min(circle.x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(circle.y, box.y + box.h));

      const distX = circle.x - closestX;
      const distY = circle.y - closestY;
      const distSq = distX * distX + distY * distY;

      if (distSq > circle.r * circle.r) {
        return { hit: false, contactX: closestX, contactY: closestY, penetration: 0, nx: 0, ny: 0 };
      }

      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = -1;
      let penetration = circle.r - dist;

      if (dist > 0.0001) {
        nx = distX / dist;
        ny = distY / dist;
      } else {
        const leftPen = Math.abs(circle.x - box.x);
        const rightPen = Math.abs(box.x + box.w - circle.x);
        const topPen = Math.abs(circle.y - box.y);
        const botPen = Math.abs(box.y + box.h - circle.y);
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);

        if (minPen === topPen) {
          nx = 0;
          ny = -1;
          penetration = circle.r + topPen;
        } else if (minPen === botPen) {
          nx = 0;
          ny = 1;
          penetration = circle.r + botPen;
        } else if (minPen === leftPen) {
          nx = -1;
          ny = 0;
          penetration = circle.r + leftPen;
        } else {
          nx = 1;
          ny = 0;
          penetration = circle.r + rightPen;
        }
      }

      return {
        hit: true,
        contactX: closestX,
        contactY: closestY,
        penetration,
        nx,
        ny
      };
    }
  });

  /**
   * Smooth Damped Harmonic Camera Shake Controller
   */
  class CameraShake {
    constructor() {
      this.trauma = 0;
      this.time = 0;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    addTrauma(amount) {
      this.trauma = Math.min(1.6, this.trauma + amount);
    }

    reset() {
      this.trauma = 0;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    update(dt) {
      this.time += dt * 42.0;
      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma * Math.exp(-dt * 4.6) - dt * 0.35);
        const shakeMag = Math.pow(this.trauma, 1.8) * 14.0;
        this.offsetX = (Math.sin(this.time * 1.13) + Math.cos(this.time * 2.37) * 0.5) * shakeMag;
        this.offsetY = (Math.cos(this.time * 1.41) + Math.sin(this.time * 2.11) * 0.5) * shakeMag;
      } else {
        this.offsetX = 0;
        this.offsetY = 0;
      }
    }
  }

  /**
   * Individual Interactive Bead Entity
   */
  class Bead {
    constructor({ rodIndex, rodX, deck, slotIndex, beadSlotId, value, polarity, restY, activeY, rx, ry }) {
      this.rodIndex = rodIndex;
      this.rodX = rodX;
      this.deck = deck;
      this.slotIndex = slotIndex;
      this.beadSlotId = beadSlotId;
      this.value = value;
      this.polarity = polarity;

      this.restY = restY;
      this.activeY = activeY;
      this.y = restY;
      this.targetY = restY;
      this.vy = 0;

      this.stiffness = 340;
      this.damping = 21;

      this.rx = rx;
      this.ry = ry;

      this.active = false;
      this.hover = false;
      this.selected = false;
      this.dragging = false;

      this.pairedWith = null;
      this.bridgeId = null;
      this.bridgeLockAnim = 0;
      this.disruptionShake = 0;
      this.resistFlash = 0;

      this.impactPulse = 0;
      this.phase = (rodIndex * 0.7 + slotIndex * 1.1) % (Math.PI * 2);
    }

    getAABB() {
      return {
        x: this.rodX - this.rx,
        y: this.y - this.ry,
        w: this.rx * 2,
        h: this.ry * 2
      };
    }

    getCircleHull() {
      return {
        x: this.rodX,
        y: this.y,
        r: (this.rx + this.ry) * 0.5
      };
    }

    get isLockedInBridge() {
      return this.pairedWith !== null;
    }

    get signedValue() {
      if (!this.active) return 0;
      return this.polarity === Polarity.YANG ? this.value : -this.value;
    }

    signedValueWhenActive() {
      return this.polarity === Polarity.YANG ? this.value : -this.value;
    }

    setState(isActive, impulse = 0, forceSnap = false) {
      if (this.isLockedInBridge) {
        this.resistFlash = 1.0;
        return;
      }
      const changed = this.active !== isActive;
      this.active = isActive;
      this.targetY = this.active ? this.activeY : this.restY;
      if (changed || forceSnap) {
        this.vy += impulse;
        if (forceSnap) {
          this.impactPulse = 1.0;
          if (window.JadeAudio) {
            window.JadeAudio.playBeadClack(this.polarity === Polarity.YIN, 1.0);
          }
        }
      }
    }

    reset(restY, activeY) {
      this.restY = restY;
      this.activeY = activeY;
      this.active = false;
      this.hover = false;
      this.selected = false;
      this.dragging = false;
      this.pairedWith = null;
      this.bridgeId = null;
      this.bridgeLockAnim = 0;
      this.disruptionShake = 0;
      this.resistFlash = 0;
      this.y = restY;
      this.targetY = restY;
      this.vy = 0;
      this.impactPulse = 0;
    }

    hitTest(px, py, rodX) {
      const dx = (px - rodX) / (this.rx + 8);
      const dy = (py - this.y) / (this.ry + 6);
      return dx * dx + dy * dy <= 1;
    }

    update(dt) {
      this.phase += dt * 3.1;
      if (this.impactPulse > 0) {
        this.impactPulse = Math.max(0, this.impactPulse - dt * 3.0);
      }
      if (this.resistFlash > 0) {
        this.resistFlash = Math.max(0, this.resistFlash - dt * 2.8);
      }
      if (this.disruptionShake > 0) {
        this.disruptionShake = Math.max(0, this.disruptionShake - dt * 3.5);
      }

      const targetLock = this.isLockedInBridge ? 1 : 0;
      this.bridgeLockAnim += (targetLock - this.bridgeLockAnim) * Math.min(1, dt * 10);

      if (this.dragging) {
        return;
      }

      const displacement = this.targetY - this.y;
      const springForce = displacement * this.stiffness;
      const dampingForce = -this.vy * this.damping;
      const accel = springForce + dampingForce;

      this.vy += accel * dt;
      this.y += this.vy * dt;

      if (Math.abs(displacement) < 1.4 && Math.abs(this.vy) > 18) {
        this.impactPulse = Math.min(1, Math.abs(this.vy) / 140);
      }

      if (Math.abs(displacement) < 0.08 && Math.abs(this.vy) < 0.25) {
        this.y = this.targetY;
        this.vy = 0;
      }
    }

    render(ctx, rodX, pulsePhase, horrorLevel = 0) {
      const isYin = this.polarity === Polarity.YIN;
      const rx = this.rx;
      const ry = this.ry;
      const shakeOffset =
        this.disruptionShake > 0
          ? Math.sin(this.phase * 14) * 4.5 * this.disruptionShake
          : 0;
      const cx = rodX + shakeOffset;
      const cy = this.y;
      const pulse = 0.72 + 0.28 * Math.sin(this.phase);
      const isFocused = this.hover || this.selected || this.dragging;

      ctx.save();

      // 1. Contact Drop Shadow
      const shadowOffset = this.dragging ? 8 : 4.5;
      ctx.fillStyle = this.dragging ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.6)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + shadowOffset, rx * 0.94, ry * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Polarity & Bridge Stability Aura
      const auraStrength = this.isLockedInBridge
        ? 0.58 + this.resistFlash * 0.35
        : this.dragging
          ? 0.65
          : this.active
            ? 0.42 + this.impactPulse * 0.35
            : isFocused
              ? 0.32
              : 0.12;

      const auraRadius = rx * (this.isLockedInBridge || this.active ? 1.85 : 1.42);
      const auraGrad = ctx.createRadialGradient(cx, cy, rx * 0.3, cx, cy, auraRadius);
      if (this.isLockedInBridge) {
        auraGrad.addColorStop(0, `rgba(110, 255, 200, ${(auraStrength * pulse).toFixed(3)})`);
        auraGrad.addColorStop(0.55, `rgba(46, 229, 157, ${(auraStrength * 0.5).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (isYin) {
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
      ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Bead Silhouette & Mineral Gradient
      this.traceBeadShape(ctx, cx, cy, rx, ry, isYin);

      const bodyGrad = ctx.createRadialGradient(
        cx - rx * 0.32,
        cy - ry * 0.42,
        2,
        cx,
        cy,
        rx * 1.18
      );

      if (isYin) {
        if (this.active || this.dragging) {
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
        if (this.active || this.dragging) {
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
      ctx.strokeStyle = this.isLockedInBridge
        ? '#9effd6'
        : this.dragging
          ? '#ffffff'
          : this.active
            ? isYin
              ? '#a6fff4'
              : '#ffbe73'
            : isFocused
              ? '#2ee59d'
              : isYin
                ? 'rgba(46, 229, 200, 0.5)'
                : 'rgba(245, 118, 72, 0.5)';
      ctx.lineWidth = this.isLockedInBridge || this.active || isFocused ? 1.9 : 1.25;
      ctx.stroke();

      // 5. Internal Facet / Equatorial Groove
      ctx.strokeStyle = 'rgba(5, 10, 9, 0.55)';
      ctx.lineWidth = 1;
      if (isYin) {
        this.traceBeadShape(ctx, cx, cy, rx * 0.76, ry * 0.68, true);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - rx + 4, cy);
        ctx.quadraticCurveTo(cx, cy + 4, cx + rx - 4, cy);
        ctx.stroke();
      }

      // 6. Glowing Polarity Rune & Numerical Value Inscription
      const runeChar = isYin ? '陰' : '陽';
      const valLabel = isYin ? `-${this.value}` : `+${this.value}`;
      const runeFlicker =
        horrorLevel > 0.15
          ? 0.65 + 0.35 * Math.sin(this.phase * 19 + this.rodIndex * 3.1)
          : 1.0;

      ctx.save();
      ctx.globalAlpha = runeFlicker;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = isYin ? 'rgba(60, 255, 230, 0.9)' : 'rgba(255, 145, 70, 0.9)';
      ctx.shadowBlur = this.active || this.dragging ? 8 : 4;

      ctx.font = '700 11px serif';
      ctx.fillStyle = this.active || this.dragging
        ? '#ffffff'
        : isYin
          ? 'rgba(155, 255, 240, 0.85)'
          : 'rgba(255, 205, 155, 0.85)';
      ctx.fillText(runeChar, cx - 8, cy + 0.5);

      ctx.font = '700 11px monospace';
      ctx.fillStyle = this.active || this.dragging
        ? isYin
          ? '#9efffa'
          : '#ffe49e'
        : isYin
          ? 'rgba(125, 235, 220, 0.85)'
          : 'rgba(255, 175, 120, 0.85)';
      ctx.fillText(valLabel, cx + 9, cy + 0.5);
      ctx.restore();

      // 7. Stone Lock Clasp Badge if Paired in Stable Jade Bridge
      if (this.isLockedInBridge) {
        this.renderBridgeClaspBadge(ctx, cx, cy, ry);
      }

      // 8. Glowing Jade Targeting Reticle
      if (isFocused) {
        this.renderJadeReticle(ctx, cx, cy, rx, ry, pulsePhase);
      }

      ctx.restore();
    }

    renderBridgeClaspBadge(ctx, cx, cy, ry) {
      ctx.save();
      const badgeY = cy - ry - 1;
      ctx.fillStyle = '#c8a962';
      ctx.strokeStyle = '#07140f';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(cx, badgeY - 4.5);
      ctx.lineTo(cx + 5, badgeY);
      ctx.lineTo(cx, badgeY + 4.5);
      ctx.lineTo(cx - 5, badgeY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    renderJadeReticle(ctx, cx, cy, rx, ry, pulsePhase) {
      const breathe = Math.sin(pulsePhase * 2.2) * 2.2;
      const padX = rx + 7 + breathe;
      const padY = ry + 6 + breathe * 0.6;
      const bracketLen = 7;

      ctx.save();
      ctx.strokeStyle = this.isLockedInBridge
        ? '#e3c778'
        : this.dragging
          ? '#9effd6'
          : '#2ee59d';
      ctx.shadowColor = this.isLockedInBridge
        ? 'rgba(227, 199, 114, 0.95)'
        : 'rgba(46, 229, 157, 0.95)';
      ctx.shadowBlur = this.dragging ? 15 : 10;
      ctx.lineWidth = this.dragging ? 2.2 : 1.75;

      ctx.beginPath();
      ctx.moveTo(cx - padX, cy - padY + bracketLen);
      ctx.lineTo(cx - padX, cy - padY);
      ctx.lineTo(cx - padX + bracketLen, cy - padY);

      ctx.moveTo(cx + padX - bracketLen, cy - padY);
      ctx.lineTo(cx + padX, cy - padY);
      ctx.lineTo(cx + padX, cy - padY + bracketLen);

      ctx.moveTo(cx + padX, cy + padY - bracketLen);
      ctx.lineTo(cx + padX, cy + padY);
      ctx.lineTo(cx + padX - bracketLen, cy + padY);

      ctx.moveTo(cx - padX + bracketLen, cy + padY);
      ctx.lineTo(cx - padX, cy + padY);
      ctx.lineTo(cx - padX, cy + padY - bracketLen);
      ctx.stroke();

      ctx.fillStyle = this.isLockedInBridge ? '#ffe49e' : '#9effd6';
      [-1, 1].forEach((dir) => {
        const px = cx + dir * (padX + 4);
        ctx.beginPath();
        ctx.moveTo(px, cy - 3);
        ctx.lineTo(px + dir * 3, cy);
        ctx.lineTo(px, cy + 3);
        ctx.lineTo(px - dir * 3, cy);
        ctx.closePath();
        ctx.fill();
      });

      ctx.restore();
    }

    traceBeadShape(ctx, cx, cy, rx, ry, isYin) {
      ctx.beginPath();
      if (isYin) {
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
   * Cracking Stone Counterweight Hazard Entity
   */
  class StoneCounterweight {
    constructor({ id, rodIndex, rodX, anchorY, defaultImpactY, crackDuration }) {
      this.id = id;
      this.rodIndex = rodIndex;
      this.rodX = rodX;
      this.anchorY = anchorY;
      this.suspendY = anchorY + 52;
      this.defaultImpactY = defaultImpactY;

      this.x = rodX;
      this.y = this.suspendY;
      this.vy = 0;

      this.width = 48;
      this.height = 42;

      this.crackDuration = crackDuration;
      this.crackProgress = 0;
      this.warningWindow = 2.0;

      this.state = 'CRACKING';
      this.swayPhase = Math.random() * Math.PI * 2;
      this.dustTimer = 0;
      this.crackSoundTimer = 0;
      this.shatterTimer = 0;

      this.cracks = this.generateCrackPaths();
      this.dustParticles = [];
      this.shatterShards = [];
      this.snappedChainLinks = Array.from({ length: 4 }, (_, i) => ({
        x: rodX,
        y: anchorY + 12 + i * 11
      }));
    }

    get isDone() {
      return this.state === 'DONE';
    }

    get timeRemaining() {
      const remainingRatio = Math.max(0, (100 - this.crackProgress) / 100);
      return remainingRatio * this.crackDuration;
    }

    getAABB() {
      return {
        x: this.x - this.width * 0.5,
        y: this.y - this.height * 0.5,
        w: this.width,
        h: this.height
      };
    }

    clearParticles() {
      this.dustParticles.length = 0;
      this.shatterShards.length = 0;
    }

    generateCrackPaths() {
      const w = this.width;
      const h = this.height;
      return [
        {
          threshold: 10,
          points: [
            { x: -w * 0.15, y: -h * 0.45 },
            { x: -w * 0.04, y: -h * 0.15 },
            { x: -w * 0.22, y: h * 0.12 },
            { x: -w * 0.08, y: h * 0.45 }
          ]
        },
        {
          threshold: 30,
          points: [
            { x: w * 0.22, y: -h * 0.42 },
            { x: w * 0.08, y: -h * 0.05 },
            { x: w * 0.26, y: h * 0.2 },
            { x: w * 0.12, y: h * 0.45 }
          ]
        },
        {
          threshold: 55,
          points: [
            { x: -w * 0.45, y: -h * 0.05 },
            { x: -w * 0.04, y: -h * 0.15 },
            { x: w * 0.08, y: -h * 0.05 },
            { x: w * 0.45, y: h * 0.06 }
          ]
        },
        {
          threshold: 75,
          points: [
            { x: -w * 0.22, y: h * 0.12 },
            { x: 0, y: h * 0.24 },
            { x: w * 0.26, y: h * 0.2 }
          ]
        }
      ];
    }

    spawnDustParticle(isWarningBurst = false) {
      if (this.dustParticles.length > 48) return;
      this.dustParticles.push({
        x: this.x + (Math.random() - 0.5) * (this.width * 0.85),
        y: this.y + this.height * 0.45,
        vx: (Math.random() - 0.5) * (isWarningBurst ? 26 : 12),
        vy: isWarningBurst ? 55 + Math.random() * 65 : 28 + Math.random() * 35,
        size: isWarningBurst ? 1.8 + Math.random() * 2.2 : 1.2 + Math.random() * 1.4,
        alpha: isWarningBurst ? 0.85 : 0.5,
        life: 1.0
      });
    }

    shatterAt(impactX, impactY, cushioned = false) {
      this.x = impactX;
      this.y = impactY;
      this.state = 'SHATTERING';
      this.shatterTimer = 0.85;

      const shardCount = 26;
      for (let i = 0; i < shardCount; i++) {
        const angle = -Math.PI + Math.random() * Math.PI;
        const speed = 110 + Math.random() * 260;
        this.shatterShards.push({
          x: impactX + (Math.random() - 0.5) * 32,
          y: impactY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 70,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          size: 3 + Math.random() * 5.5,
          isGlowing: i % 2 === 0,
          cushioned,
          life: 1.0
        });
      }
    }

    update(dt) {
      for (let i = this.dustParticles.length - 1; i >= 0; i--) {
        const d = this.dustParticles[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 90 * dt;
        d.life -= dt * 1.35;
        if (d.life <= 0) {
          this.dustParticles.splice(i, 1);
        }
      }

      for (let i = this.shatterShards.length - 1; i >= 0; i--) {
        const s = this.shatterShards[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 680 * dt;
        s.rot += s.vRot * dt;
        s.life -= dt * 1.4;
        if (s.life <= 0) {
          this.shatterShards.splice(i, 1);
        }
      }

      if (this.state === 'CRACKING' || this.state === 'WARNING') {
        const ratePerSec = 100 / this.crackDuration;
        this.crackProgress = Math.min(100, this.crackProgress + ratePerSec * dt);
        this.swayPhase += dt * (this.state === 'WARNING' ? 28.0 : 4.5);

        const rem = this.timeRemaining;
        if (rem <= this.warningWindow && this.state === 'CRACKING') {
          this.state = 'WARNING';
          if (window.JadeAudio) {
            window.JadeAudio.playStoneGrind(0.45);
          }
        }

        if (this.state === 'WARNING') {
          const urgency = 1 - rem / this.warningWindow;
          const shakeAmp = 2.0 + urgency * 4.5;
          this.x = this.rodX + Math.sin(this.swayPhase) * shakeAmp;
          this.y = this.suspendY + Math.cos(this.swayPhase * 1.7) * (1.0 + urgency * 2.0);

          this.dustTimer -= dt;
          if (this.dustTimer <= 0) {
            this.dustTimer = Math.max(0.025, 0.085 - urgency * 0.055);
            this.spawnDustParticle(true);
          }

          this.crackSoundTimer -= dt;
          if (this.crackSoundTimer <= 0) {
            this.crackSoundTimer = Math.max(0.28, 0.65 - urgency * 0.35);
            if (window.JadeAudio) {
              window.JadeAudio.playStoneCrack(urgency);
            }
          }
        } else {
          this.x = this.rodX + Math.sin(this.swayPhase) * (1.2 + (this.crackProgress / 100) * 1.4);
          this.y = this.suspendY;

          if (this.crackProgress > 35) {
            this.dustTimer -= dt;
            if (this.dustTimer <= 0) {
              this.dustTimer = 0.25 - (this.crackProgress / 100) * 0.14;
              this.spawnDustParticle(false);
            }
          }
        }

        if (this.crackProgress >= 100) {
          this.state = 'FALLING';
          this.x = this.rodX;
          this.vy = 260;
        }
        return;
      }

      if (this.state === 'FALLING') {
        this.vy += 1950 * dt;
        this.y += this.vy * dt;

        if (Math.random() < 0.75) {
          this.spawnDustParticle(true);
        }
        return;
      }

      if (this.state === 'SHATTERING') {
        this.shatterTimer -= dt;
        this.snappedChainLinks.forEach((lnk, idx) => {
          lnk.x += (this.rodX - lnk.x) * Math.min(1, dt * 6);
          lnk.y = this.anchorY + 12 + idx * 11;
        });

        if (this.shatterTimer <= 0 && this.shatterShards.length === 0) {
          this.state = 'DONE';
        }
      }
    }

    render(ctx) {
      ctx.save();

      if (this.state === 'WARNING' || this.state === 'FALLING') {
        const rem = this.timeRemaining;
        const urgency = this.state === 'FALLING' ? 1 : 1 - rem / this.warningWindow;
        const flash = 0.55 + 0.45 * Math.sin(this.swayPhase * 1.4);

        const beamGrad = ctx.createLinearGradient(0, this.y, 0, this.defaultImpactY + 180);
        beamGrad.addColorStop(0.0, `rgba(255, 92, 56, ${(0.28 * urgency * flash).toFixed(3)})`);
        beamGrad.addColorStop(0.6, `rgba(217, 56, 41, ${(0.16 * urgency * flash).toFixed(3)})`);
        beamGrad.addColorStop(1.0, 'rgba(217, 56, 41, 0)');

        ctx.fillStyle = beamGrad;
        ctx.fillRect(this.rodX - 24, this.y, 48, Math.max(0, this.defaultImpactY + 180 - this.y));

        ctx.save();
        ctx.fillStyle = `rgba(255, 115, 75, ${(0.75 + 0.25 * flash).toFixed(3)})`;
        ctx.shadowColor = 'rgba(255, 80, 45, 0.9)';
        ctx.shadowBlur = 10;
        const wy = this.defaultImpactY - 12 + Math.sin(this.swayPhase) * 3;
        ctx.beginPath();
        ctx.moveTo(this.rodX - 10, wy - 7);
        ctx.lineTo(this.rodX + 10, wy - 7);
        ctx.lineTo(this.rodX, wy + 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#1f2b27';
      ctx.strokeStyle = '#c8a962';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.rodX, this.anchorY + 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (this.state === 'CRACKING' || this.state === 'WARNING') {
        this.renderFrayedChain(ctx);
      } else if (this.state === 'SHATTERING') {
        this.renderSnappedChain(ctx);
      }

      for (let i = 0; i < this.dustParticles.length; i++) {
        const d = this.dustParticles[i];
        ctx.fillStyle = `rgba(185, 195, 180, ${(d.alpha * d.life).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.state === 'CRACKING' || this.state === 'WARNING' || this.state === 'FALLING') {
        this.renderStoneBlock(ctx);
      }

      for (let i = 0; i < this.shatterShards.length; i++) {
        const s = this.shatterShards[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.life);

        if (s.isGlowing) {
          ctx.fillStyle = s.cushioned ? '#2ee59d' : '#ff7b39';
          ctx.shadowColor = s.cushioned ? 'rgba(46, 229, 157, 0.9)' : 'rgba(255, 100, 45, 0.9)';
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = '#1b2924';
        }

        ctx.beginPath();
        ctx.moveTo(-s.size, -s.size * 0.6);
        ctx.lineTo(s.size * 0.8, -s.size * 0.8);
        ctx.lineTo(s.size, s.size * 0.7);
        ctx.lineTo(-s.size * 0.5, s.size * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    renderFrayedChain(ctx) {
      const topX = this.rodX;
      const topY = this.anchorY + 10;
      const botX = this.x;
      const botY = this.y - this.height * 0.5;
      const pct = this.crackProgress / 100;

      ctx.save();

      ctx.strokeStyle = this.state === 'WARNING' ? '#d96b43' : '#7a6845';
      ctx.lineWidth = Math.max(1.2, 3.2 - pct * 1.8);
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(botX, botY);
      ctx.stroke();

      const fiberCount = Math.floor(2 + pct * 6);
      ctx.strokeStyle = '#a89264';
      ctx.lineWidth = 1;
      for (let f = 0; f < fiberCount; f++) {
        const t = 0.2 + (f / Math.max(1, fiberCount)) * 0.65;
        const fx = topX + (botX - topX) * t;
        const fy = topY + (botY - topY) * t;
        const dir = f % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + dir * (5 + pct * 7), fy + 5);
        ctx.stroke();
      }

      const links = 5;
      for (let i = 0; i < links; i++) {
        const t = (i + 0.5) / links;
        const lx = topX + (botX - topX) * t;
        const ly = topY + (botY - topY) * t;

        ctx.strokeStyle = this.state === 'WARNING' ? '#ff9966' : '#587067';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (i % 2 === 0) {
          ctx.ellipse(lx, ly, 3.2, 6.5, 0, 0, Math.PI * 2);
        } else {
          ctx.moveTo(lx, ly - 5.5);
          ctx.lineTo(lx, ly + 5.5);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    renderSnappedChain(ctx) {
      ctx.save();
      ctx.strokeStyle = '#587067';
      ctx.lineWidth = 2;
      this.snappedChainLinks.forEach((lnk, i) => {
        ctx.beginPath();
        ctx.ellipse(lnk.x, lnk.y, 3, 5.5, (i % 2 === 0 ? 1 : -1) * 0.2, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    renderStoneBlock(ctx) {
      const w = this.width;
      const h = this.height;
      const left = this.x - w / 2;
      const top = this.y - h / 2;
      const pct = this.crackProgress / 100;
      const isWarning = this.state === 'WARNING';

      ctx.save();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(left + 3, top + 5, w, h);

      const stoneGrad = ctx.createLinearGradient(left, top, left + w, top + h);
      stoneGrad.addColorStop(0.0, '#23332d');
      stoneGrad.addColorStop(0.5, '#15211d');
      stoneGrad.addColorStop(1.0, '#0b120f');
      ctx.fillStyle = stoneGrad;

      ctx.beginPath();
      ctx.moveTo(left + 5, top);
      ctx.lineTo(left + w - 5, top);
      ctx.lineTo(left + w, top + h);
      ctx.lineTo(left, top + h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#3a4a44';
      ctx.fillRect(left + 4, top, w - 8, 5);
      ctx.fillRect(left, top + h - 5, w, 5);

      ctx.strokeStyle = isWarning ? '#ff7b54' : '#4a665b';
      ctx.lineWidth = isWarning ? 1.8 : 1.2;
      ctx.stroke();

      if (pct > 0.05) {
        const pulse = 0.75 + 0.25 * Math.sin(this.swayPhase * (isWarning ? 1.8 : 0.8));
        const glowAlpha = Math.min(1, pct * 1.15) * pulse;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = isWarning
          ? 'rgba(255, 70, 35, 0.95)'
          : 'rgba(255, 135, 50, 0.85)';
        ctx.shadowBlur = 4 + pct * 12;

        this.cracks.forEach((crack) => {
          if (this.crackProgress < crack.threshold) return;
          const localStrength = Math.min(1, (this.crackProgress - crack.threshold) / 35);

          ctx.strokeStyle = isWarning
            ? `rgba(255, 210, 160, ${(glowAlpha * localStrength).toFixed(3)})`
            : `rgba(255, 118, 56, ${(glowAlpha * localStrength).toFixed(3)})`;
          ctx.lineWidth = 1.1 + localStrength * 1.4;

          ctx.beginPath();
          crack.points.forEach((pt, idx) => {
            const px = this.x + pt.x;
            const py = this.y + pt.y;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        });
        ctx.restore();
      }

      ctx.font = '700 13px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isWarning ? '#ffaa88' : 'rgba(200, 169, 98, 0.75)';
      ctx.fillText('鎮', this.x, this.y - 3);

      ctx.font = '700 9px monospace';
      ctx.fillStyle = isWarning ? '#ffffff' : 'rgba(180, 205, 195, 0.8)';
      ctx.fillText(`${Math.floor(this.crackProgress)}%`, this.x, this.y + 11);

      ctx.restore();
    }
  }

  /**
   * Ledger Lock Scroll & Stone Seal Countdown System
   */
  class LedgerLockSystem {
    constructor() {
      this.maxDuration = 60.0;
      this.remaining = 60.0;
      this.horrorIntensity = 0;
      this.heartbeatPhase = 0;
      this.heartbeatPulse = 0;
      this.runeFlickerAlpha = 1;
      this.microShakeX = 0;
      this.microShakeY = 0;

      this.isSlamming = false;
      this.slamProgress = 0;
      this.slamImpactTriggered = false;
      this.slamCompleted = false;
      this.onSlamImpact = null;
      this.onSlamComplete = null;
    }

    reset(duration = 60.0) {
      this.maxDuration = duration;
      this.remaining = duration;
      this.horrorIntensity = 0;
      this.heartbeatPhase = 0;
      this.heartbeatPulse = 0;
      this.runeFlickerAlpha = 1;
      this.microShakeX = 0;
      this.microShakeY = 0;
      this.isSlamming = false;
      this.slamProgress = 0;
      this.slamImpactTriggered = false;
      this.slamCompleted = false;
    }

    get ratio() {
      return Math.max(0, Math.min(1, this.remaining / this.maxDuration));
    }

    beginStoneSlam() {
      if (this.isSlamming) return;
      this.isSlamming = true;
      this.slamProgress = 0;
      this.slamImpactTriggered = false;
      this.slamCompleted = false;
    }

    update(dt) {
      if (this.isSlamming) {
        this.slamProgress += dt * 1.15;

        if (this.slamProgress >= 0.36 && !this.slamImpactTriggered) {
          this.slamImpactTriggered = true;
          if (window.JadeAudio) {
            window.JadeAudio.playStoneSlam();
          }
          if (typeof this.onSlamImpact === 'function') {
            this.onSlamImpact();
          }
        }

        if (this.slamProgress >= 1.0 && !this.slamCompleted) {
          this.slamCompleted = true;
          if (typeof this.onSlamComplete === 'function') {
            this.onSlamComplete();
          }
        }
        return;
      }

      this.remaining = Math.max(0, this.remaining - dt);
      const r = this.ratio;

      if (r < 0.4) {
        this.horrorIntensity = Math.min(1, (0.4 - r) / 0.4);
      } else {
        this.horrorIntensity = 0;
      }

      if (this.horrorIntensity > 0) {
        const prevBeatPhase = this.heartbeatPhase;
        const beatHz = 1.2 + this.horrorIntensity * 1.4;
        this.heartbeatPhase = (this.heartbeatPhase + dt * beatHz) % 1.0;

        if (prevBeatPhase > this.heartbeatPhase && window.JadeAudio) {
          window.JadeAudio.playHeartbeat(this.horrorIntensity);
        }

        const lub = Math.exp(-Math.pow((this.heartbeatPhase - 0.12) / 0.045, 2));
        const dub = 0.68 * Math.exp(-Math.pow((this.heartbeatPhase - 0.28) / 0.045, 2));
        this.heartbeatPulse = Math.max(lub, dub) * this.horrorIntensity;

        const flickerNoise =
          Math.sin(this.heartbeatPhase * 47.0) * Math.cos(this.remaining * 31.0);
        if (flickerNoise > 0.68 - this.horrorIntensity * 0.35) {
          this.runeFlickerAlpha = 0.25 + Math.random() * 0.45;
        } else {
          this.runeFlickerAlpha = 1.0 - this.horrorIntensity * 0.15;
        }

        const shakeMag = (0.45 + this.horrorIntensity * 1.65) * (0.35 + this.heartbeatPulse * 1.4);
        this.microShakeX = (Math.random() - 0.5) * 2 * shakeMag;
        this.microShakeY = (Math.random() - 0.5) * 2 * shakeMag;
      } else {
        this.heartbeatPulse = 0;
        this.runeFlickerAlpha = 1.0;
        this.microShakeX = 0;
        this.microShakeY = 0;
      }

      if (this.remaining <= 0 && !this.isSlamming) {
        this.beginStoneSlam();
      }
    }

    renderScrollBar(ctx, abacusY, level = 1) {
      const trackWidth = 640;
      const trackHeight = 20;
      const trackX = (LOGICAL_WIDTH - trackWidth) / 2;
      const trackY = level === 1 ? abacusY - 56 : abacusY - 122;

      const r = this.ratio;
      const dread = this.horrorIntensity;
      const pulseScale = 1 + this.heartbeatPulse * 0.035;

      ctx.save();

      if (dread > 0) {
        ctx.translate(LOGICAL_WIDTH / 2, trackY + trackHeight / 2);
        ctx.scale(pulseScale, pulseScale);
        ctx.translate(-LOGICAL_WIDTH / 2, -(trackY + trackHeight / 2));
      }

      ctx.fillStyle = '#070c0a';
      ctx.fillRect(trackX - 8, trackY - 3, trackWidth + 16, trackHeight + 6);

      ctx.strokeStyle =
        dread > 0
          ? `rgba(217, 78, 78, ${(0.55 + this.heartbeatPulse * 0.45).toFixed(3)})`
          : 'rgba(200, 169, 98, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(trackX - 8, trackY - 3, trackWidth + 16, trackHeight + 6);

      const openWidth = Math.max(0, trackWidth * r);
      if (openWidth > 0) {
        const scrollGrad = ctx.createLinearGradient(trackX, trackY, trackX + openWidth, trackY);
        if (dread > 0) {
          scrollGrad.addColorStop(0.0, '#2e1111');
          scrollGrad.addColorStop(0.65, '#6e1d1d');
          scrollGrad.addColorStop(1.0, '#d94e4e');
        } else {
          scrollGrad.addColorStop(0.0, '#133327');
          scrollGrad.addColorStop(0.7, '#22664c');
          scrollGrad.addColorStop(1.0, '#2ee59d');
        }
        ctx.fillStyle = scrollGrad;
        ctx.fillRect(trackX, trackY, openWidth, trackHeight);

        ctx.save();
        ctx.beginPath();
        ctx.rect(trackX, trackY, openWidth, trackHeight);
        ctx.clip();

        ctx.globalAlpha = this.runeFlickerAlpha;
        ctx.strokeStyle =
          dread > 0 ? 'rgba(255, 175, 155, 0.25)' : 'rgba(158, 255, 214, 0.22)';
        ctx.lineWidth = 1;
        for (let gx = trackX + 24; gx < trackX + trackWidth; gx += 24) {
          ctx.beginPath();
          ctx.moveTo(gx, trackY + 2);
          ctx.lineTo(gx, trackY + trackHeight - 2);
          ctx.stroke();
        }

        ctx.font = '700 11px serif';
        ctx.fillStyle = dread > 0 ? 'rgba(255, 210, 195, 0.45)' : 'rgba(200, 255, 230, 0.35)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const scrollChant = '天干地支 • 陰陽平衡 • 算盤封印 • 命數將盡 • 因果簿鎖 • ';
        ctx.fillText(scrollChant.repeat(3), trackX + 10, trackY + trackHeight * 0.5 + 1);
        ctx.restore();
      }

      const closedX = trackX + openWidth;
      const closedW = trackWidth - openWidth;
      if (closedW > 0) {
        ctx.fillStyle = 'rgba(4, 7, 6, 0.92)';
        ctx.fillRect(closedX, trackY, closedW, trackHeight);
      }

      this.drawScrollRoller(ctx, trackX - 8, trackY - 4, 12, trackHeight + 8, false, dread);

      const rollerX = trackX + openWidth - 6;
      this.drawScrollRoller(ctx, rollerX, trackY - 5, 14, trackHeight + 10, true, dread);

      ctx.restore();
    }

    drawScrollRoller(ctx, x, y, w, h, isSealClasp, dread) {
      ctx.save();
      const grad = ctx.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0.0, '#182420');
      grad.addColorStop(0.45, isSealClasp ? '#d6b66b' : '#426b5c');
      grad.addColorStop(1.0, '#0d1412');

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = dread > 0 && isSealClasp ? '#ff6b6b' : '#060a08';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, w, h);

      if (isSealClasp) {
        const midX = x + w * 0.5;
        const midY = y + h * 0.5;
        ctx.fillStyle = dread > 0 ? '#b82525' : '#145940';
        ctx.beginPath();
        ctx.arc(midX, midY, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = dread > 0 ? '#ff9c8a' : '#2ee59d';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = '700 10px serif';
        ctx.fillStyle = '#fff2d6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('封', midX, midY + 0.5);
      }

      ctx.restore();
    }

    renderHorrorAtmosphere(ctx) {
      if (this.horrorIntensity <= 0 && !this.isSlamming) return;

      const dread = this.isSlamming ? 1.0 : this.horrorIntensity;
      const pulse = this.heartbeatPulse;

      ctx.save();

      const innerRadius = LOGICAL_WIDTH * (0.36 - dread * 0.14 - pulse * 0.04);
      const outerRadius = LOGICAL_WIDTH * 0.72;

      const vig = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        Math.max(40, innerRadius),
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        outerRadius
      );

      const crimsonAlpha = (dread * 0.34 + pulse * 0.28).toFixed(3);
      const shadowAlpha = (0.45 + dread * 0.45).toFixed(3);

      vig.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.55, `rgba(110, 14, 18, ${(crimsonAlpha * 0.55).toFixed(3)})`);
      vig.addColorStop(0.85, `rgba(155, 22, 26, ${crimsonAlpha})`);
      vig.addColorStop(1.0, `rgba(4, 3, 4, ${shadowAlpha})`);

      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const runeAlpha = (dread * 0.42 * this.runeFlickerAlpha + pulse * 0.2).toFixed(3);
      ctx.font = '700 26px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(225, 65, 65, ${runeAlpha})`;
      ctx.shadowColor = 'rgba(225, 45, 45, 0.85)';
      ctx.shadowBlur = 14;

      const leftRunes = ['封', '印', '絶', '命', '終'];
      const rightRunes = ['簿', '鎖', '業', '罰', '滅'];

      for (let i = 0; i < leftRunes.length; i++) {
        const ry = 155 + i * 105;
        ctx.fillText(leftRunes[i], 38, ry);
        ctx.fillText(rightRunes[i], LOGICAL_WIDTH - 38, ry);
      }

      ctx.restore();
    }

    renderStoneSlamOverlay(ctx) {
      if (!this.isSlamming) return;

      const dropPhase = Math.min(1, this.slamProgress / 0.36);
      const easedDrop = Math.pow(dropPhase, 3);
      const halfHeight = LOGICAL_HEIGHT / 2;
      const slabOffset = (1 - easedDrop) * halfHeight;

      const topSlabBottom = halfHeight - slabOffset;
      const bottomSlabTop = halfHeight + slabOffset;

      ctx.save();

      const topGrad = ctx.createLinearGradient(0, topSlabBottom - halfHeight, 0, topSlabBottom);
      topGrad.addColorStop(0.0, '#050807');
      topGrad.addColorStop(0.85, '#0d1714');
      topGrad.addColorStop(1.0, '#182b24');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, topSlabBottom - halfHeight, LOGICAL_WIDTH, halfHeight);

      const botGrad = ctx.createLinearGradient(0, bottomSlabTop, 0, bottomSlabTop + halfHeight);
      botGrad.addColorStop(0.0, '#182b24');
      botGrad.addColorStop(0.15, '#0d1714');
      botGrad.addColorStop(1.0, '#050807');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, bottomSlabTop, LOGICAL_WIDTH, halfHeight);

      ctx.fillStyle = '#c8a962';
      ctx.fillRect(0, topSlabBottom - 5, LOGICAL_WIDTH, 5);
      ctx.fillRect(0, bottomSlabTop, LOGICAL_WIDTH, 5);

      if (this.slamImpactTriggered) {
        const postImpact = Math.min(1, (this.slamProgress - 0.36) / 0.64);
        const flashAlpha = Math.max(0, 1 - postImpact * 2.5);

        if (flashAlpha > 0) {
          ctx.fillStyle = `rgba(217, 78, 78, ${(flashAlpha * 0.55).toFixed(3)})`;
          ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        }

        const cx = LOGICAL_WIDTH / 2;
        const cy = LOGICAL_HEIGHT / 2;

        ctx.save();
        ctx.fillStyle = '#090e0c';
        ctx.strokeStyle = '#d94e4e';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(217, 78, 78, 0.9)';
        ctx.shadowBlur = 24;

        ctx.beginPath();
        ctx.moveTo(cx, cy - 64);
        ctx.lineTo(cx + 64, cy);
        ctx.lineTo(cx, cy + 64);
        ctx.lineTo(cx - 64, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 34px serif';
        ctx.fillStyle = '#ff6b6b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('封印', cx, cy + 2);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  /**
   * Modular Jade-Tablet Abacus Assembly
   */
  class JadeAbacus {
    constructor(options = {}) {
      this.columns = options.columns || 2;
      this.width = options.width || 390;
      this.height = options.height || 455;
      this.x = (LOGICAL_WIDTH - this.width) / 2;
      this.y = (LOGICAL_HEIGHT - this.height) / 2 + 44;

      this.frameThickness = 22;
      this.headerHeight = 52;
      this.footerHeight = 46;
      this.beamThickness = 14;

      this.innerLeft = this.x + this.frameThickness;
      this.innerRight = this.x + this.width - this.frameThickness;
      this.innerTop = this.y + this.frameThickness + this.headerHeight;
      this.innerBottom = this.y + this.height - this.frameThickness - this.footerHeight;
      this.beamY = this.innerTop + 94;

      this.colSpacing = (this.innerRight - this.innerLeft) / (this.columns + 1);

      this.beadRx = 27;
      this.beadRy = 13;
      this.beadStep = 29;

      this.veinCache = new Map();
      this.veinTexture = this.getCachedVeinTexture(this.columns, this.width, this.height);

      this.rods = [];
      this.pulsePhase = 0;
      this.selectedRodIndex = 0;
      this.selectedBeadIndex = 1;
      this.hoveredBead = null;

      this.dragState = null;
      this.snapRipples = [];
      this.shockwaves = [];
      this.impactSparks = [];
      this.bridges = [];
      this.floatingPopups = [];

      this.onBridgeFormed = null;
      this.onColumnBalanced = null;
      this.onCounterweightImpact = null;

      this.counterweights = [];
      this.spawnTimer = 3.0;
      this.currentLevel = 1;

      this.initRods();
      this.syncSelectionFlags();
    }

    /**
     * Purges all transient particles, shockwaves, bridges, counterweights, and pointer drag state.
     */
    clearTransientState() {
      this.dragState = null;
      this.hoveredBead = null;
      this.snapRipples.length = 0;
      this.shockwaves.length = 0;
      this.impactSparks.length = 0;
      this.bridges.length = 0;
      this.floatingPopups.length = 0;

      for (let i = 0; i < this.counterweights.length; i++) {
        this.counterweights[i].clearParticles();
      }
      this.counterweights.length = 0;
    }

    configureLayout({ columns, width, height, offsetY }) {
      this.columns = columns;
      this.width = width;
      this.height = height;
      this.x = (LOGICAL_WIDTH - this.width) / 2;
      this.y = (LOGICAL_HEIGHT - this.height) / 2 + offsetY;

      this.innerLeft = this.x + this.frameThickness;
      this.innerRight = this.x + this.width - this.frameThickness;
      this.innerTop = this.y + this.frameThickness + this.headerHeight;
      this.innerBottom = this.y + this.height - this.frameThickness - this.footerHeight;
      this.beamY = this.innerTop + 94;

      this.colSpacing = (this.innerRight - this.innerLeft) / (this.columns + 1);
      this.veinTexture = this.getCachedVeinTexture(columns, width, height);
      this.initRods();
    }

    initRods() {
      this.rods.length = 0;
      const runeStart = Math.max(0, PLACE_RUNES.length - this.columns);

      for (let c = 0; c < this.columns; c++) {
        const rodX = this.innerLeft + this.colSpacing * (c + 1);
        const rod = {
          index: c,
          x: rodX,
          rune: PLACE_RUNES[(runeStart + c) % PLACE_RUNES.length],
          targetSum: 0,
          currentSum: 0,
          isMatched: false,
          matchGlow: 0,
          balanceFlash: 0,
          sumPulse: 0,
          impactFlash: 0,
          cushionedFlash: 0,
          beads: []
        };

        const heavenBead = new Bead({
          rodIndex: c,
          rodX,
          deck: 'HEAVEN',
          slotIndex: 0,
          beadSlotId: 0,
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
              rodX,
              deck: 'EARTH',
              slotIndex: idx,
              beadSlotId: idx + 1,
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
      const topLimit = this.innerTop + this.beadRy + 10;
      const beamLimit = this.beamY - this.beamThickness / 2 - this.beadRy - 4;
      return active ? beamLimit : topLimit;
    }

    getEarthRestY(beadIndex, active) {
      const beamLimit = this.beamY + this.beamThickness / 2 + this.beadRy + 5;
      const bottomLimit = this.innerBottom - this.beadRy - 10;
      if (active) {
        return beamLimit + beadIndex * this.beadStep;
      }
      return bottomLimit - (3 - beadIndex) * this.beadStep;
    }

    getCachedVeinTexture(columns, width, height) {
      const key = `${columns}_${width}_${height}`;
      if (this.veinCache.has(key)) {
        return this.veinCache.get(key);
      }

      const tex = document.createElement('canvas');
      tex.width = width;
      tex.height = height;
      const tctx = tex.getContext('2d');
      const rand = createSeededRandom(884219 + columns * 31);

      for (let i = 0; i < 42; i++) {
        const vx = rand() * width;
        const vy = rand() * height;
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
        let cx = rand() * width;
        let cy = rand() * height;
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

      this.veinCache.set(key, tex);
      return tex;
    }

    /**
     * Mathematical Solvability Guarantee:
     * Enumerates all valid contiguous Soroban states (heaven in {0,1}, earthCount in {0..4})
     * for each rod and verifies its targetSum is strictly achievable.
     */
    verifySolvability() {
      this.rods.forEach((rod) => {
        const achievableSums = new Set();
        for (let h = 0; h <= 1; h++) {
          const heavenVal = h === 1 ? rod.heavenBead.signedValueWhenActive() : 0;
          for (let eCount = 0; eCount <= rod.earthBeads.length; eCount++) {
            let earthSum = 0;
            for (let k = 0; k < eCount; k++) {
              earthSum += rod.earthBeads[k].signedValueWhenActive();
            }
            achievableSums.add(heavenVal + earthSum);
          }
        }

        if (!achievableSums.has(rod.targetSum)) {
          // Fallback to guaranteed non-zero achievable sum if ever out of range
          rod.targetSum = rod.earthBeads[0].signedValueWhenActive();
          this.recalculateRod(rod, false);
        }
      });
    }

    loadChamberCipher(level = 1) {
      this.currentLevel = level;
      this.clearTransientState();

      if (level === 1) {
        this.loadIntroductoryLevel1();
      } else {
        this.loadSanctumLevel2();
      }

      this.verifySolvability();
    }

    loadIntroductoryLevel1() {
      this.configureLayout({
        columns: 2,
        width: 390,
        height: 455,
        offsetY: 44
      });

      // Col 0: Target +2 (Achievable via Earth[0] = +2)
      const leftRod = this.rods[0];
      leftRod.heavenBead.polarity = Polarity.YANG;
      leftRod.heavenBead.reset(this.getHeavenRestY(false), this.getHeavenRestY(true));
      const leftPolarities = [Polarity.YANG, Polarity.YANG, Polarity.YIN, Polarity.YANG];
      leftRod.earthBeads.forEach((eb, idx) => {
        eb.polarity = leftPolarities[idx];
        eb.reset(this.getEarthRestY(idx, false), this.getEarthRestY(idx, true));
      });
      leftRod.targetSum = 2;
      this.recalculateRod(leftRod, false);

      // Col 1: Target -2 (Achievable via Earth[0] = -2; locks Stable Bridge with Col 0)
      const rightRod = this.rods[1];
      rightRod.heavenBead.polarity = Polarity.YIN;
      rightRod.heavenBead.reset(this.getHeavenRestY(false), this.getHeavenRestY(true));
      const rightPolarities = [Polarity.YIN, Polarity.YIN, Polarity.YANG, Polarity.YIN];
      rightRod.earthBeads.forEach((eb, idx) => {
        eb.polarity = rightPolarities[idx];
        eb.reset(this.getEarthRestY(idx, false), this.getEarthRestY(idx, true));
      });
      rightRod.targetSum = -2;
      this.recalculateRod(rightRod, false);

      this.selectedRodIndex = 0;
      this.selectedBeadIndex = 1;
      this.syncSelectionFlags();
    }

    loadSanctumLevel2() {
      this.configureLayout({
        columns: 4,
        width: 560,
        height: 455,
        offsetY: 82
      });

      const columnSpecs = [
        {
          // Col 0: Heaven(+5) + Earth[0](+2) + Earth[1](-1) = +6
          heavenPol: Polarity.YANG,
          earthPols: [Polarity.YANG, Polarity.YIN, Polarity.YIN, Polarity.YANG],
          targetSum: 6
        },
        {
          // Col 1: Earth[0](-2) + Earth[1](+1) = -1 (Pairs with Col 0 Earth[0])
          heavenPol: Polarity.YIN,
          earthPols: [Polarity.YIN, Polarity.YANG, Polarity.YIN, Polarity.YANG],
          targetSum: -1
        },
        {
          // Col 2: Earth[0](+2) + Earth[1](+1) + Earth[2](-1) = +2
          heavenPol: Polarity.YANG,
          earthPols: [Polarity.YANG, Polarity.YANG, Polarity.YIN, Polarity.YIN],
          targetSum: 2
        },
        {
          // Col 3: Heaven(-5) + Earth[0](-2) + Earth[1](+1) = -6 (Pairs with Col 2 Earth[0])
          heavenPol: Polarity.YIN,
          earthPols: [Polarity.YIN, Polarity.YANG, Polarity.YANG, Polarity.YIN],
          targetSum: -6
        }
      ];

      this.rods.forEach((rod, cIdx) => {
        const spec = columnSpecs[cIdx];
        rod.impactFlash = 0;
        rod.cushionedFlash = 0;
        rod.balanceFlash = 0;

        rod.heavenBead.polarity = spec.heavenPol;
        rod.heavenBead.reset(this.getHeavenRestY(false), this.getHeavenRestY(true));

        rod.earthBeads.forEach((eb, idx) => {
          eb.polarity = spec.earthPols[idx];
          eb.reset(this.getEarthRestY(idx, false), this.getEarthRestY(idx, true));
        });

        rod.targetSum = spec.targetSum;
        this.recalculateRod(rod, false);
      });

      this.selectedRodIndex = 0;
      this.selectedBeadIndex = 1;
      this.syncSelectionFlags();

      this.spawnCounterweight(1, 9.5);
      this.spawnCounterweight(3, 13.5);
      this.spawnTimer = 5.0;
    }

    // -------------------------------------------------------------------------
    // 2D AABB Rod Bead Chain-Sliding Collision Solver
    // -------------------------------------------------------------------------

    solveRodBeadCollisions(rod) {
      const minGap = 2.0;

      const hb = rod.heavenBead;
      const heavenTopLimit = this.innerTop + hb.ry + 4;
      const heavenBotLimit = this.beamY - this.beamThickness * 0.5 - hb.ry - 2;
      if (hb.y < heavenTopLimit) {
        hb.y = heavenTopLimit;
        if (hb.vy < 0) hb.vy *= -0.25;
      } else if (hb.y > heavenBotLimit) {
        hb.y = heavenBotLimit;
        if (hb.vy > 0) hb.vy *= -0.25;
      }

      const earthTopLimit = this.beamY + this.beamThickness * 0.5 + this.beadRy + 3;
      const earthBotLimit = this.innerBottom - this.beadRy - 4;

      for (let iter = 0; iter < 4; iter++) {
        const first = rod.earthBeads[0];
        if (first.y < earthTopLimit) {
          first.y = earthTopLimit;
          if (first.vy < 0) first.vy *= -0.2;
        }

        const last = rod.earthBeads[rod.earthBeads.length - 1];
        if (last.y > earthBotLimit) {
          last.y = earthBotLimit;
          if (last.vy > 0) last.vy *= -0.2;
        }

        for (let i = 0; i < rod.earthBeads.length - 1; i++) {
          const upper = rod.earthBeads[i];
          const lower = rod.earthBeads[i + 1];

          const boxA = upper.getAABB();
          const boxB = lower.getAABB();
          boxA.y -= minGap * 0.5;
          boxA.h += minGap;
          boxB.y -= minGap * 0.5;
          boxB.h += minGap;

          const col = Collision2D.intersectAABB(boxA, boxB);
          if (col.hit) {
            const pen = col.overlapY;

            const upperPinned = upper.dragging || upper.isLockedInBridge;
            const lowerPinned = lower.dragging || lower.isLockedInBridge;

            if (upperPinned && !lowerPinned) {
              lower.y += pen;
            } else if (lowerPinned && !upperPinned) {
              upper.y -= pen;
            } else if (!upperPinned && !lowerPinned) {
              upper.y -= pen * 0.5;
              lower.y += pen * 0.5;
            }

            const relVy = upper.vy - lower.vy;
            if (relVy > 0) {
              const transfer = relVy * 0.65;
              if (!upperPinned) upper.vy -= transfer * 0.5;
              if (!lowerPinned) lower.vy += transfer * 0.5;
              if (relVy > 55) {
                upper.impactPulse = Math.max(upper.impactPulse, 0.45);
                lower.impactPulse = Math.max(lower.impactPulse, 0.45);
              }
            }
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // Circle-to-Box & AABB Collision Detection for Falling Stone Counterweights
    // -------------------------------------------------------------------------

    evaluateCounterweightCollisions(cw) {
      if (cw.state !== 'FALLING') return false;

      const cwBox = cw.getAABB();
      const rod = this.rods[cw.rodIndex];
      if (!rod) return false;

      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        if (br.leftRodIndex !== cw.rodIndex && br.rightRodIndex !== cw.rodIndex) continue;

        const midY = (br.leftBead.y + br.rightBead.y) * 0.5;
        const bridgeCircle = {
          x: cw.rodX,
          y: midY,
          r: 22
        };

        const hitRes = Collision2D.intersectCircleAABB(bridgeCircle, cwBox);
        if (hitRes.hit) {
          this.onCounterweightHitBridge(cw, br, hitRes.contactX, hitRes.contactY);
          return true;
        }
      }

      for (let b = 0; b < rod.beads.length; b++) {
        const bead = rod.beads[b];
        const beadCircle = bead.getCircleHull();
        const hitRes = Collision2D.intersectCircleAABB(beadCircle, cwBox);

        if (hitRes.hit) {
          if (bead.isLockedInBridge) {
            const br = this.bridges.find((item) => item.id === bead.bridgeId);
            this.onCounterweightHitBridge(cw, br, hitRes.contactX, hitRes.contactY);
          } else {
            this.onCounterweightHitBead(cw, rod, bead, hitRes.contactX, hitRes.contactY);
          }
          return true;
        }
      }

      const headerBox = {
        x: this.x,
        y: this.y,
        w: this.width,
        h: this.frameThickness + this.headerHeight
      };
      const frameHit = Collision2D.intersectAABB(cwBox, headerBox);
      if (frameHit.hit) {
        this.onCounterweightHitFrame(cw, rod, cw.x, this.y);
        return true;
      }

      return false;
    }

    onCounterweightHitBridge(cw, bridge, contactX, contactY) {
      const rod = this.rods[cw.rodIndex];
      rod.cushionedFlash = 1.0;

      if (bridge) {
        bridge.formationFlash = 1.0;
        bridge.leftBead.resistFlash = 1.0;
        bridge.rightBead.resistFlash = 1.0;
        bridge.leftBead.vy += 95;
        bridge.rightBead.vy += 95;
      }

      if (window.JadeAudio) {
        window.JadeAudio.playCounterweightThud(true);
      }

      cw.shatterAt(contactX, contactY, true);
      this.spawnShockwave(contactX, contactY, '#2ee59d', 100);
      this.spawnImpactSparks(contactX, contactY, '#9effd6', 28, -1);
      this.spawnFloatingPopup(
        rod.x,
        contactY - 26,
        'BRIDGE SHIELDED',
        '+75 RESONANCE',
        '#9effd6'
      );

      if (typeof this.onCounterweightImpact === 'function') {
        this.onCounterweightImpact({
          cushioned: true,
          knockedCount: 0,
          rodIndex: cw.rodIndex
        });
      }
    }

    onCounterweightHitBead(cw, rod, struckBead, contactX, contactY) {
      rod.impactFlash = 1.0;
      let knockedCount = 0;

      if (struckBead.deck === 'HEAVEN') {
        if (struckBead.active) {
          struckBead.disruptionShake = 1.0;
          struckBead.setState(false, -360, true);
          knockedCount++;
        } else {
          struckBead.vy += 280;
          struckBead.impactPulse = 1.0;
        }
      }

      for (let b = rod.earthBeads.length - 1; b >= 0; b--) {
        const eb = rod.earthBeads[b];
        if (eb.active && !eb.isLockedInBridge) {
          eb.disruptionShake = 1.0;
          eb.setState(false, 380 + b * 45, true);
          knockedCount++;
        } else if (!eb.isLockedInBridge) {
          eb.vy += 210 + b * 30;
          eb.impactPulse = 0.8;
        }
      }

      if (window.JadeAudio) {
        window.JadeAudio.playCounterweightThud(false);
      }

      this.recalculateRod(rod, true);
      cw.shatterAt(contactX, contactY, false);

      this.spawnShockwave(contactX, contactY, '#ff7b39', 110);
      this.spawnImpactSparks(contactX, contactY, '#ffbe73', 32, 1);

      const dmg = 12 + knockedCount * 4;
      this.spawnFloatingPopup(
        rod.x,
        contactY - 26,
        'COUNTERWEIGHT IMPACT',
        `-${dmg}% STABILITY`,
        '#ff7b54'
      );

      if (typeof this.onCounterweightImpact === 'function') {
        this.onCounterweightImpact({
          cushioned: false,
          knockedCount,
          rodIndex: cw.rodIndex
        });
      }
    }

    onCounterweightHitFrame(cw, rod, contactX, contactY) {
      rod.impactFlash = 0.85;
      rod.beads.forEach((b, idx) => {
        if (!b.isLockedInBridge) {
          b.vy += 165 + idx * 20;
          b.impactPulse = 0.75;
        }
      });

      if (window.JadeAudio) {
        window.JadeAudio.playCounterweightThud(false);
      }

      cw.shatterAt(contactX, contactY, false);
      this.spawnShockwave(contactX, contactY, '#ff7b39', 92);
      this.spawnImpactSparks(contactX, contactY, '#ff995e', 24, -1);
      this.spawnFloatingPopup(
        rod.x,
        contactY + 28,
        'COUNTERWEIGHT IMPACT',
        '-12% STABILITY',
        '#ff7b54'
      );

      if (typeof this.onCounterweightImpact === 'function') {
        this.onCounterweightImpact({
          cushioned: false,
          knockedCount: 0,
          rodIndex: cw.rodIndex
        });
      }
    }

    spawnShockwave(x, y, color, maxRadius = 90) {
      if (this.shockwaves.length > 16) this.shockwaves.shift();
      this.shockwaves.push({
        x,
        y,
        color,
        maxRadius,
        progress: 0
      });
    }

    spawnImpactSparks(x, y, color, count = 24, dirBias = 0) {
      for (let i = 0; i < count; i++) {
        if (this.impactSparks.length > 120) this.impactSparks.shift();
        const angle =
          dirBias < 0
            ? -Math.PI + Math.random() * Math.PI
            : Math.random() * Math.PI * 2;
        const speed = 130 + Math.random() * 320;
        this.impactSparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (dirBias < 0 ? 50 : 0),
          color,
          size: 1.5 + Math.random() * 2.2,
          life: 1.0
        });
      }
    }

    spawnCounterweight(preferredRodIndex = null, customDuration = null) {
      if (this.currentLevel === 1) return false;

      const occupied = new Set(
        this.counterweights.filter((cw) => !cw.isDone).map((cw) => cw.rodIndex)
      );

      let rodIndex = preferredRodIndex;
      if (rodIndex === null || occupied.has(rodIndex)) {
        const candidates = [];
        for (let c = 0; c < this.columns; c++) {
          if (!occupied.has(c)) candidates.push(c);
        }
        if (candidates.length === 0) return false;
        rodIndex = candidates[Math.floor(Math.random() * candidates.length)];
      }

      const rod = this.rods[rodIndex];
      const baseDuration = Math.max(7.5, 11.5 - this.currentLevel * 0.75);
      const crackDuration =
        customDuration !== null
          ? customDuration
          : baseDuration + (Math.random() - 0.5) * 2.0;

      const cw = new StoneCounterweight({
        id: `CW_${Date.now()}_${rodIndex}_${Math.random().toString(36).slice(2, 6)}`,
        rodIndex,
        rodX: rod.x,
        anchorY: this.y - 104,
        defaultImpactY: this.y + 4,
        crackDuration
      });

      this.counterweights.push(cw);
      return true;
    }

    syncSelectionFlags() {
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let b = 0; b < rod.beads.length; b++) {
          rod.beads[b].selected =
            c === this.selectedRodIndex && b === this.selectedBeadIndex;
        }
      }
    }

    spawnSnapRipple(x, y, polarity) {
      if (this.snapRipples.length > 20) this.snapRipples.shift();
      this.snapRipples.push({
        x,
        y,
        polarity,
        progress: 0
      });
    }

    spawnFloatingPopup(x, y, title, subtext = '', color = '#9effd6') {
      if (this.floatingPopups.length > 10) this.floatingPopups.shift();
      this.floatingPopups.push({
        x,
        y,
        title,
        subtext,
        color,
        life: 1.0,
        age: 0
      });
    }

    recalculateRod(rod, triggerPulse = true) {
      const prevSum = rod.currentSum;
      const wasMatched = rod.isMatched;

      let sum = 0;
      for (let i = 0; i < rod.beads.length; i++) {
        sum += rod.beads[i].signedValue;
      }
      rod.currentSum = sum;
      rod.isMatched = rod.currentSum === rod.targetSum;

      if (triggerPulse && prevSum !== sum) {
        rod.sumPulse = 1.0;
      }

      if (triggerPulse && !wasMatched && rod.isMatched) {
        rod.balanceFlash = 1.0;
        this.spawnShockwave(rod.x, this.beamY, '#2ee59d', 64);
        this.spawnImpactSparks(rod.x, this.beamY, '#9effd6', 18, 0);
        this.spawnFloatingPopup(
          rod.x,
          this.innerTop + 26,
          'COLUMN BALANCED',
          '+50 RESONANCE',
          '#2ee59d'
        );
        if (typeof this.onColumnBalanced === 'function') {
          this.onColumnBalanced(rod.index);
        }
      }
    }

    isAllMatched() {
      return this.rods.every((r) => r.isMatched);
    }

    evaluateStableBridges() {
      let newlyFormedCount = 0;

      for (let row = 0; row < 5; row++) {
        for (let c = 0; c < this.columns - 1; c++) {
          const leftRod = this.rods[c];
          const rightRod = this.rods[c + 1];
          const leftBead = leftRod.beads[row];
          const rightBead = rightRod.beads[row];

          if (
            leftBead.active &&
            rightBead.active &&
            !leftBead.isLockedInBridge &&
            !rightBead.isLockedInBridge &&
            leftBead.polarity !== rightBead.polarity
          ) {
            const bridgeId = `B_${c}_${c + 1}_R${row}`;
            leftBead.pairedWith = rightBead;
            rightBead.pairedWith = leftBead;
            leftBead.bridgeId = bridgeId;
            rightBead.bridgeId = bridgeId;
            leftBead.impactPulse = 1.0;
            rightBead.impactPulse = 1.0;

            this.bridges.push({
              id: bridgeId,
              row,
              leftRodIndex: c,
              rightRodIndex: c + 1,
              leftBead,
              rightBead,
              pulse: 0,
              formationFlash: 1.0
            });
            newlyFormedCount++;

            const midX = (leftRod.x + rightRod.x) * 0.5;
            const midY = (leftBead.targetY + rightBead.targetY) * 0.5;
            this.spawnSnapRipple(leftRod.x, leftBead.targetY, leftBead.polarity);
            this.spawnSnapRipple(rightRod.x, rightBead.targetY, rightBead.polarity);
            this.spawnShockwave(midX, midY, '#9effd6', 78);
            this.spawnImpactSparks(midX, midY, '#ffe49e', 22, 0);
            this.spawnFloatingPopup(
              midX,
              midY - 26,
              'BRIDGE LOCKED',
              '+150  •  SHIELD ACTIVE',
              '#ffe49e'
            );
          }
        }
      }

      if (newlyFormedCount > 0) {
        if (window.JadeAudio) {
          window.JadeAudio.playBridgeChime(this.bridges.length);
        }
        if (typeof this.onBridgeFormed === 'function') {
          this.onBridgeFormed(newlyFormedCount, this.bridges.length);
        }
      }

      return newlyFormedCount;
    }

    toggleBead(rodIndex, beadIndex) {
      const rod = this.rods[rodIndex];
      if (!rod) return false;

      if (beadIndex === 0) {
        const hb = rod.heavenBead;
        if (hb.isLockedInBridge) {
          hb.resistFlash = 1.0;
          hb.disruptionShake = 0.55;
          this.spawnFloatingPopup(rod.x, hb.y - 22, 'LOCKED IN BRIDGE', '', '#e3c778');
          return false;
        }
        const nextState = !hb.active;
        hb.setState(nextState, nextState ? 220 : -220, true);
        this.spawnSnapRipple(rod.x, hb.targetY, hb.polarity);
        this.recalculateRod(rod, true);
        this.evaluateStableBridges();
        return true;
      }

      const earthIdx = beadIndex - 1;
      const eb = rod.earthBeads[earthIdx];
      if (!eb) return false;

      if (eb.isLockedInBridge) {
        eb.resistFlash = 1.0;
        eb.disruptionShake = 0.55;
        this.spawnFloatingPopup(rod.x, eb.y - 22, 'LOCKED IN BRIDGE', '', '#e3c778');
        return false;
      }

      const activating = !eb.active;
      if (activating) {
        for (let k = 0; k <= earthIdx; k++) {
          if (!rod.earthBeads[k].isLockedInBridge) {
            rod.earthBeads[k].setState(true, -230 - (earthIdx - k) * 35, true);
          }
        }
      } else {
        const lockedBelow = rod.earthBeads
          .slice(earthIdx + 1)
          .some((lower) => lower.isLockedInBridge);
        if (lockedBelow) {
          eb.resistFlash = 1.0;
          eb.disruptionShake = 0.55;
          this.spawnFloatingPopup(rod.x, eb.y - 22, 'SUPPORTING BRIDGE', '', '#e3c778');
          return false;
        }
        for (let k = earthIdx; k < rod.earthBeads.length; k++) {
          if (!rod.earthBeads[k].isLockedInBridge) {
            rod.earthBeads[k].setState(false, 230 + (k - earthIdx) * 35, true);
          }
        }
      }

      this.spawnSnapRipple(rod.x, eb.targetY, eb.polarity);
      this.recalculateRod(rod, true);
      this.evaluateStableBridges();
      return true;
    }

    moveSelectionColumn(delta) {
      this.selectedRodIndex =
        (this.selectedRodIndex + delta + this.columns) % this.columns;
      this.syncSelectionFlags();
    }

    moveSelectionBead(delta) {
      const totalBeadsPerRod = 5;
      this.selectedBeadIndex =
        (this.selectedBeadIndex + delta + totalBeadsPerRod) % totalBeadsPerRod;
      this.syncSelectionFlags();
    }

    activateSelectedBead() {
      return this.toggleBead(this.selectedRodIndex, this.selectedBeadIndex);
    }

    handlePointerDown(px, py) {
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let b = 0; b < rod.beads.length; b++) {
          const bead = rod.beads[b];
          if (bead.hitTest(px, py, rod.x)) {
            this.selectedRodIndex = c;
            this.selectedBeadIndex = b;
            this.syncSelectionFlags();

            if (bead.isLockedInBridge) {
              bead.resistFlash = 1.0;
              bead.disruptionShake = 0.55;
              this.spawnFloatingPopup(rod.x, bead.y - 22, 'LOCKED IN BRIDGE', '', '#e3c778');
              return false;
            }

            if (b > 0 && bead.active) {
              const lockedBelow = rod.earthBeads
                .slice(b)
                .some((lower) => lower.isLockedInBridge);
              if (lockedBelow) {
                bead.resistFlash = 1.0;
                bead.disruptionShake = 0.55;
                this.spawnFloatingPopup(rod.x, bead.y - 22, 'SUPPORTING BRIDGE', '', '#e3c778');
                return false;
              }
            }

            const minY = Math.min(bead.restY, bead.activeY);
            const maxY = Math.max(bead.restY, bead.activeY);

            bead.dragging = true;
            this.dragState = {
              rodIndex: c,
              beadIndex: b,
              bead,
              startPointerY: py,
              startBeadY: bead.y,
              lastTickY: 0,
              restY: bead.restY,
              activeY: bead.activeY,
              initialActive: bead.active,
              minY,
              maxY,
              movedDistance: 0
            };
            return true;
          }
        }
      }
      return false;
    }

    handlePointerMove(px, py) {
      if (this.dragState) {
        const ds = this.dragState;
        const deltaY = py - ds.startPointerY;
        ds.movedDistance = Math.max(ds.movedDistance, Math.abs(deltaY));

        if (window.JadeAudio && Math.abs(deltaY - ds.lastTickY) >= 14) {
          ds.lastTickY = deltaY;
          window.JadeAudio.playBeadSlideTick();
        }

        const clampedY = Math.max(ds.minY, Math.min(ds.maxY, ds.startBeadY + deltaY));
        ds.bead.y = clampedY;
        ds.bead.vy = 0;

        if (ds.beadIndex > 0) {
          this.coupleEarthBeadDrag(ds.rodIndex, ds.beadIndex - 1);
          this.solveRodBeadCollisions(this.rods[ds.rodIndex]);
        }
        return true;
      }

      this.hoveredBead = null;
      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let b = 0; b < rod.beads.length; b++) {
          const bead = rod.beads[b];
          bead.hover = false;
          if (bead.hitTest(px, py, rod.x)) {
            bead.hover = true;
            this.hoveredBead = bead;
          }
        }
      }
      return this.hoveredBead !== null;
    }

    coupleEarthBeadDrag(rodIndex, draggedEarthIdx) {
      const rod = this.rods[rodIndex];
      const step = this.beadStep;

      for (let k = draggedEarthIdx - 1; k >= 0; k--) {
        const upper = rod.earthBeads[k];
        if (upper.isLockedInBridge) continue;
        const lowerY = rod.earthBeads[k + 1].y;
        const maxAllowedY = lowerY - step;
        upper.dragging = true;
        upper.y = Math.min(upper.restY, Math.max(upper.activeY, Math.min(upper.y, maxAllowedY)));
      }

      for (let k = draggedEarthIdx + 1; k < rod.earthBeads.length; k++) {
        const lower = rod.earthBeads[k];
        if (lower.isLockedInBridge) continue;
        const upperY = rod.earthBeads[k - 1].y;
        const minAllowedY = upperY + step;
        lower.dragging = true;
        lower.y = Math.max(lower.activeY, Math.min(lower.restY, Math.max(lower.y, minAllowedY)));
      }
    }

    handlePointerUp() {
      if (!this.dragState) return false;

      const ds = this.dragState;
      const rod = this.rods[ds.rodIndex];
      this.dragState = null;

      rod.beads.forEach((b) => {
        b.dragging = false;
      });

      if (ds.movedDistance < 6) {
        return this.toggleBead(ds.rodIndex, ds.beadIndex);
      }

      const midY = (ds.restY + ds.activeY) * 0.5;
      const shouldActivate =
        ds.bead.deck === 'HEAVEN' ? ds.bead.y >= midY : ds.bead.y <= midY;

      if (ds.beadIndex === 0) {
        const impulse = shouldActivate ? 175 : -175;
        ds.bead.setState(shouldActivate, impulse, true);
      } else {
        const earthIdx = ds.beadIndex - 1;
        if (shouldActivate) {
          for (let k = 0; k <= earthIdx; k++) {
            if (!rod.earthBeads[k].isLockedInBridge) {
              rod.earthBeads[k].setState(true, -180 - (earthIdx - k) * 25, true);
            }
          }
          for (let k = earthIdx + 1; k < rod.earthBeads.length; k++) {
            const eb = rod.earthBeads[k];
            if (!eb.isLockedInBridge) {
              eb.setState(eb.active, 0, false);
            }
          }
        } else {
          for (let k = earthIdx; k < rod.earthBeads.length; k++) {
            if (!rod.earthBeads[k].isLockedInBridge) {
              rod.earthBeads[k].setState(false, 180 + (k - earthIdx) * 25, true);
            }
          }
          for (let k = 0; k < earthIdx; k++) {
            const eb = rod.earthBeads[k];
            if (!eb.isLockedInBridge) {
              eb.setState(eb.active, 0, false);
            }
          }
        }
      }

      this.spawnSnapRipple(rod.x, ds.bead.targetY, ds.bead.polarity);
      this.recalculateRod(rod, true);
      this.evaluateStableBridges();
      return true;
    }

    update(dt, isLockedOut = false) {
      this.pulsePhase += dt * 2.6;

      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];

        for (let i = 0; i < rod.beads.length; i++) {
          rod.beads[i].update(dt);
        }

        this.solveRodBeadCollisions(rod);

        if (rod.sumPulse > 0) {
          rod.sumPulse = Math.max(0, rod.sumPulse - dt * 3.5);
        }
        if (rod.balanceFlash > 0) {
          rod.balanceFlash = Math.max(0, rod.balanceFlash - dt * 2.0);
        }
        if (rod.impactFlash > 0) {
          rod.impactFlash = Math.max(0, rod.impactFlash - dt * 2.2);
        }
        if (rod.cushionedFlash > 0) {
          rod.cushionedFlash = Math.max(0, rod.cushionedFlash - dt * 2.2);
        }

        const targetGlow = rod.isMatched ? 1 : 0;
        rod.matchGlow += (targetGlow - rod.matchGlow) * Math.min(1, dt * 8);
      }

      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        br.pulse += dt * 4.2;
        if (br.formationFlash > 0) {
          br.formationFlash = Math.max(0, br.formationFlash - dt * 2.0);
        }
      }

      for (let i = this.snapRipples.length - 1; i >= 0; i--) {
        this.snapRipples[i].progress += dt * 3.8;
        if (this.snapRipples[i].progress >= 1) {
          this.snapRipples.splice(i, 1);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        this.shockwaves[i].progress += dt * 2.6;
        if (this.shockwaves[i].progress >= 1) {
          this.shockwaves.splice(i, 1);
        }
      }

      for (let i = this.impactSparks.length - 1; i >= 0; i--) {
        const sp = this.impactSparks[i];
        sp.prevX = sp.x;
        sp.prevY = sp.y;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 520 * dt;
        sp.vx *= 0.96;
        sp.life -= dt * 2.1;
        if (sp.life <= 0) {
          this.impactSparks.splice(i, 1);
        }
      }

      for (let i = this.floatingPopups.length - 1; i >= 0; i--) {
        const pop = this.floatingPopups[i];
        pop.age += dt;
        pop.y -= 28 * dt;
        pop.life -= dt * 0.78;
        if (pop.life <= 0) {
          this.floatingPopups.splice(i, 1);
        }
      }

      if (!isLockedOut && this.currentLevel > 1) {
        const maxConcurrent = Math.min(
          3,
          this.currentLevel === 2 ? 2 : 1 + Math.floor(this.currentLevel / 2)
        );
        const activeCws = this.counterweights.filter(
          (cw) => cw.state === 'CRACKING' || cw.state === 'WARNING' || cw.state === 'FALLING'
        );

        if (activeCws.length < maxConcurrent) {
          this.spawnTimer -= dt;
          if (this.spawnTimer <= 0) {
            this.spawnCounterweight();
            this.spawnTimer =
              this.currentLevel === 2 ? 5.2 : Math.max(4.0, 8.0 - this.currentLevel * 0.65);
          }
        }
      }

      for (let i = this.counterweights.length - 1; i >= 0; i--) {
        const cw = this.counterweights[i];
        cw.update(dt);
        if (cw.state === 'FALLING') {
          this.evaluateCounterweightCollisions(cw);
        }
        if (cw.isDone) {
          cw.clearParticles();
          this.counterweights.splice(i, 1);
        }
      }
    }

    render(ctx, horrorLevel = 0, runeFlickerAlpha = 1.0) {
      ctx.save();

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#070c0a';
      this.roundRectPath(ctx, this.x, this.y, this.width, this.height, 12);
      ctx.fill();
      ctx.restore();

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

      this.renderBackplateEtchings(ctx, horrorLevel, runeFlickerAlpha);
      this.renderRodsAndColumnAuras(ctx);
      this.renderDragSnapGuides(ctx);
      this.renderSnapRipples(ctx);
      this.renderCarvedJadeFrame(ctx, horrorLevel, runeFlickerAlpha);
      this.renderTargetSumHeader(ctx, horrorLevel, runeFlickerAlpha);
      this.renderCurrentSumFooter(ctx);
      this.renderReckoningBar(ctx);
      this.renderStableBridges(ctx);
      this.renderAllBeads(ctx, horrorLevel);

      if (this.currentLevel === 1) {
        this.renderLevel1DiegeticHints(ctx);
      }

      this.renderCounterweights(ctx);
      this.renderShockwavesAndSparks(ctx);
      this.renderFloatingPopups(ctx);

      ctx.restore();
    }

    renderLevel1DiegeticHints(ctx) {
      const pulse = 0.55 + 0.45 * Math.sin(this.pulsePhase * 1.4);
      const bob = Math.sin(this.pulsePhase * 2.0) * 4;

      ctx.save();

      const leftMarginX = this.x - 18;
      const headerMidY = this.y + this.frameThickness + this.headerHeight * 0.45;
      const footerMidY = this.innerBottom + this.footerHeight * 0.55;

      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      ctx.font = '700 11px monospace';
      ctx.fillStyle = `rgba(227, 199, 114, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
      ctx.fillText('TARGET SUM ▸', leftMarginX, headerMidY);

      ctx.fillStyle = `rgba(46, 229, 157, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
      ctx.fillText('COLUMN SUM ▸', leftMarginX, footerMidY);

      const rightMarginX = this.x + this.width + 18;
      ctx.textAlign = 'left';
      ctx.font = '600 11px monospace';
      ctx.fillStyle = `rgba(158, 255, 214, ${(0.65 + 0.25 * pulse).toFixed(3)})`;
      ctx.fillText('◂ SLIDE BEADS TO GOLD BAR', rightMarginX, this.beamY - 10);
      ctx.fillStyle = 'rgba(138, 166, 155, 0.85)';
      ctx.fillText('  DRAG / CLICK  OR  [WASD + SPACE]', rightMarginX, this.beamY + 10);

      this.rods.forEach((rod, cIdx) => {
        if (rod.isMatched) return;

        const targetBead = rod.earthBeads[0];
        const arrowX = cIdx === 0 ? rod.x - this.beadRx - 16 : rod.x + this.beadRx + 16;
        const startY = targetBead.y - 4 + bob;
        const endY = this.beamY + this.beamThickness * 0.5 + 16 + bob;

        ctx.save();
        ctx.strokeStyle = `rgba(46, 229, 157, ${(0.55 + 0.4 * pulse).toFixed(3)})`;
        ctx.fillStyle = `rgba(158, 255, 214, ${(0.7 + 0.3 * pulse).toFixed(3)})`;
        ctx.shadowColor = 'rgba(46, 229, 157, 0.85)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);

        ctx.beginPath();
        ctx.moveTo(arrowX, startY);
        ctx.lineTo(arrowX, endY);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(arrowX, endY - 7);
        ctx.lineTo(arrowX - 5, endY + 2);
        ctx.lineTo(arrowX + 5, endY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      const matchedCount = this.rods.filter((r) => r.isMatched).length;
      ctx.textAlign = 'center';
      ctx.font = '600 12px monospace';
      ctx.fillStyle = `rgba(158, 255, 214, ${(0.7 + 0.3 * pulse).toFixed(3)})`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 6;

      const promptText =
        matchedCount === 0
          ? 'SLIDE THE +2 AND -2 BEADS UP TO THE CENTER BEAM TO MATCH BOTH TARGET SUMS'
          : 'ONE NODE ALIGNED — SLIDE THE REMAINING BEAD TO FORM A STABLE JADE BRIDGE';
      ctx.fillText(promptText, LOGICAL_WIDTH / 2, this.y + this.height + 24);

      ctx.restore();
    }

    renderShockwavesAndSparks(ctx) {
      if (this.shockwaves.length === 0 && this.impactSparks.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        const ease = 1 - Math.pow(1 - sw.progress, 3);
        const radius = 12 + ease * sw.maxRadius;
        const alpha = Math.max(0, 1 - sw.progress);

        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 3.5 * (1 - sw.progress);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = 1.5 * (1 - sw.progress);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = 0; i < this.impactSparks.length; i++) {
        const sp = this.impactSparks[i];
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.prevX, sp.prevY);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }

      ctx.restore();
    }

    renderCounterweights(ctx) {
      if (this.counterweights.length === 0) return;

      const beamY = this.y - 104;
      const beamLeft = this.innerLeft + 18;
      const beamRight = this.innerRight - 18;

      ctx.save();
      ctx.fillStyle = '#111c18';
      ctx.strokeStyle = '#5c4922';
      ctx.lineWidth = 1.5;
      ctx.fillRect(beamLeft, beamY - 4, beamRight - beamLeft, 8);
      ctx.strokeRect(beamLeft, beamY - 4, beamRight - beamLeft, 8);
      ctx.restore();

      for (let i = 0; i < this.counterweights.length; i++) {
        this.counterweights[i].render(ctx);
      }
    }

    renderStableBridges(ctx) {
      if (this.bridges.length === 0) return;

      ctx.save();

      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        const x1 = this.rods[br.leftRodIndex].x;
        const x2 = this.rods[br.rightRodIndex].x;
        const y1 = br.leftBead.y;
        const y2 = br.rightBead.y;
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;

        const leftIsYin = br.leftBead.polarity === Polarity.YIN;
        const leftColor = leftIsYin ? 'rgba(46, 229, 215, 0.95)' : 'rgba(255, 118, 64, 0.95)';
        const rightColor = leftIsYin ? 'rgba(255, 118, 64, 0.95)' : 'rgba(46, 229, 215, 0.95)';

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const beamAura = ctx.createLinearGradient(x1, y1, x2, y2);
        beamAura.addColorStop(0.0, leftColor);
        beamAura.addColorStop(0.5, 'rgba(130, 255, 200, 1.0)');
        beamAura.addColorStop(1.0, rightColor);

        const waveThickness = 11 + Math.sin(br.pulse) * 2.5 + br.formationFlash * 8;
        ctx.strokeStyle = beamAura;
        ctx.lineWidth = waveThickness;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(46, 229, 157, 0.9)';
        ctx.shadowBlur = 16;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();

        const lockLeft = x1 + this.beadRx - 4;
        const lockRight = x2 - this.beadRx + 4;
        const lockWidth = Math.max(10, lockRight - lockLeft);
        const lockHeight = 8;

        ctx.fillStyle = '#0e1f19';
        ctx.strokeStyle = '#c8a962';
        ctx.lineWidth = 1.4;
        ctx.fillRect(lockLeft, midY - lockHeight / 2, lockWidth, lockHeight);
        ctx.strokeRect(lockLeft, midY - lockHeight / 2, lockWidth, lockHeight);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = '#d6fff0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const steps = 12;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = x1 + (x2 - x1) * t;
          const envelope = Math.sin(t * Math.PI);
          const py = y1 + (y2 - y1) * t + Math.sin(t * Math.PI * 3 - br.pulse * 2) * 3.5 * envelope;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        const sparkT = 0.5 + 0.42 * Math.sin(br.pulse * 1.3);
        const sparkX = x1 + (x2 - x1) * sparkT;
        const sparkY = y1 + (y2 - y1) * sparkT;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sparkX, sparkY, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = '#142e24';
        ctx.strokeStyle = '#2ee59d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(midX, midY - 9);
        ctx.lineTo(midX + 9, midY);
        ctx.lineTo(midX, midY + 9);
        ctx.lineTo(midX - 9, midY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 10px serif';
        ctx.fillStyle = '#ffe49e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('合', midX, midY + 0.5);
        ctx.restore();
      }

      ctx.restore();
    }

    renderFloatingPopups(ctx) {
      if (this.floatingPopups.length === 0) return;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < this.floatingPopups.length; i++) {
        const pop = this.floatingPopups[i];
        const alpha = Math.max(0, Math.min(1, pop.life * 1.35));
        const popScale =
          pop.age < 0.14
            ? 0.72 + (pop.age / 0.14) * 0.36
            : 1.08 - Math.min(0.08, (pop.age - 0.14) * 0.4);

        ctx.save();
        ctx.translate(pop.x, pop.y);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;

        ctx.font = '700 11px monospace';
        const titleW = ctx.measureText(pop.title).width;
        const subW = pop.subtext ? ctx.measureText(pop.subtext).width : 0;
        const boxW = Math.max(titleW, subW) + 18;
        const boxH = pop.subtext ? 32 : 20;

        ctx.fillStyle = 'rgba(6, 12, 10, 0.88)';
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 1.2;
        this.roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pop.color;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 4;
        ctx.fillText(pop.title, 0, pop.subtext ? -6 : 0.5);

        if (pop.subtext) {
          ctx.font = '600 9.5px monospace';
          ctx.fillStyle = '#e2ece8';
          ctx.fillText(pop.subtext, 0, 7.5);
        }

        ctx.restore();
      }

      ctx.restore();
    }

    renderBackplateEtchings(ctx, horrorLevel, runeFlickerAlpha) {
      ctx.save();
      const centerX = this.x + this.width / 2;
      const centerY = (this.innerTop + this.innerBottom) / 2;

      ctx.strokeStyle =
        horrorLevel > 0
          ? `rgba(217, 78, 78, ${(0.05 + horrorLevel * 0.08 * runeFlickerAlpha).toFixed(3)})`
          : 'rgba(46, 229, 157, 0.05)';
      ctx.lineWidth = 1.5;
      [75, 130, 185].forEach((r) => {
        if (r * 2 < this.width - 40) {
          ctx.beginPath();
          ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      });

      ctx.font = '600 22px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      this.rods.forEach((rod) => {
        if (rod.matchGlow > 0.05) {
          ctx.fillStyle = `rgba(46, 229, 157, ${(0.08 + rod.matchGlow * 0.14).toFixed(3)})`;
        } else if (horrorLevel > 0) {
          ctx.fillStyle = `rgba(225, 85, 85, ${(0.08 + horrorLevel * 0.14 * runeFlickerAlpha).toFixed(3)})`;
        } else {
          ctx.fillStyle = 'rgba(118, 145, 134, 0.07)';
        }
        ctx.fillText(rod.rune, rod.x, (this.innerTop + this.beamY) * 0.5);
      });

      ctx.restore();
    }

    renderRodsAndColumnAuras(ctx) {
      const deckHeight = this.innerBottom - this.innerTop;

      this.rods.forEach((rod, cIdx) => {
        const isSelectedCol = cIdx === this.selectedRodIndex;

        if (isSelectedCol) {
          const selGrad = ctx.createLinearGradient(
            rod.x - 34,
            this.innerTop,
            rod.x + 34,
            this.innerTop
          );
          selGrad.addColorStop(0, 'rgba(46, 229, 157, 0)');
          selGrad.addColorStop(0.5, 'rgba(46, 229, 157, 0.09)');
          selGrad.addColorStop(1, 'rgba(46, 229, 157, 0)');
          ctx.fillStyle = selGrad;
          ctx.fillRect(rod.x - 34, this.innerTop, 68, deckHeight);
        }

        if (rod.matchGlow > 0.01) {
          const auraGrad = ctx.createLinearGradient(
            rod.x - 34,
            this.innerTop,
            rod.x + 34,
            this.innerTop
          );
          const alpha = (0.28 * rod.matchGlow + rod.balanceFlash * 0.25).toFixed(3);
          auraGrad.addColorStop(0, 'rgba(46, 229, 157, 0)');
          auraGrad.addColorStop(0.5, `rgba(46, 229, 157, ${alpha})`);
          auraGrad.addColorStop(1, 'rgba(46, 229, 157, 0)');
          ctx.fillStyle = auraGrad;
          ctx.fillRect(rod.x - 34, this.innerTop, 68, deckHeight);
        }

        if (rod.impactFlash > 0.01) {
          ctx.fillStyle = `rgba(255, 92, 56, ${(0.38 * rod.impactFlash).toFixed(3)})`;
          ctx.fillRect(rod.x - 30, this.innerTop, 60, deckHeight);
        }

        if (rod.cushionedFlash > 0.01) {
          ctx.fillStyle = `rgba(46, 229, 157, ${(0.35 * rod.cushionedFlash).toFixed(3)})`;
          ctx.fillRect(rod.x - 30, this.innerTop, 60, deckHeight);
        }

        const rodWidth = 7;
        const rodGrad = ctx.createLinearGradient(
          rod.x - rodWidth / 2,
          0,
          rod.x + rodWidth / 2,
          0
        );
        rodGrad.addColorStop(0.0, '#0a1410');
        rodGrad.addColorStop(0.35, rod.isMatched ? '#36d695' : isSelectedCol ? '#326652' : '#254a3c');
        rodGrad.addColorStop(0.65, rod.isMatched ? '#8effcf' : isSelectedCol ? '#68b899' : '#4a7c68');
        rodGrad.addColorStop(1.0, '#08100d');

        ctx.fillStyle = rodGrad;
        ctx.fillRect(rod.x - rodWidth / 2, this.innerTop, rodWidth, deckHeight);

        ctx.fillStyle = rod.isMatched ? '#2ee59d' : isSelectedCol ? '#d9b86c' : '#8c7238';
        ctx.fillRect(rod.x - 6, this.innerTop, 12, 4);
        ctx.fillRect(rod.x - 6, this.innerBottom - 4, 12, 4);
      });
    }

    renderDragSnapGuides(ctx) {
      if (!this.dragState) return;
      const ds = this.dragState;
      const rod = this.rods[ds.rodIndex];
      const midY = (ds.restY + ds.activeY) * 0.5;
      const willActivate =
        ds.bead.deck === 'HEAVEN' ? ds.bead.y >= midY : ds.bead.y <= midY;

      ctx.save();
      [
        { slotY: ds.restY, targeted: !willActivate },
        { slotY: ds.activeY, targeted: willActivate }
      ].forEach(({ slotY, targeted }) => {
        ctx.strokeStyle = targeted
          ? 'rgba(158, 255, 214, 0.95)'
          : 'rgba(46, 229, 157, 0.32)';
        ctx.setLineDash(targeted ? [] : [4, 4]);
        ctx.lineWidth = targeted ? 2.2 : 1.2;
        if (targeted) {
          ctx.shadowColor = 'rgba(46, 229, 157, 0.85)';
          ctx.shadowBlur = 10;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.ellipse(rod.x, slotY, this.beadRx + 3, this.beadRy + 1, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    renderSnapRipples(ctx) {
      if (this.snapRipples.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < this.snapRipples.length; i++) {
        const rip = this.snapRipples[i];
        const ease = 1 - Math.pow(1 - rip.progress, 3);
        const alpha = (1 - rip.progress) * 0.7;
        const rx = this.beadRx + ease * 24;
        const ry = this.beadRy + ease * 12;

        ctx.strokeStyle =
          rip.polarity === Polarity.YIN
            ? `rgba(46, 229, 215, ${alpha.toFixed(3)})`
            : `rgba(255, 145, 70, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2 * (1 - rip.progress);
        ctx.beginPath();
        ctx.ellipse(rip.x, rip.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    renderCarvedJadeFrame(ctx, horrorLevel, runeFlickerAlpha) {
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

      ctx.strokeStyle =
        horrorLevel > 0
          ? `rgba(217, 78, 78, ${(0.35 + horrorLevel * 0.45 * runeFlickerAlpha).toFixed(3)})`
          : 'rgba(125, 245, 192, 0.35)';
      ctx.lineWidth = 2;
      this.roundRectPath(ctx, this.x + 1, this.y + 1, this.width - 2, this.height - 2, 11);
      ctx.stroke();

      this.renderFrameEtchedRunes(ctx, horrorLevel, runeFlickerAlpha);

      ctx.restore();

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

    renderFrameEtchedRunes(ctx, horrorLevel, runeFlickerAlpha) {
      const glowPulse = (0.45 + Math.sin(this.pulsePhase) * 0.18) * runeFlickerAlpha;
      ctx.save();
      ctx.strokeStyle =
        horrorLevel > 0
          ? `rgba(225, 78, 78, ${Math.min(1, glowPulse + horrorLevel * 0.35).toFixed(3)})`
          : `rgba(46, 229, 157, ${glowPulse.toFixed(3)})`;
      ctx.lineWidth = 1;

      const leftMid = this.x + this.frameThickness * 0.5;
      const rightMid = this.x + this.width - this.frameThickness * 0.5;
      [leftMid, rightMid].forEach((mx) => {
        ctx.beginPath();
        ctx.moveTo(mx, this.y + 36);
        ctx.lineTo(mx, this.y + this.height - 36);
        ctx.stroke();

        for (let py = this.y + 75; py <= this.y + this.height - 75; py += 64) {
          ctx.fillStyle =
            horrorLevel > 0
              ? `rgba(225, 78, 78, ${(glowPulse * 0.95).toFixed(3)})`
              : `rgba(46, 229, 157, ${(glowPulse * 0.85).toFixed(3)})`;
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
      ctx.fillStyle =
        horrorLevel > 0
          ? `rgba(255, 145, 130, ${Math.min(1, glowPulse + 0.25).toFixed(3)})`
          : `rgba(46, 229, 157, ${(glowPulse + 0.15).toFixed(3)})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const footerCaption =
        this.currentLevel === 1
          ? '❖  OUTER TERRACE  •  G0744  ❖'
          : `❖  INNER SANCTUM  •  BRIDGES SHIELD (${this.bridges.length} LOCKED)  ❖`;
      ctx.fillText(footerCaption, this.x + this.width / 2, bottomMidY);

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

    renderTargetSumHeader(ctx, horrorLevel, runeFlickerAlpha) {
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

      const slotW = 64;
      const slotH = 42;

      this.rods.forEach((rod, cIdx) => {
        const sx = rod.x - slotW / 2;
        const sy = headerTop + 3;
        const matched = rod.isMatched;
        const isSelectedCol = cIdx === this.selectedRodIndex;
        const isNegTarget = rod.targetSum < 0;
        const absTarget = Math.min(9, Math.abs(rod.targetSum));

        if (matched) {
          const emeraldGrad = ctx.createLinearGradient(sx, sy, sx, sy + slotH);
          emeraldGrad.addColorStop(0.0, '#104f36');
          emeraldGrad.addColorStop(1.0, '#1b7a54');
          ctx.fillStyle = emeraldGrad;
        } else {
          ctx.fillStyle = 'rgba(13, 23, 19, 0.96)';
        }

        this.roundRectPath(ctx, sx, sy, slotW, slotH, 5);
        ctx.fill();

        ctx.strokeStyle = matched
          ? '#2ee59d'
          : isSelectedCol
            ? '#e3c778'
            : isNegTarget
              ? 'rgba(46, 229, 200, 0.5)'
              : 'rgba(245, 128, 72, 0.5)';
        ctx.lineWidth = matched || isSelectedCol ? 2.0 : 1;
        ctx.stroke();

        if (matched) {
          ctx.save();
          ctx.shadowColor = 'rgba(46, 229, 157, 0.9)';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = '#9effd6';
          ctx.stroke();
          ctx.restore();
        }

        const numeral = IMPERIAL_DIGITS[absTarget] || '零';
        ctx.save();
        if (!matched && horrorLevel > 0) {
          ctx.globalAlpha = runeFlickerAlpha;
        }
        ctx.font = '700 18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? '#c4ffe6' : isNegTarget ? '#4df0dc' : '#ff995e';
        ctx.shadowColor = matched
          ? 'rgba(46, 229, 157, 0.95)'
          : isNegTarget
            ? 'rgba(46, 229, 200, 0.5)'
            : 'rgba(255, 118, 64, 0.5)';
        ctx.shadowBlur = matched ? 10 : 5;
        ctx.fillText(numeral, rod.x - 14, sy + slotH * 0.5 + 1);
        ctx.restore();

        const signedStr = rod.targetSum > 0 ? `+${rod.targetSum}` : `${rod.targetSum}`;
        ctx.font = '700 13px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? '#ffffff' : isNegTarget ? '#8af7ea' : '#ffc299';
        ctx.fillText(signedStr, rod.x + 14, sy + slotH * 0.5 + 1);
      });

      ctx.restore();
    }

    renderCurrentSumFooter(ctx) {
      const footerTop = this.innerBottom;
      const footerHeight = this.footerHeight;

      ctx.save();

      ctx.fillStyle = '#070c0a';
      ctx.fillRect(this.innerLeft, footerTop, this.innerRight - this.innerLeft, footerHeight);

      const trimGrad = ctx.createLinearGradient(this.innerLeft, 0, this.innerRight, 0);
      trimGrad.addColorStop(0.0, '#59451b');
      trimGrad.addColorStop(0.5, '#b89852');
      trimGrad.addColorStop(1.0, '#59451b');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(this.innerLeft, footerTop, this.innerRight - this.innerLeft, 3);

      const slotW = 64;
      const slotH = 34;

      this.rods.forEach((rod, cIdx) => {
        const sx = rod.x - slotW / 2;
        const sy = footerTop + 6;
        const matched = rod.isMatched;
        const isSelectedCol = cIdx === this.selectedRodIndex;
        const sum = rod.currentSum;

        const scale = 1 + rod.sumPulse * 0.14 + rod.balanceFlash * 0.1;

        ctx.save();
        ctx.translate(rod.x, sy + slotH / 2);
        ctx.scale(scale, scale);
        ctx.translate(-rod.x, -(sy + slotH / 2));

        if (matched) {
          const emeraldGrad = ctx.createLinearGradient(sx, sy, sx, sy + slotH);
          emeraldGrad.addColorStop(0.0, '#135c3f');
          emeraldGrad.addColorStop(1.0, '#229668');
          ctx.fillStyle = emeraldGrad;
        } else {
          ctx.fillStyle =
            sum < 0
              ? 'rgba(10, 32, 32, 0.95)'
              : sum > 0
                ? 'rgba(36, 16, 14, 0.95)'
                : 'rgba(12, 20, 17, 0.95)';
        }

        this.roundRectPath(ctx, sx, sy, slotW, slotH, 5);
        ctx.fill();

        ctx.strokeStyle = matched
          ? '#2ee59d'
          : isSelectedCol
            ? '#e3c778'
            : sum < 0
              ? 'rgba(46, 229, 200, 0.45)'
              : sum > 0
                ? 'rgba(255, 118, 64, 0.45)'
                : 'rgba(118, 145, 134, 0.25)';
        ctx.lineWidth = matched || isSelectedCol ? 2.0 : 1;
        ctx.stroke();

        if (matched) {
          ctx.save();
          ctx.shadowColor = 'rgba(46, 229, 157, 0.95)';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = '#9effd6';
          ctx.stroke();
          ctx.restore();
        }

        const formattedSum = sum > 0 ? `+${sum}` : `${sum}`;
        const displayLabel = matched ? `${formattedSum} ✓` : formattedSum;

        ctx.font = '700 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (matched) {
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(46, 229, 157, 0.95)';
          ctx.shadowBlur = 8;
        } else if (sum < 0) {
          ctx.fillStyle = '#4df0dc';
        } else if (sum > 0) {
          ctx.fillStyle = '#ff995e';
        } else {
          ctx.fillStyle = '#769186';
        }

        ctx.fillText(displayLabel, rod.x, sy + slotH * 0.5 + 1);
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

    renderAllBeads(ctx, horrorLevel) {
      const overlayBeads = [];

      for (let c = 0; c < this.rods.length; c++) {
        const rod = this.rods[c];
        for (let i = 0; i < rod.beads.length; i++) {
          const bead = rod.beads[i];
          if (bead.hover || bead.selected || bead.dragging) {
            overlayBeads.push({ bead, rodX: rod.x });
          } else {
            bead.render(ctx, rod.x, this.pulsePhase, horrorLevel);
          }
        }
      }

      for (let i = 0; i < overlayBeads.length; i++) {
        const { bead, rodX } = overlayBeads[i];
        bead.render(ctx, rodX, this.pulsePhase, horrorLevel);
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

  class JadeAbacusEngine {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      this.ctx = this.canvas.getContext('2d', { alpha: false });

      this.currentState = GameState.MENU;
      this.previousState = null;

      this.lastTimestamp = 0;
      this.accumulator = 0;
      this.elapsedTime = 0;
      this.rafId = null;

      // Core Game Session Telemetry (Stage I: Outer Terrace -> Stage II: Inner Sanctum)
      this.session = {
        level: 1,
        maxLevels: 2,
        score: 0,
        integrity: 100,
        failureReason:
          'THE IMPERIAL SCROLL ROLLED SHUT BEFORE ALL NODES MATCHED THEIR TARGET SUMS.'
      };

      this.cameraShake = new CameraShake();
      this.sanctumTransitionAlpha = 0;

      // Ledger Lock Countdown & Psychological Horror Escalation System
      this.ledger = new LedgerLockSystem();
      this.ledger.onSlamImpact = () => {
        this.cameraShake.addTrauma(1.45);
        this.session.integrity = 0;
        this.updateHUD();
      };
      this.ledger.onSlamComplete = () => {
        this.setState(GameState.GAME_OVER);
      };

      this.abacus = new JadeAbacus({ columns: 2, width: 390, height: 455 });

      this.abacus.onBridgeFormed = (newCount) => {
        this.session.score += 150 * newCount;
        this.session.integrity = Math.min(100, this.session.integrity + 5 * newCount);
        this.cameraShake.addTrauma(0.22);
        this.updateHUD();
      };

      this.abacus.onColumnBalanced = () => {
        this.session.score += 50;
        this.updateHUD();
      };

      this.abacus.onCounterweightImpact = ({ cushioned, knockedCount }) => {
        if (cushioned) {
          this.cameraShake.addTrauma(0.45);
          this.session.score += 75;
          this.updateHUD();
          return;
        }

        this.cameraShake.addTrauma(1.15);
        const damage = 12 + knockedCount * 4;
        this.session.integrity = Math.max(0, this.session.integrity - damage);
        this.updateHUD();

        if (this.session.integrity <= 0 && !this.ledger.isSlamming) {
          this.session.failureReason =
            'UNCUSHIONED STONE COUNTERWEIGHTS SHATTERED ABACUS STABILITY — FORGE POLARITY BRIDGES TO SHIELD RODS.';
          this.ledger.beginStoneSlam();
        }
      };

      this.ambientPulse = 0;
      this.offscreenOuterGarden = null;
      this.offscreenInnerSanctum = null;
      this.fogLayers = [];
      this.particles = [];
      this.lanterns = [
        { x: 105, y: 405, phase: 0.0 },
        { x: 1175, y: 405, phase: 2.3 }
      ];

      this.ui = {
        hud: document.getElementById('hud'),
        hudLevel: document.getElementById('hud-level'),
        hudScore: document.getElementById('hud-score'),
        hudIntegrity: document.getElementById('hud-integrity'),
        hudBridges: document.getElementById('hud-bridges'),
        hudLedgerBox: document.getElementById('hud-ledger-seal'),
        hudLedgerTime: document.getElementById('hud-ledger-time'),
        hudLedgerFill: document.getElementById('hud-ledger-fill'),
        hudLedgerClasp: document.getElementById('hud-ledger-clasp'),
        levelSummary: document.getElementById('level-summary'),
        statLevelTime: document.getElementById('stat-level-time'),
        statLevelBridges: document.getElementById('stat-level-bridges'),
        statLevelScore: document.getElementById('stat-level-score'),
        statVictoryTime: document.getElementById('stat-victory-time'),
        statVictoryBridges: document.getElementById('stat-victory-bridges'),
        statVictoryScore: document.getElementById('stat-victory-score'),
        gameoverReason: document.getElementById('gameover-reason'),
        overlays: {
          [GameState.MENU]: document.getElementById('overlay-menu'),
          [GameState.LEVEL_COMPLETE]: document.getElementById('overlay-level-complete'),
          [GameState.GAME_OVER]: document.getElementById('overlay-game-over'),
          [GameState.VICTORY]: document.getElementById('overlay-victory')
        }
      };

      // Stored bound event listeners for clean teardown
      this.boundHandlers = {
        resize: () => this.configureCanvasScaling(),
        pointerDown: (e) => this.onPointerDown(e),
        pointerMove: (e) => this.onPointerMove(e),
        pointerUp: (e) => this.onPointerUp(e),
        keyDown: (e) => this.onKeyDown(e)
      };

      this.init();
    }

    init() {
      this.configureCanvasScaling();
      this.bakeStaticEnvironments();
      this.initAtmosphere();
      this.bindUIEvents();
      this.bindInputEvents();
      this.setState(GameState.MENU);
      this.startLoop();
    }

    /**
     * Cleanly cancels the RAF loop, detaches listeners, and releases transient memory.
     */
    destroy() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      window.removeEventListener('resize', this.boundHandlers.resize);
      window.removeEventListener('keydown', this.boundHandlers.keyDown);
      this.canvas.removeEventListener('pointerdown', this.boundHandlers.pointerDown);
      this.canvas.removeEventListener('pointermove', this.boundHandlers.pointerMove);
      this.canvas.removeEventListener('pointerup', this.boundHandlers.pointerUp);
      this.canvas.removeEventListener('pointercancel', this.boundHandlers.pointerUp);

      this.abacus.clearTransientState();
      this.fogLayers.length = 0;
      this.particles.length = 0;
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

    bakeStaticEnvironments() {
      this.offscreenOuterGarden = this.createOuterGardenBackdrop();
      this.offscreenInnerSanctum = this.createInnerSanctumBackdrop();
    }

    createOuterGardenBackdrop() {
      const canvas = document.createElement('canvas');
      canvas.width = LOGICAL_WIDTH;
      canvas.height = LOGICAL_HEIGHT;
      const bctx = canvas.getContext('2d', { alpha: false });
      const rand = createSeededRandom(7442026);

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

      this.drawMountainRange(bctx, 365, 78, '#0b1411', 1.1);
      this.drawMountainRange(bctx, 415, 58, '#08100d', 2.4);

      this.drawPagodaSilhouette(bctx, 245, 435, 0.85, 5, '#070d0b');
      this.drawPagodaSilhouette(bctx, 1060, 445, 0.62, 4, '#09110e');
      this.drawPineCluster(bctx, 75, 465, 1.0, '#070c0a');
      this.drawPineCluster(bctx, 365, 468, 0.75, '#080e0c');
      this.drawPineCluster(bctx, 1185, 465, 0.9, '#070c0a');

      const horizonY = 485;
      const floorGrad = bctx.createLinearGradient(0, horizonY, 0, LOGICAL_HEIGHT);
      floorGrad.addColorStop(0, '#0c1411');
      floorGrad.addColorStop(0.45, '#111c18');
      floorGrad.addColorStop(1, '#090e0c');
      bctx.fillStyle = floorGrad;
      bctx.fillRect(0, horizonY, LOGICAL_WIDTH, LOGICAL_HEIGHT - horizonY);

      this.drawTerraceTiles(bctx, horizonY, LOGICAL_HEIGHT, rand);
      this.drawStoneBalustrade(bctx, horizonY);

      this.lanterns.forEach((lantern) => {
        this.drawStoneLanternStructure(bctx, lantern.x, lantern.y);
      });

      return canvas;
    }

    createInnerSanctumBackdrop() {
      const canvas = document.createElement('canvas');
      canvas.width = LOGICAL_WIDTH;
      canvas.height = LOGICAL_HEIGHT;
      const bctx = canvas.getContext('2d', { alpha: false });
      const rand = createSeededRandom(20260744);

      const vaultGrad = bctx.createLinearGradient(0, 0, 0, 520);
      vaultGrad.addColorStop(0.0, '#040706');
      vaultGrad.addColorStop(0.5, '#0a1411');
      vaultGrad.addColorStop(1.0, '#10211b');
      bctx.fillStyle = vaultGrad;
      bctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const cx = LOGICAL_WIDTH / 2;
      const cy = 260;
      bctx.save();
      bctx.strokeStyle = 'rgba(46, 229, 157, 0.09)';
      bctx.lineWidth = 2;
      [150, 210, 275, 340].forEach((r) => {
        bctx.beginPath();
        bctx.arc(cx, cy, r, 0, Math.PI * 2);
        bctx.stroke();
      });

      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        bctx.beginPath();
        bctx.moveTo(cx + Math.cos(ang) * 150, cy + Math.sin(ang) * 150);
        bctx.lineTo(cx + Math.cos(ang) * 340, cy + Math.sin(ang) * 340);
        bctx.stroke();
      }
      bctx.restore();

      bctx.fillStyle = '#070c0a';
      bctx.strokeStyle = 'rgba(200, 169, 98, 0.28)';
      bctx.lineWidth = 2;

      bctx.fillRect(210, 92, 860, 22);
      bctx.strokeRect(210, 92, 860, 22);
      bctx.fillRect(245, 138, 790, 14);
      bctx.strokeRect(245, 138, 790, 14);

      bctx.beginPath();
      bctx.moveTo(185, 84);
      bctx.quadraticCurveTo(215, 96, 240, 92);
      bctx.lineTo(240, 108);
      bctx.lineTo(195, 102);
      bctx.closePath();
      bctx.fill();

      bctx.beginPath();
      bctx.moveTo(1095, 84);
      bctx.quadraticCurveTo(1065, 96, 1040, 92);
      bctx.lineTo(1040, 108);
      bctx.lineTo(1085, 102);
      bctx.closePath();
      bctx.fill();

      const pillarXs = [64, 268, 1012, 1216];
      pillarXs.forEach((px, idx) => {
        const pw = idx === 0 || idx === 3 ? 54 : 38;
        const pGrad = bctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
        pGrad.addColorStop(0.0, '#050908');
        pGrad.addColorStop(0.35, '#13241e');
        pGrad.addColorStop(0.65, '#1b332b');
        pGrad.addColorStop(1.0, '#050807');

        bctx.fillStyle = pGrad;
        bctx.fillRect(px - pw / 2, 0, pw, 495);

        bctx.fillStyle = '#78602c';
        bctx.fillRect(px - pw / 2 - 4, 136, pw + 8, 8);
        bctx.fillRect(px - pw / 2 - 6, 475, pw + 12, 16);

        bctx.strokeStyle = 'rgba(46, 229, 157, 0.18)';
        bctx.lineWidth = 1.2;
        bctx.beginPath();
        bctx.moveTo(px, 155);
        bctx.lineTo(px, 465);
        bctx.stroke();
      });

      const horizonY = 485;
      const floorGrad = bctx.createLinearGradient(0, horizonY, 0, LOGICAL_HEIGHT);
      floorGrad.addColorStop(0, '#09110e');
      floorGrad.addColorStop(0.45, '#0f1b17');
      floorGrad.addColorStop(1, '#060a08');
      bctx.fillStyle = floorGrad;
      bctx.fillRect(0, horizonY, LOGICAL_WIDTH, LOGICAL_HEIGHT - horizonY);

      this.drawTerraceTiles(bctx, horizonY, LOGICAL_HEIGHT, rand);
      this.drawStoneBalustrade(bctx, horizonY);

      this.lanterns.forEach((lantern) => {
        this.drawStoneLanternStructure(bctx, lantern.x, lantern.y);
      });

      return canvas;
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
      this.fogLayers.length = 0;
      this.fogLayers.push(
        { x: 0, y: 390, width: 1280, height: 115, speed: 14, alpha: 0.16 },
        { x: -420, y: 445, width: 1480, height: 130, speed: 24, alpha: 0.13 },
        { x: 200, y: 530, width: 1360, height: 165, speed: -18, alpha: 0.11 }
      );

      this.particles.length = 0;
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

    getChamberDuration(level) {
      if (level === 1) return 75.0;
      if (level === 2) return 68.0;
      return Math.max(48, 72 - level * 4);
    }

    /**
     * Instant 1-Frame Reset:
     * Cleanly resets all session variables, camera shake, ledger countdown,
     * abacus rods, beads, bridges, and counterweights within a single frame.
     */
    instantRestart(targetLevel = 1) {
      this.session.level = targetLevel;
      this.session.score = targetLevel === 1 ? 0 : this.session.score;
      this.session.integrity = 100;
      this.session.failureReason =
        'THE IMPERIAL SCROLL ROLLED SHUT BEFORE ALL NODES MATCHED THEIR TARGET SUMS.';

      this.accumulator = 0;
      this.cameraShake.reset();
      this.sanctumTransitionAlpha = 0.65;
      this.ledger.reset(this.getChamberDuration(targetLevel));
      this.abacus.loadChamberCipher(targetLevel);

      this.updateHUD();
      this.setState(GameState.PLAYING);
    }

    enterLevel(level) {
      this.session.level = level;
      this.session.integrity = 100;
      this.session.failureReason =
        'THE IMPERIAL SCROLL ROLLED SHUT BEFORE ALL NODES MATCHED THEIR TARGET SUMS.';

      this.accumulator = 0;
      this.cameraShake.reset();
      this.sanctumTransitionAlpha = 1.0;
      this.ledger.reset(this.getChamberDuration(level));
      this.abacus.loadChamberCipher(level);
      this.updateHUD();
      this.setState(GameState.PLAYING);
    }

    bindUIEvents() {
      document.getElementById('btn-start').addEventListener('click', () => {
        if (window.JadeAudio) window.JadeAudio.playUiClick();
        this.resetSession();
        this.enterLevel(1);
      });

      document.getElementById('btn-next-level').addEventListener('click', () => {
        if (window.JadeAudio) window.JadeAudio.playUiClick();
        if (this.session.level < this.session.maxLevels) {
          this.enterLevel(this.session.level + 1);
        } else {
          this.setState(GameState.VICTORY);
        }
      });

      document.getElementById('btn-retry').addEventListener('click', () => {
        if (window.JadeAudio) window.JadeAudio.playUiClick();
        this.instantRestart(this.session.level);
      });

      document.getElementById('btn-restart').addEventListener('click', () => {
        if (window.JadeAudio) window.JadeAudio.playUiClick();
        this.resetSession();
        this.enterLevel(1);
      });
    }

    checkChamberCompletion() {
      if (
        this.currentState === GameState.PLAYING &&
        !this.ledger.isSlamming &&
        this.abacus.isAllMatched()
      ) {
        if (window.JadeAudio) {
          window.JadeAudio.playChamberSealed();
        }

        const completedLevel = this.session.level;
        const elapsedSec = Math.max(0.1, this.ledger.maxDuration - this.ledger.remaining);
        const bridgeCount = this.abacus.bridges.length;
        const bridgeBonus = bridgeCount * 100;
        const timeBonus = Math.ceil(this.ledger.remaining) * 5;

        this.session.score += 250 * completedLevel + bridgeBonus + timeBonus;
        this.updateHUD();

        const formattedTime = `${elapsedSec.toFixed(1)}s`;
        const formattedScore = String(this.session.score).padStart(4, '0');

        if (completedLevel < this.session.maxLevels) {
          if (this.ui.statLevelTime) this.ui.statLevelTime.textContent = formattedTime;
          if (this.ui.statLevelBridges) this.ui.statLevelBridges.textContent = String(bridgeCount);
          if (this.ui.statLevelScore) this.ui.statLevelScore.textContent = formattedScore;
          if (this.ui.levelSummary) {
            this.ui.levelSummary.textContent =
              'OUTER TERRACE SEALED. DESCEND INTO STAGE II — THE INNER SANCTUM (4 NODES & FALLING COUNTERWEIGHTS).';
          }
          this.setState(GameState.LEVEL_COMPLETE);
        } else {
          if (this.ui.statVictoryTime) this.ui.statVictoryTime.textContent = formattedTime;
          if (this.ui.statVictoryBridges) this.ui.statVictoryBridges.textContent = String(bridgeCount);
          if (this.ui.statVictoryScore) this.ui.statVictoryScore.textContent = formattedScore;
          this.setState(GameState.VICTORY);
        }
      }
    }

    onPointerDown(e) {
      if (this.currentState !== GameState.PLAYING || this.ledger.isSlamming) return;
      const pt = this.screenToLogical(e.clientX, e.clientY);
      const grabbed = this.abacus.handlePointerDown(pt.x, pt.y);
      if (grabbed) {
        this.canvas.setPointerCapture(e.pointerId);
        this.canvas.style.cursor = 'grabbing';
      }
    }

    onPointerMove(e) {
      if (this.currentState !== GameState.PLAYING || this.ledger.isSlamming) {
        this.canvas.style.cursor = 'default';
        return;
      }
      const pt = this.screenToLogical(e.clientX, e.clientY);
      const active = this.abacus.handlePointerMove(pt.x, pt.y);
      if (this.abacus.dragState) {
        this.canvas.style.cursor = 'grabbing';
      } else {
        this.canvas.style.cursor = active ? 'grab' : 'default';
      }
    }

    onPointerUp(e) {
      if (this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      if (this.currentState !== GameState.PLAYING || this.ledger.isSlamming) return;

      const changed = this.abacus.handlePointerUp();
      this.canvas.style.cursor = this.abacus.hoveredBead ? 'grab' : 'default';

      if (changed) {
        this.updateHUD();
        this.checkChamberCompletion();
      }
    }

    /**
     * Full Keyboard-Only Support across Title, Gameplay, Win, Victory, and Lose states:
     * - Enter / Space: Confirms active overlay button or slides selected bead
     * - Arrows / WASD: Navigates columns and beads
     * - R: Instant 1-frame restart
     * - M: Mute / Unmute audio
     */
    onKeyDown(e) {
      const key = e.key;

      if (key === 'm' || key === 'M') {
        e.preventDefault();
        if (window.JadeAudio) window.JadeAudio.toggleMute();
        return;
      }

      if ((key === 'r' || key === 'R') && this.currentState !== GameState.MENU) {
        e.preventDefault();
        if (window.JadeAudio) window.JadeAudio.playUiClick();
        const targetStage = this.currentState === GameState.VICTORY ? 1 : this.session.level;
        if (targetStage === 1) {
          this.resetSession();
          this.enterLevel(1);
        } else {
          this.instantRestart(targetStage);
        }
        return;
      }

      if (this.currentState !== GameState.PLAYING) {
        if (key === 'Enter' || key === ' ') {
          e.preventDefault();
          if (window.JadeAudio) window.JadeAudio.playUiClick();
          if (this.currentState === GameState.MENU) {
            this.resetSession();
            this.enterLevel(1);
          } else if (this.currentState === GameState.LEVEL_COMPLETE) {
            if (this.session.level < this.session.maxLevels) {
              this.enterLevel(this.session.level + 1);
            } else {
              this.setState(GameState.VICTORY);
            }
          } else if (this.currentState === GameState.GAME_OVER) {
            this.instantRestart(this.session.level);
          } else if (this.currentState === GameState.VICTORY) {
            this.resetSession();
            this.enterLevel(1);
          }
        }
        return;
      }

      if (this.ledger.isSlamming) return;

      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        e.preventDefault();
        this.abacus.moveSelectionColumn(-1);
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        this.abacus.moveSelectionColumn(1);
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        e.preventDefault();
        this.abacus.moveSelectionBead(-1);
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        e.preventDefault();
        this.abacus.moveSelectionBead(1);
      } else if (key === ' ' || key === 'Enter') {
        e.preventDefault();
        const changed = this.abacus.activateSelectedBead();
        if (changed) {
          this.updateHUD();
          this.checkChamberCompletion();
        }
      }
    }

    bindInputEvents() {
      this.canvas.style.touchAction = 'none';
      window.addEventListener('resize', this.boundHandlers.resize);
      window.addEventListener('keydown', this.boundHandlers.keyDown);
      this.canvas.addEventListener('pointerdown', this.boundHandlers.pointerDown);
      this.canvas.addEventListener('pointermove', this.boundHandlers.pointerMove);
      this.canvas.addEventListener('pointerup', this.boundHandlers.pointerUp);
      this.canvas.addEventListener('pointercancel', this.boundHandlers.pointerUp);
    }

    resetSession() {
      this.session.level = 1;
      this.session.score = 0;
      this.session.integrity = 100;
      this.session.failureReason =
        'THE IMPERIAL SCROLL ROLLED SHUT BEFORE ALL NODES MATCHED THEIR TARGET SUMS.';
      this.accumulator = 0;
      this.cameraShake.reset();
      this.sanctumTransitionAlpha = 0;
      this.ledger.reset(this.getChamberDuration(1));
      this.abacus.loadChamberCipher(1);
      this.updateHUD();
    }

    setState(newState) {
      if (!Object.values(GameState).includes(newState)) {
        throw new Error(`Invalid GameState transition: ${newState}`);
      }

      this.previousState = this.currentState;
      this.currentState = newState;

      if (this.currentState === GameState.GAME_OVER && this.ui.gameoverReason) {
        this.ui.gameoverReason.textContent = this.session.failureReason;
      }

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
          const primaryBtn = panel.querySelector('button');
          if (primaryBtn) primaryBtn.focus({ preventScroll: true });
        } else {
          panel.classList.add('hidden');
        }
      });
    }

    updateHUD() {
      const roman = ROMAN_STAGES[this.session.level - 1] || String(this.session.level);
      this.ui.hudLevel.textContent = `STAGE ${roman}`;
      this.ui.hudScore.textContent = String(this.session.score).padStart(4, '0');

      const integrity = Math.max(0, this.session.integrity);
      this.ui.hudIntegrity.textContent = `${integrity}%`;
      if (integrity <= 35) {
        this.ui.hudIntegrity.classList.add('low-integrity');
      } else {
        this.ui.hudIntegrity.classList.remove('low-integrity');
      }

      if (this.ui.hudBridges) {
        const bridgeCount = this.abacus.bridges.length;
        this.ui.hudBridges.textContent = `${bridgeCount} LOCKED`;
        if (bridgeCount > 0) {
          this.ui.hudBridges.classList.add('active-shield');
        } else {
          this.ui.hudBridges.classList.remove('active-shield');
        }
      }

      this.syncLedgerHUD();
    }

    syncLedgerHUD() {
      if (!this.ui.hudLedgerBox) return;

      const pct = (this.ledger.ratio * 100).toFixed(2);
      this.ui.hudLedgerTime.textContent = `${this.ledger.remaining.toFixed(1)}s`;
      this.ui.hudLedgerFill.style.width = `${pct}%`;
      this.ui.hudLedgerClasp.style.left = `${pct}%`;

      if (this.ledger.horrorIntensity > 0) {
        this.ui.hudLedgerBox.classList.add('urgent');
        const scale = 1 + this.ledger.heartbeatPulse * 0.03;
        this.ui.hudLedgerBox.style.transform = `scale(${scale.toFixed(4)})`;
      } else {
        this.ui.hudLedgerBox.classList.remove('urgent');
        this.ui.hudLedgerBox.style.transform = 'scale(1)';
      }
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
      this.cameraShake.update(dt);

      if (this.sanctumTransitionAlpha > 0) {
        this.sanctumTransitionAlpha = Math.max(0, this.sanctumTransitionAlpha - dt * 1.4);
      }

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

      const isPlaying = this.currentState === GameState.PLAYING;
      if (window.JadeAudio) {
        window.JadeAudio.updateDrone(
          isPlaying && !this.ledger.isSlamming,
          this.ledger.horrorIntensity
        );
      }

      if (isPlaying) {
        this.ledger.update(dt);
        this.abacus.update(dt, this.ledger.isSlamming);
        this.syncLedgerHUD();
      }
    }

    render(alpha) {
      const ctx = this.ctx;
      ctx.save();

      const totalShakeX = this.cameraShake.offsetX + this.ledger.microShakeX;
      const totalShakeY = this.cameraShake.offsetY + this.ledger.microShakeY;
      if (totalShakeX !== 0 || totalShakeY !== 0) {
        ctx.translate(totalShakeX, totalShakeY);
      }

      const backdrop =
        this.session.level === 1
          ? this.offscreenOuterGarden
          : this.offscreenInnerSanctum;
      ctx.drawImage(backdrop, 0, 0);

      this.renderFogLayers(ctx);
      this.renderAtmosphericLighting(ctx);

      if (this.currentState === GameState.PLAYING) {
        this.abacus.render(
          ctx,
          this.ledger.horrorIntensity,
          this.ledger.runeFlickerAlpha
        );
        this.ledger.renderScrollBar(ctx, this.abacus.y, this.session.level);
      }

      this.renderParticles(ctx);
      this.renderVignette(ctx);

      if (this.currentState === GameState.PLAYING) {
        this.ledger.renderHorrorAtmosphere(ctx);
        this.ledger.renderStoneSlamOverlay(ctx);
      }

      if (this.sanctumTransitionAlpha > 0) {
        ctx.fillStyle = `rgba(6, 12, 10, ${this.sanctumTransitionAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      ctx.restore();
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
      const centerY = this.abacus.y + this.abacus.height * 0.5;
      const jadeRadius = (this.session.level === 1 ? 340 : 480) * jadePulse;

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