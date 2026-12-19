:root {
  --bar: calc(44px + env(safe-area-inset-top, 0px));
  --status: calc(26px + env(safe-area-inset-bottom, 0px));
  --accent: #0f6cbd; --accent-soft: #ebf3fc; --accent-line: #b4d6fa;
  --ink: #1b1b1b; --ink2: #5c5c5c; --line: #dcdcdc;
  --ease: cubic-bezier(.2, .8, .2, 1);
  --font: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", sans-serif;
}
html, body { margin: 0; height: 100%; overflow: hidden; background: #0a1226; font-family: var(--font); }
canvas { display: block; touch-action: none; }
.hidden { display: none !important; }
button { font-family: inherit; }

/* ===== Top command bar ===== */
#topbar {
  position: fixed; inset: 0 0 auto 0; z-index: 10; box-sizing: border-box; height: var(--bar);
  padding: env(safe-area-inset-top, 0px) max(8px, env(safe-area-inset-right, 0px)) 0 max(8px, env(safe-area-inset-left, 0px));
  display: flex; align-items: center; gap: 6px;
  background: rgba(243, 243, 243, .94); -webkit-backdrop-filter: blur(18px) saturate(1.4); backdrop-filter: blur(18px) saturate(1.4);
  border-bottom: 1px solid #d2d2d2; box-shadow: 0 1px 6px rgba(0, 0, 0, .13);
  color: var(--ink); font-size: 13px; -webkit-user-select: none; user-select: none;
}
.appname { display: flex; align-items: center; gap: 8px; padding: 0 10px 0 4px; font-weight: 600; font-size: 13px; white-space: nowrap; flex: none; }
.appname svg { width: 22px; height: 22px; flex: none; }
#cmds { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
#cmds::-webkit-scrollbar { display: none; }
.cmd {
  display: inline-flex; align-items: center; gap: 7px; flex: none; height: 32px; padding: 0 11px;
  border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--ink);
  font-size: 13px; line-height: 1; white-space: nowrap; cursor: pointer;
  transition: background .12s, border-color .12s, transform .06s, box-shadow .12s;
}
.cmd svg, .icon-btn svg { width: 18px; height: 18px; flex: none; fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.cmd:hover { background: rgba(0, 0, 0, .06); }
.cmd:active { background: rgba(0, 0, 0, .11); transform: scale(.98); }
.cmd.on { background: var(--accent-soft); border-color: var(--accent-line); box-shadow: inset 0 -2px 0 var(--accent); }
.cmd:focus-visible, .icon-btn:focus-visible, #tray button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.cmd.stop { background: #fde7e9; border-color: #f3bcc0; color: #a4262c; }
.cmd.stop svg { stroke: #c50f1f; }
.cmd.stop:hover { background: #fbd5d9; }
.sep { flex: none; width: 1px; height: 20px; background: #cfcfcf; margin: 0 6px; }
.icon-btn { display: inline-grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 4px; background: transparent; color: var(--ink); cursor: pointer; }
.icon-btn:hover { background: rgba(0, 0, 0, .07); }
@media (max-width: 880px) { .appname span { display: none; } }
@media (max-width: 660px) { .cmd span:not(.keep) { display: none; } .cmd { padding: 0 9px; } .sep { margin: 0 3px; } }

/* ===== Parts tray ===== */
#tray {
  position: fixed; left: 0; top: var(--bar); bottom: var(--status); z-index: 9; width: min(372px, 92vw);
  box-sizing: border-box; padding-left: env(safe-area-inset-left, 0px);
  display: flex; flex-direction: column;
  background: rgba(249, 249, 249, .97); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
  border-right: 1px solid #d2d2d2; box-shadow: 8px 0 28px rgba(0, 0, 0, .24);
  transform: translateX(-104%); visibility: hidden; will-change: transform;
  transition: transform .34s var(--ease), visibility 0s linear .34s;
}
#tray.open { transform: none; visibility: visible; transition: transform .34s var(--ease), visibility 0s; }
.tray-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 10px 6px 16px; color: var(--ink); }
.tray-head b { font-size: 15px; font-weight: 600; display: block; }
.tray-head small { display: block; margin-top: 2px; font-size: 12px; color: var(--ink2); }
#ui {
  flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px 12px 18px;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 8px; align-content: start;
  color: var(--ink); font-size: 13px;
}
#ui > :not(button) { grid-column: 1 / -1; }
#ui hr { width: 100%; border: 0; border-top: 1px solid var(--line); margin: 6px 0; }
#tray button.tile, #ui > button {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  min-height: 78px; padding: 8px 4px; margin: 0; box-sizing: border-box; text-align: center;
  background: #fff; color: var(--ink); border: 1px solid var(--line); border-radius: 8px;
  font-size: 11.5px; line-height: 1.25; cursor: pointer; box-shadow: 0 1px 2px rgba(0, 0, 0, .06);
  transition: background .12s, border-color .12s, transform .12s, box-shadow .12s;
}
#ui > button .ico { font-size: 25px; line-height: 1; }
#ui > button .lbl { overflow-wrap: anywhere; }
#ui > button:hover { background: #f5f9fe; border-color: #a9c9ec; box-shadow: 0 3px 8px rgba(15, 108, 189, .14); transform: translateY(-1px); }
#ui > button:active { transform: scale(.97); background: #e8f1fb; }
#ui > button.active { background: var(--accent-soft); border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
#ui > button.back { grid-column: 1 / -1; flex-direction: row; justify-content: flex-start; gap: 8px; min-height: 36px; padding: 0 12px; background: transparent; border-color: transparent; box-shadow: none; color: var(--accent); font-size: 13px; font-weight: 600; }
#ui > button.back:hover { background: rgba(15, 108, 189, .08); transform: none; box-shadow: none; }
#ui > button.back .ico { font-size: 15px; }
#ui > button#clearBtn { color: #a4262c; }
#ui #colors { background: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font-size: 12px; color: #424242; line-height: 1.9; }
#colors span { display: inline-block; width: 26px; height: 26px; margin: 4px 7px 0 0; border-radius: 50%; border: 3px solid transparent; box-shadow: 0 0 0 1px rgba(0, 0, 0, .25); cursor: pointer; vertical-align: middle; box-sizing: border-box; }
#colors span.on { border-color: #fff; box-shadow: 0 0 0 2px var(--accent); }
#colors label { display: inline-flex; align-items: center; gap: 6px; margin: 4px 14px 0 0; }
#colors input[type=color] { width: 34px; height: 24px; padding: 0; border: 1px solid var(--line); border-radius: 4px; background: #fff; }
#colors input[type=range] { width: 96px; accent-color: var(--accent); }

/* ===== Status bar ===== */
#status {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; box-sizing: border-box; height: var(--status);
  padding: 0 max(12px, env(safe-area-inset-right, 0px)) env(safe-area-inset-bottom, 0px) max(12px, env(safe-area-inset-left, 0px));
  display: flex; align-items: center; background: var(--accent); color: #fff; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  transition: background .25s;
}
#status.ok { background: #107c10; } #status.warn { background: #9d5d00; } #status.err { background: #c50f1f; }
#log { display: none; }

