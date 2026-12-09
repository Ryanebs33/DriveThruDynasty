'use strict';
// Drive-Thru Dynasty add-on: zoom buttons on the map, kept across screens, with scroll position preserved.

(function () {
  const css = `
.zwrap{position:relative}
.zctl{display:flex;gap:6px;justify-content:flex-end;align-items:center;margin:0 0 6px}
.zctl span{font-size:12px;font-weight:800;color:var(--mut);margin-right:auto}
.zctl button{width:36px;height:34px;border:2px solid var(--ink);border-radius:8px;background:var(--paper2);font:800 20px/1 Archivo,sans-serif;color:var(--ink);cursor:pointer;box-shadow:2px 2px 0 var(--ink);padding:0}
.zctl button.fit{width:auto;padding:0 8px;font-size:12px}
.zctl button:active{transform:translate(1px,1px);box-shadow:1px 1px 0 var(--ink)}
`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();

let ZOOM = null;
function autoSize() { return Math.max(18, Math.min(34, Math.floor((Math.min(window.innerWidth, 900) - 30) / G.W))); }
function uiZoom(d) {
  const cur = ZOOM || autoSize();
  ZOOM = d === 0 ? null : Math.max(14, Math.min(52, cur + d));
  render();
}
const _boardHTML4 = boardHTML;
boardHTML = function () {
  if (UI.zoom) { ZOOM = UI.zoom; UI.zoom = null; }
  UI.zoom = ZOOM;
  const h = _boardHTML4();
  UI.zoom = null;
  return `<div class="zwrap"><div class="zctl"><span>Map</span><button onclick="uiZoom(-4)" aria-label="Zoom out">−</button><button class="fit" onclick="uiZoom(0)" aria-label="Fit to screen">Fit</button><button onclick="uiZoom(4)" aria-label="Zoom in">+</button></div>${h}</div>`;
};
const _render4 = render;
render = function () {
  const b = document.querySelector && document.querySelector('.boardwrap');
  const sx = b ? b.scrollLeft : 0, sy = b ? b.scrollTop : 0;
  _render4();
  const nb = document.querySelector && document.querySelector('.boardwrap');
  if (nb) { nb.scrollLeft = sx; nb.scrollTop = sy; }
};
render();
