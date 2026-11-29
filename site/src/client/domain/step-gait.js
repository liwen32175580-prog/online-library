export const STEP_LENGTH = .71;

/** One footfall per stride, matching the avatar leg cycle in scene/avatar.js. */
export function createStepGait() {
  let distance = 0;
  return {
    advance(traveled) {
      distance += traveled;
      if (distance < STEP_LENGTH) return false;
      distance %= STEP_LENGTH;
      return true;
    },
    reset() { distance = 0; },
  };
}
