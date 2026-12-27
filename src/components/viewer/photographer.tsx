"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { PerspectiveCamera } from "three";
import { type TakePhoto, useDesignStore } from "@/store/design-store";

/** Small pictures are drawn at this size first, because fine facets need many pixels. */
const SMALLEST_RENDER = 960;

type Point = [number, number, number];
type PhotographerProps = { fieldOfView: number; wholeRing: { from: Point; at: Point } };

/** Lets the rest of the page take a square picture of the ring, with this angle of view. */
export function Photographer({ fieldOfView, wholeRing }: PhotographerProps) {
  const get = useThree((state) => state.get);

  useEffect(() => {
    const takePhoto: TakePhoto = (size, background) => {
      const { gl, scene, camera, size: stage } = get();
      const photo = document.createElement("canvas");
      photo.width = photo.height = size;
      const context = photo.getContext("2d");
      if (!context || !(camera instanceof PerspectiveCamera)) return photo;
      const backdrop = gl.domElement.closest(".bg-lining");
      if (background === "stage" && backdrop) {
        context.fillStyle = getComputedStyle(backdrop).backgroundColor;
        context.fillRect(0, 0, size, size);
      }

      const lens = camera.clone();
      lens.clearViewOffset();
      lens.fov = fieldOfView;
      lens.aspect = 1;
      // Pictures for lists show the whole ring, even while the camera is close or moving.
      if (background === "none") {
        lens.position.set(...wholeRing.from);
        lens.lookAt(...wholeRing.at);
      }
      lens.updateProjectionMatrix();
      const sharpness = gl.getPixelRatio();
      const render = Math.max(size, SMALLEST_RENDER);
      gl.setPixelRatio(1);
      gl.setSize(render, render, false);
      gl.render(scene, lens);
      // The browser clears the 3D picture after this task, so it is copied right away.
      context.imageSmoothingQuality = "high";
      context.drawImage(gl.domElement, 0, 0, size, size);

      gl.setPixelRatio(sharpness);
      gl.setSize(stage.width, stage.height, false);
      gl.render(scene, camera);
      return photo;
    };
    useDesignStore.setState({ takePhoto });
    return () => useDesignStore.setState({ takePhoto: undefined });
  }, [get, fieldOfView, wholeRing]);

  return null;
}
