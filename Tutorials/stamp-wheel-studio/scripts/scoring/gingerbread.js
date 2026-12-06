function gingerbreadScore(reference, { drawing, fit, fills, coverage }) {
  const joined = countHandLinks(reference, drawing);
  const colorPoints = fills.reduce((sum, fraction) => sum + 10 * fraction, 0);
  const positions = ["Left", "Middle", "Right"];
  return { base: Math.round(50 * fit + colorPoints + joined * 10),
    details: "Shape filled: " + Math.round(100 * coverage) + "% · " +
      fills.map((fraction, index) => positions[index] + " color: " + Math.round(100 * fraction) + "%").join(" · ") +
      " · Joined hands: " + joined + "/2" };
}

// Look for a continuous ink path across the gap between each pair of sleeves.
function countHandLinks(reference, ink) {
  const side = Math.sqrt(ink.length / 4);
  const bounds = reference.getBBox();
  const scale = side / Math.max(bounds.width, bounds.height);
  const midY = (side - scale * bounds.height) / 2 + (36.5 - bounds.y) * scale;
  let links = 0;
  for (const joint of [54, 108]) {
    const midX = (joint - bounds.x) * scale;
    const left = Math.round(midX - 9 * scale), right = Math.round(midX + 9 * scale);
    const top = Math.floor(midY - 9 * scale), bottom = Math.ceil(midY + 9 * scale);
    const seen = new Set();
    const queue = [];
    function visit(x, y) {
      if (x < left || x > right || y < top || y > bottom) return;
      const index = y * side + x;
      if (seen.has(index) || ink[index * 4 + 3] < 32) return;
      seen.add(index);
      queue.push([x, y]);
    }
    for (let y = top; y <= bottom; y++) visit(left, y);
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      if (x === right) { links++; break; }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) visit(x + dx, y + dy);
      }
    }
  }
  return links;
}
