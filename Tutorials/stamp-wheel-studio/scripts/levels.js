function drawColors(count) {
  const pool = [...colors];
  return Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}

function setupLevels() {
  const fish = document.querySelector("#fish-reference");
  const flower = document.querySelector("#flower-reference");
  const paper = document.querySelector("#paper");
  const button = document.querySelector("#score");
  const result = document.querySelector("#score-result");
  const dialog = document.querySelector("#score-dialog");
  const actions = document.querySelector("#level-actions");
  const gingerbread = document.querySelector("#gingerbread-reference");
  const levels = [
    { reference: fish, title: "Level 1 · Draw the fish", prompt: "Copy the outline and eye with any stamp or color.", parts: [], file: "fish" },
    { reference: flower, title: "Level 2 · Draw the flower", prompt: "Fill the petals and center.", parts: ["Petals", "Center"], file: "flower" },
    { reference: gingerbread, title: "Level 3 · Gingerbread friends", prompt: "Fill all three figures and join both pairs of hands.", parts: ["Left", "Middle", "Right"], file: "gingerbread-friends" }
  ];
  let level = 0;
  let completedLevels = 0;
  let palette = null;
  let firstScore = true;
  const scoreDrawing = createDrawingScorer(paper, canvas, fish, gingerbread);
  const stampSelector = ".stamp:not(.preview):not([hidden])";
  const bonuses = createShapeBonuses(paper, document.querySelector("#bonus-tasks"), shapes);
  bonuses.draw();
  const storageKey = "stamp-wheel-studio:v1:" + location.pathname;
  let saveTimer;
  let dirty = false;
  let ready = false;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!ready || !dirty) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        level, completedLevels, palette, firstScore, result: result.textContent, actionsVisible: !actions.hidden,
        targets: bonuses.targets(), history: canvas.history(),
        potions: Object.fromEntries(Object.entries(potions).map(([name, potion]) => [name, potion.snapshot()])),
        brush: { selected, selectedColor, brushSize, sizeSector, erasing }
      }));
      dirty = false;
    } catch (error) {
      console.warn("Could not save the drawing locally.", error);
    }
  }
  function scheduleSave() {
    if (!ready) return;
    dirty = true;
    if (saveTimer == null) saveTimer = setTimeout(save, 250);
  }
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  document.addEventListener("brushchange", scheduleSave);
  document.addEventListener("potionchange", scheduleSave);

  paper.addEventListener("drawingchange", () => {
    bonuses.update();
    result.textContent = "";
    button.disabled = !paper.querySelector(stampSelector);
    scheduleSave();
  });

  function positionDialog() {
    if (!dialog.open) return;
    const rect = paper.getBoundingClientRect();
    const left = rect.left + (rect.width - dialog.offsetWidth) / 2;
    const top = rect.top + (rect.height - dialog.offsetHeight) / 2;
    dialog.style.left = Math.max(8, Math.min(left, innerWidth - dialog.offsetWidth - 8)) + "px";
    dialog.style.top = Math.max(8, Math.min(top, innerHeight - dialog.offsetHeight - 8)) + "px";
  }
  window.addEventListener("resize", positionDialog);
  window.addEventListener("scroll", positionDialog);
  document.querySelector("#continue-drawing").addEventListener("click", () => dialog.close());
  function downloadDrawing() {
    const image = canvas.snapshot();
    const ctx = image.getContext("2d");
    ctx.resetTransform();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, image.width, image.height);
    const link = document.createElement("a");
    link.download = ["level", level + 1, ...(palette || []).map(([name]) => name.toLowerCase()), levels[level].file].join("-") + ".png";
    link.href = image.toDataURL("image/png");
    link.click();
  }
  for (const button of document.querySelectorAll("[data-download]")) button.addEventListener("click", downloadDrawing);
  const nextButtons = document.querySelectorAll(".next-level");
  function nextLevel() {
    if (canvas.isDrawing()) return;
    if (dialog.open) dialog.close();
    level = (level + 1) % levels.length;
    completedLevels++;
    showLevel();
    actions.hidden = true;
    firstScore = true;
    if (erasing) eraser.click();
    canvas.reset();
    bonuses.draw();
    document.querySelector("#level-title").focus();
    save();
  }
  function showLevel(savedPalette) {
    const current = levels[level];
    for (const entry of levels) entry.reference.toggleAttribute("hidden", entry !== current);
    const title = document.querySelector("#level-title");
    title.textContent = current.title;
    const colorList = document.querySelector("#level-colors");
    colorList.replaceChildren();
    palette = null;
    if (current.parts.length) {
      const paths = current.reference.querySelectorAll("path");
      palette = savedPalette || drawColors(paths.length);
      paths.forEach((path, index) => path.setAttribute("fill", palette[index][1]));
      palette.forEach(([name, hex], index) => {
        const item = document.createElement("li");
        item.textContent = current.parts[index] + " · " + name;
        item.style.setProperty("--chip-color", hex);
        colorList.append(item);
      });
    }
    document.querySelector("#level-prompt").textContent = current.prompt;
    for (const control of nextButtons) control.textContent = level === levels.length - 1 ? "Play again" : "Next level";
  }
  for (const button of nextButtons) button.addEventListener("click", nextLevel);

  button.addEventListener("click", () => {
    if (canvas.isDrawing()) return;
    const reference = levels[level].reference;
    const { base, details } = scoreDrawing(reference, palette);
    const bonus = bonuses.points();
    result.textContent = "Score: " + (base + bonus) + "/" + (100 + bonuses.maximum()) +
      " · Base: " + base + "/100 · Bonus: +" + bonus + " · " + details;
    if (firstScore) {
      firstScore = false;
      document.querySelector("#dialog-score").textContent = result.textContent;
      dialog.showModal();
      positionDialog();
    } else {
      actions.hidden = false;
    }
    scheduleSave();
  });

  try {
    const raw = localStorage.getItem(storageKey);
    let needsPotionSave = true;
    if (raw) {
      const saved = JSON.parse(raw);
      for (const [name, potion] of Object.entries(potions)) potion.restore(saved.potions?.[name]);
      needsPotionSave = !saved.potions;
      level = saved.level;
      completedLevels = saved.completedLevels || 0;
      showLevel(saved.palette);
      bonuses.restore(saved.targets);
      ({ selected, selectedColor, brushSize, sizeSector } = saved.brush);
      for (const [rotor, index, count] of [[shapeRotor, selected, shapes.length],
        [colorRotor, selectedColor, colors.length], [sizeRotor, sizeSector, sizeChanges.length]]) {
        rotor.setAttribute("transform", "rotate(" + (-360 * index / count) + ")");
      }
      if (saved.brush.erasing !== erasing) eraser.click();
      else updateSelection();
      canvas.restore(saved.history);
      firstScore = saved.firstScore;
      result.textContent = saved.result;
      actions.hidden = !saved.actionsVisible;
    }
    ready = true;
    if (needsPotionSave) { scheduleSave(); save(); }
  } catch (error) {
    console.warn("Could not access the local drawing save.", error);
  }
}

setupLevels();
