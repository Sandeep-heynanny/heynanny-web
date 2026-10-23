"use client";

import { animate, type AnimationPlaybackControls } from "framer-motion";
import { useEffect, useId, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Accessible title (also shown in the default header). */
  title: string;
  /** Replace the default header row (title + close). */
  header?: ReactNode;
  hideHeader?: boolean;
  side?: "right" | "left";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Allow swipe/backdrop/Escape dismissal (e.g. false while a payment is processing). */
  dismissible?: boolean;
  /** Temporarily hide the drawer (keeps state) so a payment popup can show on top. */
  suspended?: boolean;
};

const CLOSE_ANIMATION_MS = 220;

/**
 * Accessible drawer built on native <dialog>: `showModal()` gives top-layer
 * rendering, an inert background (focus stays inside), Escape handling and
 * a backdrop. Right side on tablet/desktop, full-screen sheet on mobile.
 * Children stay mounted while closed so form state is preserved.
 *
 * On phones the sheet can be dragged down by its handle/header to dismiss:
 * it tracks the finger 1:1, rubber-bands upward, projects the release
 * velocity to decide close vs. return, and hands that velocity to a spring.
 * Only the handle/header is draggable so it never fights form scrolling.
 */
export function Drawer({ open, onClose, title, header, hideHeader, side = "right", children, footer, className = "", dismissible = true, suspended = false }: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const pointerDownOnBackdrop = useRef(false);
  const lockedRef = useRef(false);
  const titleId = useId();
  const sheet = useSheetDrag(dialogRef, onClose, side === "right", dismissible);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.removeAttribute("data-closing");
      sheet.reset();
      if (!dialog.open) {
        returnFocusRef.current = document.activeElement as HTMLElement | null;
        dialog.showModal();
        lockScroll();
        lockedRef.current = true;
      }
      return;
    }

    if (dialog.open) {
      // Already animated off-screen by a drag: close without replaying the exit.
      if (sheet.consumeDismissed()) {
        dialog.close();
        if (lockedRef.current) unlockScroll();
        lockedRef.current = false;
        returnFocusRef.current?.focus({ preventScroll: true });
        returnFocusRef.current = null;
        return;
      }
      sheet.release();
      dialog.setAttribute("data-closing", "");
      const timer = window.setTimeout(
        () => {
          dialog.removeAttribute("data-closing");
          dialog.close();
          if (lockedRef.current) unlockScroll();
          lockedRef.current = false;
          returnFocusRef.current?.focus({ preventScroll: true });
          returnFocusRef.current = null;
        },
        prefersReducedMotion() ? 0 : CLOSE_ANIMATION_MS,
      );
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sheet helpers are stable refs
  }, [open]);

  // Step out of the top layer while a third-party popup (Cashfree checkout) is
  // open: a modal <dialog> sits above everything and makes the rest of the page
  // inert, which would hide and block that popup. Form state stays mounted.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (suspended && dialog.open) dialog.close();
    else if (!suspended && !dialog.open) dialog.showModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only reacts to suspend changes
  }, [suspended]);

  // Never leave the page scroll-locked if unmounted while open.
  useEffect(
    () => () => {
      if (lockedRef.current) unlockScroll();
    },
    [],
  );

  return (
    <dialog
      ref={dialogRef}
      className={`drawer ${side === "left" ? "drawer-left" : ""}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissible) onClose();
      }}
      onPointerDown={(e) => {
        pointerDownOnBackdrop.current = isOutsidePanel(e.currentTarget, e.clientX, e.clientY);
      }}
      onClick={(e) => {
        if (pointerDownOnBackdrop.current && isOutsidePanel(e.currentTarget, e.clientX, e.clientY)) onClose();
        pointerDownOnBackdrop.current = false;
      }}
    >
      <div
        className={`relative flex h-full flex-col bg-milk shadow-2xl ${
          side === "left" ? "md:rounded-r-[28px]" : "overflow-hidden rounded-t-[20px] md:rounded-none md:rounded-l-[28px]"
        } ${className}`}
      >
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        {/* Drag zone: grab handle (phones only) + header */}
        <div
          onPointerDown={sheet.onPointerDown}
          onPointerMove={sheet.onPointerMove}
          onPointerUp={sheet.onPointerUp}
          onPointerCancel={sheet.onPointerUp}
          className={side === "right" ? "touch-none md:touch-auto" : undefined}
        >
          {side === "right" && (
            <div aria-hidden="true" className="flex justify-center pt-2 md:hidden">
              <span className="h-1 w-10 rounded-full bg-plum/20" />
            </div>
          )}
          {!hideHeader &&
            (header ?? (
              <div className="flex items-center justify-between px-6 pb-2 pt-5">
                <p aria-hidden="true" className="font-display text-2xl text-plum">
                  {title}
                </p>
                <CloseButton onClick={onClose} />
              </div>
            ))}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>

        {footer && (
          <div className="border-t border-line bg-milk px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">{footer}</div>
        )}
      </div>
    </dialog>
  );
}

export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-10 shrink-0 place-items-center rounded-full text-plum transition hover:bg-plum/5 focus-visible:outline-2 focus-visible:outline-plum"
    >
      <X className="size-5" aria-hidden="true" />
    </button>
  );
}

/* ---------------- swipe-to-dismiss (phones) ---------------- */

const DRAG_THRESHOLD = 8; // px of movement before a press becomes a drag
const DECELERATION = 0.998; // scroll-like momentum projection

function projectMomentum(velocity: number) {
  return ((velocity / 1000) * DECELERATION) / (1 - DECELERATION);
}

/** Progressive resistance past a boundary instead of a hard stop. */
function rubberband(overshoot: number, dimension: number, c = 0.55) {
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

function useSheetDrag(
  dialogRef: React.RefObject<HTMLDialogElement | null>,
  onClose: () => void,
  enabled: boolean,
  dismissible: boolean,
) {
  const state = useRef({
    pointerId: -1,
    startY: 0,
    baseY: 0,
    y: 0,
    dragging: false,
    samples: [] as { y: number; t: number }[],
  });
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const dismissedRef = useRef(false);

  const setY = (y: number) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    state.current.y = y;
    dialog.style.transform = `translate3d(0, ${y}px, 0)`;
    const h = dialog.clientHeight || 1;
    dialog.style.setProperty("--sheet-progress", String(Math.max(0, 1 - y / h)));
  };

  const active = () =>
    enabled && dismissible && typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

  /** Hand control back to the CSS exit animation. */
  const release = () => {
    anim.current?.stop();
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.style.animation = "";
    dialog.style.transform = "";
    dialog.style.removeProperty("--sheet-progress");
  };

  const reset = () => {
    anim.current?.stop();
    dismissedRef.current = false;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.style.transform = "";
    dialog.style.animation = "";
    dialog.style.removeProperty("--sheet-progress");
    state.current.y = 0;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!active() || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, select, textarea, label")) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Interruptible: start from the live on-screen position, even mid-animation.
    anim.current?.stop();
    const live = new DOMMatrixReadOnly(getComputedStyle(dialog).transform).m42 || 0;
    dialog.style.animation = "none";
    state.current = { pointerId: e.pointerId, startY: e.clientY, baseY: live, y: live, dragging: false, samples: [] };
    setY(live);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = state.current;
    if (e.pointerId !== st.pointerId) return;
    const dy = e.clientY - st.startY;
    if (!st.dragging) {
      if (Math.abs(dy) < DRAG_THRESHOLD) return;
      st.dragging = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const raw = st.baseY + dy;
    const h = dialogRef.current?.clientHeight ?? 800;
    setY(raw >= 0 ? raw : rubberband(raw, h));
    st.samples.push({ y: e.clientY, t: performance.now() });
    if (st.samples.length > 6) st.samples.shift();
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const st = state.current;
    if (e.pointerId !== st.pointerId) return;
    st.pointerId = -1;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!st.dragging) {
      // A tap that froze the opening animation mid-way: settle it home.
      if (st.y !== 0) anim.current = animate(st.y, 0, { type: "spring", bounce: 0, duration: 0.3, onUpdate: setY });
      return;
    }
    const first = st.samples[0];
    const last = st.samples[st.samples.length - 1];
    const velocity = first && last && last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
    const h = dialog.clientHeight;
    const shouldClose = st.y + projectMomentum(velocity) > h * 0.4 && velocity > -200;
    const reduce = prefersReducedMotion();

    if (shouldClose) {
      dismissedRef.current = true;
      if (reduce) {
        onClose();
        return;
      }
      anim.current = animate(st.y, h, {
        type: "spring",
        bounce: 0,
        duration: 0.35,
        velocity,
        onUpdate: setY,
        onComplete: onClose,
      });
    } else {
      // Return home. A touch of bounce only because the user threw it.
      anim.current = animate(st.y, 0, {
        type: "spring",
        bounce: reduce ? 0 : 0.15,
        duration: reduce ? 0.01 : 0.35,
        velocity,
        onUpdate: setY,
      });
    }
  };

  /** True once if the sheet was just dismissed by a drag (it's already off-screen). */
  const consumeDismissed = () => {
    const was = dismissedRef.current;
    dismissedRef.current = false;
    return was;
  };

  return { onPointerDown, onPointerMove, onPointerUp, reset, release, consumeDismissed };
}

function isOutsidePanel(dialog: HTMLDialogElement, x: number, y: number) {
  const r = dialog.getBoundingClientRect();
  return x < r.left || x > r.right || y < r.top || y > r.bottom;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let lockCount = 0;
function lockScroll() {
  lockCount += 1;
  if (lockCount > 1) return;
  const scrollbar = window.innerWidth - document.documentElement.clientWidth;
  document.documentElement.style.overflow = "hidden";
  if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
}

function unlockScroll() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;
  document.documentElement.style.overflow = "";
  document.body.style.paddingRight = "";
}
