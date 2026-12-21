export interface PdfMetadataFields {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
}

export interface LoadedPdfMetadata {
  fileName: string;
  fileSize: number;
  pageCount: number;
  fields: PdfMetadataFields;
  rawBytes: ArrayBuffer;
}

function toInputDateTime(date?: Date): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export async function readPdfMetadata(file: File): Promise<LoadedPdfMetadata> {
  const { PDFDocument } = await import('pdf-lib');
  const rawBytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(rawBytes, { ignoreEncryption: false });

  const fields: PdfMetadataFields = {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    creationDate: toInputDateTime(doc.getCreationDate()),
    modificationDate: toInputDateTime(doc.getModificationDate()),
  };

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.getPageCount(),
    fields,
    rawBytes,
  };
}

export async function savePdfMetadata(
  rawBytes: ArrayBuffer,
  fields: PdfMetadataFields
): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(rawBytes.slice(0), { ignoreEncryption: false });

  doc.setTitle(fields.title);
  doc.setAuthor(fields.author);
  doc.setSubject(fields.subject);
  doc.setKeywords(
    fields.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
  );
  doc.setCreator(fields.creator);
  doc.setProducer(fields.producer);

  if (fields.creationDate) {
    const d = new Date(fields.creationDate);
    if (!Number.isNaN(d.getTime())) doc.setCreationDate(d);
  }
  if (fields.modificationDate) {
    const d = new Date(fields.modificationDate);
    if (!Number.isNaN(d.getTime())) doc.setModificationDate(d);
  }

  const saved = await doc.save();
  const copy = new Uint8Array(saved.byteLength);
  copy.set(saved);
  return new Blob([copy], { type: 'application/pdf' });
}
