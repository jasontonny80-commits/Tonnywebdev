// Scales the UI back up when a phone browser is in "Desktop site" mode. There the page is laid out
// ~980px wide and then shrunk to fit the screen, so every px-sized control looks tiny. We detect it
// (touch device whose layout width is much larger than its real screen width) and publish the
// factor as --ui. Normal mobile and real desktops stay at 1. Override for testing with ?ui=2
const override = parseFloat(new URLSearchParams(location.search).get('ui'));
let current = 1, timer;

function apply() {
  const device = Math.min(screen.width, screen.height);   // real screen, CSS px
  const layout = Math.min(innerWidth, innerHeight);        // what the page is laid out in
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const raw = override > 0 ? override : touch && layout > device * 1.3 ? Math.min(3, layout / device) : 1;
  // quantise and add hysteresis so small resize jitter (URL bar showing/hiding) never re-lays-out the UI
  const ui = Math.round(raw * 4) / 4;
  if (ui === current || Math.abs(raw - current) < 0.2) return;
  current = ui;
  document.documentElement.style.setProperty('--ui', ui);
  document.documentElement.classList.toggle('ui-scaled', ui > 1.05);
  document.dispatchEvent(new Event('rotated-change'));      // lets the multimeter panel re-fit
}
const later = () => { clearTimeout(timer); timer = setTimeout(apply, 200); };
addEventListener('resize', later);
addEventListener('orientationchange', later);
apply();
