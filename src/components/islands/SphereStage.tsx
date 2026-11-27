import { useEffect, useRef, useState } from 'react';
import type {
  DentCursorFeedback,
  MistypeSphereScene,
  SphereTargetPixelPose,
} from '@/scripts/webgl/sphere-scene';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes pixel-exact 3D sphere coordinates anchored to the real DOM sections:
 * 1) Hero: compact wide dome rising cleanly at the bottom edge of #hero (matching Figma).
 * 2) About: glides smoothly to the bottom-left of #about as a round sphere.
 * 3) Services: locks onto #services-sphere-anchor (whole sphere, right side) while services switch on scroll.
 * 4) Process: hidden & render loop paused.
 * 5) Manifesto: appears directly centered behind #manifesto-heading ("NOT ANOTHER DIGITAL AGENCY").
 */
function computePixelPose(): { pose: SphereTargetPixelPose; immediate: boolean } {
  const vw = Math.max(window.innerWidth, 1);
  const vh = Math.max(window.innerHeight, 1);
  const isDesktop = vw >= 1024;

  const hero = document.getElementById('hero');
  const about = document.getElementById('about');
  const services = document.getElementById('servicios');
  const servicesAnchor = document.getElementById('services-sphere-anchor');
  const statement = document.getElementById('manifesto');
  const statementHeading = document.getElementById('manifesto-heading');

  // 5. Manifesto ("NOT ANOTHER DIGITAL AGENCY"): centered round sphere behind the statement
  if (statement) {
    const stRect = statement.getBoundingClientRect();
    if (stRect.top < vh * 0.85 && stRect.bottom > vh * 0.15) {
      const enter = clamp((vh * 0.85 - stRect.top) / (vh * 0.2), 0, 1);
      const exit = clamp((stRect.bottom - vh * 0.15) / (vh * 0.2), 0, 1);
      const headRect = statementHeading?.getBoundingClientRect();
      const cy = headRect
        ? headRect.top + headRect.height * 0.5
        : stRect.top + stRect.height * 0.46;
      const r = isDesktop ? Math.min(vw * 0.215, 315) : Math.min(vw * 0.36, 175);

      return {
        immediate: true,
        pose: {
          centerX: vw * 0.5,
          centerY: cy,
          radiusX: r,
          radiusY: r,
          opacity: Math.min(enter, exit),
        },
      };
    }
  }

  // 3. Services: whole sphere locked onto #services-sphere-anchor
  if (services && servicesAnchor) {
    const svRect = services.getBoundingClientRect();
    if (svRect.top < vh * 0.88 && svRect.bottom > vh * 0.12) {
      const anchorRect = servicesAnchor.getBoundingClientRect();
      const enterT = clamp((vh * 0.88 - svRect.top) / (vh * 0.42), 0, 1);
      const exitT = clamp((svRect.bottom - vh * 0.12) / (vh * 0.24), 0, 1);

      const targetR = Math.min(anchorRect.width, anchorRect.height) * 0.5;
      const fromAboutX = isDesktop ? vw * 0.24 : vw * 0.32;
      const fromAboutY = vh * 0.82;
      const fromAboutR = isDesktop ? Math.min(vw * 0.20, 290) : Math.min(vw * 0.34, 155);

      return {
        immediate: false,
        pose: {
          centerX: lerp(fromAboutX, anchorRect.left + anchorRect.width * 0.5, enterT),
          centerY: lerp(fromAboutY, anchorRect.top + anchorRect.height * 0.5, enterT),
          radiusX: lerp(fromAboutR, targetR, enterT),
          radiusY: lerp(fromAboutR, targetR, enterT),
          opacity: exitT,
        },
      };
    }
  }

  // 1 & 2. Hero -> About Us continuous travel
  const heroRx = isDesktop ? Math.min(vw * 0.29, 425) : Math.min(vw * 0.44, 215);
  const heroRy = isDesktop ? Math.min(vw * 0.19, 275) : Math.min(vw * 0.28, 140);

  if (hero && about) {
    const hRect = hero.getBoundingClientRect();
    const abRect = about.getBoundingClientRect();

    // Hero bottom dome pose: top ~65% of radius rises above hRect.bottom (~180px in Hero)
    const heroCx = vw * 0.5;
    const heroCy = hRect.bottom + heroRy * 0.34;

    // About bottom-left pose: round sphere rising ~290px from the bottom-left of #about
    const aboutR = isDesktop ? Math.min(vw * 0.205, 295) : Math.min(vw * 0.34, 155);
    const aboutCx = isDesktop
      ? Math.max((vw - 1480) * 0.5, 0) + Math.min(vw, 1480) * 0.24
      : vw * 0.30;
    const aboutCy = abRect.bottom + aboutR * 0.08;

    if (hRect.bottom > vh * 0.35) {
      // Primarily in Hero, beginning transition as Hero scrolls up
      const t = clamp((vh - hRect.bottom) / (vh * 0.65), 0, 1);
      return {
        immediate: false,
        pose: {
          centerX: lerp(heroCx, aboutCx, t * 0.45),
          centerY: lerp(heroCy, vh * 0.78, t * 0.5),
          radiusX: lerp(heroRx, aboutR, t * 0.6),
          radiusY: lerp(heroRy, aboutR, t * 0.6),
          opacity: 1,
        },
      };
    }

    if (abRect.bottom > 0) {
      const t = clamp((vh * 0.35 - hRect.bottom) / (abRect.height * 0.55), 0, 1);
      return {
        immediate: false,
        pose: {
          centerX: lerp(lerp(heroCx, aboutCx, 0.45), aboutCx, t),
          centerY: lerp(vh * 0.78, aboutCy, t),
          radiusX: lerp(lerp(heroRx, aboutR, 0.6), aboutR, t),
          radiusY: lerp(lerp(heroRy, aboutR, 0.6), aboutR, t),
          opacity: 1,
        },
      };
    }
  }

  return {
    immediate: false,
    pose: {
      centerX: vw * 0.5,
      centerY: vh + 320,
      radiusX: heroRx,
      radiusY: heroRy,
      opacity: 0,
    },
  };
}

