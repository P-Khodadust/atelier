import { type Color, ShaderMaterial, type Texture, Vector4 } from "three";
import type { GemCut } from "./geometry/gem-cuts";

const vertexShader = /* glsl */ `
  varying vec3 vPoint;
  varying vec3 vFacet;
  varying vec3 vEye;
  varying mat3 vToWorld;

  void main() {
    mat4 toWorld = modelMatrix;
    #ifdef USE_INSTANCING
      toWorld = modelMatrix * instanceMatrix;
    #endif
    vPoint = position;
    vFacet = normal;
    vEye = (inverse(toWorld) * vec4(cameraPosition, 1.0)).xyz;
    vToWorld = mat3(toWorld);
    gl_Position = projectionMatrix * viewMatrix * toWorld * vec4(position, 1.0);
  }
`;

/**
 * Follows one ray through the stone. At every facet some light leaves and the rest bounces on.
 * The stone is convex, so the next facet is simply the nearest plane in the ray's direction.
 */
const fragmentShader = /* glsl */ `
  #include <common>

  uniform sampler2D light;
  uniform vec4 facets[FACETS];
  uniform vec3 metal;

  varying vec3 vPoint;
  varying vec3 vFacet;
  varying vec3 vEye;
  varying mat3 vToWorld;

  const float IOR = 2.42;
  // Real diamond spreads red to blue from 2.41 to 2.45. Slightly more reads better on a screen.
  const vec3 IOR_BY_COLOR = vec3(2.39, 2.42, 2.47);
  const float HEAD_ON_REFLECTION = 0.172;

  float reflected(float cosine) {
    return HEAD_ON_REFLECTION + (1.0 - HEAD_ON_REFLECTION) * pow(1.0 - cosine, 5.0);
  }

  vec3 lightFrom(vec3 direction, vec3 toEye) {
    vec3 world = normalize(vToWorld * direction);
    vec3 color = texture2D(light, equirectUv(world)).rgb;
    // The person looking at the stone blocks some light, which draws the dark arrows in it.
    float blocked = smoothstep(0.93, 0.99, dot(world, toEye));
    // Light from below has bounced off the setting and takes on its colour.
    color *= mix(vec3(1.0), metal, 0.3 * smoothstep(0.05, -0.5, world.y));
    return color * (1.0 - 0.8 * blocked);
  }

  void main() {
    vec3 view = normalize(vPoint - vEye);
    vec3 toEye = normalize(vToWorld * -view);
    vec3 facet = normalize(vFacet);

    float surface = reflected(clamp(dot(-view, facet), 0.0, 1.0));
    vec3 color = surface * lightFrom(reflect(view, facet), toEye);

    float energy = 1.0 - surface;
    vec3 point = vPoint;
    vec3 ray = refract(view, facet, 1.0 / IOR);

    for (int bounce = 0; bounce < BOUNCES; bounce++) {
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
      float leaving = 1.0 - IOR * IOR * (1.0 - cosine * cosine);
      if (leaving > 0.0) {
        float kept = reflected(sqrt(leaving));
        vec3 exits;
        for (int c = 0; c < 3; c++) {
          vec3 direction = refract(ray, -wall, IOR_BY_COLOR[c]);
          if (dot(direction, direction) < 0.5) direction = refract(ray, -wall, IOR);
          exits[c] = lightFrom(direction, toEye)[c];
        }
        color += energy * (1.0 - kept) * exits;
        energy *= kept;
      }
      ray = reflect(ray, wall);
    }

    gl_FragColor = vec4(color + energy * lightFrom(ray, toEye), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function diamondMaterial(
  cut: GemCut,
  light: Texture,
  metal: Color,
  bounces: number,
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: { FACETS: cut.planes.length, BOUNCES: bounces },
    uniforms: {
      light: { value: light },
      metal: { value: metal },
      facets: {
        value: cut.planes.map(({ normal, constant }) => new Vector4(...normal.toArray(), -constant)),
      },
    },
  });
}
