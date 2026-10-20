import type { SVGProps } from "react";

/**
 * Hey Nanny footprint motif — vector trace of the brand footsteps artwork
 * (public/assets/icons/footsteps-trail.png). Always small and subtle: it's a
 * brand signature, not an illustration.
 */

/** Pair artwork box, in source pixels. */
const PAIR_W = 114;
const PAIR_H = 100;
const TRACE = "translate(0,100) scale(0.0125,-0.0125)";

const FOOT_A =
  "M4328 7180 c-329 -83 -366 -614 -50 -706 232 -68 536 116 533 321 -2 239 -258 442 -483 385z M5200 7066 c-322 -90 -418 -458 -183 -698 157 -160 415 -151 605 20 74 67 104 241 69 404 -41 190 -291 329 -491 274z M6118 6635 c-184 -46 -428 -230 -474 -358 -60 -167 -12 -423 98 -527 140 -133 306 -168 473 -101 245 99 326 178 390 383 100 320 -190 678 -487 603z M6339 5600 c-235 -29 -504 -328 -504 -560 0 -332 474 -601 769 -436 267 150 419 499 309 715 -111 219 -307 315 -574 281z M3611 5519 c-47 -5 -137 -21 -200 -35 -64 -15 -152 -34 -196 -44 -112 -25 -297 -95 -549 -207 -111 -50 -454 -235 -645 -348 -156 -94 -367 -268 -512 -427 -47 -51 -116 -124 -153 -163 -246 -257 -495 -716 -552 -1019 -118 -627 205 -1128 891 -1379 142 -52 503 -68 623 -28 34 12 93 28 129 37 37 8 99 30 138 48 38 18 86 40 105 49 209 98 462 332 773 714 162 200 397 413 543 495 27 15 60 34 74 42 14 8 43 24 65 34 22 11 81 41 130 67 50 26 106 55 125 63 371 172 606 378 752 660 95 184 142 507 94 652 -8 25 -22 80 -31 122 -52 247 -415 559 -720 618 -33 6 -82 18 -110 26 -113 31 -564 45 -774 23z";
const FOOT_B =
  "M7207 4265 c-126 -45 -185 -115 -195 -230 -20 -251 228 -405 471 -292 112 53 116 50 76 -59 -68 -182 69 -377 284 -406 96 -13 102 -20 56 -64 -101 -96 -103 -306 -3 -396 16 -14 48 -43 72 -63 51 -45 53 -70 10 -93 -92 -49 -208 -210 -208 -288 0 -69 108 -191 191 -214 326 -94 536 340 239 493 -57 30 -56 35 19 77 308 174 209 615 -131 585 -79 -7 -101 2 -59 25 69 36 145 181 144 275 0 232 -242 368 -456 257 -112 -58 -108 -60 -91 38 48 270 -161 447 -419 355z M6360 3530 c-145 -14 -386 -116 -536 -227 -28 -21 -78 -58 -110 -82 -74 -56 -282 -263 -357 -356 -31 -38 -93 -115 -137 -170 -45 -55 -99 -122 -120 -150 -21 -27 -56 -72 -77 -100 -58 -75 -136 -186 -153 -215 -8 -15 -27 -44 -43 -66 -82 -117 -136 -214 -231 -414 -135 -287 -32 -712 219 -901 150 -113 466 -163 665 -104 30 9 100 29 155 44 55 15 114 34 130 43 17 9 63 28 104 42 41 15 111 48 155 73 45 25 122 68 171 95 441 242 833 619 1010 973 20 39 47 88 60 110 13 22 30 65 36 95 6 30 24 86 39 125 67 168 63 510 -8 628 -11 17 -27 55 -37 82 -25 69 -115 192 -182 251 -235 202 -417 256 -753 224z";

type StepProps = { stepping?: boolean };

/**
 * The two-foot pair as SVG content (no <svg> wrapper) in a {PAIR_W}×{PAIR_H} box.
 * `stepping` makes the feet lift alternately (CSS, respects reduced motion).
 */
export function FootprintPairShape({ stepping = false, ...props }: SVGProps<SVGGElement> & StepProps) {
  const stepStyle = { transformBox: "fill-box", transformOrigin: "center" } as const;
  return (
    <g {...props}>
      <g className={stepping ? "footstep-left" : undefined} style={stepStyle}>
        <path transform={TRACE} d={FOOT_A} />
      </g>
      <g className={stepping ? "footstep-right" : undefined} style={stepStyle}>
        <path transform={TRACE} d={FOOT_B} />
      </g>
    </g>
  );
}

/** Individual feet, for components that animate each step themselves. */
export function FootA(props: SVGProps<SVGPathElement>) {
  return <path transform={TRACE} d={FOOT_A} {...props} />;
}
export function FootB(props: SVGProps<SVGPathElement>) {
  return <path transform={TRACE} d={FOOT_B} {...props} />;
}

/** A footprint pair as a standalone icon. */
export function FootprintPair({
  className = "",
  stepping = false,
  title,
}: {
  className?: string;
  stepping?: boolean;
  title?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${PAIR_W} ${PAIR_H}`}
      className={`text-footstep ${className}`}
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <FootprintPairShape stepping={stepping} />
    </svg>
  );
}

type TrailSize = "sm" | "md";

const trailSizes: Record<TrailSize, string> = {
  sm: "w-16",
  md: "w-28",
};

/**
 * Dotted trail leading to a footprint pair (the brand footsteps artwork).
 * `animated` marches the dashes and lets the feet take alternating steps.
 */
export function FootstepTrail({
  size = "sm",
  animated = false,
  className = "",
  flip = false,
}: {
  size?: TrailSize;
  animated?: boolean;
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 170 70"
      className={`${trailSizes[size]} h-auto text-footstep ${className}`}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 58 C 26 64, 40 40, 62 38 S 98 44, 118 30"
        fill="none"
        stroke="var(--color-footstep-trail)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeDasharray="4 9"
        className={animated ? "trail-march" : undefined}
      />
      <g fill="currentColor" transform="translate(122 2) scale(0.4)">
        <FootprintPairShape stepping={animated} />
      </g>
    </svg>
  );
}
