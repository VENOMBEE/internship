'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Header from '../components/Header';
import {
  FileText,
  Folder,
  ChevronRight,
  ChevronDown,
  Plus,
  Image as ImageIcon,
  Upload,
  Trash2,
  ExternalLink,
  File,
  Image as ImageLucide,
  Play,
} from 'lucide-react';

interface CurrentAffairItem {
  id: number | string;
  parentId: number | string | null;
  type: 'FOLDER' | 'FILE' | 'LINK';
  title: string;
  description: string | null;
  url: string | null;
  fileData: Buffer | null;
  mimeType: string | null;
  originalName: string | null;
  createdAt: Date;
  updatedAt: Date;
  parent: CurrentAffairItem | null;
  children: CurrentAffairItem[];
}

type AddType = 'folder' | 'file' | 'image' | 'video';

export default function CurrentAffairsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [items, setItems] = useState<CurrentAffairItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState<CurrentAffairItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalType, setAddModalType] = useState<AddType | null>(null);
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<number | string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'title-asc' | 'title-desc' | 'date-new' | 'date-old'>('title-asc');

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    // @ts-expect-error - NextAuth session type
    const userRole = session.user?.role;
    setIsAdmin(userRole === 'admin' || userRole === 'owner' || userRole === 'intern');
    // Only admin and owner can delete (interns cannot delete)
    setCanDelete(userRole === 'admin' || userRole === 'owner');
  }, [session, status, router]);

  useEffect(() => {
    if (session) {
      fetchItems();
    }
  }, [session, currentPath]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const parentId = currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null;
      const url = `/api/current-affairs${parentId ? `?parentId=${parentId}` : ''}`;

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setItems(data.items || []);
      } else {
        console.error('Failed to fetch current affairs');
      }
    } catch (error) {
      console.error('Error fetching current affairs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folder: CurrentAffairItem) => {
    if (folder.type === 'FOLDER') {
      setCurrentPath([...currentPath, folder]);
      setSearchTerm('');
      setSortBy('title-asc');
    }
  };

  const handleBreadcrumbClick = (index: number) => {
    setCurrentPath(currentPath.slice(0, index + 1));
    setSearchTerm('');
    setSortBy('title-asc');
  };

  const handleToggleSelect = (itemId: number | string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedItems.size === 0) return;

    const deletableIds = Array.from(selectedItems).filter((id) => typeof id === 'number');
    if (deletableIds.length === 0) {
      alert('No deletable items selected');
      return;
    }

    if (
      !confirm(
        `Are you sure you want to delete ${deletableIds.length} item(s)?\nThis action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      const promises = deletableIds.map(async (id) => {
        const res = await fetch(`/api/current-affairs/${id}`, {
          method: 'DELETE',
        });
        return res.ok;
      });
      const results = await Promise.all(promises);
      const successCount = results.filter(Boolean).length;

      if (successCount === deletableIds.length) {
        setSelectedItems(new Set());
        fetchItems();
      } else {
        alert(`Deleted ${successCount} of ${deletableIds.length} items. Some may have failed.`);
        setSelectedItems(new Set());
        fetchItems();
      }
    } catch (error) {
      console.error('Error deleting current affairs:', error);
      alert('Failed to delete items');
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-1">Current Affairs</h1>
              <p className="text-gray-600">
                Stay updated with folders, documents, images and video links for current affairs.
              </p>
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="mb-6 flex items-center justify-between gap-3">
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
                  <div className="absolute top-full left-0 mt-2 w-52 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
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
                        setAddModalType('video');
                        setShowAddModal(true);
                        setShowAddDropdown(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Add Video (Link)
                    </button>
                  </div>
                </>
              )}
            </div>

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

        {currentPath.length > 0 && (
          <div className="mb-6 flex items-center gap-2 text-sm">
            <button
              onClick={() => setCurrentPath([])}
              className="px-3 py-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 font-medium"
            >
              Home
            </button>
            {currentPath.map((folder, index) => (
              <div key={`${folder.id}-${index}`} className="flex items-center gap-2">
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

        {/* Search within current folder */}
        <div className="bg-white rounded-xl p-5 shadow-md border border-gray-200 mb-6">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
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
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 bg-gray-50 focus:bg-white"
                />
              </div>
            </div>

            {/* Sort dropdown */}
            <div className="w-full md:w-64 relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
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

        {/* Determine filtered items for current folder */}
        {loading ? (
          <div className="bg-white rounded-xl shadow-md border-2 border-gray-200 p-12 text-center">
            <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-6" />
            <p className="text-gray-600 text-lg font-medium">Loading current affairs...</p>
          </div>
        ) : (() => {
          const term = searchTerm.trim().toLowerCase();
          let filtered = items;
          if (term) {
            filtered = filtered.filter(
              (item) =>
                item.title.toLowerCase().includes(term) ||
                item.description?.toLowerCase().includes(term)
            );
          }

          filtered = [...filtered].sort((a, b) => {
            switch (sortBy) {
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
          if (filtered.length === 0) {
            return (
          <div className="bg-white rounded-xl shadow-md border-2 border-gray-200 p-12 text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
              <Folder className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Current Affairs</h3>
            <p className="text-gray-600 text-lg">
              There are no current affairs items in this folder yet.
            </p>
          </div>
          );
          }
          return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => {
              const isSelectable = typeof item.id === 'number';
              const isSelected = selectedItems.has(item.id);

              if (item.type === 'FOLDER') {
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
                      className={`flex-1 bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border-2 ${
                        isSelected ? 'border-red-500 ring-4 ring-red-200' : 'border-gray-200 hover:border-blue-400'
                      } cursor-pointer group hover:-translate-y-1`}
                      onClick={() => handleFolderClick(item)}
                    >
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                          <Folder className="w-7 h-7 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="text-sm text-gray-500 mb-2 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                        <div className="flex items-center gap-2">
                          {item.children && item.children.length > 0 && (
                            <span className="px-2.5 py-1 bg-gradient-to-r from-blue-100 to-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
                              {item.children.length} {item.children.length === 1 ? 'item' : 'items'}
                            </span>
                          )}
                          <span className="text-xs text-gray-500 font-medium">
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString()
                              : ''}
                          </span>
                        </div>
                        <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                      </div>
                    </div>
                  </div>
                );
              }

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
                    className={`flex-1 bg-white rounded-xl p-6 shadow-md hover:shadow-xl transition-all duration-300 border-2 ${
                      isSelected ? 'border-red-500 ring-4 ring-red-200' : 'border-gray-200 hover:border-blue-400'
                    } group hover:-translate-y-1`}
                  >
                    <div className="flex items-start gap-4 mb-4">
                      {item.type === 'FILE' ? (
                        <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                          {item.mimeType?.startsWith('image/') ? (
                            <ImageLucide className="w-7 h-7 text-white" />
                          ) : (
                            <File className="w-7 h-7 text-white" />
                          )}
                        </div>
                      ) : item.type === 'LINK' && item.url ? (
                        <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                          {item.url.includes('youtube') || item.url.includes('video') || item.mimeType?.startsWith('video/') ? (
                            <Play className="w-7 h-7 text-white" />
                          ) : (
                            <ExternalLink className="w-7 h-7 text-white" />
                          )}
                        </div>
                      ) : (
                        <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
                          <ExternalLink className="w-7 h-7 text-white" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors">
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <span className="text-xs text-gray-500 font-medium">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString()
                          : ''}
                      </span>
                      <div className="flex gap-2">
                        {item.type === 'FILE' && (
                          <a
                            href={`/view-pdf/current-affair/${item.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                          >
                            View PDF
                          </a>
                        )}
                        {item.type === 'LINK' && item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-sm font-semibold hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                          >
                            Open Link
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          );
        })()}

        {showAddModal && addModalType && (
          <AddCurrentAffairModal
            isOpen={showAddModal}
            onClose={() => {
              setShowAddModal(false);
              setAddModalType(null);
            }}
            type={addModalType}
            parentId={currentPath.length > 0 ? currentPath[currentPath.length - 1].id : null}
            onSuccess={() => {
              setShowAddModal(false);
              setAddModalType(null);
              fetchItems();
            }}
          />
        )}
      </div>
    </div>
  );
}

