/**
 * Fotos de perfil no Firestore (o Storage do Firebase exige plano Blaze).
 *
 * Para não pagar a saída de dados seis vezes por card, as fotos ficam em
 * `profiles/{uid}/photos/{0..5}` e o documento do perfil guarda só uma
 * miniatura (~40 KB) usada no deck, nas curtidas e no match. O deck lê a
 * miniatura; as fotos grandes só são baixadas na edição do próprio perfil.
 */

/** Foto grande (galeria do perfil): até ~88 KB de base64. */
export const FULL_PHOTO = { maxSide: 640, quality: 0.62, maxSize: 90_000 };
/** Miniatura que vive no documento do perfil: até ~45 KB de base64. */
export const THUMB_PHOTO = { maxSide: 480, quality: 0.6, maxSize: 45_000 };

const MAX_PHOTOS = 6;
const TOTAL_BUDGET = 700_000; // soma máxima das fotos grandes (base64)

export interface CompressOptions {
    maxSide: number;
    quality: number;
    maxSize: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        img.src = src;
    });
}

function drawToDataUrl(img: HTMLImageElement, maxSide: number, quality: number): string {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas não suportado neste navegador.');
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', quality);
}

/** Redimensiona e baixa a qualidade até caber no limite pedido. */
function compressToDataUrl(img: HTMLImageElement, options: CompressOptions): string {
    let { maxSide, quality } = options;
    let dataUrl = drawToDataUrl(img, maxSide, quality);

    for (let attempt = 0; attempt < 5 && dataUrl.length > options.maxSize; attempt++) {
        maxSide = Math.round(maxSide * 0.85);
        quality = Math.max(0.35, quality * 0.8);
        dataUrl = drawToDataUrl(img, maxSide, quality);
    }

    if (dataUrl.length > options.maxSize) {
        throw new Error('A imagem é grande demais. Escolha uma foto menor.');
    }

    return dataUrl;
}

/** Converte o arquivo escolhido na foto grande do perfil. */
export async function compressImage(file: File): Promise<string> {
    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await loadImage(objectUrl);
        return compressToDataUrl(img, FULL_PHOTO);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

/** Gera a miniatura a partir de uma foto já comprimida (data URL). */
export async function makeThumb(dataUrl: string): Promise<string> {
    const img = await loadImage(dataUrl);
    return compressToDataUrl(img, THUMB_PHOTO);
}

/** Verifica o limite de fotos e o tamanho total da galeria. */
export function assertPhotosFit(photos: string[]): void {
    if (photos.length > MAX_PHOTOS) {
        throw new Error(`Escolha no máximo ${MAX_PHOTOS} fotos.`);
    }

    const total = photos.reduce((sum, photo) => sum + photo.length, 0);
    if (total > TOTAL_BUDGET) {
        throw new Error(
            'As fotos ficaram grandes demais juntas. Remova uma foto ou escolha imagens menores.'
        );
    }
}
