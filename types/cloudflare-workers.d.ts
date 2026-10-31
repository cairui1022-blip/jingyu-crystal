// Runtime bindings provided by the Cloudflare Vite plugin / hosted Worker.
declare module "cloudflare:workers" {
  export const env: {
    DB?: import("drizzle-orm/d1").AnyD1Database;
    [binding: string]: unknown;
  };
}
