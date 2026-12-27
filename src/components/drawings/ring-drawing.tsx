import { MathUtils } from "three";
import { gemCut } from "@/components/viewer/geometry/gem-cuts";
import {
  innerRadius,
  outerRadius,
  paveLayout,
  seatHeight,
  SIDE_STONE_SCALE,
  sideStoneAngle,
} from "@/components/viewer/geometry/setting";
import type { Style } from "@/config/options";
import { DEFAULT_DESIGN } from "@/lib/design";

const { halfWidth, crownHeight, pavilionDepth } = gemCut("round");
const seat = seatHeight(gemCut("round"));

/** A round diamond from the side, held by two claws. It stands on the origin and points up. */
function StoneProfile() {
  const table = halfWidth * 0.56;
  return (
    <>
      <path
        d={`M${-table} ${-seat - crownHeight}H${table}L${halfWidth} ${-seat}L0 ${pavilionDepth - seat}L${-halfWidth} ${-seat}Z
          M${-halfWidth} ${-seat}H${halfWidth}M${-table} ${-seat}L0 ${pavilionDepth - seat}L${table} ${-seat}
          M${-table} ${-seat - crownHeight}L${-table / 2} ${-seat}L0 ${-seat - crownHeight}L${table / 2} ${-seat}L${table} ${-seat - crownHeight}`}
      />
      <path
        d={[-1, 1]
          .map((side) => `M0 0L${side * (halfWidth + 0.2)} ${-seat + 0.2}L${side * halfWidth * 0.8} ${-seat - crownHeight * 0.6}`)
          .join("")}
        strokeWidth="0.34"
      />
    </>
  );
}

type RingDrawingProps = {
  style: Style;
  /** Shows only the top of the ring, which is what tells the styles apart. */
  topOnly?: boolean;
  className?: string;
};

/** A ring as a line drawing from the front, with the proportions of the 3D model. */
export function RingDrawing({ style, topOnly = false, className }: RingDrawingProps) {
  const inner = innerRadius(DEFAULT_DESIGN.size);
  const outer = outerRadius(DEFAULT_DESIGN.size, style);
  const sideAngle = MathUtils.radToDeg(sideStoneAngle(gemCut("round"), outer, 1));
  return (
    <svg
      viewBox={topOnly ? "-10.5 -15.2 21 12" : "-12 -16.5 24 28"}
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={topOnly ? 0.24 : 0.1}
    >
      <circle r={inner} />
      <circle r={outer} />
      <g transform={`translate(0 ${-outer})`}>
        <StoneProfile />
      </g>
      {style === "three-stone" &&
        [-1, 1].map((side) => (
          <g
            key={side}
            transform={`rotate(${side * sideAngle}) translate(0 ${-outer}) scale(${SIDE_STONE_SCALE})`}
          >
            <StoneProfile />
          </g>
        ))}
      {style === "pave" &&
        paveLayout(outer).angles.flatMap((angle) =>
          [-1, 1].map((side) => (
            <circle
              key={side * angle}
              cx={side * Math.sin(angle) * (outer - 0.2)}
              cy={-Math.cos(angle) * (outer - 0.2)}
              r="0.5"
            />
          )),
        )}
    </svg>
  );
}
