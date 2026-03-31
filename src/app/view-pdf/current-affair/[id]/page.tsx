import { prisma } from '@/lib/prisma';
import { Metadata } from 'next';
import SetTitle from './SetTitle';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const itemId = parseInt(id);

  if (isNaN(itemId)) {
    return {
      title: 'View PDF',
    };
  }

  const item = await prisma.currentAffairItem.findUnique({
    where: { id: itemId },
    select: {
      title: true,
      originalName: true,
    },
  });

  // Always use the database title if it exists, otherwise fall back to filename
  let finalTitle = 'View PDF';
  if (item?.title) {
    finalTitle = item.title;
  } else if (item?.originalName) {
    finalTitle = item.originalName.replace(/\.[^/.]+$/, '');
  }

  return {
    title: finalTitle,
  };
}

export default async function ViewCurrentAffairPDF({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const itemId = parseInt(id);

  let title = 'View PDF';
  if (!isNaN(itemId)) {
    const item = await prisma.currentAffairItem.findUnique({
      where: { id: itemId },
      select: {
        title: true,
        originalName: true,
      },
    });

    // Always use the database title if it exists, otherwise fall back to filename
    if (item?.title) {
      title = item.title;
    } else if (item?.originalName) {
      // Remove file extension for cleaner title
      title = item.originalName.replace(/\.[^/.]+$/, '');
    } else {
      title = 'View PDF';
    }
  }

  return (
    <>
      <SetTitle title={title} />
      <div className="w-screen h-screen">
        <iframe
          src={`/api/current-affairs/${id}/view`}
          width="100%"
          height="100%"
          style={{ border: 'none' }}
          title="PDF Viewer"
        />
      </div>
    </>
  );
}


