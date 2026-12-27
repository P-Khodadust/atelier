"use client";

import { useMemo } from "react";

const vertexShader = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Soft shadow of an upright ring. The band curves away from the ground on both sides of the point
 * where it stands, so its shadow gets wider and lighter there, as it does under a real light tent.
 */
const fragmentShader = /* glsl */ `
  uniform float radius;
  varying vec2 vPlace;
  void main() {
    float x = min(abs(vPlace.x), radius);
    float height = radius - sqrt(max(radius * radius - x * x, 0.0));
    float spread = 0.6 + 0.5 * height + 0.6 * max(abs(vPlace.x) - radius, 0.0);
    float band = 0.62 / spread * exp(-vPlace.y * vPlace.y / (2.0 * spread * spread));
    band *= 1.0 - smoothstep(0.75, 1.25, abs(vPlace.x) / radius);
    float room = 0.1 * exp(-dot(vPlace, vPlace) / (radius * radius * 0.7));
    gl_FragColor = vec4(0.05, 0.1, 0.16, min(band + room, 0.7));
    #include <colorspace_fragment>
  }
`;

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
