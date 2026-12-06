function createDrawingScorer(paper, canvas, fish, gingerbread) {
  const fishOutline = sampleReference(fish);
  return function scoreDrawing(reference, palette) {
    if (reference === fish) {
      const stamps = paper.querySelectorAll("canvas.stamp:not([hidden])");
      return outlineScore(paper, stamps, fishOutline);
    }
    const fill = measureFill(reference, palette, canvas.snapshot());
    if (reference === gingerbread) return gingerbreadScore(reference, fill);
    return flowerScore(fill);
  };
}
