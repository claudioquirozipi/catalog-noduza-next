import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/path-header";

// Pasa la ruta pedida (con la búsqueda) en una cabecera, porque los layouts no la reciben.
// La usa el layout de la tienda ([businessId]/layout.tsx) para redirigir los enlaces viejos
// (id largo o slug anterior) al slug actual sin perder la página ni los parámetros (por ejemplo, los utm_*).
// No pide nada a la API: solo copia la URL, así que no hace más lenta ninguna visita.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Todas las páginas, menos los archivos de Next y los estáticos (los que tienen un punto, como robots.txt).
  matcher: ["/((?!_next/|.*\\.).*)"],
};
