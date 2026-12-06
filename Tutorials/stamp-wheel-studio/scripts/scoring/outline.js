// Compare the centers of the deposited stamps with the lines in the reference.
// A shared coordinate scale lets a small fish score like a large one.
function normalizeDrawing(points) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const span = Math.max(right - left, bottom - top, 1);
  const cells = new Map();
  for (const point of points) {
    const x = Math.round((point.x - (left + right) / 2) * 100 / span);
    const y = Math.round((point.y - (top + bottom) / 2) * 100 / span);
    cells.set(x + "," + y, { x, y });
  }
  return [...cells.values()];
}

function outlineAgreement(points, comparison) {
  let total = 0;
  for (const point of points) {
    let nearestSquared = Infinity;
    for (const other of comparison) {
      nearestSquared = Math.min(nearestSquared, (point.x - other.x) ** 2 + (point.y - other.y) ** 2);
    }
    // Give full credit within 4% of the drawing span, tapering to zero at 12%.
    total += Math.max(0, Math.min(1, (12 - Math.sqrt(nearestSquared)) / 8));
  }
  return total / points.length;
}

function sampleReference(reference) {
  const samples = [];
  for (const path of reference.querySelectorAll("path")) {
    const length = path.getTotalLength();
    for (let distance = 0; distance < length; distance += 2) {
      samples.push(path.getPointAtLength(distance));
    }
  }
  const eye = reference.querySelector("circle");
  if (eye) samples.push({ x: eye.cx.baseVal.value, y: eye.cy.baseVal.value });
  return normalizeDrawing(samples);
}

function outlineScore(paper, stamps, target) {
  const width = paper.clientWidth;
  const height = paper.clientHeight;
  const centers = Array.from(stamps, stamp => ({
    x: parseFloat(stamp.style.left) * width / 100,
    y: parseFloat(stamp.style.top) * height / 100
  }));
  const drawing = normalizeDrawing(centers);
  const coverage = outlineAgreement(target, drawing);
  const accuracy = outlineAgreement(drawing, target);
  const outline = accuracy + coverage ? 200 * accuracy * coverage / (accuracy + coverage) : 0;
  return { base: Math.round(outline), details: "Outline coverage: " +
    Math.round(coverage * 100) + "% · Stamp accuracy: " + Math.round(accuracy * 100) + "%" };
}
