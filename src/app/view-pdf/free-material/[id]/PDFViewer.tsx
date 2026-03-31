'use client';

interface PDFViewerProps {
  id: string;
  filename: string;
}

export default function PDFViewer({ id, filename }: PDFViewerProps) {
  // Use the existing /view route which works reliably
  // The filename is already set in Content-Disposition header by the API
  return (
    <iframe
      src={`/api/free-materials/${id}/view`}
      width="100%"
      height="100%"
      style={{ border: 'none' }}
    />
  );
}

