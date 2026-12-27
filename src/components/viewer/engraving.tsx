"use client";

import { useEffect, useMemo, useState } from "react";
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from "three";

const LETTER_HEIGHT = 1.15;
const PIXELS_PER_MM = 96;
/** How far the satin patch reaches around the letters, in pixels. */
const SATIN = 36;

/** Draws dark letters in the page's display font, on a satin patch that keeps them readable. */
async function drawText(text: string, metal: string): Promise<CanvasTexture> {
  const [family] = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-marcellus")
    .split(",");
  const font = `${LETTER_HEIGHT * PIXELS_PER_MM}px ${family}, serif`;
  // If the font cannot load, the text is still drawn in the system serif.
  await document.fonts.load(font, text).catch(() => undefined);

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the engraving.");
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 2 * SATIN;
  canvas.height = LETTER_HEIGHT * PIXELS_PER_MM * 1.45;
  context.font = font;
  context.textAlign = "center";
  const baseline = (canvas.height + context.measureText("H").actualBoundingBoxAscent) / 2;
  const write = () => context.fillText(text, canvas.width / 2, baseline);
  context.fillStyle = metal;
  context.shadowColor = metal;
  context.shadowBlur = SATIN;
  for (let layer = 0; layer < 8; layer++) write();
  context.shadowColor = "transparent";
  context.fillStyle = "#2b2019";
  write();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

type EngravingProps = { text: string; metal: string; radius: number };

/** Text cut into the inside of the band, opposite the stone. */
export function Engraving({ text, metal, radius }: EngravingProps) {
  const [texture, setTexture] = useState<CanvasTexture>();

  useEffect(() => {
    let current = true;
    let drawn: CanvasTexture | undefined;
    void drawText(text, metal).then((result) => {
      if (!current) return result.dispose();
      drawn = result;
      setTexture(result);
    });
    return () => {
      current = false;
      drawn?.dispose();
    };
  }, [text, metal]);

  const geometry = useMemo(() => {
    if (!texture) return undefined;
    const { width, height } = texture.image as HTMLCanvasElement;
    const strip = new PlaneGeometry(width / PIXELS_PER_MM, height / PIXELS_PER_MM, 64, 1);
    const position = strip.getAttribute("position");
    const surface = radius - 0.015;
    for (let i = 0; i < position.count; i++) {
      const angle = position.getX(i) / surface;
      position.setXYZ(i, Math.sin(angle) * surface, -Math.cos(angle) * surface, -position.getY(i));
    }
    strip.computeVertexNormals();
    return strip;
  }, [texture, radius]);

  if (!texture || !geometry) return null;
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={texture} transparent opacity={0.9} toneMapped={false} />
    </mesh>
  );
}
