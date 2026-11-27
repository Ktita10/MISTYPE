function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

const START_CTRL_Y = 22;
const REST_CTRL_Y = 800;

/**
 * Stretches the black arch between Services and Process from a straight horizontal
 * edge (ctrlY = 22) down to its parabolic resting shape (ctrlY = 800) following scroll,
 * with a subtle damped elastic "chicle" rebound.
 */
export function initProcessArchElastic(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const archSvg = document.getElementById('process-arch-svg');
  const archPath = document.getElementById('process-arch-path');
  const headingEl = document.getElementById('process-heading');
  if (!archSvg || !archPath) return;

  let velocityY = 0;
  let velocityImpulse = 0;
  let lastScrollY = window.scrollY;
  let lastTime = performance.now();
  let rafId: number | null = null;

  const computeState = (): { target: number; visible: boolean; progress: number } => {
    const rect = archSvg.getBoundingClientRect();
    const vh = Math.max(window.innerHeight, 1);
    const visible = rect.top < vh * 1.1 && rect.bottom > -vh * 0.25;

    if (rect.top >= vh * 0.96) {
      return { target: START_CTRL_Y, visible, progress: 0 };
    }

    const p = clamp((vh * 0.96 - rect.top) / (vh * 0.78), 0, 1);
    const baseTarget = START_CTRL_Y + (REST_CTRL_Y - START_CTRL_Y) * p;
    const impulseScale = Math.sin(p * Math.PI);

    return {
      target: clamp(baseTarget + velocityImpulse * impulseScale, START_CTRL_Y, REST_CTRL_Y + 75),
      visible,
      progress: p,
    };
  };

  let currentY = computeState().target;

  const renderArch = (y: number) => {
    const clampedY = Math.max(START_CTRL_Y, y);
    archPath.setAttribute('d', `M0 0H1480V22Q740 ${clampedY.toFixed(1)} 0 22V0Z`);

    if (headingEl) {
      const reveal = clamp((clampedY - 260) / 360, 0, 1);
      headingEl.style.opacity = reveal.toFixed(3);
      headingEl.style.transform = `translate3d(0, ${((1 - reveal) * -22).toFixed(1)}px, 0)`;
    }
  };

  // Sync initial pose cleanly (handles reload at any scroll position)
  renderArch(currentY);

  const step = (now: number) => {
    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;

    velocityImpulse *= Math.exp(-7.5 * dt);
    if (Math.abs(velocityImpulse) < 0.05) {
      velocityImpulse = 0;
    }

    const { target, visible } = computeState();

    // Slightly underdamped spring for a gentle elastic chicle stretch & settle
    const stiffness = 95;
    const damping = 11.5;
    const force = (target - currentY) * stiffness - velocityY * damping;
    velocityY += force * dt;
    currentY += velocityY * dt;

    renderArch(currentY);

    const isSettled =
      Math.abs(target - currentY) < 0.2 &&
      Math.abs(velocityY) < 0.3 &&
      velocityImpulse === 0;

    if (!visible || isSettled) {
      if (isSettled) {
        currentY = target;
        renderArch(currentY);
      }
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(step);
  };

  const kickLoop = () => {
    if (rafId === null) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    }
  };

  const onScroll = () => {
    const nowScrollY = window.scrollY;
    const delta = nowScrollY - lastScrollY;
    lastScrollY = nowScrollY;

    const { visible } = computeState();
    if (!visible) return;

    velocityImpulse = clamp(velocityImpulse + delta * 0.75, -28, 52);
    kickLoop();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', kickLoop, { passive: true });
}
