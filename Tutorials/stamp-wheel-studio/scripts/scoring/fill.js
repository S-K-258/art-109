// Align visible ink to the same square while preserving the drawing's proportions.
function alignedPixels(image) {
  const { width, height } = image;
  const data = image.getContext("2d").getImageData(0, 0, width, height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 16) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const tile = document.createElement("canvas");
  tile.width = tile.height = 160;
  const ctx = tile.getContext("2d");
  if (right >= left) {
    const w = right - left + 1;
    const h = bottom - top + 1;
    const scale = tile.width / Math.max(w, h);
    ctx.drawImage(image, left, top, w, h, (tile.width - w * scale) / 2,
      (tile.height - h * scale) / 2, w * scale, h * scale);
  }
  return ctx.getImageData(0, 0, tile.width, tile.height).data;
}

function measureFill(reference, palette, image) {
  const silhouette = document.createElement("canvas");
  const box = reference.viewBox.baseVal;
  silhouette.width = box.width * 2;
  silhouette.height = box.height * 2;
  const ctx = silhouette.getContext("2d");
  ctx.scale(2, 2);
  ctx.translate(-box.x, -box.y);
  // Each shade in the mask identifies the corresponding reference path.
  const shadeStep = 255 / (palette.length - 1);
  reference.querySelectorAll("path").forEach((path, index) => {
    const shade = Math.round(index * shadeStep);
    ctx.fillStyle = "rgb(" + [shade, shade, shade].join(",") + ")";
    ctx.fill(new Path2D(path.getAttribute("d")));
  });
  const target = alignedPixels(silhouette);
  const drawing = alignedPixels(image);
  const zones = palette.map(([, hex]) => ({
    rgb: hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)), area: 0, matched: 0
  }));
  let area = 0, ink = 0, overlap = 0;
  for (let i = 0; i < drawing.length; i += 4) {
    const common = Math.min(target[i + 3], drawing[i + 3]);
    area += target[i + 3];
    ink += drawing[i + 3];
    overlap += common;
    const zone = zones[Math.round(target[i] / shadeStep)];
    zone.area += target[i + 3];
    if (common && zone.rgb.every((value, channel) => Math.abs(value - drawing[i + channel]) <= 8)) {
      zone.matched += common;
    }
  }
  const fit = 2 * overlap / (area + ink);
  const fills = zones.map(zone => zone.matched / zone.area);
  return { drawing, fit, fills, coverage: overlap / area, outside: ink ? (ink - overlap) / ink : 0 };
}

function flowerScore({ fit, fills, coverage, outside }) {
  const [petalFill, centerFill] = fills;
  const colorFill = (petalFill + centerFill) / 2;
  return { base: Math.round(75 * fit + 25 * colorFill), details: "Flower filled: " +
    Math.round(100 * coverage) + "% · Petal color: " + Math.round(100 * petalFill) +
    "% · Center color: " + Math.round(100 * centerFill) +
    "% · Ink outside: " + Math.round(100 * outside) + "%" };
}
