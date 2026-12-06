// Handle stamp previews, drag-to-stamp drawing, and undo. The wheels supply the current stamp and indicate when stamping is allowed.
function createStampCanvas(createStamp, canStamp) {
  const paper = document.querySelector("#paper");
  const undo = document.querySelector("#undo");

  // Track the pointer drawing the stroke, its previous position, and the distance to the next stamp.
  let activePointer = null;
  const stampSpacing = 22;
  let previousPoint = null;
  let distanceToNextStamp = stampSpacing;
  // Store each stroke as an array. For example, five stamps placed during one drag belong to the same group.
  const strokes = [];

  let preview;
  function refreshPreview() {
    preview?.remove();
    preview = createStamp();
    preview.classList.add("stamp", "preview");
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
  function stampAt(p) {
    const node = createStamp();
    node.classList.add("stamp");
    place(node, p);
    paper.insertBefore(node, preview);
    strokes[strokes.length - 1].push(node);
    undo.disabled = false;
  }
  // Place a stamp every 22 pixels along the path. Moving 10 pixels right and then 12 down places the next stamp after the turn.
  function extendStroke(p) {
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
    strokes.push([]);
    previousPoint = point(event);
    distanceToNextStamp = stampSpacing;
    stampAt(previousPoint);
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
    for (const stamp of lastStroke) {
      stamp.remove();
    }
    undo.disabled = strokes.length === 0;
  });

  return {
    refreshPreview,
    hidePreview() { preview.style.display = "none"; },
    isDrawing() { return activePointer !== null; }
  };
}
