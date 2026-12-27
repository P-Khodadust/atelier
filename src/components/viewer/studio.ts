import {
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  MathUtils,
  RepeatWrapping,
} from "three";

/** A light panel around the ring. Angles are degrees: azimuth 0 faces the camera, 90 is to its right. */
type Softbox = {
  azimuth: number;
  elevation: number;
  width: number;
  height: number;
  power: number;
  /** How far the edge fades out, in degrees. */
  soft?: number;
};

/** Paints a photo studio as a 360° picture with brightness above 1, so no HDRI file is needed. */
function paintStudio(softboxes: Softbox[], roomLight: (elevation: number) => number): DataTexture {
  const width = 1024;
  const height = 512;
  const data = new Uint16Array(width * height * 4);
  const one = DataUtils.toHalfFloat(1);

  for (let row = 0; row < height; row++) {
    const elevation = ((row + 0.5) / height) * 180 - 90;
    for (let column = 0; column < width; column++) {
      const azimuth = 270 - ((column + 0.5) / width) * 360;
      let light = roomLight(elevation);
      for (const { soft = 3, ...box } of softboxes) {
        const across = Math.abs(MathUtils.euclideanModulo(azimuth - box.azimuth + 180, 360) - 180);
        const along = Math.abs(elevation - box.elevation);
        const outside = Math.max(across - box.width / 2, along - box.height / 2);
        light += box.power * (1 - MathUtils.smoothstep(outside, -soft, soft));
      }
      const index = (row * width + column) * 4;
      data.fill(DataUtils.toHalfFloat(Math.max(light, 0.02)), index, index + 3);
      data[index + 3] = one;
    }
  }

  const texture = new DataTexture(data, width, height);
  texture.type = HalfFloatType;
  texture.mapping = EquirectangularReflectionMapping;
  texture.wrapS = RepeatWrapping;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Wide panels that fade out slowly give polished metal its smooth gradients, and thin strips give
 * it crisp lines. Panels with negative power are black flags that add contrast.
 */
export const metalStudio = () =>
  paintStudio(
    [
      { azimuth: -58, elevation: 30, width: 56, height: 56, power: 2.8, soft: 11 },
      { azimuth: 66, elevation: 24, width: 30, height: 70, power: 2.4, soft: 9 },
      { azimuth: 180, elevation: 28, width: 110, height: 50, power: 2.3, soft: 14 },
      { azimuth: 0, elevation: 80, width: 360, height: 26, power: 2, soft: 16 },
      { azimuth: -24, elevation: 32, width: 3, height: 60, power: 5, soft: 3 },
      { azimuth: 98, elevation: 20, width: 4, height: 80, power: 5, soft: 3 },
      { azimuth: 24, elevation: 6, width: 18, height: 60, power: -0.6, soft: 7 },
      { azimuth: 128, elevation: 0, width: 24, height: 110, power: -0.55, soft: 10 },
      { azimuth: -118, elevation: 0, width: 18, height: 110, power: -0.55, soft: 8 },
      { azimuth: 0, elevation: 58, width: 360, height: 4, power: -0.4, soft: 6 },
    ],
    (elevation) => 0.78 - 0.26 * MathUtils.smoothstep(Math.abs(elevation), 0, 60),
  );

/** Many small lights in a dark room: each one becomes a flash as the stone turns. */
export const gemStudio = () =>
  paintStudio(
    [
      { azimuth: -55, elevation: 44, width: 46, height: 36, power: 2.4, soft: 12 },
      { azimuth: 65, elevation: 36, width: 32, height: 46, power: 2.1, soft: 10 },
      { azimuth: 138, elevation: 40, width: 26, height: 40, power: 2.3, soft: 7 },
      { azimuth: 246, elevation: 46, width: 26, height: 34, power: 2.2, soft: 7 },
      { azimuth: 194, elevation: 44, width: 44, height: 44, power: 0.4, soft: 10 },
      { azimuth: 0, elevation: 70, width: 40, height: 12, power: 1.4, soft: 5 },
      ...Array.from({ length: 30 }, (_, index) => ({
        azimuth: (index * 137.5) % 360,
        elevation: 12 + ((index * 29) % 70),
        width: 3.5,
        height: 3.5,
        power: 22,
        soft: 1.5,
        // The flat top of the stone mirrors this direction into the camera, as one white patch.
      })).filter(({ azimuth }) => Math.abs(azimuth - 198) > 25),
    ],
    (elevation) => (elevation > 0 ? 0.22 : 0.6),
  );
