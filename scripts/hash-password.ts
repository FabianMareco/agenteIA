// Uso: npm run hash-password -- "tu-contraseña"
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password) {
  console.error('Uso: npm run hash-password -- "tu-contraseña"');
  process.exit(1);
}
const hash = bcrypt.hashSync(password, 12);
console.log("Hash generado. Pegalo en .env.local escapando cada $ con \\ :");
console.log(`ADMIN_PASSWORD_HASH=${hash.replace(/\$/g, "\\$")}`);
