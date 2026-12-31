export const WIDTH = 576;
export const HEIGHT = 224;
export const FLOOR = 186;
export const RUNNER_X = 78;
export const RUNNER_HEIGHT = 36;
export const DUCK_HEIGHT = 20;
const DRONE_CLEARANCE = 24;
const DRONE_HEIGHT = 18;
const OPENING = ['ground', 'air', 'ground', 'ground', 'air', 'air'];

export function runnerBounds(feet, duck) {
  const crouched = feet === FLOOR && duck;
  return {
    left: RUNNER_X + 5, right: RUNNER_X + (crouched ? 42 : 36),
    top: feet - (crouched ? DUCK_HEIGHT : RUNNER_HEIGHT) + 3, bottom: feet - 2,
  };
}

export function obstacleBounds(obstacle) {
  const { kind, x, height } = obstacle;
  const bottom = kind === 'air' ? FLOOR - DRONE_CLEARANCE : FLOOR;
  return { left: x, right: x + (kind === 'air' ? 30 : 20), top: bottom - height, bottom };
}

export function intersects(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function makeObstacle(index, x, variation) {
  const kind = OPENING[index % OPENING.length];
  return { kind, x, height: kind === 'air' ? DRONE_HEIGHT : 25 + Math.floor(variation * 9) };
}

export function scrollOffset(distance, rate, span, reduced) {
  return reduced ? 0 : Math.round(distance * rate) % span;
}
