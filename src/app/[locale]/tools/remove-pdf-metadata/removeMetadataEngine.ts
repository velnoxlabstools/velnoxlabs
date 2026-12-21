export interface CleanedPdfReport {
  fileName: string;
  originalSize: number;
  cleanedSize: number;
  pageCount: number;
  removedFields: { label: string; oldValue: string }[];
  cleanedBlob: Blob;
}

export async function stripPdfMetadataFile(file: File): Promise<CleanedPdfReport> {
  const { PDFDocument } = await import('pdf-lib');
  const rawBytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(rawBytes, { ignoreEncryption: false });

  const removedFields: { label: string; oldValue: string }[] = [];
  const pushIfPresent = (label: string, val?: string) => {
    if (val && val.trim()) removedFields.push({ label, oldValue: val.trim() });
  };

  pushIfPresent('Title', doc.getTitle());
  pushIfPresent('Author', doc.getAuthor());
  pushIfPresent('Subject', doc.getSubject());
  pushIfPresent('Keywords', doc.getKeywords());
  pushIfPresent('Creator', doc.getCreator());
  pushIfPresent('Producer', doc.getProducer());

  const cDate = doc.getCreationDate();
  if (cDate) removedFields.push({ label: 'Creation Date', oldValue: cDate.toISOString() });
  const mDate = doc.getModificationDate();
  if (mDate) removedFields.push({ label: 'Modification Date', oldValue: mDate.toISOString() });

  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');

  const saved = await doc.save();
  const copy = new Uint8Array(saved.byteLength);
  copy.set(saved);
  const cleanedBlob = new Blob([copy], { type: 'application/pdf' });

  return {
    fileName: file.name,
    originalSize: file.size,
    cleanedSize: cleanedBlob.size,
    pageCount: doc.getPageCount(),
    removedFields,
    cleanedBlob,
  };
}
