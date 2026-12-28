// Defer posters and media on sections below the product hero.
class MonteInlineVideo extends HTMLElement {
  connectedCallback() {
    const video = this.querySelector('video[data-clip]');
    if (!video) return;
    this.video = video;
    this.visible = false;
    this.near = false;
    video.muted = true;
    const sync = () => {
      if (!this.isConnected || document.hidden) { video.pause(); return; }
      if (this.near || this.visible) {
        if (video.dataset.poster && !video.hasAttribute('poster')) video.poster = video.dataset.poster;
        this.prepare.disconnect();
      }
      if (!this.visible) { video.pause(); return; }
      if (!video.hasAttribute('src')) video.src = video.dataset.clip;
      if (video.controls) return; // Respect manual pause after autoplay was declined.
      const enableControls = () => {
        video.controls = true;
        video.removeAttribute('tabindex');
      };
      if (navigator.connection?.saveData) { enableControls(); return; }
      video.play().catch(error => {
        if (error.name === 'NotAllowedError' && this.isConnected && this.visible && !document.hidden) enableControls();
      });
    };
    this.controller = new AbortController();
    document.addEventListener('visibilitychange', sync, { signal: this.controller.signal });
    this.prepare = new IntersectionObserver(entries => {
      this.near = entries[entries.length - 1].isIntersecting;
      sync();
    }, { rootMargin: '220px 0px' });
    this.visibility = new IntersectionObserver(entries => {
      this.visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    this.prepare.observe(video);
    this.visibility.observe(video);
  }
  disconnectedCallback() {
    this.controller?.abort();
    this.prepare?.disconnect();
    this.visibility?.disconnect();
    this.video?.pause();
  }
}
if (!customElements.get('monte-inline-video')) customElements.define('monte-inline-video', MonteInlineVideo);
