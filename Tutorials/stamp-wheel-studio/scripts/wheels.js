// Draw the shape and color wheels and pass their results to the canvas.
// Store each shape's name and outline separately from the palette so any shape can use any color.
const shapes = [
  ["circle", "M-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0"],
  ["triangle", "M0 -18L18 15H-18Z"],
  ["cross", "M-6 -18H6V-6H18V6H6V18H-6V6H-18V-6H-6Z"],
  ["square", "M-15 -15H15V15H-15Z"],
  ["diamond", "M0 -20L17 0L0 20L-17 0Z"],
  ["star", "M0 -19L5 -6L19 -6L8 3L12 17L0 9L-12 17L-8 3L-19 -6L-5 -6Z"],
  ["semicircle", "M-18 9a18 18 0 0 1 36 0Z"],
  ["hexagon", "M-18 0L-9 -16H9L18 0L9 16H-9Z"]
];
const colors = [
  ["Red", "#df4835"], ["Orange", "#df7028"], ["Gold", "#aa7913"], ["Green", "#21704f"],
  ["Teal", "#168184"], ["Blue", "#315abf"], ["Purple", "#7654a4"], ["Pink", "#bf487a"]
];
// Look up page elements by their HTML IDs. For example, spin refers to the shape wheel's button.
const wheel = document.querySelector("#wheel");
const spin = document.querySelector("#spin");
const colorWheel = document.querySelector("#color-wheel");
const spinColor = document.querySelector("#spin-color");
const statusLabel = document.querySelector("#status");
// Track shape and color by separate indices. If selected is 1 and selectedColor is 5, the stamp is a blue triangle.
let selected = 0;
let selectedColor = 0;

// svg creates an element, mark draws a shape by index, and icon sizes it for the status display or canvas.
function svg(tag, attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}
function mark(index, fill) {
  return svg("path", { fill, d: shapes[index][1] });
}
function icon(index, size) {
  const node = svg("svg", { viewBox: "-21 -21 42 42", width: size, height: size, "aria-hidden": "true" });
  node.append(mark(index, colors[selectedColor][1]));
  return node;
}
// Put all eight sectors and their symbols in one SVG group so they rotate together.
function drawWheel(element, items, showShapes) {
  const rotor = svg("g", {});
  const step = 360 / items.length;
  const rimX = 150 * Math.sin(step * Math.PI / 360);
  const rimY = -150 * Math.cos(step * Math.PI / 360);
  const d = "M0 0L" + -rimX + " " + rimY + "A150 150 0 0 1 " + rimX + " " + rimY + "Z";
  for (let index = 0; index < items.length; index++) {
    const angle = index * step;
    const sector = svg("g", { transform: "rotate(" + angle + ")" });
    const fill = showShapes ? "#fff" : items[index][1];
    const wedge = svg("path", { d, fill, stroke: "#333", "stroke-width": 1 });
    sector.append(wedge);
    if (showShapes) {
      const stamp = mark(index, "#222");
      stamp.setAttribute("transform", "translate(0 -97) rotate(" + -angle + ") scale(1.25)");
      sector.append(stamp);
    }
    rotor.append(sector);
  }
  element.append(rotor, svg("circle", { r: 22, fill: "#333" }), svg("circle", { r: 7, fill: "#fff" }));
  return rotor;
}
const shapeRotor = drawWheel(wheel, shapes, true);
// The sectors show the eight possible colors. Clicking Spin color draws the next stamp color.
const colorRotor = drawWheel(colorWheel, colors, false);

const drawShape = preparePotion(document.querySelector("#shape-potion"), shapes);
const drawColor = preparePotion(document.querySelector("#color-potion"), colors);

const canvas = createStampCanvas(
  () => icon(selected, 42),
  () => !spin.disabled && !spinColor.disabled
);

// When a wheel stops, update the status display and canvas preview with the selected shape and color.
function updateSelection() {
  statusLabel.replaceChildren(icon(selected, 21), document.createTextNode(colors[selectedColor][0] + " " + shapes[selected][0]));
  canvas.refreshPreview();
}
updateSelection();

// Draw a sector at random. Spin three full turns (1080 degrees), then turn far enough to land that sector under the pointer.
function spinWheel(button, rotor, count, current, draw, select) {
  if (canvas.isDrawing() || button.disabled) return;
  button.disabled = true;
  canvas.hidePreview();
  statusLabel.textContent = "Spinning...";
  const next = draw();
  const step = 360 / count;
  const from = -current * step;
  const distance = 1080 + ((-next * step - from + 360) % 360);
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 2500;
  const start = performance.now();
  // Update the angle each frame to slow the wheel as it approaches its target. Show the result immediately when reduced motion is enabled.
  function frame(now) {
    const t = duration ? Math.min(1, (now - start) / duration) : 1;
    const rotation = from + distance * (1 - (1 - t) ** 3);
    rotor.setAttribute("transform", "rotate(" + rotation + ")");
    if (t < 1) return requestAnimationFrame(frame);
    select(next);
    button.disabled = false;
    updateSelection();
  }
  requestAnimationFrame(frame);
}
spin.addEventListener("click", () => spinWheel(spin, shapeRotor, shapes.length, selected, drawShape, next => { selected = next; }));
spinColor.addEventListener("click", () => spinWheel(spinColor, colorRotor, colors.length, selectedColor, drawColor, next => { selectedColor = next; }));
