import { NoBlending, ShaderMaterial } from "three";
import { type Surroundings, surroundingsShader } from "./surroundings";

const vertexShader = /* glsl */ `
  uniform mat4 toRing;
  uniform vec4 band;

  centroid varying vec3 vPoint;
  centroid varying vec3 vFacing;
  varying vec3 vEye;
  varying float vShade;
  varying float vInFloor;

  void main() {
    mat4 toWorld = modelMatrix;
    #ifdef USE_INSTANCING
      toWorld = modelMatrix * instanceMatrix;
    #endif
    mat4 place = toRing * toWorld;
    vPoint = (place * vec4(position, 1.0)).xyz;
    vFacing = mat3(place) * normal;
    vEye = (toRing * vec4(cameraPosition, 1.0)).xyz;
    vShade = color.r;

    // An upside-down copy of the band is its image in the floor: shade it from below the floor.
    vInFloor = determinant(mat3(place)) < 0.0 ? 1.0 : 0.0;
    if (vInFloor > 0.5) {
      vPoint.y = -2.0 * band.y - vPoint.y;
      vFacing.y = -vFacing.y;
      vEye.y = -2.0 * band.y - vEye.y;
    }
    gl_Position = projectionMatrix * viewMatrix * toWorld * vec4(position, 1.0);
  }
`;

/** Polished metal is a tinted mirror, so its look comes from following the reflection. */
const fragmentShader = /* glsl */ `
  #include <common>
  ${surroundingsShader}

  uniform vec4 stones[3];
  uniform vec3 stoneSize;

  centroid varying vec3 vPoint;
  centroid varying vec3 vFacing;
  varying vec3 vEye;
  varying float vShade;
  varying float vInFloor;

  /** Hand polishing leaves very gentle waves, which bend reflections a little. */
  vec3 polish(vec3 point) {
    return 0.007 * sin(point.yzx * vec3(2.1, 1.7, 2.6) + point.zxy * vec3(1.3, 2.4, 1.9));
  }

  bool stoneHit(vec3 point, vec3 ray, out vec3 normal) {
    for (int i = 0; i < 3; i++) {
      if (stones[i].w == 0.0) continue;
      vec3 size = stoneSize * stones[i].w;
      vec3 start = (point - stones[i].xyz) / size;
      vec3 along = ray / size;
      float a = dot(along, along);
      float b = dot(start, along);
      float inside = b * b - a * (dot(start, start) - 1.0);
      if (inside < 0.0 || -b - sqrt(inside) < 0.0) continue;
      normal = normalize((start + along * (-b - sqrt(inside)) / a) / size);
      return true;
    }
    return false;
  }

  void main() {
    vec3 point = vPoint;
    vec3 normal = normalize(normalize(vFacing) + polish(vPoint));
    vec3 ray = normalize(vPoint - vEye);
    vec3 tint = vec3(vShade);
    // Where the surface turns quickly, one pixel sees a wide piece of the studio.
    float turning = length(fwidth(normal));
    float blur = clamp(log2(1.0 + 80.0 * turning), 0.5, 5.0);
    // The rounded inner rim mirrors the whole ring in a hair's width, which would only flicker.
    float inward = length(vPoint.xy) < band.x + 0.6 ? -dot(normal.xy, normalize(vPoint.xy)) : 0.0;
    float rim = smoothstep(0.05, 0.3, inward) * (1.0 - smoothstep(0.95, 0.995, inward));
    vec3 blurred = reflect(ray, normal);
    float calm = max(rim, smoothstep(0.05, 0.22, turning));

    for (int bounce = 0; bounce < 3 && calm < 1.0; bounce++) {
      tint *= metal + (1.0 - metal) * pow(1.0 - clamp(dot(-ray, normal), 0.0, 1.0), 5.0);
      ray = reflect(ray, normal);
      vec3 wall;
      float distance = bandHit(point, ray, wall);
      if (distance < 0.0) break;
      point += ray * distance;
      normal = wall;
      blur += 0.5;
    }

    vec3 clear = tint * (1.0 - calm);
    bool stone = calm < 1.0 && stoneHit(point, ray, normal);

    // Up to three looks at the surroundings, in a loop for the same reason as in the diamond.
    vec3 color = vec3(0.0);
    for (int look = 0; look < 3; look++) {
      vec3 share = metal * vShade * calm;
      vec3 from = vPoint;
      vec3 towards = blurred;
      float softness = 5.0;
      if (look == 1) {
        share = clear * (stone ? 0.2 : 1.0);
        from = point;
        towards = stone ? reflect(ray, normal) : ray;
        softness = blur;
      } else if (look == 2) {
        share = stone ? clear * 0.5 : vec3(0.0);
        from = point;
        towards = normalize(vec3(ray.x, abs(ray.y) + 0.4, ray.z));
        softness = 3.0;
      }
      if (share != vec3(0.0)) color += share * lightFrom(from, towards, softness);
    }

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    if (vInFloor > 0.5) {
      // The glossy floor mirrors most at a flat angle, and less the higher the metal is above it.
      float glancing = pow(1.0 - clamp((vEye.y + band.y) / -length(vEye - vPoint), 0.0, 1.0), 3.0);
      gl_FragColor *= (0.06 + 0.3 * glancing) * exp(-(vPoint.y + band.y) / 3.0);
    }
  }
`;

export const metalMaterial = (surroundings: Surroundings) =>
  new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: surroundings,
    vertexColors: true,
    // The floor image writes its own see-through colour, so that only its nearest side shows.
    blending: NoBlending,
  });
