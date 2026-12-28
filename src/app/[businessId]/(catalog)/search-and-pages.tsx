import Form from "next/form";
import Link from "next/link";
import type { Category } from "@/lib/api";
import { SearchIcon } from "../icons";

// URL del catálogo conservando la búsqueda, la categoría y la oferta; la página 1 no se escribe en la URL.
export function catalogHref(
  slug: string,
  { q, page, categoria, oferta }: { q?: string; page?: number; categoria?: number; oferta?: number },
) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (categoria) params.set("categoria", String(categoria));
  if (oferta) params.set("oferta", String(oferta));
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/${slug}${query ? `?${query}` : ""}`;
}

// Botones para filtrar por categoría. En el celular se deslizan de lado.
// Cada botón conserva la búsqueda y vuelve a la página 1; no sube al inicio para no perder de vista los filtros.
export function CategoryFilter({
  slug,
  q,
  categories,
  active,
}: {
  slug: string;
  q: string;
  categories: Category[];
  // undefined = "Todos"; null = ninguno marcado (se está viendo una oferta).
  active: number | null | undefined;
}) {
  const chip = "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors";
  const on = `${chip} border-primary bg-primary text-primary-foreground`;
  const off = `${chip} border-foreground/20 text-foreground/80 hover:bg-foreground/5`;

  return (
    <nav aria-label="Categorías" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1">
      <Link
        href={catalogHref(slug, { q })}
        scroll={false}
        aria-current={active === undefined ? "page" : undefined}
        className={active === undefined ? on : off}
      >
        Todos
      </Link>
      {categories.map((category) => (
        <Link
          key={category.id}
          href={catalogHref(slug, { q, categoria: category.id })}
          scroll={false}
          aria-current={active === category.id ? "page" : undefined}
          className={active === category.id ? on : off}
        >
          {category.name}
          <span className="ml-1.5 opacity-60">{category.productCount}</span>
        </Link>
      ))}
    </nav>
  );
}

export function ProductSearch({ slug, q }: { slug: string; q: string }) {
  return (
    // Al enviar navega a /<slug>?q=..., sin `page`, así cada búsqueda empieza en la página 1.
    <Form action={`/${slug}`} role="search" className="mb-6 flex gap-2">
      <label className="relative flex-1">
        <span className="sr-only">Buscar productos</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground/50" />
        <input
          // `key` reinicia el valor al navegar (por ejemplo al pulsar "Ver todos").
          key={q}
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Buscar productos…"
          className="w-full rounded-md border border-foreground/25 bg-background py-2 pr-3 pl-9"
        />
      </label>
      <button
        type="submit"
        className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        Buscar
      </button>
    </Form>
  );
}

// Páginas a mostrar: la primera, la última y las vecinas de la actual; null marca un salto (…).
function pageItems(page: number, totalPages: number): (number | null)[] {
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const items: (number | null)[] = [];
  pages.forEach((p, i) => {
    const prev = pages[i - 1];
    // Si solo falta una página entre dos números se muestra en vez de "…".
    if (prev !== undefined && p - prev === 2) items.push(prev + 1);
    else if (prev !== undefined && p - prev > 2) items.push(null);
    items.push(p);
  });
  return items;
}

export function Pagination({
  slug,
  q,
  categoria,
  oferta,
  page,
  totalPages,
}: {
  slug: string;
  q: string;
  categoria?: number;
  oferta?: number;
  page: number;
  totalPages: number;
}) {
  const href = (p: number) => catalogHref(slug, { q, categoria, oferta, page: p });
  const itemClass = "flex h-9 min-w-9 items-center justify-center rounded-md px-2";

  return (
    <nav aria-label="Páginas del catálogo" className="mt-8 flex flex-wrap items-center justify-center gap-1">
      {page > 1 && (
        <Link href={href(page - 1)} className={`${itemClass} hover:bg-foreground/5`}>
          ← <span className="ml-1 hidden sm:inline">Anterior</span>
        </Link>
      )}

      {pageItems(page, totalPages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className={`${itemClass} text-foreground/50`} aria-hidden="true">
            …
          </span>
        ) : p === page ? (
          <span key={p} aria-current="page" className={`${itemClass} bg-primary font-medium text-primary-foreground`}>
            {p}
          </span>
        ) : (
          <Link key={p} href={href(p)} aria-label={`Página ${p}`} className={`${itemClass} hover:bg-foreground/5`}>
            {p}
          </Link>
        ),
      )}

      {page < totalPages && (
        <Link href={href(page + 1)} className={`${itemClass} hover:bg-foreground/5`}>
          <span className="mr-1 hidden sm:inline">Siguiente</span> →
        </Link>
      )}
    </nav>
  );
}
