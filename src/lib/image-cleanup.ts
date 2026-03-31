import { prisma } from './prisma';

/**
 * Extracts image ID from image URL
 * Handles both database URLs (/api/images/{id}) and file URLs (/uploads/images/{filename})
 */
function extractImageId(url: string | null | undefined): string | null {
  if (!url) return null;
  
  // Database image URL format: /api/images/{imageId}
  const dbImageMatch = url.match(/\/api\/images\/([a-f0-9-]+)/i);
  if (dbImageMatch) {
    return dbImageMatch[1];
  }
  
  // File-based image URL format: /uploads/images/{filename}
  // For file-based images, we don't delete them (they're in public folder)
  // Only delete database-stored images
  return null;
}

/**
 * Deletes images from database based on image URLs
 * @param imageUrls Array of image URLs (can be null/undefined)
 */
export async function deleteImagesFromUrls(imageUrls: (string | null | undefined)[]): Promise<void> {
  const imageIds: string[] = [];
  
  for (const url of imageUrls) {
    const imageId = extractImageId(url);
    if (imageId) {
      imageIds.push(imageId);
    }
  }
  
  if (imageIds.length === 0) {
    return;
  }
  
  try {
    // Delete images from database
    await prisma.image.deleteMany({
      where: {
        id: { in: imageIds }
      }
    });
    console.log(`[IMAGE_CLEANUP] Deleted ${imageIds.length} images from database`);
  } catch (error) {
    console.error('[IMAGE_CLEANUP] Error deleting images:', error);
    // Don't throw - image cleanup failure shouldn't prevent deletion
  }
}

/**
 * Deletes all images associated with a question
 */
export async function deleteQuestionImages(question: {
  questionImage?: string | null;
  optionAImage?: string | null;
  optionBImage?: string | null;
  optionCImage?: string | null;
  optionDImage?: string | null;
  solutionImage?: string | null;
}): Promise<void> {
  await deleteImagesFromUrls([
    question.questionImage,
    question.optionAImage,
    question.optionBImage,
    question.optionCImage,
    question.optionDImage,
    question.solutionImage,
  ]);
}

