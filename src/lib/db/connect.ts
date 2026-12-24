import mongoose from "mongoose";

// En desarrollo Next.js recarga módulos seguido: guardamos la conexión en globalThis
// para no abrir una conexión nueva en cada recarga.
const globalForMongoose = globalThis as unknown as {
  mongooseConn?: Promise<typeof mongoose>;
};

export async function connectDb(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Falta MONGODB_URI en .env.local");
  }
  if (!globalForMongoose.mongooseConn) {
    globalForMongoose.mongooseConn = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10_000 })
      .catch((error: unknown) => {
        globalForMongoose.mongooseConn = undefined;
        throw error;
      });
  }
  return globalForMongoose.mongooseConn;
}
