// Imágenes de Cloudinary a la medida: la tienda sube fotos de varios MB y aquí se piden reducidas al ancho
// que se va a mostrar, en el formato más liviano que entienda el navegador (f_auto) y con compresión automática.
// Usa pocos anchos distintos: Cloudinary genera (y cuenta en el plan) una versión por cada uno.
const CLOUDINARY_ORIGINAL = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

// Una URL que no es de Cloudinary, o que ya trae transformaciones, se devuelve igual.
export function imageAt(url: string, width: number) {
  return url.replace(CLOUDINARY_ORIGINAL, `$1f_auto,q_auto,c_limit,w_${width}/$2`);
}

export function imageSrcSet(url: string, widths: number[]) {
  return CLOUDINARY_ORIGINAL.test(url) ? widths.map((w) => `${imageAt(url, w)} ${w}w`).join(", ") : undefined;
}

// Imagen al compartir el enlace (openGraph). WhatsApp no muestra la vista previa si la imagen pesa mucho (las
// originales pasan de 1 MB): se pide un JPG cuadrado y liviano, con fondo blanco si no es cuadrada o es
// transparente. Sin f_auto: no todas las apps que leen el enlace aceptan WebP o AVIF.
const SHARE_SIZE = 600;

export function shareImage(url: string, alt: string) {
  if (!CLOUDINARY_ORIGINAL.test(url)) return { url, alt };
  const transform = `b_white,c_pad,w_${SHARE_SIZE},h_${SHARE_SIZE},f_jpg,q_auto`;
  return {
    url: url.replace(CLOUDINARY_ORIGINAL, `$1${transform}/$2`),
    width: SHARE_SIZE,
    height: SHARE_SIZE,
    type: "image/jpeg",
    alt,
  };
}
