import type { Material } from '@/hooks/useMaterials';
import { api } from '@/lib/api';
import { openExternalUrl } from '@/lib/utils';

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
