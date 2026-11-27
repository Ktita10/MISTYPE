import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initProcessArchElastic } from './process-arch';

gsap.registerPlugin(ScrollTrigger);

export function initPageAnimations(): void {
  if (typeof window === 'undefined') return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  initProcessArchElastic();

  const revealNodes = gsap.utils.toArray<HTMLElement>('[data-reveal]');
  for (const el of revealNodes) {
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 28 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      },
    );
  }

  // Curtain reveal transitioning from Manifesto (light) into FAQ (dark)
  const faqSection = document.getElementById('faq');
  if (faqSection) {
    gsap.fromTo(
      faqSection,
      { clipPath: 'inset(12% 0% 0% 0%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        ease: 'none',
        scrollTrigger: {
          trigger: faqSection,
          start: 'top 95%',
          end: 'top 35%',
          scrub: true,
        },
      },
    );
  }
}
