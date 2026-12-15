// In-memory per-tab intro state: resets to false on page load/reload,
// and persists across client-side navigations between app stages and subpages.
let introSeenInTab = false;

export function hasSeenIntro(): boolean {
  return introSeenInTab;
}

export function markIntroSeen(): void {
  introSeenInTab = true;
}
