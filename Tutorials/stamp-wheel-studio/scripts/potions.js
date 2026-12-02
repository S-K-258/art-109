// Manage potion doses, refill timing, and the odds for the next spin.
// Start with one dose of each potion. Count whole minutes since the page opened so refills catch up when the tab returns to the foreground.
const sessionStart = performance.now();
const refillInterval = 60_000;
function preparePotion(container, choices) {
  const target = container.querySelector("select");
  const note = container.querySelector("small");
  const counter = container.querySelector(".dose-count");
  const timer = container.querySelector(".refill-time");
  const progress = container.querySelector(".refill-progress");
  let earned = 0;
  let spent = 0;
  const boostedChance = 0.5;
  const percent = boostedChance * 100 + "%";
  for (let index = 0; index < choices.length; index++) {
    const name = choices[index][0];
    target.add(new Option(name, String(index)));
  }
  function describe() {
    const available = 1 + earned - spent;
    counter.textContent = available + (available === 1 ? " dose" : " doses");
    target.disabled = available === 0;
    if (target.disabled) {
      note.textContent = "Refilling. You can still spin with equal odds.";
    } else if (target.value === "") {
      note.textContent = "Pick a target for a " + percent + " chance on one spin.";
    } else {
      note.textContent = "Next spin: " + percent + " chance of " + choices[Number(target.value)][0] + ".";
    }
  }
  // Use the same elapsed time for the dose count, countdown, and progress bar so they stay in sync after time in the background.
  function updateClock() {
    const elapsed = performance.now() - sessionStart;
    const minutes = Math.floor(elapsed / refillInterval);
    const inMinute = elapsed % refillInterval;
    const remaining = Math.ceil((refillInterval - inMinute) / 1000);
    const minutesLeft = Math.floor(remaining / 60);
    const secondsLeft = String(remaining % 60).padStart(2, "0");
    timer.textContent = minutesLeft + ":" + secondsLeft;
    progress.value = Math.floor(inMinute / 1000);
    if (minutes !== earned) {
      earned = minutes;
      describe();
    }
  }
  describe();
  updateClock();
  setInterval(updateClock, 1000);
  document.addEventListener("visibilitychange", updateClock);
  target.addEventListener("change", describe);
  return function draw() {
    updateClock();
    const roll = Math.random();
    if (target.disabled || target.value === "") return Math.floor(roll * choices.length);

    const boosted = Number(target.value);
    // Use one dose and clear the target. Even with doses left, the next spin uses a potion only if the user picks a target again.
    spent++;
    target.value = "";
    describe();
    // For example, a targeted star gets half the probability. Skip its index when dividing the other half evenly among the seven remaining shapes.
    if (roll < boostedChance) return boosted;
    const other = Math.floor((roll - boostedChance) / (1 - boostedChance) * (choices.length - 1));
    return other < boosted ? other : other + 1;
  };
}
