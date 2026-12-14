/* Screen transitions for the static demo. */
(function (root) {
  const KG = (root.KG = root.KG || {});

  function reduced() {
    return root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function focusHeading() {
    const heading = document.querySelector("#app h1");
    if (!heading) return;
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  KG.play = function play(type, update, moveFocus) {
    if (type === "none" || reduced() || typeof document.startViewTransition !== "function") {
      update();
      if (moveFocus) focusHeading();
      return;
    }
    let transition;
    try {
      transition = document.startViewTransition({ update, types: [type] });
    } catch {
      try {
        transition = document.startViewTransition(update);
      } catch {
        update();
        if (moveFocus) focusHeading();
        return;
      }
    }
    transition.ready.catch(() => {});
    transition.finished.finally(() => {
      if (moveFocus) focusHeading();
    });
  };
})(window);
