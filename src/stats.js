// Session-only gameplay statistics for the pause-menu Statistics screen.
// All counters start at zero on page load and are never saved; other systems
// only report events here, so gameplay behaviour is unchanged.
export const stats = {
  time: 0,          // seconds played
  distance: 0,      // metres driven
  missions: 0,      // story missions completed
  bundles: 0,       // hidden cash bundles picked up
  fares: 0,         // auto-rickshaw fares completed
  repairs: 0,       // vehicles repaired at the garage
  repairSpent: 0,   // ₹ spent on garage repairs
  earned: 0,        // ₹ earned this session
  chases: 0,        // police chases survived

  tick(dt) { this.time += dt; },
  addDistance(m) { if (m > 0) this.distance += m; },
  missionDone() { this.missions += 1; },
  bundleFound() { this.bundles += 1; },
  fareDone() { this.fares += 1; },
  repaired(cost) { this.repairs += 1; this.repairSpent += cost; },
  addEarned(amount) { if (amount > 0) this.earned += amount; },
  chaseSurvived() { this.chases += 1; },
};
