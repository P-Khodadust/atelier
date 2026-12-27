import { Color, Matrix3, Matrix4, type Texture, Vector3, Vector4 } from "three";

/**
 * Everything a polished surface can mirror: the photographed studio, the floor and the ring itself.
 * Metal and diamonds share these values. "Ring space" has the ring's centre at 0 and its axis on z.
 */
export const createSurroundings = (studio: Texture) => ({
  studio: { value: studio },
  stage: { value: new Color() },
  metal: { value: new Color() },
  toRing: { value: new Matrix4() },
  fromRing: { value: new Matrix3() },
  /** Inner radius, outer radius, width at the top, width at the bottom. */
  band: { value: new Vector4(1, 1, 1, 1) },
  /** Centre and scale of the large stones. A scale of 0 means there is none. */
  stones: { value: [new Vector4(), new Vector4(), new Vector4()] },
  stoneSize: { value: new Vector3(1, 1, 1) },
});

export type Surroundings = ReturnType<typeof createSurroundings>;

/** How much the ring darkens the floor around the spot where it stands. */
export const floorShade = /* glsl */ `
  float floorShade(vec2 place, float radius) {
    float x = min(abs(place.x), radius);
    float height = radius - sqrt(max(radius * radius - x * x, 0.0));
    float spread = 0.35 + 0.55 * height + 0.6 * max(abs(place.x) - radius, 0.0);
    float shade = 0.42 / spread * exp(-place.y * place.y / (2.0 * spread * spread));
    shade *= 1.0 - smoothstep(0.7, 1.25, abs(place.x) / radius);
    return min(shade + 0.12 * exp(-dot(place, place) / (radius * radius * 0.7)), 0.8);
  }
`;

export const surroundingsShader = /* glsl */ `
  uniform sampler2D studio;
  uniform vec3 stage;
  uniform vec3 metal;
  uniform mat3 fromRing;
  uniform vec4 band;

  const float EXPOSURE = 1.15;

  ${floorShade}

  /** Light that reaches a point in ring space from one direction. Higher blur looks less polished. */
  vec3 lightFrom(vec3 point, vec3 ray, float blur) {
    vec2 place = equirectUv(normalize(fromRing * ray));
    vec3 light = textureLod(studio, place, blur).rgb * EXPOSURE;
    if (ray.y < -0.01) {
      vec2 ground = (point - ray * (point.y + band.y) / ray.y).xz;
      // The floor is lit from one side and gets darker further out, like a sweep of paper.
      vec2 fromLamp = (fromRing * vec3(ground.x, 0.0, ground.y)).xz - vec2(-22.0, -4.0);
      // A blurred reflection mixes the dark far end with the bright studio behind it.
      float farEnd = mix(0.2, 0.8, smoothstep(2.0, 5.0, blur));
      float lamp = mix(1.1, farEnd, smoothstep(5.0, 62.0, length(fromLamp)));
      // Mostly neutral, or a blue page would turn yellow gold green. On a dark page a pale card
      // still lights the metal, as a photographer would do it.
      vec3 paper = mix(vec3(max(luminance(stage), 0.4)), stage, 0.4);
      vec3 lit = paper * lamp * (1.0 - floorShade(ground, band.y));
      light = mix(lit, light, smoothstep(40.0, 120.0, length(ground)));
    }
    return light;
  }

  /** Distance to the band, seen as a short pipe with an inside and an outside wall, or -1. */
  float bandHit(vec3 point, vec3 ray, out vec3 normal) {
    float a = dot(ray.xy, ray.xy);
    float b = dot(point.xy, ray.xy);
    for (int wall = 0; wall < 2; wall++) {
      float radius = wall == 0 ? band.y : band.x;
      float c = dot(point.xy, point.xy) - radius * radius;
      float inside = b * b - a * c;
      if (inside < 0.0) continue;
      float distance = (wall == 0 ? -b - sqrt(inside) : -b + sqrt(inside)) / a;
      // A hit this close is the curve of the same spot, which only adds noise.
      if (distance < 1.0) continue;
      vec3 hit = point + ray * distance;
      float top = 0.5 + 0.5 * hit.y / radius;
      float edge = hit.z / (0.5 * mix(band.w, band.z, top * top));
      if (abs(edge) > 1.0) continue;
      float tilt = wall == 0 ? edge : 0.8 * sign(edge) * smoothstep(0.65, 1.0, abs(edge));
      normal = normalize(vec3(hit.xy / radius * (wall == 0 ? 1.0 : -1.0), tilt));
      return distance;
    }
    return -1.0;
  }
`;
