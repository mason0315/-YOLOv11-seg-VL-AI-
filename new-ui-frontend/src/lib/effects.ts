import { useEffect, type RefObject } from "react";

/**
 * Attaches a subtle magnetic effect to an element:
 * on mousemove, the element shifts toward the cursor by 15% of the offset;
 * on mouseleave, it snaps back with a smooth transition.
 */
export function magneticButton(element: HTMLElement) {
  let raf = 0;

  const handleMove = (e: MouseEvent) => {
    const rect = element.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * 0.15;
    const y = (e.clientY - rect.top - rect.height / 2) * 0.15;

    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      element.style.transform = `translate(${x}px, ${y}px)`;
      element.style.transition = "none";
    });
  };

  const handleLeave = () => {
    cancelAnimationFrame(raf);
    element.style.transform = "translate(0px, 0px)";
    element.style.transition =
      "transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)";
  };

  element.addEventListener("mousemove", handleMove, { passive: true });
  element.addEventListener("mouseleave", handleLeave);

  return () => {
    element.removeEventListener("mousemove", handleMove);
    element.removeEventListener("mouseleave", handleLeave);
    cancelAnimationFrame(raf);
  };
}

/**
 * React hook wrapper for magneticButton.
 * Pass a ref to the element you want to make magnetic.
 */
export function useMagnetic(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return magneticButton(el);
  }, [ref]);
}

/**
 * Adds a CSS grid line pattern to an element via a pseudo-element.
 * The pattern uses linear-gradient lines at 24px spacing.
 *
 * Call inside a useEffect to apply to a container element.
 *
 * Returns a cleanup function.
 */
export function initGridBackground(element: HTMLElement): () => void {
  const style = document.createElement("style");
  const id = `grid-bg-${Math.random().toString(36).slice(2, 9)}`;
  element.dataset.gridBgId = id;

  style.textContent = `
    [data-grid-bg-id="${id}"]::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      opacity: 0.2;
      background-image:
        linear-gradient(
          rgba(255,255,255,0.03) 1px,
          transparent 1px
        ),
        linear-gradient(
          90deg,
          rgba(255,255,255,0.03) 1px,
          transparent 1px
        );
      background-size: 24px 24px;
    }
    [data-grid-bg-id="${id}"] {
      position: relative;
    }
  `;

  document.head.appendChild(style);

  return () => {
    document.head.removeChild(style);
    delete element.dataset.gridBgId;
  };
}
