/**
 * Critically-damped / second-order scalar spring with fixed 1/240s substeps.
 */
export class Spring {
  constructor(initial = 0) {
    this.value = initial;
    this.velocity = 0;
  }

  snap(target) {
    this.value = target;
    this.velocity = 0;
    return this.value;
  }

  to(target, dt, freq = 1.3, damping = 1.0) {
    const subStep = 1 / 240;
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const steps = Math.max(1, Math.round(clampedDt / subStep));
    const h = clampedDt / steps;
    const omega = 2 * Math.PI * freq;
    const omega2 = omega * omega;
    const dampTerm = 2 * damping * omega;

    for (let s = 0; s < steps; s++) {
      const accel = omega2 * (target - this.value) - dampTerm * this.velocity;
      this.velocity += accel * h;
      this.value += this.velocity * h;
    }

    return this.value;
  }
}
