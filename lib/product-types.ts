export type AccessoryKind = "clasp" | "spacer" | "pendant" | "metal" | "extension" | "package";

export type RenderSpec = {
  widthMm: number;
  heightMm: number;
  spanMm: number;
  bounds: { x: number; y: number; width: number; height: number };
  anchorX: number;
  anchorY: number;
  rotation: number;
};

export type CrystalProfile = {
  id: string;
  name: string;
  appearance: string;
  transparency: string;
  texture: string;
  origin?: string;
  styles: string[];
  symbolism: string;
  preferences: string[];
};