/* ===== Project guide card ===== */
#guide {
  position: fixed; left: max(12px, env(safe-area-inset-left, 0px)); top: calc(var(--bar) + 10px); max-width: 262px; z-index: 5; box-sizing: border-box;
  background: #fff; color: var(--ink); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: 6px;
  padding: 8px 12px; font-size: 12.5px; line-height: 1.45; box-shadow: 0 4px 16px rgba(0, 0, 0, .2);
}
#guide summary { font-weight: 600; cursor: pointer; }
#guide p { margin: 6px 0; }
#guide button { margin-top: 2px; padding: 6px 12px; border: 0; border-radius: 4px; background: var(--accent); color: #fff; font-size: 12px; cursor: pointer; }
#guide button:hover { background: #115ea3; }

/* ===== Code editor ===== */
#editor {
  position: fixed; right: max(12px, env(safe-area-inset-right, 0px)); bottom: calc(var(--status) + 10px); z-index: 8;
  width: min(440px, calc(100% - 24px)); box-sizing: border-box; overflow: hidden;
  background: #1f1f1f; color: #e8e8e8; border: 1px solid #383838; border-radius: 8px; box-shadow: 0 14px 34px rgba(0, 0, 0, .42);
}
.ed-head { display: flex; align-items: center; gap: 10px; padding: 7px 10px; background: #2b2b2b; border-bottom: 1px solid #3a3a3a; font-size: 12px; }
.ed-head b { font-weight: 600; }
#msg { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #9ca3af; }
#upload { padding: 5px 12px; border: 0; border-radius: 4px; background: var(--accent); color: #fff; font-size: 12px; cursor: pointer; }
#upload:hover { background: #1a7fd9; }
#code { display: block; box-sizing: border-box; width: 100%; height: 28vh; min-height: 120px; background: #1b1b1b; color: #e2e8f0; font: 13px/1.5 Consolas, "Cascadia Mono", ui-monospace, monospace; border: 0; padding: 10px; resize: none; outline: none; }
.ed-sub { padding: 4px 10px; background: #2b2b2b; border-top: 1px solid #3a3a3a; font-size: 11px; color: #9ca3af; letter-spacing: .03em; text-transform: uppercase; }
#serial { height: 70px; overflow: auto; margin: 0; background: #000; color: #4ade80; padding: 6px 10px; font: 12px ui-monospace, Consolas, monospace; }

/* ===== Multimeter ===== */
:where(#meter *) { box-sizing: border-box; margin: 0; padding: 0; }
#meter {
  position: fixed; top: calc(var(--bar) + 10px); right: max(10px, env(safe-area-inset-right, 0px)); z-index: 8;
  width: 310px; height: auto; box-sizing: border-box; transform-origin: top right;
  background: linear-gradient(145deg, #ff3b30 0%, #e62218 55%, #b8120a 100%);
  border-radius: 46px 46px 42px 42px; padding: 18px 16px 20px;
  box-shadow: 0 22px 40px rgba(0, 0, 0, .38), 0 6px 12px rgba(0, 0, 0, .25), inset 0 3px 4px rgba(255, 255, 255, .45), inset 0 -6px 10px rgba(90, 0, 0, .6);
  display: flex; flex-direction: column; align-items: center; font-family: Arial, Helvetica, sans-serif;
}
#closeMeter { position: absolute; top: 4px; right: 4px; z-index: 3; width: 26px; height: 26px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .35); color: #fff; font-size: 13px; line-height: 1; cursor: pointer; }
#closeMeter:hover { background: rgba(0, 0, 0, .6); }
.faceplate {
  width: 100%; height: auto; background: linear-gradient(160deg, #3c3e42 0%, #28292c 45%, #1c1d1f 100%);
  border-radius: 34px 34px 32px 32px; padding: 12px 14px 14px;
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, .85), inset 0 -2px 3px rgba(255, 255, 255, .12), 0 2px 4px rgba(255, 255, 255, .25);
  display: flex; flex-direction: column; align-items: center; position: relative;
}
.lcd-frame { width: 100%; background: #1a1a1c; border-radius: 8px 8px 10px 10px; padding: 5px 6px 7px; border: 2px solid #47494e; box-shadow: inset 0 3px 8px rgba(0, 0, 0, .9), 0 1px 0 rgba(255, 255, 255, .12); margin-bottom: 12px; }
.lcd-header { display: flex; justify-content: space-between; align-items: center; padding: 0 4px 4px; color: #f0f0f0; font-weight: 800; font-size: 11px; letter-spacing: .4px; }
.lcd-header .brand { background: #d62828; color: #fff; padding: 2px 6px 2px 5px; border-radius: 2px; font-style: italic; font-size: 11px; letter-spacing: .5px; box-shadow: inset 0 1px 1px rgba(255, 255, 255, .3); }
.lcd-header .ncv { display: flex; flex-direction: column; align-items: center; font-size: 9px; line-height: 1; }
.lcd-header .ncv::before { content: "▲"; font-size: 8px; margin-bottom: 1px; }
.lcd-header .model { font-style: italic; font-weight: 700; font-size: 11px; letter-spacing: .6px; }
.lcd-screen { position: relative; width: 100%; height: 118px; background: linear-gradient(155deg, #c9d6ba 0%, #bccba9 50%, #aebd99 100%); border-radius: 3px; border: 2px solid #101110; box-shadow: inset 0 3px 9px rgba(0, 0, 0, .28); padding: 8px 10px; overflow: hidden; font-family: 'Courier New', monospace; user-select: none; transition: filter .2s; }
.lcd-screen.lit { filter: brightness(1.14) saturate(1.15); }
.lcd-screen::after { content: ""; position: absolute; inset: 0; background: linear-gradient(125deg, rgba(255, 255, 255, .16) 0%, transparent 45%, rgba(0, 0, 0, .06) 100%); pointer-events: none; }
.lcd-top-row { display: flex; justify-content: space-between; font-size: 11px; font-weight: 800; color: #1e261a; margin-bottom: 4px; min-height: 13px; }
.lcd-main-row { display: flex; justify-content: space-between; align-items: flex-start; height: 68px; }
.lcd-left-indicators { display: flex; flex-direction: column; justify-content: space-between; height: 100%; font-size: 11px; font-weight: 800; color: #1c2418; padding-top: 4px; }
.lcd-digits { display: flex; align-items: center; gap: 3px; margin-right: 2px; margin-top: 2px; min-height: 58px; }
.minus-sign { width: 14px; height: 6px; background: #1c2418; margin-right: 2px; }
.digit { position: relative; width: 28px; height: 58px; }
.seg { position: absolute; background: #1c2418; border-radius: 2px; }
.seg.h { height: 5px; width: 19px; left: 4px; }
.seg.v { width: 5px; height: 22px; }
.seg.a { top: 0; } .seg.g { top: 26.5px; } .seg.d { bottom: 0; }
.seg.f { left: 1px; top: 4px; } .seg.b { right: 1px; top: 4px; }
.seg.e { left: 1px; bottom: 4px; } .seg.c { right: 1px; bottom: 4px; }
.seg.off { display: none; }
.decimal { width: 6px; height: 6px; background: #1c2418; border-radius: 1px; align-self: flex-end; margin-bottom: 2px; margin-left: -1px; margin-right: -1px; }
.lcd-bar-graph { position: absolute; bottom: 8px; right: 10px; display: flex; align-items: flex-end; gap: 3px; height: 14px; }
.bar-seg { width: 4px; height: 10px; background: #1c2418; border-radius: 1px; }
.bar-seg.small { height: 6px; } .bar-seg.tiny { width: 3px; height: 4px; }
.controls-row { width: 100%; display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 6px; padding: 0 2px; }
.btn-col, .btn-blue-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.btn-label { color: #f2f2f2; font-size: 9px; font-weight: 800; letter-spacing: .4px; }
.sun-icon { color: #f0f0f0; font-size: 12px; line-height: 1; }
.btn-yellow, .btn-blue, .btn-red { width: 46px; height: 24px; border-radius: 6px; border: 1.5px solid #1b1b1b; cursor: pointer; padding: 0; }
.btn-yellow { background: linear-gradient(180deg, #ffc82c 0%, #e6a800 100%); box-shadow: inset 0 2px 2px rgba(255, 255, 255, .6), inset 0 -2px 3px rgba(120, 80, 0, .6), 0 2px 3px rgba(0, 0, 0, .6); transform: skewX(-4deg); }
.btn-blue { background: linear-gradient(180deg, #79c2ff 0%, #3a8ee6 100%); box-shadow: inset 0 2px 2px rgba(255, 255, 255, .6), inset 0 -2px 3px rgba(0, 40, 90, .6), 0 2px 3px rgba(0, 0, 0, .6); transform: skewX(4deg); }
.btn-red { background: linear-gradient(180deg, #ff8f84 0%, #d62828 100%); box-shadow: inset 0 2px 2px rgba(255, 255, 255, .6), inset 0 -2px 3px rgba(90, 0, 0, .6), 0 2px 3px rgba(0, 0, 0, .6); width: 56px; }
.btn-yellow:active, .btn-blue:active, .btn-red:active { filter: brightness(.85); margin-top: 1px; }
.btn-yellow.held, .btn-blue.held { filter: brightness(.8); }
.dial-section { position: relative; width: 246px; height: 226px; display: flex; align-items: center; justify-content: center; margin-bottom: 6px; flex: none; }
.dial-lbl {
  position: absolute; transform: translate(-50%, -50%); color: #f4f4f4; font-size: 9.5px; font-weight: 800; letter-spacing: .2px; white-space: nowrap;
  background: none; border: 0; cursor: pointer; padding: 3px 2px !important; border-radius: 4px; line-height: 1; z-index: 1;
}
.dial-lbl:hover { background: rgba(255, 255, 255, .12); }
.dial-lbl.on { color: #ffc82c; text-shadow: 0 0 6px rgba(255, 200, 44, .8); }
.dial-knob {
  position: relative; width: 162px; height: 162px; border-radius: 50%; cursor: pointer;
  background: radial-gradient(circle at 50% 45%, #2b2d30 0%, #191a1c 68%, #0d0e0f 100%);
  box-shadow: 0 8px 16px rgba(0, 0, 0, .85), inset 0 2px 3px rgba(255, 255, 255, .18), inset 0 -4px 8px rgba(0, 0, 0, .9), 0 0 0 5px #121315;
  display: flex; align-items: center; justify-content: center;
}
.dial-pointer {
  position: absolute; width: 26px; height: 136px; border-radius: 12px; pointer-events: none;
  background: linear-gradient(90deg, #18191b 0%, #3a3d42 50%, #161719 100%);
  box-shadow: 0 4px 8px rgba(0, 0, 0, .85), inset 0 1px 2px rgba(255, 255, 255, .22);
  transition: transform .28s var(--ease);
}
.dial-pointer::before { content: ""; position: absolute; top: 6px; left: 50%; transform: translateX(-50%); width: 4px; height: 18px; background: #e8e8e8; border-radius: 2px; }
.dial-center-cap { position: relative; z-index: 2; width: 56px; height: 56px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #3c3f44, #151618); box-shadow: inset 0 2px 3px rgba(255, 255, 255, .2), 0 2px 5px rgba(0, 0, 0, .8); pointer-events: none; }
.jacks-section { width: 100%; display: flex; justify-content: space-between; align-items: flex-end; padding: 0 4px; margin-top: 4px; }
.jack-col { display: flex; flex-direction: column; align-items: center; gap: 5px; width: 30%; }
.jack-title { font-size: 10px; font-weight: 900; color: #f2f2f2; letter-spacing: .3px; }
.jack-title.com { color: #f39c12; font-size: 11px; }
.warn-triangle { color: #f39c12; font-size: 12px; line-height: 1; }
.jack-hole {
  width: 42px; height: 42px; border-radius: 50%; padding: 0; cursor: default;
  background: radial-gradient(circle at 50% 45%, #090909 0%, #18191b 60%, #2a2c30 100%);
  border: 3px solid #44474c; box-shadow: inset 0 4px 10px rgba(0, 0, 0, .95), 0 2px 4px rgba(0, 0, 0, .7), 0 0 0 2px #141517;
  display: flex; align-items: center; justify-content: center;
}
.jack-hole::after { content: ""; width: 14px; height: 14px; border-radius: 50%; background: radial-gradient(circle, #000 0%, #141416 100%); box-shadow: inset 0 1px 2px rgba(255, 255, 255, .15); }
.jack-hole[data-jack] { cursor: pointer; }
.jack-hole.red { background: radial-gradient(circle at 38% 32%, #ff7a6e, #b3140c 70%); }
.jack-hole.black { background: radial-gradient(circle at 38% 32%, #6b6e74, #101113 70%); }
.jack-hole.red::after, .jack-hole.black::after { background: radial-gradient(circle at 40% 35%, #e8e8e8, #7d8189); width: 12px; height: 12px; }
.jack-subtext { font-size: 7.5px; font-weight: 700; color: #d8d8d8; text-align: center; line-height: 1.15; letter-spacing: .1px; }

/* ===== Welcome pages ===== */
#splash, #home { position: fixed; inset: 0; background: #0f172a; color: #fff; z-index: 20; }
#splash { z-index: 30; display: flex; flex-direction: column; align-items: center; justify-content: center; font: bold 24px sans-serif; gap: 16px; }
#splash div { font-size: 64px; }
#splash span { width: 40px; height: 40px; border: 4px solid #334155; border-top-color: #facc15; border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
#home { overflow: auto; padding: 24px 16px; font-family: sans-serif; }
#home button { display: block; width: 100%; margin: 6px 0; padding: 14px; border: 0; border-radius: 10px; background: #1e293b; color: #fff; text-align: left; font-size: 15px; }
#home div:not(.stage, .world, .box) { display: flex; gap: 6px; } #home div button:last-child { width: auto; }
#splash, #home { background: radial-gradient(circle at 50% 15%, #1e3a5f, #070b14 75%); }
.stage { perspective: 700px; height: 220px; width: 100%; display: flex; align-items: center; justify-content: center; flex: none; }
.world { position: relative; width: 0; height: 0; transform-style: preserve-3d; animation: orbit 14s linear infinite; }
.box, .box i { position: absolute; transform-style: preserve-3d; }
.box i { left: 0; top: 0; box-shadow: inset 0 0 14px #0005; }
@keyframes orbit { from { transform: rotateX(-28deg) rotateY(0); } to { transform: rotateX(-28deg) rotateY(360deg); } }
#home h1 { text-align: center; margin: 0; font-size: 26px; text-shadow: 0 2px 0 #b45309, 0 4px 0 #78350f, 0 8px 18px #000; }
#home, #home * { box-sizing: border-box; }
#home > * { max-width: 460px; margin-left: auto; margin-right: auto; }
#home button { background: linear-gradient(145deg, #26364f, #151f33); box-shadow: 0 5px 0 #05080f, 0 10px 18px #0007; margin-bottom: 12px; transition: transform .15s; }
#home button:hover, #home button:active { transform: perspective(500px) rotateX(10deg) translateY(2px) scale(1.02); }
@media (prefers-reduced-motion: reduce) {
  .world { animation: none; transform: rotateX(-28deg) rotateY(-30deg); }
  #tray, #tray.open { transition-duration: .01s; }
  .dial-pointer { transition: none; }
}
/* ===== Home: project cards ===== */
#home { padding: 24px 16px 48px; }
.home-head { max-width: 760px; margin: 0 auto 8px; text-align: center; }
.home-head h1 { margin: 0 0 6px; font-size: 26px; text-shadow: 0 2px 0 #b45309, 0 4px 0 #78350f, 0 8px 18px #000; }
.home-head p { margin: 0; color: #cbd5e1; font-size: 14px; }
.home-head .stage { height: 200px; }
.home-actions { max-width: 760px; margin: 8px auto 20px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.home-btn {
  display: inline-flex; align-items: center; justify-content: center; min-width: 180px; padding: 12px 18px;
  border: 0; border-radius: 10px; background: linear-gradient(145deg, #26364f, #151f33); color: #fff;
  font-size: 14px; box-shadow: 0 4px 0 #05080f, 0 8px 16px #0007; cursor: pointer; transition: transform .15s;
}
.home-btn:hover { transform: translateY(1px); }

#home h2 { text-align: center; margin: 24px 0 12px; font-size: 17px; color: #e2e8f0; letter-spacing: .02em; }

.cards {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
  max-width: 860px; margin: 0 auto;
}
@media (max-width: 640px) { .cards { grid-template-columns: 1fr; } }

.card {
  display: flex; flex-direction: column; overflow: hidden; border-radius: 14px;
  background: linear-gradient(160deg, #1e293b, #0f172a);
  box-shadow: 0 4px 0 #05080f, 0 10px 20px #0008;
  border: 1px solid #1f2a3d;
}
.card-img {
  width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block;
  background: #0b1220;
}
.card-body { display: flex; flex-direction: column; flex: 1; padding: 12px 14px 14px; }
.card-body h3 { margin: 0 0 6px; font-size: 16px; color: #f8fafc; }
.card-desc { margin: 0 0 10px; font-size: 13px; line-height: 1.45; color: #cbd5e1; }
.card-sub { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #94a3b8; margin-bottom: 4px; }
.card-tools {
  margin: 0 0 14px; padding-left: 18px; font-size: 13px; line-height: 1.5; color: #e2e8f0;
  list-style: disc;
}
.card-tools li { margin: 1px 0; }
.card-btn {
  margin-top: auto; padding: 11px 14px; border: 0; border-radius: 8px; cursor: pointer;
  background: #facc15; color: #111; font-size: 14px; font-weight: 600; text-align: center;
  transition: filter .12s, transform .1s;
}
.card-btn:hover { filter: brightness(.94); }
.card-btn:active { transform: scale(.98); }

/* saved projects list */
.home-empty { text-align: center; color: #94a3b8; font-size: 13px; }
.saves { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 8px; }
.save-row { display: flex; align-items: center; gap: 6px; }
.save-row input {
  flex: 1; min-width: 0; padding: 11px 12px; border: 1px solid #334155; border-radius: 8px;
  background: #0f172a; color: #e2e8f0; font-size: 14px;
}
.save-load {
  flex: 1; min-width: 0; text-align: left; padding: 11px 14px; border: 0; border-radius: 8px;
  background: #1e293b; color: #f1f5f9; font-size: 14px; cursor: pointer;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.save-load:hover { background: #26354d; }
.save-act {
  flex: none; padding: 10px 12px; border: 0; border-radius: 8px; cursor: pointer;
  background: #26364f; color: #e2e8f0; font-size: 13px;
}
.save-act:hover { background: #334a68; }

/* neutralize the old single-file home rules that fo0ught the grid */
#home > * { max-width: none; margin-left: 0; margin-right: 0; }
#home div:not(.stage, .world, .box, .card, .card-body, .saves, .save-row, .home-head, .home-actions, .cards) { display: block; gap: 0; }
#home div.cards { display: grid; }
#home button { width: auto; text-align: inherit; margin: 0; }

/* ============================================================
   HOME RESET — must stay at the very end so it overrides the
   earlier single-file #home rules (heading, flex wrapper, etc.)
   ============================================================ */

/* 1. stop the old "everything is a flex row" rule */
#home div:not(.stage, .world, .box) { display: block; gap: 0; }
#home div.cards { display: grid; }
#home div.save-row { display: flex; align-items: center; gap: 6px; }
#home div.home-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }

/* 2. remove the old max-width / centering that squeezed the header */
#home > * { max-width: none; margin-left: 0; margin-right: 0; }

/* 3. neutralise the old global button styling so only our card/action buttons look like buttons */
#home button { width: auto; margin: 0; padding: 0; text-align: inherit; background: none; box-shadow: none; border: 0; border-radius: 0; transition: none; }
#home button:hover, #home button:active { transform: none; }

/* 4. heading + tagline: single column, normal wrap */
#home .home-head { max-width: 760px; margin: 0 auto 8px; text-align: center; }
#home .home-head h1 { margin: 0 0 8px; font-size: 26px; line-height: 1.2; text-shadow: 0 2px 0 #b45309, 0 4px 0 #78350f, 0 8px 18px #000; }
#home .home-head p { margin: 0; color: #cbd5e1; font-size: 14px; line-height: 1.5; }
#home .home-head .stage { height: 200px; }

/* 5. actions row */
#home .home-actions { max-width: 760px; margin: 8px auto 20px; }
#home .home-btn {
  display: inline-flex; align-items: center; justify-content: center; min-width: 180px;
  padding: 12px 18px; border: 0; border-radius: 10px;
  background: linear-gradient(145deg, #26364f, #151f33); color: #fff; font-size: 14px;
  box-shadow: 0 4px 0 #05080f, 0 8px 16px #0007; cursor: pointer;
}
#home .home-btn:hover { transform: translateY(1px); }

/* 6. section titles */
#home h2 { text-align: center; margin: 24px 0 12px; font-size: 17px; color: #e2e8f0; letter-spacing: .02em; }

/* 7. card grid: two columns desktop, one column mobile */
#home .cards {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
  max-width: 860px; margin: 0 auto;
}
@media (max-width: 640px) { #home .cards { grid-template-columns: 1fr; } }

/* 8. cards */
#home .card {
  display: flex; flex-direction: column; overflow: hidden; border-radius: 14px;
  background: linear-gradient(160deg, #1e293b, #0f172a);
  box-shadow: 0 4px 0 #05080f, 0 10px 20px #0008; border: 1px solid #1f2a3d;
}
#home .card-img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block; background: #0b1220; }
#home .card-body { display: flex; flex-direction: column; flex: 1; padding: 12px 14px 14px; }
#home .card-body h3 { margin: 0 0 6px; font-size: 16px; color: #f8fafc; }
#home .card-desc { margin: 0 0 10px; font-size: 13px; line-height: 1.45; color: #cbd5e1; }
#home .card-sub { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #94a3b8; margin-bottom: 4px; }
#home .card-tools { margin: 0 0 14px; padding-left: 18px; font-size: 13px; line-height: 1.5; color: #e2e8f0; list-style: disc; }
#home .card-tools li { margin: 1px 0; }
#home .card-btn {
  margin-top: auto; width: 100%; padding: 11px 14px; border: 0; border-radius: 8px; cursor: pointer;
  background: #facc15; color: #111; font-size: 14px; font-weight: 600; text-align: center;
}
#home .card-btn:hover { filter: brightness(.94); }
#home .card-btn:active { transform: scale(.98); }

/* 9. saved projects */
#home .home-empty { text-align: center; color: #94a3b8; font-size: 13px; }
#home .saves { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 8px; }
#home .save-row input { flex: 1; min-width: 0; padding: 11px 12px; border: 1px solid #334155; border-radius: 8px; background: #0f172a; color: #e2e8f0; font-size: 14px; }
#home .save-load { flex: 1; min-width: 0; text-align: left; padding: 11px 14px; border: 0; border-radius: 8px; background: #1e293b; color: #f1f5f9; font-size: 14px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#home .save-load:hover { background: #26354d; }
#home .save-act { flex: none; padding: 10px 12px; border: 0; border-radius: 8px; cursor: pointer; background: #26364f; color: #e2e8f0; font-size: 13px; }
#home .save-act:hover { background: #334a68; }

/* ===== Joystick ===== */
#joy {
  position: fixed; left: 16px; bottom: calc(var(--status) + 16px); width: 100px; height: 100px;
  border-radius: 50%; background: rgba(15, 23, 42, .35); border: 2px solid rgba(255, 255, 255, .35);
  z-index: 7; touch-action: none; display: grid; place-items: center;
  box-shadow: 0 6px 18px rgba(0, 0, 0, .3);
}
#joyKnob {
  width: 44px; height: 44px; border-radius: 50%; background: rgba(255, 255, 255, .75);
  box-shadow: 0 2px 8px rgba(0, 0, 0, .35); pointer-events: none;
}
/* ===== stage & landscape rotation (single source of truth) ===== */
html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; }

#stage {
  position: fixed;
  inset: 0;                 /* unrotated: fill the viewport */
  width: auto;
  height: auto;
  transform-origin: 0 0;
  overflow: hidden;
}

#stage canvas {
  position: absolute;
  top: 0; left: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

body.rotated #stage {
  inset: auto;              /* clear top/right/bottom/left */
  top: 0;
  left: 100vw;
  width: 100vh;
  height: 100vw;
  transform: rotate(90deg);
  transform-origin: 0 0;
}

/* any fixed-position child must become absolute inside the transformed stage */
body.rotated #topbar,
body.rotated #meter,
body.rotated #editor,
body.rotated #tray,
body.rotated #home,
body.rotated #splash,
body.rotated #status,
body.rotated #log,
body.rotated #guide,
body.rotated #joy {
  position: absolute;
}

/* ===== Hide / show the top bar: the last item of the command list, scrolls with the other buttons ===== */
#barToggle {
  flex: none; width: 32px; height: 32px; margin-left: 2px; padding: 0;
  border: 1px solid var(--line); border-radius: 4px; background: rgba(255, 255, 255, .6); color: var(--accent);
  font-size: 14px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
}
#barToggle:hover { background: #fff; }
#barToggle:active { background: #e8e8e8; }
#barToggle svg { width: 20px; height: 20px; fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform .2s var(--ease); }
body.bar-hidden { --bar: env(safe-area-inset-top, 0px); }
body.bar-hidden #topbar {
  height: 0; padding: 0; border: 0; background: none; box-shadow: none;
  -webkit-backdrop-filter: none; backdrop-filter: none; pointer-events: none;
}
body.bar-hidden #topbar > .appname, body.bar-hidden #cmds > :not(#barToggle) { display: none; }
body.bar-hidden #cmds { overflow: visible; }
body.bar-hidden #barToggle {
  position: absolute; top: calc(env(safe-area-inset-top, 0px) + 6px); left: max(8px, env(safe-area-inset-left, 0px)); margin: 0;
  pointer-events: auto; background: rgba(243, 243, 243, .92); border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .25);
}
body.bar-hidden #barToggle svg { transform: rotate(180deg); }

/* ===== UI scale: --ui is 1 normally, >1 when a phone browser is in "Desktop site" mode (see js/uiScale.js) ===== */
#topbar, #tray, #status, #editor, #log, #guide, #home { zoom: var(--ui, 1); }
#joy {
  left: calc(16px * var(--ui, 1)); bottom: calc(var(--status) * var(--ui, 1) + 16px * var(--ui, 1));
  width: calc(100px * var(--ui, 1)); height: calc(100px * var(--ui, 1));
}
#joyKnob { width: calc(44px * var(--ui, 1)); height: calc(44px * var(--ui, 1)); }
html.ui-scaled #topbar, html.ui-scaled #tray { -webkit-backdrop-filter: none; backdrop-filter: none; }


/* ===== Rotated stage: use the visible viewport (dvh) so the end of the bar isn't pushed under a retractable browser URL bar.
   In an installed app / fullscreen there is no URL bar, so dvh equals vh and nothing changes. ===== */
@supports (height: 100dvh) {
  body.rotated #stage { left: 100dvw; width: 100dvh; height: 100dvw; }
}

/* ===== Anti-flicker (desktop site / landscape) ===== */
/* scrolling inside the bar, the tray or the home page must never chain to the page (that moves the browser's
   URL bar, resizes the viewport and re-lays-out every HTML element while the canvas stays put) */
html, body { overscroll-behavior: none; }
#cmds, #tray, #home, #editor { overscroll-behavior: contain; }
/* Touch axes are screen axes: the stage is rotated 90deg in landscape, so a single-axis value blocks scrolling there. */
#home, #cmds { touch-action: pan-x pan-y; }
/* give the HTML layers their own compositor layers so the animated canvas underneath doesn't repaint them */
#stage, #topbar, #status, #home { will-change: transform; }
/* the home page's endlessly orbiting 3D model + zoom + rotation is what makes the page blink when scaled */
html.ui-scaled .world, body.rotated .world { animation: none; transform: rotateX(-28deg) rotateY(-30deg); }

/* ===== Cloud: account bar, per-save actions, shared/community rows ===== */
#home .save-item { display: block; }
#home .acct { max-width: 760px; margin: 0 auto 8px; }
#home div.acct-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
#home .acct-text { color: #cbd5e1; font-size: 13px; }
#home .cloud-input { flex: 0 1 220px; min-width: 0; padding: 10px 12px; border: 1px solid #334155; border-radius: 8px; background: #0f172a; color: #e2e8f0; font-size: 14px; }
#home .home-btn.small { min-width: 0; padding: 10px 14px; }
#home .acct .save-act { font-size: 13px; }
#home div.cloud-msg { min-height: 0; margin-top: 4px; text-align: center; font-size: 12px; color: #94a3b8; }
#home div.cloud-msg.err { color: #fca5a5; }
#home div.cloud-msg.ok { color: #86efac; }
#home div.cloud-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0 0 2px; }
#home .chip { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 999px; background: #0f172a; border: 1px solid #334155; color: #cbd5e1; font-size: 12px; }
#home .chip-x { padding: 0 2px; background: none; color: #94a3b8; border: 0; cursor: pointer; font-size: 12px; }
#home .save-act:disabled, #home .home-btn:disabled { opacity: .55; cursor: default; }
#home div.share-panel { margin: 6px 0 0 2px; padding: 10px; border-radius: 10px; background: #0b1220; border: 1px solid #1f2a3d; }
#home div.share-form { display: flex; gap: 6px; margin-bottom: 8px; }
#home div.share-form .cloud-input { flex: 1; }
#home div.share-list { display: flex; flex-wrap: wrap; gap: 6px; }
#home .who { flex: none; color: #94a3b8; font-size: 12px; }

/* ===== Home hub and sub-pages ===== */
#home .home-head { margin-bottom: 14px; }
#home div.hub-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; max-width: 760px; margin: 18px auto 0; }
@media (max-width: 520px) { #home div.hub-grid { grid-template-columns: 1fr; } }
#home .hub-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 16px; text-align: left; cursor: pointer;
  border: 1px solid #1f2a3d; border-radius: 14px; color: #f8fafc;
  background: linear-gradient(160deg, #1e293b, #0f172a); box-shadow: 0 4px 0 #05080f, 0 10px 20px #0008;
}
#home .hub-card:active { transform: translateY(2px); box-shadow: 0 2px 0 #05080f, 0 6px 12px #0008; }
#home .hub-icon { font-size: 28px; line-height: 1; margin-bottom: 4px; }
#home .hub-title { font-size: 16px; font-weight: 700; }
#home .hub-sub { font-size: 13px; line-height: 1.4; color: #94a3b8; }
#home div.page-bar { max-width: 860px; margin: 0 auto; }
#home .back-btn { padding: 9px 14px; border-radius: 8px; background: #26364f; color: #e2e8f0; font-size: 14px; cursor: pointer; }
#home .back-btn:hover { background: #334a68; }
#home h2.page-title { margin: 10px 0 6px; }
#home .page-blurb { max-width: 560px; margin: 0 auto 16px; text-align: center; color: #94a3b8; font-size: 13px; line-height: 1.5; }
#home div.page-note { max-width: 560px; margin: 16px auto; text-align: center; }
#home div.page-note .home-btn { margin-top: 10px; }

/* The loader keeps its rotating table even in landscape / scaled mode (the home page no longer has a model). */
@media (prefers-reduced-motion: no-preference) {
  html.ui-scaled #splash .world, body.rotated #splash .world { animation: orbit 14s linear infinite; }
}

/* ===== Home redesign: header, hero, project cards, tools banner, tab bar ===== */
#home { padding: 12px 14px 0; background: radial-gradient(circle at 50% 0%, #10264a, #060a14 70%); }
#home .shell { max-width: 860px; margin: 0 auto; padding-bottom: 18px; }
#home h2 { text-align: left; }

#home div.app-head { display: flex; align-items: center; justify-content: space-between; padding: 4px 2px 12px; }
#home div.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
#home .logo { width: 40px; height: 40px; border-radius: 10px; box-shadow: 0 0 0 1px #1e3a8a, 0 4px 14px #0ea5e944; }
#home div.brand-name { display: flex; flex-direction: column; font-size: 18px; font-weight: 700; line-height: 1.1; color: #f8fafc; }
#home .blue { color: #3b82f6; }
#home div.head-actions { display: flex; flex: none; gap: 10px; }
#home .round-btn { position: relative; flex: 0 0 42px; width: 42px; height: 42px; min-width: 42px; min-height: 42px; aspect-ratio: 1 / 1; padding: 0; overflow: hidden; line-height: 1; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: #0f1b33; border: 1px solid #1e3a8a; color: #cbd5e1; cursor: pointer; font-size: 17px; font-weight: 700; }
#home .round-btn.avatar { background: linear-gradient(145deg, #3b82f6, #1d4ed8); color: #fff; border-color: #60a5fa; }
#home .round-btn .ic { width: 22px; height: 22px; }
#home .dot { position: absolute; top: 8px; right: 9px; width: 9px; height: 9px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 0 2px #0f1b33; }
#home .ic { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* hero */
#home .hero { position: relative; overflow: hidden; display: flex; align-items: flex-end; min-height: 430px; border-radius: 22px; border: 1px solid #1d4ed8; background: #0a1226; box-shadow: 0 0 24px #1d4ed833; }
#home .hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 78% 30%; }
#home .hero-fade { position: absolute; inset: 0; background: linear-gradient(90deg, #0a1226e6 0%, #0a1226b3 38%, #0a122600 72%), linear-gradient(0deg, #0a1226 0%, #0a122600 45%); }
#home .hero-copy { position: relative; width: 100%; padding: 18px 18px 16px; }
#home .hero h1 { margin: 0 0 8px; text-align: left; font-size: 44px; line-height: 1.02; letter-spacing: -.5px; text-shadow: none; display: flex; flex-direction: column; color: #fff; }
#home .hero h1 .blue { background: linear-gradient(90deg, #22d3ee, #0ea5e9 60%, #3b82f6); -webkit-background-clip: text; background-clip: text; color: transparent; }
#home .hero p { margin: 0 0 16px; max-width: 300px; font-size: 15px; line-height: 1.45; color: #cbd5e1; }
#home .free-btn { display: inline-flex; align-items: center; gap: 10px; padding: 14px 18px; border-radius: 14px; cursor: pointer; background: linear-gradient(180deg, #fde047, #f59e0b); color: #111827; font-size: 16px; font-weight: 700; box-shadow: 0 6px 20px #f59e0b55; }
#home .free-btn .ic { width: 24px; height: 24px; }
#home .resume-btn { display: block; margin-top: 10px; padding: 9px 14px; border-radius: 10px; background: #0f1b33cc; border: 1px solid #3b82f6; color: #bfdbfe; font-size: 13px; cursor: pointer; }
#home div.hero-chips { display: flex; flex-wrap: wrap; gap: 10px 18px; margin-top: 16px; font-size: 13px; color: #e2e8f0; }
#home .hero-chips span { display: inline-flex; align-items: center; gap: 6px; }
#home .hero-chips .ic { color: #38bdf8; width: 20px; height: 20px; }

/* section heading */
#home div.sec-head { display: flex; align-items: baseline; justify-content: space-between; margin: 22px 2px 10px; }
#home div.sec-head h2 { margin: 0; font-size: 24px; color: #f8fafc; }
#home .see-all { display: inline-flex; align-items: center; gap: 2px; color: #38bdf8; font-size: 15px; font-weight: 600; cursor: pointer; }

/* project cards: two columns even on phones */
#home .cards, #home div.cards { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; max-width: none; }
#home .card { background: #0e1a33; border: 1px solid #1c2c4d; box-shadow: none; border-radius: 16px; }
#home div.card-media { position: relative; }
#home .card-img { aspect-ratio: 16 / 8; }
#home .badge { position: absolute; top: 8px; right: 8px; display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: #0b1220cc; border: 1px solid #243556; color: #e2e8f0; font-size: 11px; }
#home .badge i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
#home .lv-green i { color: #22c55e; } #home .lv-orange i { color: #f59e0b; } #home .lv-red i { color: #ef4444; }
#home .card-body { padding: 10px 12px 12px; }
#home .card-body h3 { font-size: 17px; margin: 0 0 4px; }
#home .card-desc { font-size: 12px; line-height: 1.4; color: #94a3b8; margin: 0 0 8px; }
#home div.card-parts { display: flex; align-items: flex-start; gap: 6px; margin-bottom: 8px; font-size: 12px; line-height: 1.35; color: #cbd5e1; }
#home .card-parts .ic { width: 15px; height: 15px; margin-top: 1px; color: #94a3b8; }
#home div.card-meta { display: flex; align-items: center; gap: 4px; margin-bottom: 12px; font-size: 12px; color: #cbd5e1; }
#home .step-dot { width: 18px; height: 18px; border-radius: 50%; border: 1px solid #3b82f6; color: #60a5fa; font-size: 10px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; }
#home .card-meta span { margin-left: 4px; }
#home .card-btn { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 11px 10px; border-radius: 10px; background: linear-gradient(180deg, #22a55a, #15803d); color: #fff; font-size: 14px; font-weight: 600; }
#home .card-btn .ic { width: 16px; height: 16px; }

/* tools banner */
#home div.tools { display: flex; align-items: center; gap: 12px; margin-top: 16px; padding: 12px 14px; border-radius: 16px; background: linear-gradient(90deg, #0e2142, #0b1428); border: 1px solid #1d4ed8; }
#home .tools-ic { flex: none; width: 46px; height: 46px; border-radius: 10px; background: #0b1730; border: 1px solid #1e3a8a; color: #38bdf8; display: inline-flex; align-items: center; justify-content: center; }
#home .tools-ic .ic { width: 28px; height: 28px; }
#home div.tools-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
#home .tools-text b { font-size: 16px; color: #f8fafc; }
#home .tools-text span { font-size: 12px; color: #94a3b8; }
#home .tools-btn { flex: none; display: inline-flex; align-items: center; gap: 2px; padding: 10px 14px; border-radius: 999px; background: linear-gradient(180deg, #0ea5e9, #0369a1); color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }

/* Bottom navigation: original visual styling, pinned to the viewport independently of scrolling. */
/* Keep the tab bar as a direct viewport overlay. Only its position is changed; its
   original colors, active-tab treatment, icon sizing and spacing remain untouched. */
body > nav.tabbar {
  position: fixed !important;
  top: auto !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  z-index: 1000 !important;
  display: flex;
  justify-content: space-around;
  gap: 4px;
  width: 100%;
  margin: 0 !important;
  box-sizing: border-box;
  padding: 8px max(10px, env(safe-area-inset-right, 0px)) calc(8px + env(safe-area-inset-bottom, 0px)) max(10px, env(safe-area-inset-left, 0px));
  background: #070d1bf2;
  border-top: 1px solid #14233f;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  transform: none !important;
}
/* Keep page content scrollable above the viewport-pinned tab bar, even on short/empty pages. */
#home { overflow-x: hidden; overflow-y: auto; padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px)); overscroll-behavior-y: contain; }
nav.tabbar .tab { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 4px; border: 0; border-radius: 12px; background: transparent; box-shadow: none; -webkit-appearance: none; appearance: none; color: #94a3b8; font-size: 12px; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background .15s, color .15s; }
nav.tabbar .tab:active { background: #0d1a33; }
nav.tabbar .tab .ic { width: 22px; height: 22px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
nav.tabbar .tab.on { background: #10264a; color: #fbbf24; box-shadow: inset 0 0 0 1px #1d4ed8, 0 0 12px #1d4ed855; }

/* Orientation control is available throughout the home pages, not only on the wiring board. */
#home .home-orientation { display: inline-flex; align-items: center; justify-content: center; min-height: 36px; padding: 7px 10px; border: 1px solid #31517e; border-radius: 9px; background: #102342; color: #dbeafe; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; }
#home .page-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
#home .page-bar .home-orientation { margin-left: auto; }
#home .page-note { padding: 16px; border: 1px solid #31517e; border-radius: 14px; background: linear-gradient(135deg, #102342, #0b172c); color: #dbeafe; }
#home .page-note .home-empty { color: #dbeafe; line-height: 1.5; }

#home .community-composer { max-width: 760px; margin: 10px auto 14px; padding: 12px; border: 1px solid #334155; border-radius: 12px; background: #0b1220; }
#home .community-composer textarea { display: block; width: 100%; min-height: 76px; resize: vertical; box-sizing: border-box; margin-bottom: 8px; }
#home .community-message { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #263449; }
#home .community-message-text { flex: 1 1 100%; margin: 0; color: #e2e8f0; white-space: pre-wrap; overflow-wrap: anywhere; }
#home .community-signin { text-align: center; margin: 10px auto; }

/* ===== First-run tutorial ===== */
#tutorial {
  position: fixed; inset: 0; z-index: 15; pointer-events: none; display: grid; place-items: center;
  padding: calc(var(--bar) + 12px) 14px calc(var(--status) + 12px); box-sizing: border-box;
}
body.rotated #tutorial { position: absolute; }
#tutorial .tut-card.high { align-self: start; margin-top: 18px; }
#tutorial .tut-card.low { align-self: end; }
.tut-card {
  zoom: var(--ui, 1); width: min(300px, 100%); box-sizing: border-box; padding: 14px 16px 12px; text-align: center;
  background: rgba(10, 18, 38, .9); color: #e8eefc; border: 1px solid rgba(251, 191, 36, .75); border-radius: 16px;
  box-shadow: 0 10px 32px rgba(0, 0, 0, .5); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  animation: tutIn .28s var(--ease);
}
.tut-card.ok { border-color: #4ade80; }
.tut-text { font-size: 15px; line-height: 1.4; margin: 4px 0 10px; }
.tut-hand { height: 44px; font-size: 30px; line-height: 44px; position: relative; }
.tut-hand.swipe-x { animation: tutX 1.5s ease-in-out infinite; }
.tut-hand.swipe-y { animation: tutY 1.5s ease-in-out infinite; }
.tut-hand.swipe-joy { animation: tutJoy 1.8s linear infinite; }
.tut-hand.tap { animation: tutTap 1.2s ease-in-out infinite; }
.tut-hand.hold { animation: tutHold 1.8s ease-in-out infinite; }
.tut-hand.done { color: #4ade80; }
.tut-card.ok .tut-hand { animation: none; color: #4ade80; }
.tut-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; pointer-events: auto; }
.tut-dots { display: flex; gap: 4px; }
.tut-dots i { width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .25); }
.tut-dots i.was { background: #4ade80; } .tut-dots i.on { background: #fbbf24; }
.tut-row button { pointer-events: auto; min-height: 36px; padding: 0 14px; border-radius: 8px; border: 0; font-size: 13px; cursor: pointer; }
.tut-skip { background: transparent; color: #9fb0cf; } .tut-skip:hover { color: #fff; }
.tut-next { background: #fbbf24; color: #1b1b1b; font-weight: 600; margin-left: auto; }
.tut-row .hidden { display: none; }
.tut-hl { animation: tutRing 1.2s ease-in-out infinite; }
#toggle.tut-hl, #cmds.tut-hl { box-shadow: inset 0 0 0 3px #fbbf24; }
@keyframes tutRing { 50% { outline: 3px solid #fbbf24; outline-offset: 3px; } 0%, 100% { outline: 3px solid rgba(251, 191, 36, .35); outline-offset: 6px; } }
@keyframes tutIn { from { opacity: 0; transform: translateY(8px) scale(.97); } }
@keyframes tutX { 0%, 100% { transform: translateX(-46px); } 50% { transform: translateX(46px); } }
@keyframes tutY { 0%, 100% { transform: translateY(-8px); } 50% { transform: translateY(8px); } }
@keyframes tutJoy { 0% { transform: translate(24px, 0); } 25% { transform: translate(0, 12px); } 50% { transform: translate(-24px, 0); } 75% { transform: translate(0, -8px); } 100% { transform: translate(24px, 0); } }
@keyframes tutTap { 0%, 100% { transform: scale(1); } 40% { transform: scale(.82); } }
@keyframes tutHold { 0%, 15% { transform: scale(1); opacity: 1; } 30%, 80% { transform: scale(.82); } 100% { transform: scale(.82); opacity: .4; } }
@media (prefers-reduced-motion: reduce) { .tut-hand, .tut-hl, .tut-card { animation: none !important; } }

/* ===== Account: sign-in / create account, profile card, plan ===== */
#home div.auth-card, #home div.profile-card, #home div.plan-card { max-width: 560px; margin: 14px auto; padding: 16px; border: 1px solid #1d3a6b; border-radius: 16px; background: linear-gradient(160deg, #0e2142, #0b1428); text-align: left; display: block; }
#home div.auth-tabs { display: flex; gap: 6px; margin-bottom: 12px; padding: 4px; border-radius: 12px; background: #070d1b; }
#home .auth-tab { flex: 1; padding: 9px 6px; border-radius: 9px; background: transparent; box-shadow: none; color: #94a3b8; font-size: 14px; font-weight: 600; text-align: center; cursor: pointer; }
#home .auth-tab.on { background: #10264a; color: #fbbf24; box-shadow: inset 0 0 0 1px #1d4ed8; }
#home label.fld { display: block; margin: 0 0 12px; }
#home label.fld > span { display: block; margin-bottom: 5px; color: #cbd5e1; font-size: 12px; font-weight: 600; }
#home label.fld > small { display: block; margin-top: 4px; color: #94a3b8; font-size: 11px; line-height: 1.4; }
#home label.fld .cloud-input, #home label.fld select.cloud-input { display: block; width: 100%; flex: none; box-sizing: border-box; }
#home .cloud-input[readonly] { opacity: .75; }
#home select.cloud-input { -webkit-appearance: none; appearance: none; background-image: linear-gradient(45deg, transparent 50%, #94a3b8 50%), linear-gradient(135deg, #94a3b8 50%, transparent 50%); background-position: calc(100% - 18px) 50%, calc(100% - 13px) 50%; background-size: 5px 5px; background-repeat: no-repeat; padding-right: 34px; }
#home div.auth-card .home-btn, #home div.profile-card .home-btn { display: block; width: 100%; margin: 4px 0 0; text-align: center; }
#home div.profile-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
#home .profile-avatar { flex: none; width: 52px; height: 52px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: #1d4ed8; color: #fff; font-size: 22px; font-weight: 700; }
#home div.profile-id { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
#home .profile-id b { font-size: 17px; color: #f8fafc; overflow-wrap: anywhere; }
#home .profile-id span { font-size: 12px; color: #94a3b8; overflow-wrap: anywhere; }
#home div.profile-actions { display: flex; gap: 8px; margin-top: 8px; }
#home div.profile-actions .save-act { flex: 1; padding: 10px; text-align: center; }
#home div.plan-card h3 { margin: 0 0 6px; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: #94a3b8; }
#home div.plan-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
#home .plan-name { font-size: 20px; font-weight: 700; color: #f8fafc; }
#home .plan-badge { padding: 4px 10px; border-radius: 999px; background: #14532d; color: #86efac; font-size: 12px; font-weight: 700; }
#home .plan-list { margin: 10px 0 0; padding-left: 18px; color: #cbd5e1; font-size: 13px; line-height: 1.6; }
#home .plan-soon { margin: 10px 0 0; color: #94a3b8; font-size: 12px; }

/* ===== My bench: saved builds as cards ===== */
#home article.save-card { display: block; margin: 0 0 12px; padding: 14px; border: 1px solid #1d3a6b; border-radius: 14px; background: linear-gradient(160deg, #0e2142, #0b1428); box-shadow: 0 4px 0 #05080f, 0 8px 16px #0006; text-align: left; }
#home .save-name { margin: 0 0 4px; font-size: 17px; line-height: 1.3; color: #f8fafc; overflow-wrap: anywhere; }
#home .save-desc { margin: 0 0 10px; color: #cbd5e1; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-wrap; }
#home div.save-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
#home .save-card .save-open { flex: 1 1 90px; margin: 0; padding: 10px 14px; border: 0; border-radius: 10px; background: linear-gradient(180deg, #22a55a, #15803d); box-shadow: none; color: #fff; font-size: 14px; font-weight: 600; text-align: center; cursor: pointer; }
#home .save-card .save-act { flex: none; margin: 0; padding: 10px 14px; border-radius: 10px; box-shadow: none; }
#home .save-card input.cloud-input, #home .save-card textarea.cloud-input { display: block; width: 100%; flex: none; box-sizing: border-box; margin: 0 0 8px; }
#home .save-card textarea.cloud-input { resize: vertical; min-height: 64px; font-family: inherit; }
#home .save-card div.cloud-row { padding-top: 10px; margin: 10px 0 0; border-top: 1px solid #1f2a3d; }
#back-toast { position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 2000; padding: 10px 16px; border-radius: 999px; background: #0b1428ee; border: 1px solid #1d4ed8; color: #e2e8f0; font-size: 13px; pointer-events: none; }