export default function SphereStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cancelled = false;
    let scene: MistypeSphereScene | null = null;
    let wasInManifesto = false;

    const handleCursor = ({ active, x, y }: DentCursorFeedback) => {
      const el = cursorRef.current;
      if (!el) return;
      const scale = active ? 1 : 0;
      el.style.opacity = active ? '1' : '0';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
      document.documentElement.style.cursor = active ? 'none' : '';
    };

    const updatePose = () => {
      if (!scene) return;
      const statement = document.getElementById('manifesto');
      const vh = window.innerHeight || 1;
      const isInManifesto = Boolean(
        statement &&
          statement.getBoundingClientRect().top < vh * 0.85 &&
          statement.getBoundingClientRect().bottom > vh * 0.15,
      );

      const { pose, immediate } = computePixelPose();
      scene.setTargetPose(pose, immediate && !wasInManifesto);
      wasInManifesto = isInManifesto;
    };

    const handleServiceSwitch = () => {
      scene?.triggerImpact();
    };

    import('@/scripts/webgl/sphere-scene')
      .then(({ MistypeSphereScene: SceneClass }) => {
        if (cancelled) return;
        try {
          scene = new SceneClass(container, canvas, handleCursor);
          updatePose();
        } catch {
          setWebglFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setWebglFailed(true);
      });

    window.addEventListener('scroll', updatePose, { passive: true });
    window.addEventListener('resize', updatePose, { passive: true });
    window.addEventListener('mistype:service-change', handleServiceSwitch);

    return () => {
      cancelled = true;
      document.documentElement.style.cursor = '';
      window.removeEventListener('scroll', updatePose);
      window.removeEventListener('resize', updatePose);
      window.removeEventListener('mistype:service-change', handleServiceSwitch);
      scene?.dispose();
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
        aria-hidden="true"
      >
        {webglFailed ? (
          <div className="mx-auto mt-[74vh] h-56 w-[52vw] max-w-[760px] rounded-full bg-[radial-gradient(circle_at_30%_28%,#ffffff_0%,#1e1e1e_18%,#030304_68%,#e3f480_100%)] opacity-90" />
        ) : (
          <canvas ref={canvasRef} className="block size-full" aria-hidden="true" />
        )}
      </div>

      <div
        ref={cursorRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-50 flex size-9 items-center justify-center rounded-full border border-brand-lime bg-brand-ink opacity-0 shadow-lg transition-opacity duration-150 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(0)' }}
      >
        <span className="size-1.5 rounded-full bg-brand-lime" />
      </div>
    </>
  );
}
