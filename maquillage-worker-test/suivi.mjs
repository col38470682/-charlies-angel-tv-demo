const trackingAnchors = [33, 263, 1, 10, 152];

export function stabilizeFace(previous, measured, elapsed) {
  if (!measured || !trackingAnchors.every(index => {
    const point = measured[index];
    return point && Number.isFinite(point.x) && Number.isFinite(point.y);
  })) return null;
  if (!previous || previous.length !== measured.length || elapsed > 180) return measured;

  const span = Math.hypot(measured[33].x - measured[263].x, measured[33].y - measured[263].y);
  if (span < .015) return measured;
  const headMotion = Math.max(...trackingAnchors.map(index => Math.hypot(
    measured[index].x - previous[index].x, measured[index].y - previous[index].y
  ))) / span;
  if (headMotion > .30) return measured;
  const smoothing = 1 - Math.exp(-Math.max(1, elapsed) / 76);
  return measured.map((point,index) => {
    const last = previous[index];
    if (!last || !Number.isFinite(last.x) || !Number.isFinite(last.y)) return point;
    const motion = Math.hypot(point.x - last.x, point.y - last.y) / span;
    const weight = Math.min(1, smoothing + headMotion * 2.5 + motion * 2.0);
    return {x:last.x + (point.x-last.x)*weight, y:last.y + (point.y-last.y)*weight};
  });
}
