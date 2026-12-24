/*
 * Carga dos perfiles de partida: Soluciones Digitales a Medida y Thalía.
 * Uso: npm run seed  (también desde el dashboard: Nuevo negocio → Datos iniciales)
 * Es seguro correrlo varias veces: si el negocio ya existe (mismo slug), no lo toca.
 */
import mongoose from "mongoose";
import { seedStarterProfiles } from "../src/lib/seed";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta MONGODB_URI en .env.local");
  await mongoose.connect(uri);
  for (const line of await seedStarterProfiles()) console.log(line);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
