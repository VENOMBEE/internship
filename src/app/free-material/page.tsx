'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import Image from 'next/image';
import Header from '../components/Header';
import { FileText, Video, BookOpen, Folder, ExternalLink, ChevronRight, ChevronDown, Plus, Image as ImageIcon, Upload, Trash2, File, Image as ImageLucide, Play } from 'lucide-react';
import SelectExamsModal from './components/SelectExamsModal';
import TestInterfaceModal, { TestInterfaceType } from '../components/TestInterfaceModal';

interface FreeMaterialItem {
  id: number | string;
  parentId: number | string | null;
  section: 'DOCUMENT' | 'VIDEO' | 'TEST';
  type: 'FOLDER' | 'FILE' | 'LINK' | 'EXAM_LINK';
  title: string;
  description: string | null;
  url: string | null;
  examId: string | null;
  isActive?: boolean;
  fileData: Buffer | null;
  mimeType: string | null;
  originalName: string | null;
  createdAt: Date;
  updatedAt: Date;
  parent: FreeMaterialItem | null;
  children: FreeMaterialItem[];
  sourceId?: number | null;
  source?: FreeMaterialItem | null;
  exam: {
    id: string;
    title: string;
    slug: string;
    examName: {
      name: string;
    } | null;
    examYear: {
      year: number;
      category: {
        name: string;
      };
    } | null;
  } | null;
  // Additional fields for TEST section
  categoryId?: string;
  categorySlug?: string;
  testType?: 'mock' | 'pyq' | 'live';
  duration?: number;
  totalMarks?: number;
  testMode?: string;
  examName?: string;
  questionsCount?: number;
  year?: number;
  scheduledAt?: Date;
  examEndTime?: Date;
  publicCode?: number;
  testCount?: number;
}

type TabType = 'DOCUMENT' | 'VIDEO' | 'TEST';

function FreeMaterialPageContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('TEST');
  const [materials, setMaterials] = useState<FreeMaterialItem[]>([]);
  const [filteredMaterials, setFilteredMaterials] = useState<FreeMaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedFolders, setExpandedFolders] = useState<Set<number | string>>(new Set());
  const [currentPath, setCurrentPath] = useState<FreeMaterialItem[]>([]);

  // Filter states (only for TEST section when viewing tests)
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'alphabetical' | 'duration-asc' | 'duration-desc' | 'marks-asc' | 'marks-desc'>('alphabetical');
  const [includeFull, setIncludeFull] = useState(true);
  const [includeSectional, setIncludeSectional] = useState(true);

  // Global search within current folder (for all sections)
  const [folderSearch, setFolderSearch] = useState('');
  const [folderSortBy, setFolderSortBy] = useState<'title-asc' | 'title-desc' | 'date-new' | 'date-old'>('title-asc');

  // Admin states
  const [isAdmin, setIsAdmin] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalType, setAddModalType] = useState<'folder' | 'file' | 'image' | 'link' | 'test' | 'fromFolder' | null>(null);
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const [showSelectExamsModal, setShowSelectExamsModal] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<number | string>>(new Set());
  const [showInterfaceModal, setShowInterfaceModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<FreeMaterialItem | null>(null);

  // Sync tab with ?tab= query (used by Quick Actions links)
  useEffect(() => {
    const tabParam = searchParams.get('tab') as TabType | null;
    if (!tabParam || tabParam === activeTab) return;

    if (tabParam === 'DOCUMENT' || tabParam === 'VIDEO' || tabParam === 'TEST') {
      setActiveTab(tabParam);
      setCurrentPath([]);
      setSearchTerm('');
      setSortBy('alphabetical');
      setIncludeFull(true);
      setIncludeSectional(true);
      setFolderSearch('');
      setFolderSortBy('title-asc');
    }
  }, [searchParams, activeTab]);

  useEffect(() => {
    if (status === 'loading') return;
    // Allow guest browsing - no redirect
    if (session) {
      // Check if user is admin (admin, owner, or intern)
      // @ts-expect-error - NextAuth session type
      const userRole = session.user?.role;
      setIsAdmin(userRole === 'admin' || userRole === 'owner' || userRole === 'intern');
      // Only admin and owner can delete (interns cannot delete)
      setCanDelete(userRole === 'admin' || userRole === 'owner');
    }
  }, [session, status, router]);

  useEffect(() => {
    // Fetch materials for both logged-in users and guests
    if (status !== 'loading') {
      fetchMaterials();
    }
  }, [status, activeTab, currentPath]);

  useEffect(() => {
    applyFiltersAndSort();
  }, [materials, searchTerm, sortBy, includeFull, includeSectional]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      const parentId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;
      const url = `/api/free-materials?section=${activeTab}${parentId ? `&parentId=${parentId}` : ''}`;

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setMaterials(data.materials || []);
      } else {
        console.error('Failed to fetch materials');
      }
    } catch (error) {
      console.error('Error fetching materials:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folder: FreeMaterialItem) => {
    if (folder.type === 'FOLDER') {
      setCurrentPath([...currentPath, folder]);
      setExpandedFolders(new Set([...expandedFolders, folder.id]));
      // Reset filters when navigating
      setSearchTerm('');
      setSortBy('alphabetical');
      setIncludeFull(true);
      setIncludeSectional(true);
      setFolderSearch('');
      setFolderSortBy('title-asc');
    }
  };

  const handleTestClick = async (test: FreeMaterialItem) => {
    if (test.url) {
      setSelectedTest(test);

      // Check if we need to show the dialog based on category's showDialog setting
      let shouldShowDialog = true; // Default to showing dialog

      // Try to get category info from the test
      if (test.categoryId) {
        try {
          const categoryResponse = await fetch(`/api/admin/categories/${test.categoryId}/dialog-control`);
          if (categoryResponse.ok) {
            const categoryData = await categoryResponse.json();
            shouldShowDialog = categoryData.category?.showDialog ?? true;
          }
        } catch (error) {
          console.error('Error fetching category dialog setting:', error);
          // Default to showing dialog if fetch fails
        }
      } else if (test.exam?.examYear?.category) {
        // Try to get category from exam data
        try {
          // We need the category ID, but we only have the name/slug
          // For now, default to showing dialog if we can't determine
          shouldShowDialog = true;
        } catch (error) {
          console.error('Error checking category dialog setting:', error);
        }
      }

      if (shouldShowDialog) {
        setShowInterfaceModal(true);
      } else {
        // Skip dialog and go directly to TCS interface
        handleInterfaceSelection('tcs');
      }
    }
  };

  const handleInterfaceSelection = (interfaceType: TestInterfaceType) => {
    const test = selectedTest;
    if (!test?.url) return;

    setShowInterfaceModal(false);

    // Extract testId from URL (format: /test/[testId] or full URL)
    let testId: string | null = null;
    try {
      const url = test.url;
      if (url.startsWith('/test/')) {
        testId = url.replace('/test/', '').split('?')[0].split('#')[0];
      } else if (url.includes('/test/')) {
        const match = url.match(/\/test\/([^/?#]+)/);
        testId = match ? match[1] : null;
      }
    } catch (error) {
      console.error('Error parsing test URL:', error);
    }

    if (!testId) {
      // Fallback: open URL as-is in new tab if we can't extract testId
      window.open(test.url, '_blank', 'noopener,noreferrer');
      setSelectedTest(null);
      return;
    }

    // Open instructions page in a new tab (which will then navigate to test page)
    // Only pass interface parameter if Eduquity is explicitly selected
    // Default to TCS by not passing the parameter
    const instructionsUrl = interfaceType === 'eduquity'
      ? `/instructions/${testId}?interface=${interfaceType}`
      : `/instructions/${testId}`;

    window.open(instructionsUrl, '_blank');
    setSelectedTest(null);
  };

  const handleBreadcrumbClick = (index: number) => {
    setCurrentPath(currentPath.slice(0, index + 1));
    // Reset filters when navigating
    setSearchTerm('');
    setSortBy('alphabetical');
    setIncludeFull(true);
    setIncludeSectional(true);
    setFolderSearch('');
    setFolderSortBy('title-asc');
  };

  const handleToggleSelect = (itemId: number | string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    const selectableItems = materials
      .filter(item => typeof item.id === 'number')
      .map(item => item.id);

    if (selectableItems.length === selectedItems.size && selectableItems.every(id => selectedItems.has(id))) {
      // Deselect all
      setSelectedItems(new Set());
    } else {
      // Select all
      setSelectedItems(new Set(selectableItems));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedItems.size === 0) return;

    // Filter out virtual categories/subfolders that can't be deleted
    const deletableItems = Array.from(selectedItems).filter(itemId => {
      if (typeof itemId === 'string' && (itemId.startsWith('category-') || itemId.startsWith('subfolder-'))) {
        return false;
      }
      return true;
    });

    if (deletableItems.length === 0) {
      alert('Selected items cannot be deleted (system folders)');
      setSelectedItems(new Set());
      return;
    }

    const itemsToDelete = materials.filter(item => deletableItems.includes(item.id));
    const testCount = itemsToDelete.filter(item => item.type === 'EXAM_LINK').length;
    const otherCount = itemsToDelete.length - testCount;

    let confirmMessage = `Are you sure you want to delete ${deletableItems.length} item(s)?\n\n`;
    if (testCount > 0) {
      confirmMessage += `- ${testCount} test(s) will be removed from free materials (tests remain in database)\n`;
    }
    if (otherCount > 0) {
      confirmMessage += `- ${otherCount} item(s) will be permanently deleted from the database`;
    }
    if (selectedItems.size > deletableItems.length) {
      confirmMessage += `\n\nNote: ${selectedItems.size - deletableItems.length} system folder(s) were skipped (cannot be deleted)`;
    }
    confirmMessage += '\nThis action cannot be undone.';

    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      const deletePromises = deletableItems.map(async (itemId) => {
        const response = await fetch(`/api/free-materials/${itemId}`, {
          method: 'DELETE'
        });
        return response.ok;
      });

      const results = await Promise.all(deletePromises);
      const successCount = results.filter(r => r).length;

      if (successCount === deletableItems.length) {
        setSelectedItems(new Set());
        fetchMaterials();
      } else {
        alert(`Deleted ${successCount} out of ${deletableItems.length} items. Some may have failed.`);
        setSelectedItems(new Set());
        fetchMaterials();
      }
    } catch (error) {
      console.error('Error deleting materials:', error);
      alert('An error occurred while deleting materials');
    }
  };

  const handleExamsSelected = async (examIds: string[]) => {
    try {
      const parentId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;

      // Fetch all exams once
      const response = await fetch(`/api/admin/exams`);
      if (!response.ok) {
        throw new Error('Failed to fetch exam details');
      }

      const data = await response.json();
      const allExams: any[] = data.exams || [];

      // Filter to only selected exams
      const selectedExams = allExams.filter((exam: any) => examIds.includes(exam.id));

      // Create free material items for each exam
      const createPromises = selectedExams.map(async (exam: any) => {
        // Only set examId if the exam exists in the Exam table
        // MockTests have examType: 'mock' but their IDs don't exist in Exam table
        // For MockTests, we'll set examId to null and just use the URL
        const shouldSetExamId = exam.examType !== 'mock';

        const response = await fetch('/api/free-materials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            section: 'TEST',
            type: 'EXAM_LINK',
            title: exam.title,
            description: exam.description || null,
            url: exam.examUrl || `/test/${exam.publicCode || exam.id}`,
            examId: shouldSetExamId ? exam.id : null,
            parentId: parentId && typeof parentId === 'number' ? parentId : null
          })
        });

        if (!response.ok) {
          const error = await response.json();
          console.error(`Failed to add exam ${exam.id}:`, error);
          return false;
        }
        return true;
      });

      const results = await Promise.all(createPromises);
      const successCount = results.filter(r => r).length;

      if (successCount === examIds.length) {
        fetchMaterials();
      } else {
        alert(`Added ${successCount} out of ${examIds.length} exams. Some may have failed.`);
        fetchMaterials();
      }
    } catch (error) {
      console.error('Error adding exams:', error);
      alert('Failed to add exams. Please try again.');
    }
  };

  const applyFiltersAndSort = () => {
    // Only apply filters for TEST section when viewing actual tests (not categories/subfolders)
    const lastPathItem = currentPath.length > 0 ? currentPath[currentPath.length - 1] : null;
    const isViewingTests = activeTab === 'TEST' &&
      lastPathItem &&
      typeof lastPathItem.id === 'string' &&
      lastPathItem.id.startsWith('subfolder-');

    if (!isViewingTests) {
      setFilteredMaterials(materials);
      return;
    }

    let filtered = [...materials];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((item) =>
        item.title.toLowerCase().includes(term) ||
        item.description?.toLowerCase().includes(term) ||
        item.examName?.toLowerCase().includes(term)
      );
    }

    // Test mode filter
    if (!(includeFull && includeSectional)) {
      filtered = filtered.filter((item) => {
        if (item.type !== 'EXAM_LINK') return true;
        const mode = (item.testMode || 'full').toLowerCase();
        if (mode === 'full') return includeFull;
        if (mode === 'sectional') return includeSectional;
        return true;
      });
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'alphabetical':
          return a.title.localeCompare(b.title);
        case 'duration-asc':
          return (a.duration || 0) - (b.duration || 0);
        case 'duration-desc':
          return (b.duration || 0) - (a.duration || 0);
        case 'marks-asc':
          return (a.totalMarks || 0) - (b.totalMarks || 0);
        case 'marks-desc':
          return (b.totalMarks || 0) - (a.totalMarks || 0);
        default:
          return 0;
      }
    });

    setFilteredMaterials(filtered);
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'TEST' as TabType, label: 'Tests', icon: BookOpen },
    { id: 'DOCUMENT' as TabType, label: 'Documents', icon: FileText },
    { id: 'VIDEO' as TabType, label: 'Videos', icon: Video },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-1">Free Materials</h1>
              <p className="text-gray-600">Access free study materials, videos, and practice tests</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-md border border-gray-200 mb-6 overflow-hidden">
          <div className="flex border-b border-gray-200">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setCurrentPath([]);
                    // Reset filters when changing tabs
                    setSearchTerm('');
                    setSortBy('alphabetical');
                    setIncludeFull(true);
                    setIncludeSectional(true);
                    setFolderSearch('');
                    setFolderSortBy('title-asc');
                    // Update URL to reflect the active tab
                    router.replace(`/free-material?tab=${tab.id}`);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 font-semibold transition-all duration-200 relative ${activeTab === tab.id
                    ? 'text-blue-600 bg-gradient-to-b from-blue-50 to-white'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                >
                  {activeTab === tab.id && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-blue-600" />
                  )}
                  <Icon className={`w-5 h-5 ${activeTab === tab.id ? 'text-blue-600' : ''}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Admin Controls */}
        {isAdmin && (
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowAddDropdown(!showAddDropdown)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showAddDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowAddDropdown(false)}
                    />
                    <div className="absolute top-full left-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
                      {activeTab === 'DOCUMENT' && (
                        <>
                          <button
                            onClick={() => {
                              setAddModalType('folder');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Folder className="w-4 h-4" />
                            Add Folder
                          </button>
                          <button
                            onClick={() => {
                              setAddModalType('image');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <ImageIcon className="w-4 h-4" />
                            Add Image
                          </button>
                          <button
                            onClick={() => {
                              setAddModalType('file');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Upload className="w-4 h-4" />
                            Add Document
                          </button>
                          <button
                            onClick={() => {
                              setAddModalType('fromFolder');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Folder className="w-4 h-4" />
                            Add from other folder
                          </button>
                        </>
                      )}
                      {activeTab === 'VIDEO' && (
                        <>
                          <button
                            onClick={() => {
                              setAddModalType('folder');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Folder className="w-4 h-4" />
                            Add Folder
                          </button>
                          <button
                            onClick={() => {
                              setAddModalType('link');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Add Link
                          </button>
                          <button
                            onClick={() => {
                              setAddModalType('fromFolder');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Folder className="w-4 h-4" />
                            Add from other folder
                          </button>
                        </>
                      )}
                      {activeTab === 'TEST' && (
                        <>
                          <button
                            onClick={() => {
                              setAddModalType('folder');
                              setShowAddModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <Folder className="w-4 h-4" />
                            Add Folder
                          </button>
                          <button
                            onClick={() => {
                              setShowSelectExamsModal(true);
                              setShowAddDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                          >
                            <BookOpen className="w-4 h-4" />
                            Add Test
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Delete Button - Only show when items are selected and user can delete, pushed to the right */}
            {selectedItems.size > 0 && canDelete && (
              <button
                onClick={handleDeleteSelected}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 transition-all duration-200 shadow-md hover:shadow-lg font-medium"
              >
                <Trash2 className="w-4 h-4" />
                Delete ({selectedItems.size})
              </button>
            )}
          </div>
        )}

        {/* Breadcrumb */}
        {currentPath.length > 0 && (
          <div className="mb-6 flex items-center gap-2 text-sm">
            <button
              onClick={() => setCurrentPath([])}
              className="px-3 py-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 font-medium"
            >
              Home
            </button>
            {currentPath.map((folder, index) => (
              <div key={folder.id} className="flex items-center gap-2">
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <button
                  onClick={() => handleBreadcrumbClick(index)}
                  className="px-3 py-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 font-medium"
                >
                  {folder.title}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Folder Search & Sort (all sections except when viewing tests list) */}
        {(() => {
          const lastItem = currentPath.length > 0 ? currentPath[currentPath.length - 1] : null;
          const isViewingTests =
            activeTab === 'TEST' &&
            lastItem &&
            typeof lastItem.id === 'string' &&
            lastItem.id.startsWith('subfolder-');

          if (isViewingTests) return null;

          return (
            <div className="bg-white rounded-xl p-5 shadow-md border border-gray-200 mb-6">
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                {/* Search */}
                <div className="flex-1 w-full md:w-auto">
                  <div className="relative">
                    <svg
                      className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search in this folder..."
                      value={folderSearch}
                      onChange={(e) => setFolderSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 bg-gray-50 focus:bg-white"
                    />
                  </div>
                </div>

                {/* Sort */}
                <div className="w-full md:w-64 relative">
                  <select
                    value={folderSortBy}
                    onChange={(e) => setFolderSortBy(e.target.value as any)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 appearance-none bg-gray-50 focus:bg-white pr-10 transition-all duration-200"
                  >
                    <option value="title-asc">Sort by Alphabetical A-Z</option>
                    <option value="title-desc">Sort by Alphabetical Z-A</option>
                    <option value="date-new">Newest First</option>
                    <option value="date-old">Oldest First</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Filters - Only show for TEST section when viewing actual tests */}
        {activeTab === 'TEST' &&
          currentPath.length > 0 &&
          (() => {
            const lastItem = currentPath[currentPath.length - 1];
            return typeof lastItem.id === 'string' && lastItem.id.startsWith('subfolder-');
          })() && (
            <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200 mb-6">
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                {/* Search Bar */}
                <div className="flex-1 w-full md:w-auto">
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search exams..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Sort Dropdown */}
                <div className="w-full md:w-auto relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="w-full md:w-auto px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 appearance-none bg-white pr-10"
                  >
                    <option value="alphabetical">Sort by Alphabetical A-Z</option>
                    <option value="duration-asc">Duration (Low to High)</option>
                    <option value="duration-desc">Duration (High to Low)</option>
                    <option value="marks-asc">Marks (Low to High)</option>
                    <option value="marks-desc">Marks (High to Low)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>

                {/* Test Mode Filter */}
                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-700 font-medium">Test Mode:</span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="testMode"
                      checked={includeFull && !includeSectional}
                      onChange={() => {
                        setIncludeFull(true);
                        setIncludeSectional(false);
                      }}
                      className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Full</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="testMode"
                      checked={!includeFull && includeSectional}
                      onChange={() => {
                        setIncludeFull(false);
                        setIncludeSectional(true);
                      }}
                      className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">Sectional</span>
                  </label>
                </div>
              </div>

              {/* Results Count */}
              <div className="mt-4 pt-4 border-t border-gray-200 flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Showing {filteredMaterials.length} of {materials.length} tests
                </p>
              </div>
            </div>
          )}

        {/* Content */}
        {loading ? (
          <div className="bg-white rounded-xl shadow-md border-2 border-gray-200 p-12 text-center">
            <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
            <p className="text-gray-600 text-lg font-medium">Loading materials...</p>
          </div>
        ) : (() => {
          const lastItem = currentPath.length > 0 ? currentPath[currentPath.length - 1] : null;
          const isViewingTests = activeTab === 'TEST' &&
            lastItem &&
            typeof lastItem.id === 'string' &&
            lastItem.id.startsWith('subfolder-');

          let baseItems = isViewingTests ? filteredMaterials : materials;

          const term = folderSearch.trim().toLowerCase();
          if (term) {
            baseItems = baseItems.filter((item) =>
              item.title.toLowerCase().includes(term) ||
              item.description?.toLowerCase().includes(term)
            );
          }

          // Folder-level sort - skip for tests which are already sorted by test-specific sortBy
          if (!isViewingTests) {
            baseItems = [...baseItems].sort((a, b) => {
              switch (folderSortBy) {
                case 'title-asc':
                  return a.title.localeCompare(b.title);
                case 'title-desc':
                  return b.title.localeCompare(a.title);
                case 'date-new':
                  return new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime();
                case 'date-old':
                  return new Date(a.createdAt || '').getTime() - new Date(b.createdAt || '').getTime();
                default:
                  return 0;
              }
            });
          }

          return baseItems;
        })().length === 0 ? (
          <div className="bg-white rounded-xl shadow-md border-2 border-gray-200 p-12 text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
              <Folder className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Materials Available</h3>
            <p className="text-gray-600 text-lg">There are no materials in this section yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(() => {
              const lastItem = currentPath.length > 0 ? currentPath[currentPath.length - 1] : null;
              const isViewingTests = activeTab === 'TEST' &&
                lastItem &&
                typeof lastItem.id === 'string' &&
                lastItem.id.startsWith('subfolder-');
              let baseItems = isViewingTests ? filteredMaterials : materials;
              const term = folderSearch.trim().toLowerCase();
              if (term) {
                baseItems = baseItems.filter((item) =>
                  item.title.toLowerCase().includes(term) ||
                  item.description?.toLowerCase().includes(term)
                );
              }
              // Only apply folderSortBy for non-test items (folders, documents, videos)
              // Tests are already sorted by the test-specific sortBy in applyFiltersAndSort()
              const itemsToDisplay = isViewingTests ? baseItems : [...baseItems].sort((a, b) => {
                switch (folderSortBy) {
                  case 'title-asc':
                    return a.title.localeCompare(b.title);
                  case 'title-desc':
                    return b.title.localeCompare(a.title);
                  case 'date-new':
                    return new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime();
                  case 'date-old':
                    return new Date(a.createdAt || '').getTime() - new Date(b.createdAt || '').getTime();
                  default:
                    return 0;
                }
              });
              return itemsToDisplay.map((item) => {
                // Category/Folder Card Design
                if (item.type === 'FOLDER') {
                  const isSelected = selectedItems.has(item.id);

                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      {isAdmin && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer flex-shrink-0"
                        />
                      )}
                      <div
                        className={`flex-1 bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border-2 ${isSelected ? 'border-red-500 ring-4 ring-red-200' : 'border-gray-200 hover:border-blue-400'
                          } cursor-pointer group hover:-translate-y-1`}
                        onClick={() => handleFolderClick(item)}
                      >
                        <div className="flex items-center gap-4 mb-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                            <Folder className="w-7 h-7 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">{item.title}</h3>
                            {activeTab === 'TEST' && typeof item.id === 'string' && item.id.startsWith('category-') ? (
                              <p className="text-sm text-gray-500">
                                {item.testCount ? `${item.testCount} free tests available` : '3 test types available'}
                              </p>
                            ) : item.description && (
                              <p className="text-sm text-gray-500 mb-2 line-clamp-2">{item.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                          <div className="flex items-center gap-2">
                            {item.children && item.children.length > 0 && (
                              <span className="px-2.5 py-1 bg-gradient-to-r from-blue-100 to-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
                                {item.children.length} {item.children.length === 1 ? 'item' : 'items'}
                              </span>
                            )}
                            {(isAdmin || ((session?.user as any)?.role === 'intern')) ? (
                              <select
                                value={item.isActive !== false ? 'true' : 'false'}
                                onChange={async (e) => {
                                  const newIsActive = e.target.value === 'true';
                                  if (typeof item.id === 'number') {
                                    try {
                                      const response = await fetch(`/api/free-materials/${item.id}`, {
                                        method: 'PUT',
                                        headers: {
                                          'Content-Type': 'application/json',
                                        },
                                        body: JSON.stringify({
                                          isActive: newIsActive,
                                        }),
                                      });

                                      if (response.ok) {
                                        // Refresh materials
                                        fetchMaterials();
                                      } else {
                                        const error = await response.json();
                                        alert(`Error: ${error.error}`);
                                        // Revert the select value
                                        e.target.value = item.isActive !== false ? 'true' : 'false';
                                      }
                                    } catch (error) {
                                      console.error('Error updating status:', error);
                                      alert('Failed to update status');
                                      // Revert the select value
                                      e.target.value = item.isActive !== false ? 'true' : 'false';
                                    }
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className={`text-xs font-semibold rounded-full px-3 py-1 border-0 focus:ring-2 focus:ring-blue-500 ${item.isActive !== false
                                  ? 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700'
                                  : 'bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700'
                                  }`}
                              >
                                <option value="true">Active</option>
                                <option value="false">Inactive</option>
                              </select>
                            ) : (
                              item.isActive !== false && (
                                <span className="px-3 py-1 bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 text-xs font-semibold rounded-full">
                                  Active
                                </span>
                              )
                            )}
                          </div>
                          <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                        </div>
                      </div>
                    </div>
                  );
                }

                // Test Card Design (EXAM_LINK)
                if (item.type === 'EXAM_LINK') {
                  const isSelectable = typeof item.id === 'number';
                  const isSelected = selectedItems.has(item.id);

                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      {isAdmin && isSelectable && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer flex-shrink-0"
                        />
                      )}
                      <div
                        className={`flex-1 bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border-2 ${isSelected ? 'border-red-500 ring-4 ring-red-200' : 'border-gray-200 hover:border-blue-400'
                          } flex flex-col h-full min-h-[280px] group hover:-translate-y-1`}
                      >
                        <div className="flex-1 flex flex-col">
                          <div className="flex items-start gap-4 mb-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2 group-hover:text-blue-600 transition-colors">{item.title}</h3>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="px-2.5 py-1 bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 text-xs font-semibold rounded-full">
                                  FREE
                                </span>
                                <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${(item.testMode || 'full').toLowerCase() === 'sectional' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                  {(item.testMode || 'full').toLowerCase() === 'sectional' ? 'Sectional' : 'Full'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {item.description && (
                            <p className="text-gray-600 text-sm mb-4 line-clamp-2 flex-shrink-0">{item.description}</p>
                          )}

                          <div className="flex items-center justify-between mb-4 text-sm text-gray-500 flex-shrink-0">
                            <div className="flex items-center gap-4">
                              {item.duration && (
                                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 rounded-lg">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  {item.duration} mins
                                </span>
                              )}
                              {item.totalMarks && (
                                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 rounded-lg">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  {item.totalMarks} marks
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto pt-4 border-t border-gray-100">
                          {session ? (
                            <button
                              onClick={() => item.url && handleTestClick(item)}
                              className="w-full px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                            >
                              {item.testType === 'mock' ? 'Start Mock Test' :
                                item.testType === 'pyq' ? 'Start PYQ Test' :
                                  item.testType === 'live' ? 'Start Live Test' : 'Start Test'}
                            </button>
                          ) : (
                            <button
                              onClick={() => router.push('/auth/signin')}
                              className="w-full px-4 py-2.5 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg text-sm font-semibold hover:from-gray-700 hover:to-gray-800 transition-all duration-200 shadow-md hover:shadow-lg"
                            >
                              Login to Start Test
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                // File/Link Card Design (for DOCUMENT and VIDEO sections)
                const isSelectable = typeof item.id === 'number';
                const isSelected = selectedItems.has(item.id);

                return (
                  <div key={item.id} className="flex items-center gap-3">
                    {isAdmin && isSelectable && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(item.id)}
                        className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer flex-shrink-0"
                      />
                    )}
                    <div
                      className={`flex-1 bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border-2 ${isSelected ? 'border-red-500 ring-4 ring-red-200' : 'border-gray-200 hover:border-blue-400'
                        } group hover:-translate-y-1`}
                    >
                      <div className="flex items-start gap-4 mb-4">
                        {item.type === 'FILE' ? (
                          <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300 ${item.mimeType?.startsWith('image/')
                            ? 'bg-gradient-to-br from-pink-500 to-pink-600'
                            : 'bg-gradient-to-br from-green-500 to-green-600'
                            }`}>
                            {item.mimeType?.startsWith('image/') ? (
                              <ImageLucide className="w-7 h-7 text-white" />
                            ) : (
                              <File className="w-7 h-7 text-white" />
                            )}
                          </div>
                        ) : activeTab === 'VIDEO' || (item.type === 'LINK' && (item.url?.includes('youtube') || item.url?.includes('video'))) ? (
                          <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                            <Play className="w-7 h-7 text-white" />
                          </div>
                        ) : (
                          <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                            <ExternalLink className="w-7 h-7 text-white" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">{item.title}</h3>
                          {item.description && (
                            <p className="text-sm text-gray-600 line-clamp-2">{item.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                        <span className="text-xs text-gray-500 font-medium">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
                        </span>
                        <div className="flex gap-2">
                          {item.type === 'FILE' && (
                            session ? (
                              <>
                                <a
                                  href={`/view-pdf/free-material/${item.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                                >
                                  View PDF
                                </a>
                                <a
                                  href={`/api/free-materials/${item.id}/download`}
                                  download
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg text-sm font-semibold hover:from-green-700 hover:to-green-800 transition-all duration-200 shadow-md hover:shadow-lg"
                                >
                                  Download
                                </a>
                              </>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push('/auth/signin');
                                }}
                                className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg text-sm font-semibold hover:from-gray-700 hover:to-gray-800 transition-all duration-200 shadow-md hover:shadow-lg"
                              >
                                Login to View
                              </button>
                            )
                          )}
                          {item.type === 'LINK' && item.url && (
                            session ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                              >
                                Open Link
                              </a>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push('/auth/signin');
                                }}
                                className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg text-sm font-semibold hover:from-gray-700 hover:to-gray-800 transition-all duration-200 shadow-md hover:shadow-lg"
                              >
                                Login to View
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        )}

        {/* Add Material Modal */}
        {showAddModal && addModalType && (
          <AddMaterialModal
            isOpen={showAddModal}
            onClose={() => {
              setShowAddModal(false);
              setAddModalType(null);
            }}
            type={addModalType}
            section={activeTab}
            parentId={currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null}
            onSuccess={() => {
              setShowAddModal(false);
              setAddModalType(null);
              fetchMaterials();
            }}
          />
        )}

        {/* Select Exams Modal */}
        <SelectExamsModal
          isOpen={showSelectExamsModal}
          onClose={() => setShowSelectExamsModal(false)}
          onSelect={handleExamsSelected}
          parentId={currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null}
        />

        {/* Test Interface Modal */}
        <TestInterfaceModal
          isOpen={showInterfaceModal}
          onClose={() => {
            setShowInterfaceModal(false);
            setSelectedTest(null);
          }}
          onSelect={handleInterfaceSelection}
          currentInterface="tcs"
        />
      </div>
    </div>
  );
}

export default function FreeMaterialPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
        <Header isMobileMenuOpen={false} setIsMobileMenuOpen={() => { }} />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <img
              src="/images/Sarkari%20Parcha.png"
              alt="Sarkari Parcha Logo"
              width={120}
              height={120}
              className="mx-auto mb-4 animate-pulse"
              onError={(e) => {
                console.error('Failed to load logo:', e);
                // Fallback to SVG if PNG fails
                const target = e.target as HTMLImageElement;
                target.src = '/images/Sarkari Parcha.svg';
              }}
            />
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      </div>
    }>
      <FreeMaterialPageContent />
    </Suspense>
  );
}

// Add Material Modal Component
function AddMaterialModal({
  isOpen,
  onClose,
  type,
  section,
  parentId,
  onSuccess
}: {
  isOpen: boolean;
  onClose: () => void;
  type: 'folder' | 'file' | 'image' | 'link' | 'test' | 'fromFolder';
  section: TabType;
  parentId: number | string | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    url: '',
    file: null as File | null
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [existingMaterials, setExistingMaterials] = useState<
    { id: number; title: string; description: string | null; type: 'FILE' | 'LINK' | 'FOLDER' }[]
  >([]);
  const [isLoadingExisting, setIsLoadingExisting] = useState(false);
  const [selectedSourceId, setSelectedSourceId] = useState<number | null>(null);
  const [browseParentId, setBrowseParentId] = useState<number | null>(null);
  const [browsePath, setBrowsePath] = useState<{ id: number | null; title: string }[]>([
    { id: null, title: 'All folders' },
  ]);
  const [sourceSpace, setSourceSpace] = useState<'free-material' | 'current-affairs'>(
    'free-material'
  );

  // Reset browser state when modal closes or type changes
  useEffect(() => {
    if (!isOpen || type !== 'fromFolder') {
      setBrowseParentId(null);
      setBrowsePath([{ id: null, title: 'All folders' }]);
      setExistingMaterials([]);
      setSelectedSourceId(null);
      setIsLoadingExisting(false);
      setSourceSpace('free-material');
      if (!isOpen || type !== 'fromFolder') {
        setFormData({ title: '', description: '', url: '', file: null });
      }
      return;
    }
  }, [isOpen, type]);

  // Load materials for current browse folder when using "Add from other folder"
  useEffect(() => {
    if (!isOpen || type !== 'fromFolder') return;

    const loadExisting = async () => {
      try {
        setIsLoadingExisting(true);
        const parentParam =
          browseParentId !== null && typeof browseParentId === 'number'
            ? `&parentId=${browseParentId}`
            : '';

        let response: Response;
        if (sourceSpace === 'free-material') {
          response = await fetch(`/api/free-materials?section=${section}${parentParam}`);
        } else {
          // Browse current affairs tree (no section, just parentId)
          response = await fetch(`/api/current-affairs${parentParam}`);
        }

        if (!response.ok) {
          throw new Error('Failed to load existing materials');
        }
        const data = await response.json();
        const items = (data.materials || data.items || []) as any[];
        setExistingMaterials(
          items
            .filter((item) => typeof item.id === 'number')
            .map((item) => ({
              id: item.id as number,
              title: item.title as string,
              description: (item.description as string) ?? null,
              type: item.type as 'FILE' | 'LINK' | 'FOLDER',
            }))
        );
      } catch (err) {
        console.error('Error loading existing materials', err);
        alert('Failed to load existing materials');
      } finally {
        setIsLoadingExisting(false);
      }
    };

    loadExisting();
  }, [isOpen, type, section, browseParentId, sourceSpace]);

  // Auto-fill title and description when a file is selected
  useEffect(() => {
    if (type === 'fromFolder' && selectedSourceId) {
      const source = existingMaterials.find(
        (m) => m.id === selectedSourceId && m.type !== 'FOLDER'
      );
      if (source) {
        setFormData((prev) => ({
          ...prev,
          title: source.title || '',
          description: source.description || '',
        }));
      }
    }
  }, [selectedSourceId, existingMaterials, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Link to an existing material without re-uploading the file
      if (type === 'fromFolder') {
        if (!selectedSourceId) {
          alert('Please select a material to reuse');
          setIsSubmitting(false);
          return;
        }

        const source = existingMaterials.find(
          (m) => m.id === selectedSourceId && m.type !== 'FOLDER'
        );

        const baseType =
          (source?.type as 'FILE' | 'LINK') ?? (section === 'VIDEO' ? 'LINK' : 'FILE');

        const requestBody: any = {
          section,
          type: baseType,
          title: formData.title || source?.title || 'Untitled',
          description: formData.description || source?.description || null,
          parentId: parentId ? (typeof parentId === 'string' ? null : parentId) : null,
        };

        if (sourceSpace === 'free-material') {
          requestBody.sourceId = selectedSourceId;
        } else {
          // copy from CurrentAffairItem on the server
          requestBody.currentAffairSourceId = selectedSourceId;
        }

        const response = await fetch('/api/free-materials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (response.ok) {
          onSuccess();
          setFormData({ title: '', description: '', url: '', file: null });
          setSelectedSourceId(null);
        } else {
          const error = await response.json();
          alert(error.error || 'Failed to create material');
        }
        setIsSubmitting(false);
        return;
      }

      // Use FormData for file uploads, JSON for other types
      if (type === 'file' || type === 'image') {
        if (!formData.file) {
          alert('Please select a file');
          setIsSubmitting(false);
          return;
        }

        // Check file size (10MB limit for Next.js default, but we'll allow up to 50MB)
        const maxSize = 50 * 1024 * 1024; // 50MB
        if (formData.file.size > maxSize) {
          alert(`File size exceeds 50MB limit. Please upload a smaller file.`);
          setIsSubmitting(false);
          return;
        }

        // Warn for files over 10MB
        if (formData.file.size > 10 * 1024 * 1024) {
          const proceed = confirm(
            `Warning: File size is ${(formData.file.size / (1024 * 1024)).toFixed(2)}MB. ` +
            `Large files may take longer to upload. Continue?`
          );
          if (!proceed) {
            setIsSubmitting(false);
            return;
          }
        }

        // Use FormData for file uploads
        const uploadFormData = new FormData();
        uploadFormData.append('section', section);
        uploadFormData.append('type', type === 'image' ? 'FILE' : 'FILE');
        uploadFormData.append('title', formData.title);
        if (formData.description) {
          uploadFormData.append('description', formData.description);
        }
        if (parentId && typeof parentId === 'number') {
          uploadFormData.append('parentId', parentId.toString());
        }
        uploadFormData.append('file', formData.file);

        const response = await fetch('/api/free-materials', {
          method: 'POST',
          body: uploadFormData
        });

        if (response.ok) {
          onSuccess();
          setFormData({ title: '', description: '', url: '', file: null });
        } else {
          const error = await response.json();
          alert(error.error || 'Failed to create material');
        }
        setIsSubmitting(false);
        return;
      }

      // Use JSON for non-file uploads (folder, link)
      const requestBody: any = {
        section,
        type: type === 'link' ? 'LINK' : 'FOLDER',
        title: formData.title,
        description: formData.description || null,
        parentId: parentId ? (typeof parentId === 'string' ? null : parentId) : null
      };

      if (type === 'link') {
        requestBody.url = formData.url;
      }

      const response = await fetch('/api/free-materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (response.ok) {
        onSuccess();
        setFormData({ title: '', description: '', url: '', file: null });
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create material');
      }
    } catch (error) {
      console.error('Error creating material:', error);
      alert('An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-semibold mb-4">
          Add {type === 'folder'
            ? 'Folder'
            : type === 'image'
              ? 'Image'
              : type === 'file'
                ? 'Document'
                : type === 'link'
                  ? 'Link'
                  : type === 'fromFolder'
                    ? 'from Other Folder'
                    : 'Test'}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          {type === 'fromFolder' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1">
                  <span className="block text-sm font-medium text-gray-700">
                    Browse folders and select a file *
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Source
                  </label>
                  <select
                    value={sourceSpace}
                    onChange={(e) => {
                      const value = e.target.value as 'free-material' | 'current-affairs';
                      setSourceSpace(value);
                      setBrowseParentId(null);
                      setBrowsePath([{ id: null, title: 'All folders' }]);
                      setSelectedSourceId(null);
                      setFormData({ title: '', description: '', url: '', file: null });
                    }}
                    className="px-2 py-1 border border-gray-300 rounded-md text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  >
                    <option value="free-material">Free Material</option>
                    <option value="current-affairs">Current Affairs</option>
                  </select>
                </div>
              </div>

              {/* Breadcrumb for source folders */}
              <div className="flex flex-wrap items-center gap-1 text-xs text-gray-500">
                {browsePath.map((node, index) => (
                  <button
                    key={`${node.id ?? 'root'}-${index}`}
                    type="button"
                    onClick={() => {
                      setBrowseParentId(node.id);
                      setBrowsePath(browsePath.slice(0, index + 1));
                      setSelectedSourceId(null);
                      setFormData({ title: '', description: '', url: '', file: null });
                    }}
                    className="hover:text-blue-600"
                  >
                    {index === 0 ? 'All folders' : node.title}
                    {index < browsePath.length - 1 && ' / '}
                  </button>
                ))}
              </div>

              <div className="border border-gray-200 rounded-lg max-h-64 overflow-y-auto">
                {isLoadingExisting ? (
                  <div className="p-3 text-sm text-gray-500">Loading folders and files...</div>
                ) : existingMaterials.length === 0 ? (
                  <div className="p-3 text-sm text-gray-500">No items found in this folder.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {existingMaterials.map((item) => {
                      if (item.type === 'FOLDER') {
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setBrowseParentId(item.id);
                              setBrowsePath((prev) => [
                                ...prev,
                                { id: item.id, title: item.title },
                              ]);
                              setSelectedSourceId(null);
                              setFormData({ title: '', description: '', url: '', file: null });
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50"
                          >
                            <span className="flex items-center gap-2 text-sm text-gray-800">
                              <Folder className="w-4 h-4 text-blue-600" />
                              {item.title}
                            </span>
                            <span className="text-xs text-gray-400">Folder</span>
                          </button>
                        );
                      }

                      const isSelected = selectedSourceId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedSourceId(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50 ${isSelected ? 'bg-blue-50' : ''
                            }`}
                        >
                          <span className="flex items-center gap-2 text-sm text-gray-800">
                            <input
                              type="radio"
                              className="w-4 h-4 text-blue-600 border-gray-300"
                              readOnly
                              checked={isSelected}
                            />
                            {item.title}
                          </span>
                          <span className="text-xs text-gray-400">
                            {item.type === 'FILE' ? 'File' : 'Link'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={3}
            />
          </div>

          {type === 'link' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                URL *
              </label>
              <input
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
          )}

          {(type === 'file' || type === 'image') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {type === 'image' ? 'Image File' : 'Document File'} *
              </label>
              <input
                type="file"
                accept={type === 'image' ? 'image/*' : '*'}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file) {
                    // Extract filename without extension for all file types
                    const filenameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
                    // Only auto-fill if title is empty (allows editing)
                    if (!formData.title.trim()) {
                      setFormData({ ...formData, file, title: filenameWithoutExt });
                    } else {
                      setFormData({ ...formData, file });
                    }
                  } else {
                    setFormData({ ...formData, file });
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
          )}

          {type === 'test' && (
            <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
              To add tests, please use the existing test management system. This will link existing free tests to this folder.
            </div>
          )}

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
