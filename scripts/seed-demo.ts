/*
 * Carga (o reinicia) los tres negocios de la demo pública con datos ficticios.
 * Uso: npm run seed:demo  (también desde el dashboard: Nuevo negocio → Datos iniciales)
 * Borra y vuelve a crear SOLO los datos de negocios marcados como demo. Nunca toca negocios reales.
 */
import mongoose from "mongoose";
import { seedDemoBusinesses } from "../src/lib/seed";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta MONGODB_URI");
  await mongoose.connect(uri);
  for (const line of await seedDemoBusinesses()) console.log(line);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
