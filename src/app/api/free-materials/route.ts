import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

// Increase body size limit for file uploads (50MB)
export const maxDuration = 60;
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const section = searchParams.get('section'); // DOCUMENT, VIDEO, or TEST
    const parentId = searchParams.get('parentId'); // Optional: filter by parent
    const mode = searchParams.get('mode'); // Optional: special modes (e.g. all-files)

    // Special mode: fetch all file/link materials for a section (used for "Add from other folder")
    if ((section === 'DOCUMENT' || section === 'VIDEO') && mode === 'all-files') {
      const materials = await prisma.freeMaterialItem.findMany({
        where: {
          section,
          type: {
            in: ['FILE', 'LINK']
          }
        },
        select: {
          id: true,
          title: true,
          description: true,
          section: true,
          type: true,
          parentId: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: {
          title: 'asc'
        }
      });

      return NextResponse.json({ materials });
    }

    // Special handling for TEST section - return categories as folders
    if (section === 'TEST' && !parentId) {
      // Return all categories as folders with test counts
      const categories = await prisma.examCategory.findMany({
        where: {
          isActive: true
        },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true
        },
        orderBy: {
          name: 'asc'
        }
      });

      // Get test counts for each category
      const categoriesWithCounts = await Promise.all(
        categories.map(async (category) => {
          const [mockCount, pyqExamCount, pyqMockCount, liveCount] = await Promise.all([
            prisma.mockTest.count({
              where: {
                categoryId: category.id,
                isActive: true,
                isFree: true,
                testType: 'mock'
              }
            }),
            prisma.exam.count({
              where: {
                examType: 'pyq',
                isActive: true,
                isFree: true,
                examYear: {
                  categoryId: category.id
                }
              }
            }),
            // Also count MockTests with testType='pyq' (bulk uploaded PYQs are always free)
            prisma.mockTest.count({
              where: {
                categoryId: category.id,
                isActive: true,
                testType: 'pyq'
              }
            }),
            prisma.exam.count({
              where: {
                examType: 'live',
                isActive: true,
                isFree: true,
                examYear: {
                  categoryId: category.id
                }
              }
            })
          ]);

          const pyqCount = pyqExamCount + pyqMockCount;
          const totalTests = mockCount + pyqCount + liveCount;

          return {
            ...category,
            testCount: totalTests,
            mockCount,
            pyqCount,
            liveCount
          };
        })
      );

      // Popularity order for sorting - SSC, Railways, Banking first
      const popularityOrder = [
        'ssc', 'railways', 'banking', 'defence', 'teaching',
        'upsc', 'state-psc', 'police', 'insurance', 'judiciary', 'entrance'
      ];

      // Filter and sort categories
      const filteredCategories = categoriesWithCounts.filter(cat => cat.testCount > 0);

      const sortedCategories = filteredCategories.sort((a, b) => {
        const aIndex = popularityOrder.indexOf(a.slug);
        const bIndex = popularityOrder.indexOf(b.slug);

        // If both are in popularity order, sort by index
        if (aIndex !== -1 && bIndex !== -1) {
          return aIndex - bIndex;
        }
        // If only one is in popularity order, prioritize it
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        // If neither is in popularity order, sort alphabetically
        return a.name.localeCompare(b.name);
      });

      // Transform categories into folder-like structure
      const categoryMaterials = sortedCategories.map(category => ({
        id: `category-${category.id}`,
        parentId: null,
        section: 'TEST' as const,
        type: 'FOLDER' as const,
        title: category.name,
        description: category.description || `Access free ${category.name} tests including Mock Tests, PYQs, and Live Tests`,
        url: null,
        examId: null,
        fileData: null,
        mimeType: null,
        originalName: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        parent: null,
        children: [],
        exam: null,
        categoryId: category.id,
        categorySlug: category.slug,
        testCount: category.testCount
      }));

      // Check if user is admin/intern/owner (to show inactive items)
      const session = await getServerSession(authOptions);
      let isAdminOrIntern = false;

      if (session?.user?.email) {
        const user = await prisma.user.findUnique({
          where: { email: session.user.email },
          select: { role: true }
        });
        isAdminOrIntern = user?.role === 'admin' || user?.role === 'owner' || user?.role === 'intern';
      }

      // Also fetch actual folders created in the database for TEST section
      const dbFoldersWhere: any = {
        section: 'TEST',
        type: 'FOLDER',
        parentId: null
      };

      // Filter out inactive items for normal users
      if (!isAdminOrIntern) {
        dbFoldersWhere.isActive = true;
      }

      const dbFolders = await prisma.freeMaterialItem.findMany({
        where: dbFoldersWhere,
        include: {
          parent: true,
          children: true,
          exam: true
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      // Combine categories and database folders
      // Put categories first (sorted by popularity), then database folders
      const materials = [...categoryMaterials, ...dbFolders];

      return NextResponse.json({ materials });
    }

    // Special handling for TEST section with parentId (category selected)
    if (section === 'TEST' && parentId) {
      // Check if it's a category folder (starts with "category-")
      if (parentId.startsWith('category-')) {
        const categoryId = parentId.replace('category-', '');

        // Get test counts for each subfolder type
        const [mockCount, pyqExamCount, pyqMockCount, liveCount] = await Promise.all([
          prisma.mockTest.count({
            where: {
              categoryId: categoryId,
              isActive: true,
              isFree: true,
              testType: 'mock'
            }
          }),
          prisma.exam.count({
            where: {
              examType: 'pyq',
              isActive: true,
              isFree: true,
              examYear: {
                categoryId: categoryId
              }
            }
          }),
          // Also count MockTests with testType='pyq' (bulk uploaded PYQs are always free)
          prisma.mockTest.count({
            where: {
              categoryId: categoryId,
              isActive: true,
              testType: 'pyq'
            }
          }),
          prisma.exam.count({
            where: {
              examType: 'live',
              isActive: true,
              isFree: true,
              examYear: {
                categoryId: categoryId
              }
            }
          })
        ]);

        const pyqCount = pyqExamCount + pyqMockCount;

        // Return the 3 subfolders: Mock Tests, PYQs, Live Tests with test counts
        const subfolders = [
          {
            id: `subfolder-${categoryId}-mock`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'FOLDER' as const,
            title: 'Mock Tests',
            description: `${mockCount} free mock tests available`,
            testCount: mockCount,
            url: null,
            examId: null,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            categoryId: categoryId,
            testType: 'mock'
          },
          {
            id: `subfolder-${categoryId}-pyq`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'FOLDER' as const,
            title: 'PYQs',
            description: `${pyqCount} free PYQs available`,
            testCount: pyqCount,
            url: null,
            examId: null,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            categoryId: categoryId,
            testType: 'pyq'
          },
          {
            id: `subfolder-${categoryId}-live`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'FOLDER' as const,
            title: 'Live Tests',
            description: `${liveCount} free live tests available`,
            testCount: liveCount,
            url: null,
            examId: null,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            categoryId: categoryId,
            testType: 'live'
          }
        ];

        // Also fetch database folders that might have been created
        // Note: Since categories are virtual, we can't directly link folders to them
        // For now, we'll only show folders at root level
        // If you need folders inside categories, we'd need to add a categoryId field to free_material_items

        return NextResponse.json({ materials: subfolders });
      }

      // If it's a subfolder (starts with "subfolder-"), fetch actual tests
      if (parentId.startsWith('subfolder-')) {
        const parts = parentId.replace('subfolder-', '').split('-');
        const categoryId = parts[0];
        const testType = parts[1]; // 'mock', 'pyq', or 'live'

        // Fetch tests using the tests endpoint logic
        const category = await prisma.examCategory.findUnique({
          where: { id: categoryId }
        });

        if (!category) {
          return NextResponse.json({ error: 'Category not found' }, { status: 404 });
        }

        let tests: any[] = [];

        if (testType === 'mock') {
          const mockTests = await prisma.mockTest.findMany({
            where: {
              categoryId: category.id,
              isActive: true,
              isFree: true,
              testType: 'mock'
            },
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
              duration: true,
              totalMarks: true,
              publicCode: true,
              testMode: true,
              examName: {
                select: {
                  name: true,
                  slug: true
                }
              },
              _count: {
                select: {
                  questions: true
                }
              }
            },
            orderBy: {
              title: 'asc'
            }
          });

          tests = mockTests.map(test => ({
            id: `test-${test.id}`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'EXAM_LINK' as const,
            title: test.title,
            description: test.description,
            url: `/test/${test.publicCode}`,
            examId: test.id,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            duration: test.duration,
            totalMarks: test.totalMarks,
            testMode: test.testMode,
            examName: test.examName?.name,
            questionsCount: test._count.questions,
            testType: 'mock',
            publicCode: test.publicCode
          }));
        } else if (testType === 'pyq') {
          // Fetch old Exam PYQs
          const pyqExams = await prisma.exam.findMany({
            where: {
              examType: 'pyq',
              isActive: true,
              isFree: true,
              examYear: {
                categoryId: category.id
              }
            },
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
              duration: true,
              totalMarks: true,
              publicCode: true,
              testMode: true,
              examName: {
                select: {
                  name: true,
                  slug: true
                }
              },
              examYear: {
                select: {
                  year: true
                }
              }
            },
            orderBy: [
              { examYear: { year: 'desc' } },
              { title: 'asc' }
            ]
          });

          // Also fetch MockTest PYQs (bulk uploaded - always free)
          const pyqMockTests = await prisma.mockTest.findMany({
            where: {
              categoryId: category.id,
              isActive: true,
              testType: 'pyq'
            },
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
              duration: true,
              totalMarks: true,
              publicCode: true,
              testMode: true,
              examName: {
                select: {
                  name: true,
                  slug: true
                }
              }
            },
            orderBy: {
              title: 'asc'
            }
          });

          const examTests = pyqExams.map(exam => ({
            id: `test-${exam.id}`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'EXAM_LINK' as const,
            title: exam.title,
            description: exam.description,
            url: `/test/${exam.publicCode}`,
            examId: exam.id,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            duration: exam.duration,
            totalMarks: exam.totalMarks,
            testType: 'pyq',
            testMode: exam.testMode || 'full',
            examName: exam.examName?.name,
            year: exam.examYear?.year,
            publicCode: exam.publicCode
          }));

          const mockTests = pyqMockTests.map(mt => ({
            id: `test-${mt.id}`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'EXAM_LINK' as const,
            title: mt.title,
            description: mt.description,
            url: `/test/${mt.publicCode}`,
            examId: mt.id,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            duration: mt.duration,
            totalMarks: mt.totalMarks,
            testType: 'pyq',
            testMode: mt.testMode || 'sectional',
            examName: mt.examName?.name,
            publicCode: mt.publicCode
          }));

          // Combine and sort by title
          tests = [...mockTests, ...examTests].sort((a, b) => a.title.localeCompare(b.title));
        } else if (testType === 'live') {
          const liveExams = await prisma.exam.findMany({
            where: {
              examType: 'live',
              isActive: true,
              isFree: true,
              examYear: {
                categoryId: category.id
              }
            },
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
              duration: true,
              totalMarks: true,
              publicCode: true,
              scheduledAt: true,
              examEndTime: true,
              testMode: true,
              examName: {
                select: {
                  name: true,
                  slug: true
                }
              },
              examYear: {
                select: {
                  year: true
                }
              }
            },
            orderBy: {
              createdAt: 'desc'
            }
          });

          tests = liveExams.map(exam => ({
            id: `test-${exam.id}`,
            parentId: parentId,
            section: 'TEST' as const,
            type: 'EXAM_LINK' as const,
            title: exam.title,
            description: exam.description,
            url: `/test/${exam.publicCode}`,
            examId: exam.id,
            fileData: null,
            mimeType: null,
            originalName: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            parent: null,
            children: [],
            exam: null,
            duration: exam.duration,
            totalMarks: exam.totalMarks,
            scheduledAt: exam.scheduledAt,
            examEndTime: exam.examEndTime,
            testType: 'live',
            testMode: exam.testMode || 'full',
            examName: exam.examName?.name,
            year: exam.examYear?.year,
            publicCode: exam.publicCode
          }));
        }

        return NextResponse.json({ materials: tests });
      }
    }

    // Check if user is admin/intern/owner (to show inactive items)
    const session = await getServerSession(authOptions);
    let isAdminOrIntern = false;

    if (session?.user?.email) {
      const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { role: true }
      });
      isAdminOrIntern = user?.role === 'admin' || user?.role === 'owner' || user?.role === 'intern';
    }

    // Default behavior for DOCUMENT and VIDEO sections
    const where: any = {};

    if (section) {
      where.section = section;
    }

    if (parentId) {
      where.parentId = parseInt(parentId);
    } else {
      // If no parentId specified, get root items (no parent)
      where.parentId = null;
    }

    // Filter out inactive items for normal users
    if (!isAdminOrIntern) {
      where.isActive = true;
    }

    const materials = await prisma.freeMaterialItem.findMany({
      where,
      include: {
        parent: true,
        children: {
          orderBy: {
            title: 'asc'
          }
        },
        exam: {
          include: {
            examName: true,
            examYear: {
              include: {
                category: true
              }
            }
          }
        }
      },
      orderBy: {
        title: 'asc'
      }
    });

    return NextResponse.json({ materials });
  } catch (error) {
    console.error('Error fetching free materials:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Check authentication and admin role
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { role: true }
    });

    // Allow admin, owner, and intern to create/update materials
    if (!user || (user.role !== 'admin' && user.role !== 'owner' && user.role !== 'intern')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Check if request is FormData (file upload) or JSON
    const contentType = request.headers.get('content-type') || '';
    let section: 'DOCUMENT' | 'VIDEO' | 'TEST';
    let type: 'FOLDER' | 'FILE' | 'LINK' | 'EXAM_LINK';
    let title: string;
    let description: string | null = null;
    let url: string | null = null;
    let parentId: number | null = null;
    let examId: string | null = null;
    let sourceId: number | null = null;
    let fileData: Buffer | null = null;
    let mimeType: string | null = null;
    let originalName: string | null = null;
    let currentAffairSourceId: number | null = null;

    if (contentType.includes('multipart/form-data')) {
      // Handle FormData (file upload)
      const formData = await request.formData();

      section = formData.get('section') as 'DOCUMENT' | 'VIDEO' | 'TEST';
      type = formData.get('type') as 'FOLDER' | 'FILE' | 'LINK' | 'EXAM_LINK';
      title = formData.get('title') as string;
      description = (formData.get('description') as string) || null;
      const parentIdStr = formData.get('parentId') as string;
      parentId = parentIdStr ? parseInt(parentIdStr) : null;
      const sourceIdStr = formData.get('sourceId') as string;
      sourceId = sourceIdStr ? parseInt(sourceIdStr) : null;

      const file = formData.get('file') as File | null;
      if (file) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        mimeType = file.type;
        originalName = file.name;
        fileData = buffer;
      }
    } else {
      // Handle JSON (folder, link)
      const body = await request.json();
      section = body.section as 'DOCUMENT' | 'VIDEO' | 'TEST';
      type = body.type as 'FOLDER' | 'FILE' | 'LINK' | 'EXAM_LINK';
      title = body.title;
      description = body.description || null;
      url = body.url || null;
      parentId = body.parentId ? parseInt(body.parentId) : null;
      examId = body.examId || null;
      sourceId = body.sourceId ? parseInt(body.sourceId) : null;
      currentAffairSourceId = body.currentAffairSourceId
        ? parseInt(body.currentAffairSourceId)
        : null;
    }

    // Validate required fields
    if (!section || !type || !title) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // If copying from a CurrentAffairItem and no file/url provided, hydrate from source
    if (currentAffairSourceId && !fileData && !url) {
      try {
        const caSource = await (prisma as any).currentAffairItem.findUnique({
          where: { id: currentAffairSourceId },
          select: {
            fileData: true,
            mimeType: true,
            originalName: true,
            url: true,
            type: true,
          },
        });

        if (!caSource) {
          return NextResponse.json(
            { error: 'Current affair source not found' },
            { status: 400 }
          );
        }

        if (!fileData && caSource.fileData) {
          fileData = Buffer.from(caSource.fileData);
          mimeType = caSource.mimeType;
          originalName = caSource.originalName;
        }

        if (!url && caSource.url) {
          url = caSource.url;
        }

        // if type was not explicitly set, fall back to source type
        if (!type && caSource.type) {
          // eslint-disable-next-line prefer-destructuring
          type = caSource.type;
        }
      } catch (e) {
        console.error('Error loading current affair source for free material:', e);
      }
    }

    // Create the material item
    const material = await prisma.freeMaterialItem.create({
      data: {
        section,
        type,
        title,
        description: description || null,
        url: url || null,
        parentId: parentId || null,
        examId: examId || null,
        sourceId: sourceId || null,
        fileData: fileData ? new Uint8Array(fileData) : null,
        mimeType: mimeType || null,
        originalName: originalName || null
      },
      include: {
        parent: true,
        children: true,
        exam: true
      }
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch (error) {
    console.error('Error creating free material:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
