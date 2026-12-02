// Update failure reason when stability collapses from counterweight impacts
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

      // Update Lose overlay reason text upon entering GAME_OVER
      // Inside setState(newState):
      if (this.currentState === GameState.GAME_OVER && this.ui.gameoverReason) {
        this.ui.gameoverReason.textContent = this.session.failureReason;
      }

      // Inside window.addEventListener('keydown', (e) => { ... }):
      const key = e.key;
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