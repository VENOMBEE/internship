'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

interface MockTest {
  id: string
  title: string
  category: string
  questionsCount: number
  createdAt: string
  isActive: boolean
  isFree: boolean
  duration: number
  totalMarks: number
  folderId?: string
  folderName?: string
}

interface Question {
  id: string
  questionNumber: number
  questionText: string
  questionImage?: string
  optionA: string
  optionAImage?: string
  optionB: string
  optionBImage?: string
  optionC: string
  optionCImage?: string
  optionD: string
  optionDImage?: string
  correctOption: string
  explanation?: string
  marks: number
  sectionId?: string
}

interface Section {
  id: string
  name: string
  order: number
}

interface Folder {
  id: string
  name: string
  slug: string
  description?: string
  parentId?: string
  children: Folder[]
  mockTests: MockTest[]
  createdAt: string
}

export default function StudioDashboard() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const [tests, setTests] = useState<MockTest[]>([])
  const [folders, setFolders] = useState<Folder[]>([])
  const [currentFolder, setCurrentFolder] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [canDelete, setCanDelete] = useState(false)

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingTest, setEditingTest] = useState<MockTest | null>(null)
  const [editForm, setEditForm] = useState({
    title: '',
    duration: '',
    totalMarks: '',
    isFree: true,
    isActive: true,
    folderId: ''
  })

  // Delete confirmation state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deletingTest, setDeletingTest] = useState<MockTest | null>(null)

  // Question editing state
  const [showQuestionsModal, setShowQuestionsModal] = useState(false)
  const [editingQuestions, setEditingQuestions] = useState<Question[]>([])
  const [currentTestForQuestions, setCurrentTestForQuestions] = useState<MockTest | null>(null)
  const [uploadingImage, setUploadingImage] = useState<string | null>(null) // Format: "question-{questionId}" or "option-{questionId}-{option}"
  const [sections, setSections] = useState<Section[]>([])
  const [imageUpdateTimestamp, setImageUpdateTimestamp] = useState<Record<string, number>>({}) // Track when images were last updated

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/auth/signin')
      return
    }

    // @ts-expect-error - NextAuth session type
    const userRole = session.user?.role
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      router.push('/my-progress')
      return
    }

    // Only admin and owner can delete (interns cannot delete)
    setCanDelete(userRole === 'admin' || userRole === 'owner')

    loadData()
  }, [session, status, router])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [testsRes, foldersRes] = await Promise.all([
        fetch('/api/admin/studio/tests'),
        fetch('/api/admin/studio/folders')
      ])

      if (testsRes.ok) {
        const testsData = await testsRes.json()
        setTests(testsData.tests || [])
      }

      if (foldersRes.ok) {
        const foldersData = await foldersRes.json()
        setFolders(foldersData.folders || [])
      }
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const createFolder = async () => {
    if (!newFolderName.trim()) return

    try {
      const res = await fetch('/api/admin/studio/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFolderName,
          parentId: currentFolder
        })
      })

      if (res.ok) {
        setNewFolderName('')
        setShowCreateFolder(false)
        loadData()
      }
    } catch (error) {
      console.error('Error creating folder:', error)
    }
  }

  const handleEditTest = (test: MockTest) => {
    setEditingTest(test)
    setEditForm({
      title: test.title,
      duration: test.duration.toString(),
      totalMarks: test.totalMarks.toString(),
      isFree: test.isFree,
      isActive: test.isActive,
      folderId: test.folderId || ''
    })
    setShowEditModal(true)
  }

  const handleSaveEdit = async () => {
    if (!editingTest) return

    try {
      const res = await fetch('/api/admin/studio/tests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: editingTest.id,
          title: editForm.title,
          duration: editForm.duration,
          totalMarks: editForm.totalMarks,
          isFree: editForm.isFree,
          isActive: editForm.isActive,
          folderId: editForm.folderId || null
        })
      })

      if (res.ok) {
        setShowEditModal(false)
        setEditingTest(null)
        loadData()
        alert('Test updated successfully!')
      } else {
        const data = await res.json()
        alert('Error updating test: ' + data.error)
      }
    } catch (error) {
      console.error('Error updating test:', error)
      alert('Error updating test')
    }
  }

  const handleDeleteTest = (test: MockTest) => {
    setDeletingTest(test)
    setShowDeleteModal(true)
  }

  const confirmDelete = async () => {
    if (!deletingTest) return

    try {
      const res = await fetch('/api/admin/studio/tests', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: deletingTest.id
        })
      })

      if (res.ok) {
        setShowDeleteModal(false)
        setDeletingTest(null)
        loadData()
        alert('Test deleted successfully!')
      } else {
        const data = await res.json()
        alert('Error deleting test: ' + data.error)
      }
    } catch (error) {
      console.error('Error deleting test:', error)
      alert('Error deleting test')
    }
  }

  const moveTestToFolder = async (testId: string, folderId: string | null) => {
    try {
      const res = await fetch('/api/admin/studio/tests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId,
          folderId
        })
      })

      if (res.ok) {
        loadData()
        alert('Test moved successfully!')
      } else {
        const data = await res.json()
        alert('Error moving test: ' + data.error)
      }
    } catch (error) {
      console.error('Error moving test:', error)
      alert('Error moving test')
    }
  }

  const handleEditQuestions = async (test: MockTest) => {
    setCurrentTestForQuestions(test)

    try {
      // Fetch questions and sections in parallel
      const [questionsRes, sectionsRes] = await Promise.all([
        fetch(`/api/admin/studio/tests/${(test as any).publicCode || test.id}/questions`),
        fetch(`/api/admin/studio/tests/${(test as any).publicCode || test.id}/sections`)
      ])

      if (questionsRes.ok) {
        const questionsData = await questionsRes.json()
        setEditingQuestions(questionsData.questions || [])
      } else {
        alert('Error loading questions')
        return
      }

      if (sectionsRes.ok) {
        const sectionsData = await sectionsRes.json()
        setSections(sectionsData.sections || [])
      } else {
        // If sections endpoint fails, set empty array (tests without sections)
        setSections([])
      }

      setShowQuestionsModal(true)
    } catch (error) {
      console.error('Error loading questions:', error)
      alert('Error loading questions')
    }
  }

  const updateQuestion = async (questionId: string, updates: Partial<Question>) => {
    if (!currentTestForQuestions) return

    try {
      const res = await fetch(`/api/admin/studio/tests/${currentTestForQuestions.id}/questions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId,
          ...updates
        })
      })

      if (res.ok) {
        // Refresh questions
        handleEditQuestions(currentTestForQuestions)
      } else {
        const data = await res.json()
        alert('Error updating question: ' + data.error)
      }
    } catch (error) {
      console.error('Error updating question:', error)
      alert('Error updating question')
    }
  }

  const handleImageUpload = async (file: File, questionId: string, imageType: 'question' | 'option', option?: string) => {
    if (!currentTestForQuestions) return

    const uploadKey = imageType === 'question'
      ? `question-${questionId}`
      : `option-${questionId}-${option}`

    setUploadingImage(uploadKey)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('/api/admin/uploads/image', {
        method: 'POST',
        body: formData
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to upload image')
      }

      const data = await res.json()
      const imageUrl = data.url

      // Update the question in the database first
      const updateField = imageType === 'question'
        ? { questionImage: imageUrl }
        : { [`option${option}Image`]: imageUrl }

      await updateQuestion(questionId, updateField)

      // The updateQuestion function will refresh the questions, but we also update local state immediately
      // to ensure the UI updates right away
      const questionIndex = editingQuestions.findIndex(q => q.id === questionId)
      if (questionIndex !== -1) {
        const updated = [...editingQuestions]
        if (imageType === 'question') {
          updated[questionIndex].questionImage = imageUrl
        } else if (option) {
          const optionImageKey = `option${option}Image` as 'optionAImage' | 'optionBImage' | 'optionCImage' | 'optionDImage'
          updated[questionIndex] = { ...updated[questionIndex], [optionImageKey]: imageUrl }
        }
        setEditingQuestions(updated)
      }
    } catch (error: any) {
      console.error('Error uploading image:', error)
      alert('Error uploading image: ' + (error.message || 'Unknown error'))
      // Revert local state on error by refreshing
      handleEditQuestions(currentTestForQuestions)
    } finally {
      setUploadingImage(null)
    }
  }

  const addNewQuestion = async () => {
    if (!currentTestForQuestions) return

    try {
      const res = await fetch(`/api/admin/studio/tests/${currentTestForQuestions.id}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: 'New Question',
          optionA: 'Option A',
          optionB: 'Option B',
          optionC: 'Option C',
          optionD: 'Option D',
          correctOption: 'A',
          explanation: '',
          marks: 1
        })
      })

      if (res.ok) {
        // Refresh questions
        handleEditQuestions(currentTestForQuestions)
      } else {
        const data = await res.json()
        alert('Error adding question: ' + data.error)
      }
    } catch (error) {
      console.error('Error adding question:', error)
      alert('Error adding question')
    }
  }

  const deleteQuestion = async (questionId: string) => {
    if (!currentTestForQuestions) return

    if (!confirm('Are you sure you want to delete this question?')) return

    try {
      const res = await fetch(`/api/admin/studio/tests/${currentTestForQuestions.id}/questions`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId })
      })

      if (res.ok) {
        // Refresh questions
        handleEditQuestions(currentTestForQuestions)
      } else {
        const data = await res.json()
        alert('Error deleting question: ' + data.error)
      }
    } catch (error) {
      console.error('Error deleting question:', error)
      alert('Error deleting question')
    }
  }

  const getCurrentFolderTests = () => {
    if (!currentFolder) {
      return tests.filter(test => !test.folderId)
    }
    return tests.filter(test => test.folderId === currentFolder)
  }

  const getCurrentSubfolders = () => {
    return folders.filter(folder => folder.parentId === currentFolder)
  }

  const getBreadcrumbs = () => {
    if (!currentFolder) return []

    const breadcrumbs = []
    let folder = folders.find(f => f.id === currentFolder)

    while (folder) {
      breadcrumbs.unshift(folder)
      const parentId = folder.parentId
      folder = parentId ? folders.find(f => f.id === parentId) : undefined
    }

    return breadcrumbs
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading tests...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push('/admin/dashboard')}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700"
                aria-label="Go back"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {/* @ts-expect-error - NextAuth session type */}
                  {session?.user?.role === 'intern' ? 'Intern Tools - Test Dashboard' : 'Test Dashboard'}
                </h1>
                <p className="text-gray-600">Manage your uploaded tests and folders</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCreateFolder(true)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                New Folder
              </button>
              <Link
                href="/admin/studio"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Upload Test
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumbs */}
        <div className="mb-6">
          <nav className="flex items-center space-x-2 text-sm">
            <button
              onClick={() => setCurrentFolder(null)}
              className="text-blue-600 hover:text-blue-800"
            >
              Home
            </button>
            {getBreadcrumbs().map((folder) => (
              <div key={folder.id} className="flex items-center space-x-2">
                <span className="text-gray-400">/</span>
                <button
                  onClick={() => setCurrentFolder(folder.id)}
                  className="text-blue-600 hover:text-blue-800"
                >
                  {folder.name}
                </button>
              </div>
            ))}
          </nav>
        </div>

        {/* Folders */}
        {getCurrentSubfolders().length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Folders</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {getCurrentSubfolders().map((folder) => (
                <div
                  key={folder.id}
                  onClick={() => setCurrentFolder(folder.id)}
                  className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md cursor-pointer transition-shadow"
                >
                  <div className="flex items-center">
                    <svg className="w-8 h-8 text-blue-500 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    <div>
                      <h3 className="font-medium text-gray-900">{folder.name}</h3>
                      <p className="text-sm text-gray-500">{tests.filter(test => test.folderId === folder.id).length} tests</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tests */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Tests</h2>
          {getCurrentFolderTests().length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500">No tests in this folder</p>
              <Link
                href="/admin/studio"
                className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Upload Your First Test
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {getCurrentFolderTests().map((test) => (
                <div key={test.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="font-semibold text-gray-900 text-lg">{test.title}</h3>
                    <span className={`px-2 py-1 text-xs rounded-full ${test.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {test.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="space-y-2 text-sm text-gray-600 mb-4">
                    <div className="flex justify-between">
                      <span>Category:</span>
                      <span className="font-medium">{test.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Questions:</span>
                      <span className="font-medium">{test.questionsCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Duration:</span>
                      <span className="font-medium">{test.duration} min</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Marks:</span>
                      <span className="font-medium">{test.totalMarks}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Type:</span>
                      <span className="font-medium">{test.isFree ? 'Free' : 'Premium'}</span>
                    </div>
                  </div>

                  <div className="text-xs text-gray-500 mb-4">
                    Created: {new Date(test.createdAt).toLocaleDateString()}
                    {test.folderName && (
                      <div className="mt-1">
                        📁 Folder: <span className="font-medium">{test.folderName}</span>
                      </div>
                    )}
                  </div>

                  {/* Folder Management */}
                  <div className="mb-3">
                    <select
                      value={test.folderId || ''}
                      onChange={(e) => moveTestToFolder(test.id, e.target.value || null)}
                      className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                    >
                      <option value="">📂 Move to folder...</option>
                      <option value="">🏠 Root (No folder)</option>
                      {folders.map(folder => (
                        <option key={folder.id} value={folder.id}>
                          📁 {folder.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-1 mb-2">
                    <Link
                      href={`/admin/studio/tests/${(test as any).publicCode || test.id}`}
                      className="flex-1 px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 text-center"
                    >
                      View
                    </Link>
                    {(test as any).publicCode && (
                      <Link
                        href={`/test/${(test as any).publicCode}`}
                        className="flex-1 px-2 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 text-center"
                      >
                        Test
                      </Link>
                    )}
                  </div>

                  <div className="flex gap-1 mb-1">
                    <button
                      onClick={() => handleEditTest(test)}
                      className="flex-1 px-2 py-1 bg-yellow-600 text-white text-xs rounded hover:bg-yellow-700"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => handleEditQuestions(test)}
                      className="flex-1 px-2 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700"
                    >
                      📝 Questions
                    </button>
                  </div>

                  {canDelete && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleDeleteTest(test)}
                        className="w-full px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Folder Modal */}
      {showCreateFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Create New Folder</h3>
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4"
                onKeyPress={(e) => e.key === 'Enter' && createFolder()}
              />
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowCreateFolder(false)
                    setNewFolderName('')
                  }}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={createFolder}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Test Modal */}
      {showEditModal && editingTest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Edit Test: {editingTest.title}</h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                    <input
                      type="number"
                      value={editForm.duration}
                      onChange={(e) => setEditForm({ ...editForm, duration: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Total Marks</label>
                    <input
                      type="number"
                      value={editForm.totalMarks}
                      onChange={(e) => setEditForm({ ...editForm, totalMarks: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Folder</label>
                  <select
                    value={editForm.folderId}
                    onChange={(e) => setEditForm({ ...editForm, folderId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">No folder (Root)</option>
                    {folders.map(folder => (
                      <option key={folder.id} value={folder.id}>{folder.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-4">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={editForm.isFree}
                      onChange={(e) => setEditForm({ ...editForm, isFree: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm">Free Access</span>
                  </label>

                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={editForm.isActive}
                      onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm">Active</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowEditModal(false)
                    setEditingTest(null)
                  }}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingTest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-red-600 mb-4">⚠️ Delete Test</h3>
              <p className="text-gray-700 mb-4">
                Are you sure you want to delete &ldquo;<strong>{deletingTest.title}</strong>&rdquo;?
              </p>
              <p className="text-sm text-red-600 mb-6">
                This action cannot be undone. All questions and test attempts will be permanently deleted.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false)
                    setDeletingTest(null)
                  }}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Delete Forever
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Questions Editing Modal */}
      {showQuestionsModal && currentTestForQuestions && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-semibold text-gray-900">
                  Edit Questions: {currentTestForQuestions.title}
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={addNewQuestion}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    ➕ Add Question
                  </button>
                  <button
                    onClick={() => {
                      setShowQuestionsModal(false)
                      setCurrentTestForQuestions(null)
                      setEditingQuestions([])
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {(() => {
                  // Group questions by section
                  const questionsBySection = new Map<string, Question[]>()
                  const sectionMap = new Map<string, Section>()

                  // Create section map
                  sections.forEach(section => {
                    sectionMap.set(section.id, section)
                  })

                  // Group questions by sectionId
                  editingQuestions.forEach(question => {
                    const sectionId = question.sectionId || 'no-section'
                    if (!questionsBySection.has(sectionId)) {
                      questionsBySection.set(sectionId, [])
                    }
                    questionsBySection.get(sectionId)!.push(question)
                  })

                  // Sort sections by order
                  const sortedSections = Array.from(questionsBySection.keys()).sort((a, b) => {
                    const sectionA = sectionMap.get(a)
                    const sectionB = sectionMap.get(b)
                    if (!sectionA && !sectionB) return 0
                    if (!sectionA) return 1
                    if (!sectionB) return -1
                    return (sectionA.order || 0) - (sectionB.order || 0)
                  })

                  return sortedSections.map((sectionId) => {
                    const sectionQuestions = questionsBySection.get(sectionId) || []
                    // Sort questions by questionNumber within section
                    const sortedQuestions = [...sectionQuestions].sort((a, b) => a.questionNumber - b.questionNumber)
                    const section = sectionMap.get(sectionId)
                    const sectionName = section?.name || 'General Questions'

                    return (
                      <div key={sectionId} className="space-y-4">
                        {/* Section Header */}
                        <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg shadow-sm p-4">
                          <h3 className="text-lg font-bold">{sectionName}</h3>
                          <p className="text-sm text-blue-100 mt-1">
                            {sectionQuestions.length} {sectionQuestions.length === 1 ? 'question' : 'questions'}
                          </p>
                        </div>

                        {/* Questions in this Section */}
                        {sortedQuestions.map((question, localIndex) => {
                          // Question number starts from 1 for each section
                          const questionNumberInSection = localIndex + 1
                          // Find the global index for state updates
                          const globalIndex = editingQuestions.findIndex(q => q.id === question.id)

                          return (
                            <div key={question.id} className="border border-gray-200 rounded-lg p-4">
                              <div className="flex justify-between items-start mb-4">
                                <h4 className="font-medium text-gray-900">Question {questionNumberInSection}</h4>
                                <button
                                  onClick={() => deleteQuestion(question.id)}
                                  className="px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                                >
                                  🗑️ Delete
                                </button>
                              </div>

                              <div className="space-y-4">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">Question Text</label>
                                  <textarea
                                    value={question.questionText}
                                    onChange={(e) => {
                                      const updated = [...editingQuestions]
                                      if (globalIndex !== -1) {
                                        updated[globalIndex].questionText = e.target.value
                                        setEditingQuestions(updated)
                                      }
                                    }}
                                    onBlur={() => updateQuestion(question.id, { questionText: question.questionText })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    rows={3}
                                  />
                                  <div className="mt-2">
                                    {question.questionImage ? (
                                      <div className="relative group">
                                        <img
                                          key={`question-img-${question.id}-${question.questionImage}`}
                                          src={question.questionImage}
                                          alt="Question"
                                          className="max-w-full h-auto rounded-lg border border-gray-300"
                                          style={{ maxHeight: '400px', objectFit: 'contain' }}
                                        />
                                        <label className="absolute top-2 right-2 bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity text-sm flex items-center gap-1">
                                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                          </svg>
                                          {uploadingImage === `question-${question.id}` ? 'Uploading...' : 'Edit Image'}
                                          <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                              const file = e.target.files?.[0]
                                              if (file) {
                                                handleImageUpload(file, question.id, 'question')
                                              }
                                            }}
                                            disabled={uploadingImage === `question-${question.id}`}
                                          />
                                        </label>
                                      </div>
                                    ) : (
                                      <label className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-sm text-gray-600 hover:text-gray-800 transition-colors">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        {uploadingImage === `question-${question.id}` ? 'Uploading...' : 'Add Image'}
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0]
                                            if (file) {
                                              handleImageUpload(file, question.id, 'question')
                                            }
                                          }}
                                          disabled={uploadingImage === `question-${question.id}`}
                                        />
                                      </label>
                                    )}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                  {['A', 'B', 'C', 'D'].map((option) => {
                                    const optionKey = `option${option}` as keyof Question;
                                    const optionImageKey = `option${option}Image` as keyof Question;
                                    const optionText = question[optionKey] as string;
                                    const optionImage = question[optionImageKey] as string | undefined;

                                    return (
                                      <div key={option}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Option {option}</label>
                                        <input
                                          type="text"
                                          value={optionText}
                                          onChange={(e) => {
                                            const updated = [...editingQuestions]
                                            if (globalIndex !== -1) {
                                              updated[globalIndex] = { ...updated[globalIndex], [optionKey]: e.target.value }
                                              setEditingQuestions(updated)
                                            }
                                          }}
                                          onBlur={() => updateQuestion(question.id, { [optionKey]: optionText })}
                                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-2"
                                        />
                                        <div className="mt-2">
                                          {optionImage ? (
                                            <div className="relative group">
                                              <img
                                                key={`option-img-${question.id}-${option}-${optionImage}`}
                                                src={optionImage}
                                                alt={`Option ${option}`}
                                                className="max-w-full h-auto rounded-lg border border-gray-300"
                                                style={{ maxHeight: '200px', objectFit: 'contain' }}
                                              />
                                              <label className="absolute top-2 right-2 bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity text-sm flex items-center gap-1">
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                </svg>
                                                {uploadingImage === `option-${question.id}-${option}` ? 'Uploading...' : 'Edit Image'}
                                                <input
                                                  type="file"
                                                  accept="image/*"
                                                  className="hidden"
                                                  onChange={(e) => {
                                                    const file = e.target.files?.[0]
                                                    if (file) {
                                                      handleImageUpload(file, question.id, 'option', option)
                                                    }
                                                  }}
                                                  disabled={uploadingImage === `option-${question.id}-${option}`}
                                                />
                                              </label>
                                            </div>
                                          ) : (
                                            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-xs text-gray-600 hover:text-gray-800 transition-colors">
                                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                              </svg>
                                              {uploadingImage === `option-${question.id}-${option}` ? 'Uploading...' : 'Add Image'}
                                              <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                  const file = e.target.files?.[0]
                                                  if (file) {
                                                    handleImageUpload(file, question.id, 'option', option)
                                                  }
                                                }}
                                                disabled={uploadingImage === `option-${question.id}-${option}`}
                                              />
                                            </label>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Correct Answer</label>
                                    <select
                                      value={question.correctOption}
                                      onChange={(e) => {
                                        const updated = [...editingQuestions]
                                        if (globalIndex !== -1) {
                                          updated[globalIndex].correctOption = e.target.value
                                          setEditingQuestions(updated)
                                        }
                                        updateQuestion(question.id, { correctOption: e.target.value })
                                      }}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    >
                                      <option value="A">A</option>
                                      <option value="B">B</option>
                                      <option value="C">C</option>
                                      <option value="D">D</option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Marks</label>
                                    <input
                                      type="number"
                                      value={question.marks}
                                      onChange={(e) => {
                                        const updated = [...editingQuestions]
                                        if (globalIndex !== -1) {
                                          updated[globalIndex].marks = parseInt(e.target.value) || 1
                                          setEditingQuestions(updated)
                                        }
                                      }}
                                      onBlur={() => updateQuestion(question.id, { marks: question.marks })}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                      min="1"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">Explanation (Optional)</label>
                                  <textarea
                                    value={question.explanation || ''}
                                    onChange={(e) => {
                                      const updated = [...editingQuestions]
                                      if (globalIndex !== -1) {
                                        updated[globalIndex].explanation = e.target.value
                                        setEditingQuestions(updated)
                                      }
                                    }}
                                    onBlur={() => updateQuestion(question.id, { explanation: question.explanation })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    rows={2}
                                    placeholder="Enter explanation for the correct answer..."
                                  />
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })
                })()}

                {editingQuestions.length === 0 && (
                  <div className="text-center py-8">
                    <p className="text-gray-500 mb-4">No questions found in this test.</p>
                    <button
                      onClick={addNewQuestion}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Add First Question
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
