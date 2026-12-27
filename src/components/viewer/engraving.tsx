"use client";

import { useEffect, useMemo, useState } from "react";
import { CanvasTexture, PlaneGeometry } from "three";

const LETTER_HEIGHT = 1.15;
const PIXELS_PER_MM = 96;

/** Draws the text with the page's display font. */
async function drawText(text: string): Promise<CanvasTexture> {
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
  canvas.width = Math.ceil(context.measureText(text).width) + 16;
  canvas.height = LETTER_HEIGHT * PIXELS_PER_MM * 1.4;
  context.font = font;
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Text cut into the inside of the band, opposite the stone. */
export function Engraving({ text, radius }: { text: string; radius: number }) {
  const [texture, setTexture] = useState<CanvasTexture>();

  useEffect(() => {
    let current = true;
    let drawn: CanvasTexture | undefined;
    void drawText(text).then((result) => {
      if (!current) return result.dispose();
      drawn = result;
      setTexture(result);
    });
    return () => {
      current = false;
      drawn?.dispose();
    };
  }, [text]);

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
      <meshStandardMaterial
        alphaMap={texture}
        transparent
        color="#2a1c10"
        metalness={0.4}
        roughness={0.6}
      />
    </mesh>
  );
}
