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

/** Bright panels in a soft white room. The panels with negative power are black flags for contrast. */
export const metalStudio = () =>
  paintStudio(
    [
      { azimuth: 0, elevation: 36, width: 90, height: 26, power: 3.6, soft: 14 },
      { azimuth: -72, elevation: 20, width: 34, height: 90, power: 5, soft: 9 },
      { azimuth: 80, elevation: 10, width: 22, height: 90, power: 4, soft: 7 },
      { azimuth: 0, elevation: 84, width: 360, height: 20, power: 3, soft: 9 },
      { azimuth: 180, elevation: 24, width: 90, height: 60, power: 3.6, soft: 12 },
      { azimuth: 38, elevation: 8, width: 16, height: 70, power: -0.62, soft: 8 },
      { azimuth: -36, elevation: 0, width: 10, height: 60, power: -0.62, soft: 6 },
      { azimuth: 120, elevation: 0, width: 26, height: 100, power: -0.62, soft: 8 },
      { azimuth: 0, elevation: 62, width: 360, height: 5, power: -0.55, soft: 5 },
    ],
    (elevation) => MathUtils.mapLinear(elevation, -90, 90, 0.8, 0.42),
  );

/** Many small lights in a dark room: each one becomes a flash as the stone turns. */
export const gemStudio = () =>
  paintStudio(
    [
      { azimuth: -55, elevation: 42, width: 52, height: 40, power: 2.5, soft: 6 },
      { azimuth: 65, elevation: 34, width: 36, height: 50, power: 2.2, soft: 6 },
      { azimuth: 180, elevation: 42, width: 76, height: 44, power: 2.4, soft: 6 },
      ...Array.from({ length: 22 }, (_, index) => ({
        azimuth: index * 137.5,
        elevation: 14 + ((index * 29) % 68),
        width: 4,
        height: 4,
        power: 18,
        soft: 1.5,
      })),
    ],
    (elevation) => (elevation > 0 ? 0.3 : 0.55),
  );
