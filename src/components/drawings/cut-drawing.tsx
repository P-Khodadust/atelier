import { Vector3 } from "three";
import { GEM_CUTS, type Facet } from "@/components/viewer/geometry/gem-cuts";
import type { Shape } from "@/config/options";

const facesUp = ([a, b, c]: Facet) =>
  new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize().y > 0.05;

const outline = (facet: Facet) =>
  `M${facet.map(({ x, z }) => `${x.toFixed(2)} ${(-z).toFixed(2)}`).join("L")}Z`;

/** The real upper facets of a cut as a line drawing, seen from above. */
export function CutDrawing({ shape }: { shape: Shape }) {
  const facets = GEM_CUTS[shape].facets.filter(facesUp);
  const lengths = facets.flat().map(({ z }) => -z);
  const top = Math.min(...lengths);
  const middle = (top + Math.max(...lengths)) / 2;
  return (
    <svg viewBox={`-4.4 ${middle - 4.4} 8.8 8.8`} aria-hidden className="h-12 w-full">
      <path
        d={facets.map(outline).join("")}
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="0.13"
      />
    </svg>
  );
}
