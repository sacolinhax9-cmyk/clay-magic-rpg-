const track = new URL('../assets/elemental-realms-v1.mp3?v=mix5', import.meta.url);

export function createValeMusic(audio = new Audio()) {
  audio.preload = 'none';
  audio.loop = true;
  audio.src = track.href;

  let unlocked = false;
  let allowed = false;
  let pending = false;
  let failed = false;
  audio.addEventListener('error', () => { failed = true; });

  function start() {
    if (!unlocked || !allowed || failed || pending || !audio.paused) return;
    pending = true;
    audio.play().catch(() => {}).finally(() => { pending = false; });
  }

  return {
    gesture() { unlocked = true; start(); },
    setAllowed(next) {
      if (next === allowed) return;
      allowed = next;
      if (allowed) start();
      else audio.pause();
    },
  };
}
