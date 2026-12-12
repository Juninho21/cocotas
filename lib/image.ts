/**
 * Fotos de perfil ficam dentro do documento do perfil no Firestore
 * (data URL em base64), porque o Storage do Firebase exige plano Blaze.
 * Um documento do Firestore tem limite de 1 MiB, então as imagens são
 * redimensionadas/comprimidas antes de salvar.
 */

const MAX_DATA_URL_SIZE = 90_000; // ~90 KB de base64 por foto
const MAX_PHOTOS = 6;
const TOTAL_BUDGET = 700_000; // soma máxima das fotos (base64)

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

/**
 * Converte o arquivo escolhido em um data URL pequeno o suficiente para
 * caber no documento do Firestore.
 */
export async function compressImage(file: File): Promise<string> {
    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await loadImage(objectUrl);

        let maxSide = 640;
        let quality = 0.62;
        let dataUrl = drawToDataUrl(img, maxSide, quality);

        for (let attempt = 0; attempt < 5 && dataUrl.length > MAX_DATA_URL_SIZE; attempt++) {
            maxSide = Math.round(maxSide * 0.85);
            quality = Math.max(0.35, quality * 0.8);
            dataUrl = drawToDataUrl(img, maxSide, quality);
        }

        if (dataUrl.length > MAX_DATA_URL_SIZE) {
            throw new Error('A imagem é grande demais. Escolha uma foto menor.');
        }

        return dataUrl;
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

/** Verifica se as fotos cabem no orçamento do documento (1 MiB do Firestore). */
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
