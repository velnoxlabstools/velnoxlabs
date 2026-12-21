export interface ProtectPdfOptions {
  userPassword: string;
  ownerPassword?: string;
  allowPrint: boolean;
  allowCopy: boolean;
  allowModify: boolean;
  onProgress?: (curPage: number, totalPages: number) => void;
}

export interface ProtectedPdfResult {
  fileName: string;
  pageCount: number;
  pdfBlob: Blob;
}

export async function protectPdfWithPassword(
  file: File,
  options: ProtectPdfOptions
): Promise<ProtectedPdfResult> {
  const [pdfjs, jspdfModule] = await Promise.all([import('pdfjs-dist'), import('jspdf')]);

  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const srcDoc = await pdfjs.getDocument({ data: buffer }).promise;
  const totalPages = srcDoc.numPages;

  const userPermissions: ('print' | 'modify' | 'copy' | 'annot-forms')[] = [];
  if (options.allowPrint) userPermissions.push('print');
  if (options.allowCopy) userPermissions.push('copy');
  if (options.allowModify) {
    userPermissions.push('modify');
    userPermissions.push('annot-forms');
  }

  const { jsPDF } = jspdfModule;
  let outDoc: InstanceType<typeof jsPDF> | null = null;

  for (let p = 1; p <= totalPages; p++) {
    options.onProgress?.(p, totalPages);
    const page = await srcDoc.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = 1.8;
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    const imgData = canvas.toDataURL('image/jpeg', 0.9);

    const pageW = baseViewport.width;
    const pageH = baseViewport.height;
    const orientation = pageW > pageH ? 'landscape' : 'portrait';

    if (!outDoc) {
      outDoc = new jsPDF({
        orientation,
        unit: 'pt',
        format: [pageW, pageH],
        encryption: {
          userPassword: options.userPassword,
          ownerPassword: options.ownerPassword || options.userPassword,
          userPermissions,
        },
      });
    } else {
      outDoc.addPage([pageW, pageH], orientation);
    }

    outDoc.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);
  }

  if (!outDoc) {
    throw new Error('No pages found in PDF.');
  }

  return {
    fileName: file.name,
    pageCount: totalPages,
    pdfBlob: outDoc.output('blob'),
  };
}
