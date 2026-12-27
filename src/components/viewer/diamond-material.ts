import { ShaderMaterial, Vector4 } from "three";
import type { GemCut } from "./geometry/gem-cuts";
import { clawLines } from "./geometry/setting";
import { type Surroundings, surroundingsShader } from "./surroundings";

const vertexShader = /* glsl */ `
  uniform mat4 toRing;

  varying vec3 vPoint;
  varying vec3 vFacet;
  varying vec3 vEye;
  varying vec3 vCentre;
  varying mat3 vToRing;

  void main() {
    mat4 toWorld = modelMatrix;
    #ifdef USE_INSTANCING
      toWorld = modelMatrix * instanceMatrix;
    #endif
    mat4 place = toRing * toWorld;
    vPoint = position;
    vFacet = normal;
    vEye = (inverse(toWorld) * vec4(cameraPosition, 1.0)).xyz;
    vCentre = place[3].xyz;
    vToRing = mat3(place);
    gl_Position = projectionMatrix * viewMatrix * toWorld * vec4(position, 1.0);
  }
`;

/**
 * Follows light through the stone twice, once for the red end of the spectrum and once for the
 * blue end, because diamond bends them differently. At every facet some light leaves and the rest
 * bounces on. The stone is convex, so the next facet is simply the nearest plane in the ray's
 * direction.
 */
const fragmentShader = /* glsl */ `
  #include <common>
  ${surroundingsShader}

  uniform vec4 facets[FACETS];
  #if CLAWS > 0
    uniform vec3 claws[CLAWS * 2];
  #endif

  varying vec3 vPoint;
  varying vec3 vFacet;
  varying vec3 vEye;
  varying vec3 vCentre;
  varying mat3 vToRing;

  const float IOR_RED = 2.407;
  const float IOR_BLUE = 2.443;
  const float HEAD_ON_REFLECTION = 0.172;
  const float CLAW_RADIUS = 0.27;

  float reflected(float cosine) {
    return HEAD_ON_REFLECTION + (1.0 - HEAD_ON_REFLECTION) * pow(1.0 - cosine, 5.0);
  }

  /** What the stone sees outside itself: its claws, the band, the floor and the studio. */
  vec3 outside(vec3 point, vec3 ray) {
    vec3 tint = vec3(1.0);
    #if CLAWS > 0
      for (int i = 0; i < CLAWS; i++) {
        vec3 start = claws[i * 2];
        vec3 line = claws[i * 2 + 1] - start;
        vec3 offset = point - start;
        float along = dot(ray, line);
        float share = (dot(line, offset) - along * dot(ray, offset)) / (dot(line, line) - along * along);
        vec3 nearest = start + line * clamp(share, 0.0, 1.0);
        float distance = dot(nearest - point, ray);
        vec3 gap = point + ray * distance - nearest;
        if (distance > 0.0 && dot(gap, gap) < CLAW_RADIUS * CLAW_RADIUS) {
          tint = metal;
          ray = reflect(ray, normalize(gap - ray * 0.1));
          break;
        }
      }
    #endif
    vec3 from = vToRing * point + vCentre;
    vec3 towards = normalize(vToRing * ray);
    vec3 wall;
    float distance = bandHit(from, towards, wall);
    if (distance > 0.0) {
      tint *= metal;
      from += towards * distance;
      towards = reflect(towards, wall);
    }
    // The person looking at the stone blocks some light, which draws the dark arrows in it.
    vec3 toEye = normalize(vToRing * (vEye - point));
    float blocked = smoothstep(0.94, 0.99, dot(towards, toEye));
    vec3 light = tint * lightFrom(from, towards, 0.5) * (1.0 - 0.9 * blocked);
    // A photographer's contrast: dim corners of the room go darker and lamps stay bright.
    return 2.1 * light * light / (light + 0.4);
  }

  vec3 trace(vec3 point, vec3 facet, float ior) {
    vec3 ray = normalize(point - vEye);
    float mirrored = reflected(clamp(dot(-ray, facet), 0.0, 1.0));
    float energy = 1.0 - mirrored;
    // The light that leaves next: first what the surface mirrors, then a share at every bounce.
    float share = mirrored;
    vec3 outward = reflect(ray, facet);
    ray = refract(ray, facet, 1.0 / ior);
    vec3 light = vec3(0.0);

    // Drivers copy a function into every place that calls it. With one place for the long
    // "outside", the first visit does not have to wait for the diamond.
    for (int bounce = 0; bounce <= BOUNCES; bounce++) {
      if (share > 0.0) light += share * outside(point, outward);
      if (bounce == BOUNCES || energy < 0.06) break;

      float nearest = 1e5;
      vec3 wall = ray;
      for (int i = 0; i < FACETS; i++) {
        float towards = dot(facets[i].xyz, ray);
        if (towards < 1e-4) continue;
        float distance = (facets[i].w - dot(facets[i].xyz, point)) / towards;
        if (distance < nearest) {
          nearest = distance;
          wall = facets[i].xyz;
        }
      }
      point += ray * max(nearest, 0.0);

      float cosine = dot(ray, wall);
      float leaving = 1.0 - ior * ior * (1.0 - cosine * cosine);
      share = 0.0;
      if (leaving > 0.0) {
        float kept = reflected(sqrt(leaving));
        share = energy * (1.0 - kept);
        outward = refract(ray, -wall, ior);
        energy *= kept;
      }
      ray = reflect(ray, wall);
    }
    // Light still trapped after the last bounce has mixed: give it the stone's middle tone.
    return light + energy * 0.35;
  }

  void main() {
    vec3 facet = normalize(vFacet);
    #if PATHS == 2
      // Each path starts from its own spot inside the pixel, which also smooths the facet edges.
      vec3 shift = 0.25 * (dFdx(vPoint) + dFdy(vPoint));
      vec3 color = vec3(0.0);
      for (int path = 0; path < 2; path++) {
        float blue = float(path);
        vec3 start = vPoint + mix(-shift, shift, blue);
        color += trace(start, facet, mix(IOR_RED, IOR_BLUE, blue)) * vec3(1.0 - blue, 0.5, blue);
      }
    #else
      vec3 color = trace(vPoint, facet, IOR_RED);
    #endif
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function diamondMaterial(
  cut: GemCut,
  surroundings: Surroundings,
  { bounces, paths, claws }: { bounces: number; paths: 1 | 2; claws: boolean },
): ShaderMaterial {
  const lines = claws ? clawLines(cut) : [];
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: {
      FACETS: cut.planes.length,
      BOUNCES: bounces,
      PATHS: paths,
      CLAWS: lines.length / 2,
    },
    uniforms: {
      ...surroundings,
      claws: { value: lines },
      facets: {
        value: cut.planes.map(({ normal, constant }) => new Vector4(...normal.toArray(), -constant)),
      },
    },
  });
}
