/**
 * G0744: Jade Abacus
 * Core Architecture: Fixed-Timestep Loop, HiDPI Logical Scaling, and State Machine
 */

(function () {
  'use strict';

  // Logical Resolution Constants
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;

  // Fixed-Timestep Simulation Constants (60 Hz)
  const FIXED_FPS = 60;
  const FIXED_DT = 1 / FIXED_FPS; // 0.01666... seconds
  const MAX_FRAME_DELTA = 0.25;   // Clamp spiral-of-death delta spikes

  // Game State Enum
  const GameState = Object.freeze({
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
  });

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

      // Placeholder Abacus Visual State (for live canvas feedback)
      this.ambientPulse = 0;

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

    bindUIEvents() {
      document.getElementById('btn-start').addEventListener('click', () => {
        this.resetSession();
        this.setState(GameState.PLAYING);
      });

      document.getElementById('btn-next-level').addEventListener('click', () => {
        if (this.session.level < this.session.maxLevels) {
          this.session.level += 1;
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
      this.updateHUD();
    }

    setState(newState) {
      if (!Object.values(GameState).includes(newState)) {
        throw new Error(`Invalid GameState transition: ${newState}`);
      }

      this.previousState = this.currentState;
      this.currentState = newState;

      // Toggle HUD visibility
      if (this.currentState === GameState.PLAYING) {
        this.ui.hud.classList.remove('hidden');
        this.updateHUD();
      } else {
        this.ui.hud.classList.add('hidden');
      }

      // Synchronize Overlay Panels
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

        // Clamp deltaTime to avoid huge simulation jumps on tab switch
        if (frameDelta > MAX_FRAME_DELTA) {
          frameDelta = MAX_FRAME_DELTA;
        }

        this.accumulator += frameDelta;

        // Fixed-Timestep Simulation Step
        while (this.accumulator >= FIXED_DT) {
          this.update(FIXED_DT);
          this.accumulator -= FIXED_DT;
          this.elapsedTime += FIXED_DT;
        }

        // Interpolation alpha available if needed for sub-step rendering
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
      this.ambientPulse += dt * 2.0;

      if (this.currentState === GameState.PLAYING) {
        // Core gameplay physics, abacus rod/bead movement, and collision logic go here
      }
    }

    /**
     * Render pass in 1280x720 logical space
     * @param {number} alpha - Sub-step interpolation factor [0..1]
     */
    render(alpha) {
      const ctx = this.ctx;

      // 1. Clear Obsidian Backdrop
      ctx.fillStyle = '#0a0f0d';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // 2. Render Subtle Imperial Grid
      this.renderBackgroundGrid(ctx);

      // 3. Render State-Specific Canvas Layer
      if (this.currentState === GameState.PLAYING) {
        this.renderAbacusFrame(ctx);
      }
    }

    renderBackgroundGrid(ctx) {
      const gridSize = 40;
      ctx.strokeStyle = 'rgba(46, 229, 157, 0.04)';
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = 0; x <= LOGICAL_WIDTH; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
      }
      for (let y = 0; y <= LOGICAL_HEIGHT; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
      }
      ctx.stroke();
    }

    renderAbacusFrame(ctx) {
      const frameWidth = 860;
      const frameHeight = 440;
      const startX = (LOGICAL_WIDTH - frameWidth) / 2;
      const startY = (LOGICAL_HEIGHT - frameHeight) / 2 + 24;
      const beamY = startY + 135;

      // Outer Obsidian Frame
      ctx.fillStyle = '#0f1714';
      ctx.fillRect(startX, startY, frameWidth, frameHeight);

      // Jade Border Glow
      const glowAlpha = 0.55 + Math.sin(this.ambientPulse) * 0.15;
      ctx.strokeStyle = `rgba(46, 229, 157, ${glowAlpha.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(startX, startY, frameWidth, frameHeight);

      // Reckoning Bar (Horizontal Divider)
      ctx.fillStyle = '#c8a962';
      ctx.fillRect(startX, beamY - 4, frameWidth, 8);

      // Vertical Rods & Placeholder Jade Beads (9 Columns)
      const columns = 9;
      const colSpacing = frameWidth / (columns + 1);

      for (let i = 1; i <= columns; i++) {
        const rodX = startX + colSpacing * i;

        // Vertical Rod
        ctx.strokeStyle = '#1e382e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(rodX, startY + 4);
        ctx.lineTo(rodX, startY + frameHeight - 4);
        ctx.stroke();

        // Upper Heaven Bead
        this.drawJadeBead(ctx, rodX, startY + 42);

        // Lower Earth Beads (4 per rod)
        for (let b = 0; b < 4; b++) {
          this.drawJadeBead(ctx, rodX, startY + frameHeight - 42 - b * 42);
        }
      }

      // Prototype Controls Hint
      ctx.fillStyle = '#769186';
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        '[DEV KEYS: Press 1 for LEVEL_COMPLETE | Press 2 for GAME_OVER]',
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT - 28
      );
    }

    drawJadeBead(ctx, cx, cy) {
      const rx = 24;
      const ry = 14;

      ctx.fillStyle = '#19875c';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#2ee59d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Bootstrap Engine on DOM Ready
  window.addEventListener('DOMContentLoaded', () => {
    window.game = new JadeAbacusEngine('gameCanvas');
  });
})();