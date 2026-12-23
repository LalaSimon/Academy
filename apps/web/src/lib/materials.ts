import type { Material, MaterialType } from '@/hooks/useMaterials';
import { api } from '@/lib/api';
import { openExternalUrl } from '@/lib/utils';

export const MATERIAL_TYPE: Record<MaterialType, string> = { PDF: 'PDF', VIDEO: 'Wideo', AUDIO: 'Audio', IMAGE: 'Obraz', LINK: 'Link', OTHER: 'Inny plik' };

/** Link otwiera w nowej karcie, plik pobiera przez API (MinIO nie jest dostępne z przeglądarki). */
export async function openMaterial(m: Material) {
  if (!m.fileKey) {
    openExternalUrl(m.url);
    return;
  }
  const res = await api.get(`/materials/${m.id}/file`, { responseType: 'blob' });
  const disposition = res.headers['content-disposition'] as string | undefined;
  const encoded = disposition?.match(/filename\*=UTF-8''(.+)/)?.[1];
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = encoded ? decodeURIComponent(encoded) : m.title;
  a.click();
  URL.revokeObjectURL(url);
}
