const shapes = [
  ["Red circle", "#df4835", "#ffd0bb", "M-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0"],
  ["Blue triangle", "#315abf", "#c4d4fa", "M0 -18L18 15H-18Z"],
  ["Green cross", "#21704f", "#b6dfb8", "M-6 -18H6V-6H18V6H6V18H-6V6H-18V-6H-6Z"],
  ["Orange square", "#df7028", "#ffdbac", "M-15 -15H15V15H-15Z"],
  ["Purple diamond", "#7654a4", "#e3cffa", "M0 -20L17 0L0 20L-17 0Z"],
  ["Pink star", "#bf487a", "#ffcddd", "M0 -19L5 -6L19 -6L8 3L12 17L0 9L-12 17L-8 3L-19 -6L-5 -6Z"],
  ["Teal semicircle", "#168184", "#b6e3db", "M-18 9a18 18 0 0 1 36 0Z"],
  ["Gold hexagon", "#aa7913", "#f7e39a", "M-18 0L-9 -16H9L18 0L9 16H-9Z"]
];
const wheel = document.querySelector("#wheel");
const paper = document.querySelector("#paper");
const spin = document.querySelector("#spin");
const statusLabel = document.querySelector("#status");
const undo = document.querySelector("#undo");
const step = 360 / shapes.length;
let selected = 0;
let rotation = 0;
let activePointer = null;
let last = null;
let keyboardPoint = { x: .5, y: .5 };
const strokes = [];

function svg(tag, attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}
function mark(index) {
  const [, fill,, d] = shapes[index];
  return svg("path", { fill, d });
}
function icon(index, size) {
  const node = svg("svg", { viewBox: "-21 -21 42 42", width: size, height: size, "aria-hidden": "true" });
  node.append(mark(index));
  return node;
}
const rotor = svg("g", {});
wheel.append(rotor);
const rimX = 150 * Math.sin(step * Math.PI / 360);
const rimY = -150 * Math.cos(step * Math.PI / 360);
shapes.forEach((shape, index) => {
  const sector = svg("g", { transform: "rotate(" + index * step + ")" });
  const wedge = svg("path", { d: "M0 0L" + -rimX + " " + rimY + "A150 150 0 0 1 " + rimX + " " + rimY + "Z", fill: shape[2], stroke: "#24271e", "stroke-width": 1 });
  const stamp = mark(index);
  stamp.setAttribute("transform", "translate(0 -97) rotate(" + -index * step + ") scale(1.25)");
  sector.append(wedge, stamp);
  rotor.append(sector);
});
wheel.append(svg("circle", { r: 22, fill: "#24271e" }), svg("circle", { r: 7, fill: "#fffaf0" }));

let preview;
function updateSelection() {
  statusLabel.replaceChildren(icon(selected, 21), document.createTextNode(shapes[selected][0]));
  preview?.remove();
  preview = icon(selected, 42);
  preview.classList.add("stamp", "preview");
  preview.style.display = "none";
  paper.append(preview);
}
updateSelection();

spin.addEventListener("click", () => {
  spin.disabled = true;
  preview.style.display = "none";
  statusLabel.textContent = "Spinning...";
  const next = Math.floor(Math.random() * shapes.length);
  const from = rotation;
  const distance = 1080 + ((360 - next * step - from % 360 + 360) % 360);
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2500;
  const start = performance.now();
  function frame(now) {
    const t = duration ? Math.min(1, (now - start) / duration) : 1;
    rotation = from + distance * (1 - (1 - t) ** 3);
    rotor.setAttribute("transform", "rotate(" + rotation + ")");
    if (t < 1) return requestAnimationFrame(frame);
    selected = next;
    updateSelection();
    spin.disabled = false;
  }
  requestAnimationFrame(frame);
});

function point(event) {
  const rect = paper.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function place(node, p) {
  node.style.left = 100 * p.x / paper.clientWidth + "%";
  node.style.top = 100 * p.y / paper.clientHeight + "%";
}
function stampAt(p) {
  const node = icon(selected, 42);
  node.classList.add("stamp");
  place(node, p);
  paper.insertBefore(node, preview);
  strokes[strokes.length - 1].push(node);
  undo.disabled = false;
}
paper.addEventListener("pointerdown", event => {
  if (spin.disabled || activePointer !== null || event.button !== 0) return;
  activePointer = event.pointerId;
  paper.setPointerCapture(activePointer);
  strokes.push([]);
  last = point(event);
  stampAt(last);
});
paper.addEventListener("pointermove", event => {
  if (spin.disabled || (activePointer !== null && activePointer !== event.pointerId)) return;
  const p = point(event);
  place(preview, p);
  preview.style.display = "block";
  if (activePointer === null) return;
  const dx = p.x - last.x;
  const dy = p.y - last.y;
  const length = Math.hypot(dx, dy);
  const spacing = 32;
  const start = last;
  for (let d = spacing; d <= length; d += spacing) {
    last = { x: start.x + dx * d / length, y: start.y + dy * d / length };
    if (last.x >= 0 && last.y >= 0 && last.x <= paper.clientWidth && last.y <= paper.clientHeight) stampAt(last);
  }
});
paper.addEventListener("lostpointercapture", event => {
  if (activePointer === event.pointerId) activePointer = null;
  preview.style.display = "none";
});
paper.addEventListener("pointerleave", () => { preview.style.display = "none"; });
paper.addEventListener("blur", () => { preview.style.display = "none"; });
paper.addEventListener("keydown", event => {
  if (spin.disabled || activePointer !== null) return;
  const moves = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
  const move = moves[event.key];
  if (!move && event.key !== " " && event.key !== "Enter") return;
  event.preventDefault();
  if (move) {
    keyboardPoint.x = Math.max(0, Math.min(1, keyboardPoint.x + move[0] * 20 / paper.clientWidth));
    keyboardPoint.y = Math.max(0, Math.min(1, keyboardPoint.y + move[1] * 20 / paper.clientHeight));
  }
  const p = { x: keyboardPoint.x * paper.clientWidth, y: keyboardPoint.y * paper.clientHeight };
  place(preview, p);
  preview.style.display = "block";
  if (!move) { strokes.push([]); stampAt(p); }
});
undo.addEventListener("click", () => {
  if (activePointer !== null) return;
  for (const node of strokes.pop() || []) node.remove();
  undo.disabled = !strokes.length;
});
