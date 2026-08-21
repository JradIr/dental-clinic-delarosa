export function getPublicScrollRoot() {
  return document.querySelector('.public-site-scroll');
}

export function scrollPublicTo(options) {
  const root = getPublicScrollRoot();
  if (root) {
    root.scrollTo(options);
    return;
  }
  window.scrollTo(options);
}
