// Esqueleto del catálogo mientras llegan los productos (también al cambiar de página).
// Vive en el grupo (catalog) para no aplicarse al detalle de producto: si el detalle
// mostrara un esqueleto, la transición compartida de imagen y nombre no se reproduciría.
export default function CatalogLoading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Cargando catálogo">
      {/* Aquí no se sabe si la tienda tiene portada: un bloque neutro vale para los dos encabezados. */}
      <div className="h-56 bg-foreground/10" />
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-12">
        <div className="mb-6 h-10 rounded-md bg-foreground/10" />
        <div className="mb-6 flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-9 w-24 shrink-0 rounded-full bg-foreground/10" />
          ))}
        </div>

        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="overflow-hidden rounded-xl border border-foreground/10">
              <div className="aspect-square w-full bg-foreground/10" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-16 rounded bg-foreground/10" />
                <div className="h-4 w-3/4 rounded bg-foreground/10" />
                <div className="h-4 w-1/3 rounded bg-foreground/10" />
                <div className="h-8 w-full rounded-md bg-foreground/10" />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
