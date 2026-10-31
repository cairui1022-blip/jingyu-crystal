import manifest from "./asset-manifest.json";

type OptimizedAsset = { src:string; width:number; height:number };
const assets:Record<string,OptimizedAsset> = manifest;

// Resolve at display time so stored custom images and catalog snapshots keep their URLs.
// Strip any cache-buster query (?v=N) so manifest lookups still hit the optimized asset.
export function browserAsset(source:string):OptimizedAsset {
  const key=source.split("?")[0];
  return assets[key] || { src:source, width:0, height:0 };
}
