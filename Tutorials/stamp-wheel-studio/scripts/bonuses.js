function createShapeBonuses(paper, container, shapes) {
  const minStamps = 40;
  const maxStamps = 100;
  const bonusPoints = 10;
  let bonuses = [];
  function updateBonus() {
    for (const task of bonuses) {
      task.count = paper.querySelectorAll('canvas.stamp:not([hidden])[data-shape="' + task.name + '"]').length;
      task.row.textContent = task.name + " · " + Math.min(task.count, task.required) + "/" + task.required +
        (task.count >= task.required ? " · earned" : "");
    }
  }
  function drawBonus() {
    const pool = shapes.map(([name]) => name);
    const targets = Array.from({ length: maxStamps - minStamps + 1 }, (_, i) => minStamps + i);
    bonuses = Array.from({ length: 2 }, () => {
      const index = Math.floor(Math.random() * pool.length);
      const targetIndex = Math.floor(Math.random() * targets.length);
      return { name: pool.splice(index, 1)[0], required: targets.splice(targetIndex, 1)[0],
        row: document.createElement("div"), count: 0 };
    });
    render();
  }
  function render() {
    container.replaceChildren(...bonuses.map(task => task.row));
    updateBonus();
  }

  return {
    draw: drawBonus,
    update: updateBonus,
    targets() { return bonuses.map(({ name, required }) => ({ name, required })); },
    restore(targets) {
      bonuses = targets.map(({ name, required }) => ({ name, required, row: document.createElement("div"), count: 0 }));
      render();
    },
    points() { return bonuses.filter(task => task.count >= task.required).length * bonusPoints; },
    maximum() { return bonuses.length * bonusPoints; }
  };
}