function AddCurrentAffairModal({
  isOpen,
  onClose,
  type,
  parentId,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  type: AddType;
  parentId: number | string | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    url: string;
    file: File | null;
  }>({
    title: '',
    description: '',
    url: '',
    file: null,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (type === 'file' || type === 'image') {
        if (!formData.file) {
          alert('Please select a file');
          setIsSubmitting(false);
          return;
        }

        const uploadFormData = new FormData();
        uploadFormData.append('type', 'FILE');
        uploadFormData.append('title', formData.title);
        if (formData.description) uploadFormData.append('description', formData.description);
        if (parentId && typeof parentId === 'number') {
          uploadFormData.append('parentId', parentId.toString());
        }
        uploadFormData.append('file', formData.file);

        const response = await fetch('/api/current-affairs', {
          method: 'POST',
          body: uploadFormData,
        });

        if (response.ok) {
          onSuccess();
          setFormData({ title: '', description: '', url: '', file: null });
        } else {
          const error = await response.json();
          alert(error.error || 'Failed to create item');
        }
        setIsSubmitting(false);
        return;
      }

      const body: any = {
        type: type === 'folder' ? 'FOLDER' : 'LINK',
        title: formData.title,
        description: formData.description || null,
        url: type === 'video' ? formData.url : null,
        parentId: parentId ? (typeof parentId === 'string' ? null : parentId) : null,
      };

      const response = await fetch('/api/current-affairs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        onSuccess();
        setFormData({ title: '', description: '', url: '', file: null });
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create item');
      }
    } catch (error) {
      console.error('Error creating current affair item:', error);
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
          Add{' '}
          {type === 'folder'
            ? 'Folder'
            : type === 'image'
            ? 'Image'
            : type === 'file'
            ? 'Document'
            : 'Video'}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={3}
            />
          </div>

          {type === 'video' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Video URL *</label>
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
                onChange={(e) =>
                  setFormData({ ...formData, file: e.target.files?.[0] || null })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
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


