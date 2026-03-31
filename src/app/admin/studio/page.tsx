//page.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import BulkPYQUploader from './components/BulkPYQUploader'
import SmartTestAssembler from './components/SmartTestAssembler'

type UploadMode = 'single' | 'bulk'

export default function AdminStudioPage() {
  const { data: session } = useSession()
  const [recent, setRecent] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [examNames, setExamNames] = useState<any[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [isUploading, setIsUploading] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [error, setError] = useState<string>('')
  const [uploadMode, setUploadMode] = useState<UploadMode>('single')
  const [activeTab, setActiveTab] = useState<'upload' | 'assembler'>('upload')

  const [isSidebarOpen, setIsSidebarOpen] = useState(true)

  const appendLog = (line: string) => setLogs(prev => [...prev, `${new Date().toLocaleTimeString()} — ${line}`])

  useEffect(() => {
    const load = async () => {
      try {
        const [r1, r2, r3] = await Promise.all([
          fetch('/api/admin/word-upload'),
          fetch('/api/admin/exam-categories'),
          fetch('/api/admin/exam-names')
        ])
        if (r1.ok) setRecent((await r1.json()).data || [])
        if (r2.ok) setCategories((await r2.json()).categories || [])
        if (r3.ok) setExamNames((await r3.json()).examNames || [])
      } catch (e: any) {
        console.error(e)
      }
    }
    load()
  }, [])

  // Filter exam names based on selected category
  const availableExamNames = selectedCategoryId
    ? examNames.filter((en: any) => en.categoryId === selectedCategoryId)
    : []

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    const form = e.currentTarget
    const fd = new FormData(form)
    const file = fd.get('file') as File
    const categoryId = fd.get('categoryId') as string
    const testType = fd.get('testType') as string
    const testMode = fd.get('testMode') as string
    const examNameId = fd.get('examNameId') as string
    const year = fd.get('year') as string
    const isFree = fd.get('isFree') as string

    // Get exam name from selected examNameId
    const selectedExamName = examNames.find((en: any) => en.id === examNameId)
    const examName = selectedExamName?.name || ''

    // Validation for PYQ
    if (testType === 'pyq' && !year) {
      setError('Year is required for Previous Year Questions (PYQ)')
      return
    }

    try {
      appendLog(`Submitting upload: ${file?.name} (${file?.size} bytes)`)
      appendLog(`Type: ${testType}, Mode: ${testMode}, Category: ${categoryId}, Exam: ${examName}, Year: ${year || 'N/A'}, Free: ${isFree}`)
      setIsUploading(true)
      // Add testMode to form data
      fd.append('testMode', testMode)
      const res = await fetch('/api/admin/word-upload', { method: 'POST', body: fd })
      const data = await res.json()
      appendLog(`Response status=${res.status} body=${JSON.stringify(data)}`)
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      alert(`Successfully processed ${data.questionsProcessed} questions for ${testType.toUpperCase()}`)
      // refresh recent
      const r = await fetch('/api/admin/word-upload')
      if (r.ok) setRecent((await r.json()).data || [])
      form.reset()
      setSelectedCategoryId('')
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Unexpected error')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-3">
              <Link href="/admin/dashboard" className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700" aria-label="Back to Dashboard">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {/* @ts-expect-error - NextAuth session type */}
                  {session?.user?.role === 'intern' ? 'Intern Tools - Studio' : 'Admin Studio'}
                </h1>
                <p className="text-gray-600">Upload Word files and auto-create tests</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-6 relative">
        <div className="flex-1 min-w-0 transition-all duration-300">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold">Admin Studio</h1>

            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => setActiveTab('upload')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'upload' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Upload
              </button>
              <button
                onClick={() => setActiveTab('assembler')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'assembler' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Test Assembler
              </button>
            </div>
          </div>

          {activeTab === 'upload' ? (
            <div className="space-y-6">
              {/* Upload Mode Toggle */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-2 mb-4">
                <div className="flex gap-2">
                  <button
                    onClick={() => setUploadMode('single')}
                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${uploadMode === 'single'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                  >
                    Single Upload
                  </button>
                  <button
                    onClick={() => setUploadMode('bulk')}
                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${uploadMode === 'bulk'
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                  >
                    📁 Bulk PYQ Upload
                  </button>
                </div>
              </div>

              {/* Conditional Content based on mode */}
              {uploadMode === 'bulk' ? (
                <BulkPYQUploader categories={categories} examNames={examNames} />
              ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                  <h2 className="text-lg font-semibold mb-4">Upload DOCX</h2>
                  <form onSubmit={onSubmit} className="space-y-4">
                    {/* Test Type Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Test Type</label>
                      <div className="flex space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="testType"
                            value="mock"
                            defaultChecked
                            className="mr-2"
                          />
                          <span>Mock Test</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="testType"
                            value="pyq"
                            className="mr-2"
                          />
                          <span>Previous Year Questions (PYQ)</span>
                        </label>
                      </div>
                    </div>


                    {/* Test Name */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Test Name</label>
                      <input
                        name="testName"
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="e.g., SSC CGL Tier 1 English"
                      />
                    </div>

                    {/* Category */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                      <select
                        name="categoryId"
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                        value={selectedCategoryId}
                        onChange={(e) => setSelectedCategoryId(e.target.value)}
                      >
                        <option value="">Select a category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Exam Type (dropdown) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Exam Type</label>
                      <select
                        name="examNameId"
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                        disabled={!selectedCategoryId}
                      >
                        <option value="">{selectedCategoryId ? 'Select exam type' : 'Select a category first'}</option>
                        {availableExamNames.map((en: any) => (
                          <option key={en.id} value={en.id}>{en.name}</option>
                        ))}
                      </select>
                      {!selectedCategoryId && (
                        <p className="mt-1 text-xs text-gray-500">Please select a category first</p>
                      )}
                    </div>

                    {/* Year (conditional for PYQ) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Year <span className="text-xs text-gray-500">(Required for PYQ, Optional for Mock)</span>
                      </label>
                      <input
                        name="year"
                        type="number"
                        min="2000"
                        max="2030"
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="e.g., 2024"
                      />
                    </div>

                    {/* Subject/Section */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Subject/Section <span className="text-xs text-gray-500">(Optional)</span>
                      </label>
                      <input
                        name="subject"
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="e.g., English, Quantitative Aptitude, General Awareness"
                      />
                    </div>

                    {/* Free/Premium Setting */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Access Type</label>
                      <div className="space-y-2">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="isFree"
                            value="true"
                            defaultChecked
                            className="mr-2"
                          />
                          <span>Free - Accessible to all users</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="isFree"
                            value="false"
                            className="mr-2"
                          />
                          <span>Premium - Requires premium subscription</span>
                        </label>
                      </div>
                    </div>

                    {/* Full/Sectional Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Test Mode</label>
                      <div className="flex space-x-4">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="testMode"
                            value="full"
                            defaultChecked
                            className="mr-2"
                          />
                          <span>Full</span>
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="testMode"
                            value="sectional"
                            className="mr-2"
                          />
                          <span>Sectional</span>
                        </label>
                      </div>
                    </div>

                    {/* Exam Duration */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Exam Duration <span className="text-xs text-gray-500">(in minutes)</span>
                      </label>
                      <input
                        name="duration"
                        type="number"
                        min="1"
                        max="300"
                        defaultValue="30"
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="e.g., 30"
                      />
                    </div>

                    {/* Marks per Question */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Marks per Correct Answer
                        </label>
                        <input
                          name="marksPerQuestion"
                          type="number"
                          min="0"
                          max="10"
                          step="0.25"
                          defaultValue="2"
                          required
                          className="w-full px-3 py-2 border rounded-lg"
                          placeholder="e.g., 2"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Negative Marks per Wrong Answer
                        </label>
                        <input
                          name="negativeMarks"
                          type="number"
                          min="0"
                          max="10"
                          step="0.25"
                          defaultValue="0.5"
                          required
                          className="w-full px-3 py-2 border rounded-lg"
                          placeholder="e.g., 0.5"
                        />
                      </div>
                    </div>

                    {/* File Upload */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Upload DOCX File</label>
                      <input
                        type="file"
                        name="file"
                        accept=".docx"
                        required
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>

                    {error && (
                      <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
                        {error}
                      </div>
                    )}

                    <button
                      disabled={isUploading}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {isUploading ? 'Processing…' : 'Upload & Create Test'}
                    </button>
                  </form>
                  {logs.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-semibold text-gray-700 mb-2">Console</h3>
                      <div className="text-xs bg-gray-50 border rounded p-3 max-h-48 overflow-auto space-y-1">
                        {logs.map((l, i) => <div key={i} className="font-mono text-gray-700">{l}</div>)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <SmartTestAssembler />
          )}
        </div>

        {/* Collapsible Recent Tests Sidebar */}
        <div
          className={`bg-white rounded-xl shadow-sm border border-gray-100 transition-all duration-300 ease-in-out bg-white
            ${isSidebarOpen ? 'w-full lg:w-96' : 'w-12 h-fit overflow-hidden'} 
            flex flex-col
          `}
        >
          {isSidebarOpen ? (
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Recent Tests</h2>
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-1 hover:bg-gray-100 rounded text-gray-500"
                  title="Minimize sidebar"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {recent.length === 0 && (
                  <div className="text-sm text-gray-500">No recent items</div>
                )}
                {recent.map((t) => (
                  <div key={t.id} className="p-3 border rounded-lg hover:bg-slate-50 transition-colors">
                    <div className="font-medium line-clamp-2" title={t.title}>{t.title}</div>
                    <div className="text-xs text-gray-500 mt-1 flex justify-between">
                      <span>{t.category}</span>
                      <span>{t.questionsCount} Qs</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="w-full h-full p-2 flex flex-col items-center gap-4 hover:bg-blue-50 transition-colors min-h-[200px]"
              title="Expand sidebar"
            >
              <div className="mt-4 p-1 rounded-full bg-blue-100 text-blue-600">
                <svg className="w-4 h-4 transform rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                </svg>
              </div>
              <span className="text-sm font-medium text-gray-600 vertical-text" style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                Recent Tests
              </span>
            </button>
          )}
        </div>
      </div >
    </div >
  )
} 