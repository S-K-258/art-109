// Handle stamp previews, drag-to-stamp drawing, and undo. The wheels supply the current stamp and indicate when stamping is allowed.
function createStampCanvas(createStamp, canStamp, isErasing) {
  const paper = document.querySelector("#paper");
  const undo = document.querySelector("#undo");

  // Track the pointer drawing the stroke, its previous position, and the distance to the next stamp.
  let activePointer = null;
  let stampSpacing;
  let previousPoint = null;
  let distanceToNextStamp;
  // Each gesture records its additions or removals as a single undo operation.
  const strokes = [];
  let stroke;

  let preview;
  function refreshPreview() {
    preview?.remove();
    preview = createStamp();
    preview.classList.add("stamp", "preview");
    if (isErasing()) {
      preview.replaceChildren();
      preview.classList.add("eraser-preview");
    }
    preview.style.display = "none";
    paper.append(preview);
  }

  // point converts viewport coordinates to canvas pixels. place uses percentages so stamps keep their relative positions when the canvas resizes.
  function point(event) {
    const rect = paper.getBoundingClientRect();
    return { x: event.clientX - rect.left - paper.clientLeft, y: event.clientY - rect.top - paper.clientTop };
  }
  function place(node, p) {
    node.style.left = 100 * p.x / paper.clientWidth + "%";
    node.style.top = 100 * p.y / paper.clientHeight + "%";
  }
  // Place a stamp beneath the preview and record it in the current stroke for undo.
  function stampAt(p, saved = false) {
    const data = stroke.data;
    const icon = createStamp(data.shape, data.size, data.color);
    const node = document.createElement("canvas");
    node.dataset.shape = icon.dataset.shape;
    const size = icon.width.baseVal.value;
    node.width = node.height = data.resolution;
    node.style.width = node.style.height = size + "px";
    const ctx = node.getContext("2d", { willReadFrequently: true });
    const box = icon.viewBox.baseVal;
    const path = icon.querySelector("path");
    ctx.save();
    ctx.scale(node.width / box.width, node.height / box.height);
    ctx.translate(-box.x, -box.y);
    ctx.fillStyle = path.getAttribute("fill");
    ctx.fill(new Path2D(path.getAttribute("d")));
    ctx.restore();
    node.classList.add("stamp");
    if (!saved) {
      p = [100 * p.x / paper.clientWidth, 100 * p.y / paper.clientHeight];
      data.points.push(p);
    }
    node.style.left = p[0] + "%";
    node.style.top = p[1] + "%";
    paper.insertBefore(node, preview);
    stroke.nodes.push(node);
    undo.disabled = false;
    if (!saved) paper.dispatchEvent(new Event("drawingchange"));
  }
  function eraseTo(p, saved = false) {
    const dx = p.x - previousPoint.x;
    const dy = p.y - previousPoint.y;
    const lengthSquared = dx * dx + dy * dy;
    const { size, width, height } = stroke.data;
    const radius = size / 2;
    let changed = false;
    for (const node of paper.querySelectorAll("canvas.stamp:not([hidden])")) {
      const x = parseFloat(node.style.left) * width / 100 - previousPoint.x;
      const y = parseFloat(node.style.top) * height / 100 - previousPoint.y;
      const t = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
      const size = parseFloat(node.style.width);
      if (Math.hypot(x - t * dx, y - t * dy) > radius + size / Math.SQRT2) continue;
      const ctx = node.getContext("2d");
      const before = ctx.getImageData(0, 0, node.width, node.height);
      const startX = size / 2 - x;
      const startY = size / 2 - y;
      ctx.save();
      ctx.scale(node.width / size, node.height / size);
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      if (lengthSquared) {
        ctx.lineWidth = 2 * radius;
        ctx.lineCap = "round";
        ctx.moveTo(startX, startY);
        ctx.lineTo(startX + dx, startY + dy);
        ctx.stroke();
      } else {
        ctx.arc(startX, startY, radius, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
      const after = ctx.getImageData(0, 0, node.width, node.height).data;
      let removed = false;
      let visible = false;
      for (let i = 3; i < after.length; i += 4) {
        if (after[i] !== before.data[i]) removed = true;
        if (after[i]) visible = true;
        if (removed && visible) break;
      }
      if (!removed) continue;
      if (!stroke.originals.has(node)) stroke.originals.set(node, before);
      node.hidden = !visible;
      changed = true;
    }
    if (changed && !saved) {
      stroke.data.points.push([previousPoint.x, previousPoint.y, p.x, p.y]);
      paper.dispatchEvent(new Event("drawingchange"));
    }
    previousPoint = p;
  }
  // Keep the spacing proportional to the brush, including around turns.
  function extendStroke(p) {
    if (stroke.erasing) return eraseTo(p);
    const dx = p.x - previousPoint.x;
    const dy = p.y - previousPoint.y;
    const length = Math.hypot(dx, dy);
    // One pointer movement can cross several stamp positions. Fill each one along the segment to avoid gaps during fast drags.
    while (distanceToNextStamp <= length) {
      const fraction = distanceToNextStamp / length;
      const x = previousPoint.x + dx * fraction;
      const y = previousPoint.y + dy * fraction;
      if (x >= 0 && y >= 0 && x <= paper.clientWidth && y <= paper.clientHeight) stampAt({ x, y });
      distanceToNextStamp += stampSpacing;
    }
    distanceToNextStamp -= length;
    previousPoint = p;
  }
  // Pressing the left mouse button starts a stroke and places the first stamp. Pointer capture lets the canvas receive the release even outside its bounds.
  paper.addEventListener("pointerdown", event => {
    if (!canStamp() || activePointer !== null || event.button !== 0) return;
    activePointer = event.pointerId;
    paper.setPointerCapture(activePointer);
    const size = preview.width.baseVal.value;
    const data = isErasing()
      ? { erase: true, size, width: paper.clientWidth, height: paper.clientHeight, points: [] }
      : { shape: selected, color: selectedColor, size, resolution: Math.round(size * (window.devicePixelRatio || 1)), points: [] };
    stroke = { erasing: isErasing(), nodes: [], originals: new Map(), data };
    previousPoint = point(event);
    stampSpacing = preview.width.baseVal.value * (22 / 42);
    distanceToNextStamp = stampSpacing;
    if (stroke.erasing) eraseTo(previousPoint);
    else stampAt(previousPoint);
  });
  // Hovering moves the preview. During a drag, include intermediate positions grouped by the browser to preserve turns in the path.
  paper.addEventListener("pointermove", event => {
    if (!canStamp() || (activePointer !== null && activePointer !== event.pointerId)) return;
    const p = point(event);
    place(preview, p);
    preview.style.display = "block";
    if (activePointer === null) return;
    for (const sample of event.getCoalescedEvents?.() || []) extendStroke(point(sample));
    extendStroke(p);
  });
  // On release, process the final segment and end the stroke. Also clear the drag state if the gesture is canceled or pointer capture is lost.
  function finishStroke(event) {
    if (activePointer !== event.pointerId) return;
    if (event.type === "pointerup") extendStroke(point(event));
    if (stroke.nodes.length || stroke.originals.size) strokes.push(stroke);
    stroke = null;
    undo.disabled = strokes.length === 0;
    activePointer = null;
    previousPoint = null;
    preview.style.display = "none";
  }
  paper.addEventListener("pointerup", finishStroke);
  paper.addEventListener("pointercancel", finishStroke);
  paper.addEventListener("lostpointercapture", finishStroke);
  paper.addEventListener("pointerleave", () => { preview.style.display = "none"; });
  // Undo removes every stamp in the latest stroke, so a single undo clears one drag.
  undo.addEventListener("click", () => {
    if (activePointer !== null || strokes.length === 0) return;
    const lastStroke = strokes.pop();
    if (lastStroke.erasing) {
      for (const [node, pixels] of lastStroke.originals) {
        node.getContext("2d").putImageData(pixels, 0, 0);
        node.hidden = false;
      }
    } else {
      for (const node of lastStroke.nodes) node.remove();
    }
    undo.disabled = strokes.length === 0;
    paper.dispatchEvent(new Event("drawingchange"));
  });

  return {
    refreshPreview,
    history() {
      const entries = strokes.map(item => item.data);
      if (stroke?.data.points.length) entries.push(stroke.data);
      return entries;
    },
    restore(entries) {
      for (const data of entries) {
        stroke = { erasing: !!data.erase, nodes: [], originals: new Map(), data };
        for (const coords of data.points) {
          if (data.erase) {
            previousPoint = { x: coords[0], y: coords[1] };
            eraseTo({ x: coords[2], y: coords[3] }, true);
          } else stampAt(coords, true);
        }
        strokes.push(stroke);
      }
      stroke = null;
      previousPoint = null;
      undo.disabled = strokes.length === 0;
      paper.dispatchEvent(new Event("drawingchange"));
    },
    reset() {
      for (const stamp of paper.querySelectorAll("canvas.stamp")) stamp.remove();
      strokes.length = 0;
      undo.disabled = true;
      refreshPreview();
      paper.dispatchEvent(new Event("drawingchange"));
    },
    snapshot() {
      const image = document.createElement("canvas");
      const scale = window.devicePixelRatio || 1;
      image.width = Math.round(paper.clientWidth * scale);
      image.height = Math.round(paper.clientHeight * scale);
      const ctx = image.getContext("2d");
      ctx.scale(image.width / paper.clientWidth, image.height / paper.clientHeight);
      for (const stamp of paper.querySelectorAll("canvas.stamp:not([hidden])")) {
        const size = parseFloat(stamp.style.width);
        const x = parseFloat(stamp.style.left) * paper.clientWidth / 100;
        const y = parseFloat(stamp.style.top) * paper.clientHeight / 100;
        ctx.drawImage(stamp, x - size / 2, y - size / 2, size, size);
      }
      return image;
    },
    hidePreview() { preview.style.display = "none"; },
    isDrawing() { return activePointer !== null; }
  };
}
