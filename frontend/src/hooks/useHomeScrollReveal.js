import { useLayoutEffect } from 'react';
import { getPublicScrollRoot } from '../utils/publicScroll';

const DOWN_FX = ['rise', 'left', 'right', 'zoom', 'blur', 'tilt'];
const UP_FX = ['drop', 'left', 'right', 'pop', 'blur', 'flip'];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function isHomePhoto(el) {
  return el.classList.contains('home-photo-pin');
}

function enteredFromBelow(entry, direction) {
  const root = entry.rootBounds;
  if (root) {
    return entry.boundingClientRect.top >= root.top + root.height * 0.38;
  }
  return direction !== 'up';
}

function leftThroughBottom(entry, direction) {
  const root = entry.rootBounds;
  if (root) {
    return entry.boundingClientRect.top > root.top + root.height * 0.5;
  }
  return direction === 'up';
}

function playPhotoSlide(el) {
  el.classList.remove('is-photo-static');
  el.classList.remove('is-revealed');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.classList.add('is-revealed');
    });
  });
}

function showPhotoInPlace(el) {
  el.classList.add('is-photo-static');
  el.classList.add('is-revealed');
}

function resetPhoto(el) {
  el.classList.remove('is-revealed');
  el.classList.remove('is-photo-static');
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
            if (isHomePhoto(el)) {
              if (enteredFromBelow(entry, direction)) {
                playPhotoSlide(el);
              } else {
                showPhotoInPlace(el);
              }
              return;
            }

            const locked = el.hasAttribute('data-reveal-lock');
            if (!locked) {
              const fx = pick(direction === 'up' ? UP_FX : DOWN_FX);
              el.dataset.reveal = fx;
              el.style.setProperty('--reveal-delay', `${Math.round(Math.random() * 140)}ms`);
              el.style.setProperty('--reveal-duration', `${(0.55 + Math.random() * 0.4).toFixed(2)}s`);
            }
            el.classList.remove('is-revealed');
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                el.classList.add('is-revealed');
              });
            });
            return;
          }

          if (isHomePhoto(el)) {
            if (leftThroughBottom(entry, direction)) {
              resetPhoto(el);
            }
            return;
          }

          el.classList.remove('is-revealed');
        });
      },
      {
        root: scrollRoot || null,
        threshold: 0.08,
        rootMargin: '0px 0px -6% 0px',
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
