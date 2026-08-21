import { useLayoutEffect } from 'react';
import { getPublicScrollRoot } from '../utils/publicScroll';

const DOWN_FX = ['rise', 'left', 'right', 'zoom', 'blur', 'tilt'];
const UP_FX = ['drop', 'left', 'right', 'pop', 'blur', 'flip'];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function useHomeScrollReveal(rootRef) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.querySelectorAll('[data-scroll-reveal]').forEach((el) => {
        el.classList.add('is-revealed');
      });
      return undefined;
    }

    const scrollRoot = getPublicScrollRoot();
    let lastY = scrollRoot ? scrollRoot.scrollTop : window.scrollY;
    let direction = 'down';

    const onScroll = () => {
      const y = scrollRoot ? scrollRoot.scrollTop : window.scrollY;
      if (y > lastY + 6) direction = 'down';
      else if (y < lastY - 6) direction = 'up';
      lastY = y;
    };

    const scrollTarget = scrollRoot || window;
    scrollTarget.addEventListener('scroll', onScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          if (entry.isIntersecting) {
            const fx = pick(direction === 'up' ? UP_FX : DOWN_FX);
            el.classList.remove('is-revealed');
            el.dataset.reveal = fx;
            el.style.setProperty('--reveal-delay', `${Math.round(Math.random() * 140)}ms`);
            el.style.setProperty('--reveal-duration', `${(0.55 + Math.random() * 0.4).toFixed(2)}s`);
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                el.classList.add('is-revealed');
              });
            });
            return;
          }

          el.classList.remove('is-revealed');
        });
      },
      {
        root: scrollRoot || null,
        threshold: 0.16,
        rootMargin: '0px 0px -8% 0px',
      }
    );

    const nodes = root.querySelectorAll('[data-scroll-reveal]');
    nodes.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
      scrollTarget.removeEventListener('scroll', onScroll);
    };
  }, [rootRef]);
}
