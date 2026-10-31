export type ImageKind = "bead" | "accessory" | "product" | "banner" | "logo";
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_GUIDELINES: Record<ImageKind, string> = {
  bead: "建议 800–1600px 正方形透明 PNG，珠子居中；单张不超过 8MB。",
  accessory: "建议长边 800–1600px，正方形透明画布，保留配件真实比例；单张不超过 8MB。",
  product: "建议 1000–2000px，正方形或 4:3；单张不超过 8MB。",
  banner: "建议 1600×1200px（4:3），主体置于中心安全区；单张不超过 8MB。",
  logo: "建议 512–1024px 正方形透明 PNG；单张不超过 8MB。",
};

export function imageKindForPath(path: Array<string | number>): ImageKind {
  const text = path.join(".");
  if (/logo/i.test(text)) return "logo";
  if (/heroImage|banner/i.test(text)) return "banner";
  if (text.startsWith("diy.beads")) return "bead";
  if (text.startsWith("accessories")) return "accessory";
  return "product";
}

export function imageDimensionAdvice(kind: ImageKind, width: number, height: number): string {
  const long = Math.max(width, height);
  const ratio = width / height;
  const square = Math.abs(ratio - 1) < 0.03;
  const landscape = Math.abs(ratio - 4 / 3) < 0.05;
  const [min, max] = kind === "logo" ? [512, 1024] : kind === "product" ? [1000, 2000] : [800, 1600];
  const fits = kind === "banner" ? width === 1600 && height === 1200 : long >= min && long <= max && (square || (kind === "product" && landscape));
  return `实际 ${width}×${height}px${fits ? "，符合尺寸建议" : "，可上传，建议按推荐尺寸优化"}`;
}

export async function inspectImageDimensions(blob: Blob, kind: ImageKind): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return imageDimensionAdvice(kind, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
