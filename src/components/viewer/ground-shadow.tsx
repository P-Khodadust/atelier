"use client";

import { useMemo } from "react";
import { floorShade } from "./surroundings";

const vertexShader = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float radius;
  varying vec2 vPlace;
  ${floorShade}
  void main() {
    // The grain hides the steps that a very soft gradient shows on screen.
    float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 128.0;
    float shade = floorShade(vPlace, radius);
    gl_FragColor = vec4(0.04, 0.06, 0.09, shade + grain * smoothstep(0.0, 0.02, shade));
    #include <colorspace_fragment>
  }
`;

/** Soft shadow under an upright ring: narrow and dark where it stands, wide and light further out. */
export function GroundShadow({ radius }: { radius: number }) {
  const uniforms = useMemo(() => ({ radius: { value: radius } }), [radius]);
  return (
    <mesh key={radius} rotation-x={-Math.PI / 2} position-y={-radius}>
      <planeGeometry args={[radius * 4, radius * 4]} />
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
