import { prisma } from '@/lib/prisma';
import { Metadata } from 'next';
import PDFViewer from './PDFViewer';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const materialId = parseInt(id);

  const material = await prisma.freeMaterialItem.findUnique({
    where: { id: materialId },
    select: { title: true, originalName: true }
  });

  let finalTitle = material?.title
    || material?.originalName?.replace(/\.[^/.]+$/, '')
    || "View PDF";

  return {
    title: finalTitle
  };
}

export default async function ViewFreeMaterialPDF({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const materialId = parseInt(id);

  // Get the filename for the PDF viewer
  let filename = 'document.pdf';
  if (!isNaN(materialId)) {
    const material = await prisma.freeMaterialItem.findUnique({
      where: { id: materialId },
      select: { title: true, originalName: true }
    });

    if (material?.title) {
      filename = material.title
        .replace(/[<>:"/\\|?*]/g, '_')
        .replace(/\s+/g, '_')
        .substring(0, 200);
      if (!filename.toLowerCase().endsWith('.pdf')) {
        filename += '.pdf';
      }
    } else if (material?.originalName) {
      filename = material.originalName;
    }
  }

  return (
    <div className="w-screen h-screen">
      <PDFViewer id={id} filename={filename} />
    </div>
  );
}
