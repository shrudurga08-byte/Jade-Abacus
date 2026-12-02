// Inside LedgerLockSystem.update when heartbeatPhase wraps around a new beat:
if (prevBeatPhase > this.heartbeatPhase && window.JadeAudio) {
  window.JadeAudio.playHeartbeat(this.horrorIntensity);
}

// Inside LedgerLockSystem.onSlamImpact:
if (window.JadeAudio) {
  window.JadeAudio.playStoneSlam();
}

// Inside JadeAbacusEngine.update:
if (window.JadeAudio) {
  window.JadeAudio.updateDrone(
    this.currentState === GameState.PLAYING && !this.ledger.isSlamming,
    this.ledger.horrorIntensity
  );
}