import path from "node:path";
import dotenv from "dotenv";

/**
 * Las variables de entorno viven en la raíz del proyecto, fuera de `backend/`
 * y de `frontend/`, para no mezclar configuración con código.
 *
 * `__dirname` apunta a `backend/src` (o `backend/dist` en producción), por lo
 * que `../../.env` resuelve siempre al archivo de la raíz.
 */
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
dotenv.config({ quiet: true });
