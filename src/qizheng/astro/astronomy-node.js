import { createRequire } from "node:module";

// Astronomy Engine 2.1.x publishes its ESM file with a .js extension in a
// CommonJS package. The require entry works on Node 18 as well as newer Node.
const astronomy = createRequire(import.meta.url)("astronomy-engine");

export const {
  AstroTime, Body, Ecliptic, EclipticGeoMoon, GeoVector, KM_PER_AU,
  Spherical, VectorFromSphere, e_tilt,
} = astronomy;
