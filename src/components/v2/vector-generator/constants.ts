import type { RGB } from "./types";

export const IMAGE_SIZES = [
  { value: "square_hd", label: "Square HD (1:1)" },
  { value: "square", label: "Square" },
  { value: "landscape_16_9", label: "Landscape (16:9)" },
  { value: "landscape_4_3", label: "Landscape (4:3)" },
  { value: "portrait_16_9", label: "Portrait (9:16)" },
  { value: "portrait_4_3", label: "Portrait (3:4)" },
];

export const hexToRgb = (hex: string): RGB | null => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
};

export const rgbToHex = ({ r, g, b }: RGB) =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
