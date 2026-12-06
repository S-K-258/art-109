// Manage potion doses, refill timing, and the odds for the next spin.
// Use a wall-clock deadline so refills also accrue while the page is closed.
const potionStart = Date.now();
const refillInterval = 60_000;
function preparePotion(container, choices) {
  const target = container.querySelector("select");
  const note = container.querySelector("small");
  const counter = container.querySelector(".dose-count");
  const timer = container.querySelector(".refill-time");
  const progress = container.querySelector(".refill-progress");
  let available = 1;
  let nextRefill = potionStart + refillInterval;
  const boostedChance = 0.5;
  const percent = boostedChance * 100 + "%";
  for (let index = 0; index < choices.length; index++) {
    const name = choices[index];
    target.add(new Option(name, String(index)));
  }
  function describe() {
    counter.textContent = available + (available === 1 ? " dose" : " doses");
    target.disabled = available === 0;
    if (target.disabled) {
      note.textContent = "Refilling. You can still spin with equal odds.";
    } else if (target.value === "") {
      note.textContent = "Pick a target for a " + percent + " chance on one spin.";
    } else {
      note.textContent = "Next spin: " + percent + " chance of " + choices[Number(target.value)] + ".";
    }
  }
  // Use the same elapsed time for the dose count, countdown, and progress bar so they stay in sync after time in the background.
  function updateClock() {
    const now = Date.now();
    if (now >= nextRefill) {
      const refills = 1 + Math.floor((now - nextRefill) / refillInterval);
      available += refills;
      nextRefill += refills * refillInterval;
      describe();
    }
    const remaining = Math.min(60, Math.ceil((nextRefill - now) / 1000));
    const minutesLeft = Math.floor(remaining / 60);
    const secondsLeft = String(remaining % 60).padStart(2, "0");
    timer.textContent = minutesLeft + ":" + secondsLeft;
    progress.value = 60 - remaining;
  }
  describe();
  updateClock();
  setInterval(updateClock, 1000);
  document.addEventListener("visibilitychange", updateClock);
  target.addEventListener("change", () => {
    describe();
    document.dispatchEvent(new Event("potionchange"));
  });
  function draw() {
    updateClock();
    const roll = Math.random();
    if (target.disabled || target.value === "") return Math.floor(roll * choices.length);

    const boosted = Number(target.value);
    // Use one dose and clear the target. Even with doses left, the next spin uses a potion only if the user picks a target again.
    available--;
    target.value = "";
    describe();
    document.dispatchEvent(new Event("potionchange"));
    // For example, a targeted star gets half the probability. Skip its index when dividing the other half evenly among the seven remaining shapes.
    if (roll < boostedChance) return boosted;
    const other = Math.floor((roll - boostedChance) / (1 - boostedChance) * (choices.length - 1));
    return other < boosted ? other : other + 1;
  }
  return {
    draw,
    snapshot() {
      updateClock();
      return { available, nextRefill, target: target.value };
    },
    restore(saved) {
      if (!Number.isSafeInteger(saved?.available) || saved.available < 0 ||
          !Number.isSafeInteger(saved.nextRefill) || saved.nextRefill <= 0) return;
      available = saved.available;
      nextRefill = saved.nextRefill;
      target.value = available > 0 ? saved.target || "" : "";
      updateClock();
      describe();
    }
  };
}
