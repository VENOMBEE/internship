'use client'

import { useState, useRef, useEffect } from 'react'
import { parsePYQFilename, ParsedFilename, parsePYQBatch } from '@/lib/pyq-filename-parser'

interface Category {
    id: string
    name: string
}

interface ExamName {
    id: string
    name: string
    categoryId: string
}

interface FilePreview {
    file: File
    parsed: ParsedFilename
    editedName: string
    selected: boolean
}

interface FileStatus {
    filename: string
    parsedInfo?: ParsedFilename
    status: 'pending' | 'processing' | 'success' | 'failed'
    testId: string | null
    questionsCount: number
    error: string | null
    processingTime: number | null
}

interface BatchReport {
    batchId: string
    createdAt: string
    totalFiles: number
    successful: number
    failed: number
    pending: number
    files: FileStatus[]
}

type UploadMode = 'select' | 'preview' | 'uploading' | 'complete'

export default function BulkPYQUploader({
    categories,
    examNames
}: {
    categories: Category[]
    examNames: ExamName[]
}) {
    const [mode, setMode] = useState<UploadMode>('select')
    const [selectedCategoryId, setSelectedCategoryId] = useState('')
    const [selectedExamNameId, setSelectedExamNameId] = useState('')
    const [files, setFiles] = useState<FilePreview[]>([])
    const [batchReport, setBatchReport] = useState<BatchReport | null>(null)
    const [error, setError] = useState('')
    const [uploadProgress, setUploadProgress] = useState(0)

    // Filter & Sort State
    const [filterText, setFilterText] = useState('')
    const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')
    const [sortConfig, setSortConfig] = useState<{
        key: 'original' | 'generated' | 'confidence'
        direction: 'asc' | 'desc'
    }>({ key: 'confidence', direction: 'asc' })

    const fileInputRef = useRef<HTMLInputElement>(null)
    const folderInputRef = useRef<HTMLInputElement>(null)

    const availableExamNames = selectedCategoryId
        ? examNames.filter(en => en.categoryId === selectedCategoryId)
        : []

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || [])
        const docxFiles = selectedFiles.filter(f =>
            f.name.toLowerCase().endsWith('.docx') || f.name.toLowerCase().endsWith('.doc')
        )

        if (docxFiles.length === 0) {
            setError('No .docx or .doc files found')
            return
        }

        const previews: FilePreview[] = docxFiles.map(file => {
            const parsed = parsePYQFilename(file.name)
            return {
                file,
                parsed,
                editedName: parsed.generatedName,
                selected: true
            }
        })

        setFiles(previews)
        setMode('preview')
        setError('')
    }

    const toggleFileSelection = (index: number) => {
        setFiles(prev => prev.map((f, i) =>
            i === index ? { ...f, selected: !f.selected } : f
        ))
    }

    const updateEditedName = (index: number, name: string) => {
        setFiles(prev => prev.map((f, i) => {
            if (i !== index) return f

            // Recalculate confidence based on new name
            // We strip extension in parser, so we can pass name as is if it doesn't have one, 
            // or just rely on parser's smarts. The parser expects filename-like structure.
            const reParsed = parsePYQFilename(name + '.docx') // Append dummy ext to help parser if needed, though clean names work too

            return {
                ...f,
                editedName: name,
                parsed: {
                    ...f.parsed,
                    confidence: reParsed.confidence
                }
            }
        }))
    }

    // Filter Logic
    const filteredFiles = files
        .map((f, i) => ({ ...f, originalIndex: i })) // Keep track of original index
        .filter(f => {
            const matchesText =
                f.file.name.toLowerCase().includes(filterText.toLowerCase()) ||
                f.editedName.toLowerCase().includes(filterText.toLowerCase())

            if (!matchesText) return false

            if (confidenceFilter === 'high') return f.parsed.confidence >= 80
            if (confidenceFilter === 'medium') return f.parsed.confidence >= 50 && f.parsed.confidence < 80
            if (confidenceFilter === 'low') return f.parsed.confidence < 50
            return true
        })

    // Sort Logic
    const sortedFiles = [...filteredFiles].sort((a, b) => {
        let valA: any = ''
        let valB: any = ''

        switch (sortConfig.key) {
            case 'original':
                valA = a.file.name
                valB = b.file.name
                break
            case 'generated':
                valA = a.editedName
                valB = b.editedName
                break
            case 'confidence':
                valA = a.parsed.confidence
                valB = b.parsed.confidence
                break
        }

        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
    })

    const handleSort = (key: typeof sortConfig.key) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
        }))
    }

    // Select/Deselect visible filtered files
    const selectAll = () => {
        const visibleIndices = new Set(filteredFiles.map(f => f.originalIndex))
        setFiles(prev => prev.map((f, i) =>
            visibleIndices.has(i) ? { ...f, selected: true } : f
        ))
    }

    const deselectAll = () => {
        const visibleIndices = new Set(filteredFiles.map(f => f.originalIndex))
        setFiles(prev => prev.map((f, i) =>
            visibleIndices.has(i) ? { ...f, selected: false } : f
        ))
    }

    const handleUpload = async () => {
        const selectedFiles = files.filter(f => f.selected)
        if (selectedFiles.length === 0) {
            setError('Please select at least one file')
            return
        }

        if (!selectedCategoryId || !selectedExamNameId) {
            setError('Please select category and exam type')
            return
        }

        setMode('uploading')
        setUploadProgress(0)
        setError('')

        try {
            const formData = new FormData()
            formData.append('categoryId', selectedCategoryId)
            formData.append('examNameId', selectedExamNameId)

            selectedFiles.forEach(f => {
                formData.append('files', f.file)
            })

            // Send metadata (edited names)
            const metadata = selectedFiles.map(f => ({
                originalName: f.file.name,
                editedName: f.editedName
            }))
            formData.append('fileMetadata', JSON.stringify(metadata))

            const response = await fetch('/api/admin/pyq-bulk-upload', {
                method: 'POST',
                body: formData
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Upload failed')
            }

            setBatchReport(data.report)
            setMode('complete')

        } catch (err: any) {
            setError(err.message || 'Upload failed')
            setMode('preview')
        }
    }

    const handleDeleteTest = async (testId: string) => {
        if (!batchReport || !confirm('Are you sure you want to delete this test?')) return

        try {
            const response = await fetch(
                `/api/admin/pyq-bulk-upload?batchId=${batchReport.batchId}&testId=${testId}`,
                { method: 'DELETE' }
            )
            const data = await response.json()

            if (!response.ok) throw new Error(data.error)

            setBatchReport(data.report)
        } catch (err: any) {
            setError(err.message)
        }
    }

    const handleDeleteBatch = async () => {
        if (!batchReport) return
        if (!confirm(`Are you sure you want to delete ALL ${batchReport.successful} tests from this batch? This cannot be undone.`)) return

        try {
            const response = await fetch(
                `/api/admin/pyq-bulk-upload?batchId=${batchReport.batchId}`,
                { method: 'DELETE' }
            )
            const data = await response.json()

            if (!response.ok) throw new Error(data.error)

            // Reset to initial state
            setBatchReport(null)
            setFiles([])
            setMode('select')
            alert(data.message)
        } catch (err: any) {
            setError(err.message)
        }
    }

    const getStatusBadge = (status: string) => {
        const styles: Record<string, string> = {
            pending: 'bg-gray-100 text-gray-600',
            processing: 'bg-blue-100 text-blue-600 animate-pulse',
            success: 'bg-green-100 text-green-600',
            failed: 'bg-red-100 text-red-600'
        }
        return styles[status] || styles.pending
    }

    const getConfidenceBadge = (confidence: number) => {
        if (confidence >= 80) return 'bg-green-100 text-green-700'
        if (confidence >= 50) return 'bg-yellow-100 text-yellow-700'
        return 'bg-red-100 text-red-700'
    }

    const [reportSortConfig, setReportSortConfig] = useState<{
        key: 'filename' | 'generated' | 'status' | 'questions' | 'time'
        direction: 'asc' | 'desc'
    }>({ key: 'filename', direction: 'asc' })

    const handleReportSort = (key: typeof reportSortConfig.key) => {
        setReportSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
        }))
    }

    const sortedReportFiles = batchReport ? [...batchReport.files].sort((a, b) => {
        let valA: any = ''
        let valB: any = ''

        switch (reportSortConfig.key) {
            case 'filename':
                valA = a.filename
                valB = b.filename
                break
            case 'generated':
                valA = a.parsedInfo?.generatedName || ''
                valB = b.parsedInfo?.generatedName || ''
                break
            case 'status':
                valA = a.status
                valB = b.status
                break
            case 'questions':
                valA = a.questionsCount
                valB = b.questionsCount
                break
            case 'time':
                valA = a.processingTime || 0
                valB = b.processingTime || 0
                break
        }

        if (valA < valB) return reportSortConfig.direction === 'asc' ? -1 : 1
        if (valA > valB) return reportSortConfig.direction === 'asc' ? 1 : -1
        return 0
    }) : []

    const selectedCategory = categories.find(c => c.id === selectedCategoryId)
    const selectedExamName = examNames.find(e => e.id === selectedExamNameId)

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold">Bulk Upload PYQs</h2>
                {mode !== 'select' && (
                    <button
                        onClick={() => {
                            setMode('select')
                            setFiles([])
                            setBatchReport(null)
                            setError('')
                        }}
                        className="text-sm text-blue-600 hover:text-blue-700"
                    >
                        ← Start Over
                    </button>
                )}
            </div>

            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                    {error}
                </div>
            )}

            {/* Step 1: Select Category & Exam Type */}
            {mode === 'select' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                            <select
                                value={selectedCategoryId}
                                onChange={(e) => {
                                    setSelectedCategoryId(e.target.value)
                                    setSelectedExamNameId('')
                                }}
                                className="w-full px-3 py-2 border rounded-lg"
                            >
                                <option value="">Select category</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Exam Type *</label>
                            <select
                                value={selectedExamNameId}
                                onChange={(e) => setSelectedExamNameId(e.target.value)}
                                disabled={!selectedCategoryId}
                                className="w-full px-3 py-2 border rounded-lg disabled:bg-gray-50"
                            >
                                <option value="">{selectedCategoryId ? 'Select exam type' : 'Select category first'}</option>
                                {availableExamNames.map(e => (
                                    <option key={e.id} value={e.id}>{e.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pt-4 border-t">
                        <p className="text-sm text-gray-600 mb-3">Choose how to upload files:</p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => folderInputRef.current?.click()}
                                disabled={!selectedCategoryId || !selectedExamNameId}
                                className="flex-1 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <div className="text-center">
                                    <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                                    </svg>
                                    <span className="font-medium">Upload Folder</span>
                                    <p className="text-xs text-gray-500 mt-1">Select entire folder</p>
                                </div>
                            </button>

                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={!selectedCategoryId || !selectedExamNameId}
                                className="flex-1 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                <div className="text-center">
                                    <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <span className="font-medium">Select Files</span>
                                    <p className="text-xs text-gray-500 mt-1">Choose individual files</p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Hidden file inputs */}
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".docx,.doc"
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                    <input
                        ref={folderInputRef}
                        type="file"
                        // @ts-ignore - webkitdirectory is not in types
                        webkitdirectory=""
                        multiple
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    <div className="p-4 bg-blue-50 rounded-lg">
                        <h4 className="text-sm font-medium text-blue-800 mb-2">Default Settings (Auto-applied)</h4>
                        <div className="grid grid-cols-2 gap-2 text-xs text-blue-700">
                            <div>• Test Mode: <strong>Sectional</strong></div>
                            <div>• Duration: <strong>30 minutes</strong></div>
                            <div>• Correct: <strong>+2 marks</strong></div>
                            <div>• Wrong: <strong>-0.5 marks</strong></div>
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Preview & Edit */}
            {mode === 'preview' && (
                <div className="space-y-4">
                    {/* Filters & Sorting Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg border">
                        <div className="flex items-center gap-4 flex-1">
                            <div className="relative flex-1 max-w-xs">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                                    🔍
                                </span>
                                <input
                                    type="text"
                                    placeholder="Filter by name..."
                                    value={filterText}
                                    onChange={(e) => setFilterText(e.target.value)}
                                    className="pl-9 w-full px-3 py-2 text-sm border rounded-lg"
                                />
                            </div>
                            <div className="flex gap-2">
                                <select
                                    value={confidenceFilter}
                                    onChange={(e) => setConfidenceFilter(e.target.value as any)}
                                    className="px-3 py-2 text-sm border rounded-lg bg-white"
                                >
                                    <option value="all">All Confidence</option>
                                    <option value="high">High (80%+)</option>
                                    <option value="medium">Medium (50-79%)</option>
                                    <option value="low">Low (&lt;50%)</option>
                                </select>
                            </div>
                        </div>
                        <div className="text-sm text-gray-500">
                            Showing {filteredFiles.length} of {files.length} files
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-sm text-gray-600">
                                {files.filter(f => f.selected).length} files selected for upload
                            </span>
                            <div className="text-xs text-gray-500 mt-1">
                                Uploading to: <strong>{selectedCategory?.name}</strong> → <strong>{selectedExamName?.name}</strong>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={selectAll} className="text-xs text-blue-600 hover:underline">Select All Filtered</button>
                            <button onClick={deselectAll} className="text-xs text-gray-500 hover:underline">Deselect All Filtered</button>
                        </div>
                    </div>

                    <div className="max-h-[600px] overflow-auto border rounded-lg">
                        <table className="w-full text-sm relative">
                            <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                                <tr>
                                    <th className="w-8 p-3"></th>
                                    <th
                                        className="w-1/3 text-left p-3 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleSort('original')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Original Filename
                                            {sortConfig.key === 'original' && (
                                                <span>{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                                            )}
                                        </div>
                                    </th>
                                    <th
                                        className="w-1/2 text-left p-3 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleSort('generated')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Generated Test Name
                                            {sortConfig.key === 'generated' && (
                                                <span>{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                                            )}
                                        </div>
                                    </th>
                                    <th
                                        className="w-28 text-center p-3 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleSort('confidence')}
                                    >
                                        <div className="flex items-center justify-center gap-1">
                                            Confidence
                                            {sortConfig.key === 'confidence' && (
                                                <span>{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                                            )}
                                        </div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {sortedFiles.map((file) => (
                                    <tr key={file.originalIndex} className={`group hover:bg-slate-50 ${!file.selected ? 'opacity-50' : ''}`}>
                                        <td className="p-3 text-center">
                                            <input
                                                type="checkbox"
                                                checked={file.selected}
                                                onChange={() => toggleFileSelection(file.originalIndex)}
                                                className="rounded cursor-pointer"
                                            />
                                        </td>
                                        <td className="p-3">
                                            <div className="font-mono text-xs text-gray-600 break-all whitespace-normal pr-4">
                                                {file.file.name}
                                            </div>
                                            {file.parsed.warnings.length > 0 && (
                                                <div className="text-xs text-amber-600 mt-1">
                                                    ⚠ {file.parsed.warnings[0]}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-3">
                                            <input
                                                type="text"
                                                value={file.editedName}
                                                onChange={(e) => updateEditedName(file.originalIndex, e.target.value)}
                                                disabled={!file.selected}
                                                className="w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all"
                                            />
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${getConfidenceBadge(file.parsed.confidence)}`}>
                                                {file.parsed.confidence}%
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            onClick={() => setMode('select')}
                            className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                        >
                            Back
                        </button>
                        <button
                            onClick={handleUpload}
                            disabled={files.filter(f => f.selected).length === 0}
                            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 shadow-sm"
                        >
                            Upload {files.filter(f => f.selected).length} Files
                        </button>
                    </div>
                </div>
            )}

            {/* Step 3: Uploading */}
            {mode === 'uploading' && (
                <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-4"></div>
                    <h3 className="text-lg font-medium">Uploading & Processing Files...</h3>
                    <p className="text-sm text-gray-600 mt-2">This may take a few minutes. Please don't close this page.</p>
                </div>
            )}

            {/* Step 4: Complete - Detailed Report */}
            {mode === 'complete' && batchReport && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="font-medium">Batch Upload Complete</h3>
                            <p className="text-xs text-gray-500">Batch ID: {batchReport.batchId}</p>
                        </div>
                        <div className="flex gap-2">
                            <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-sm">
                                {batchReport.successful} Success
                            </span>
                            <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm">
                                {batchReport.failed} Failed
                            </span>
                        </div>
                    </div>

                    <div className="max-h-[350px] overflow-auto border rounded-lg">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 sticky top-0">
                                <tr>
                                    <th
                                        className="w-1/3 text-left p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleReportSort('filename')}
                                    >
                                        Original Filename {reportSortConfig.key === 'filename' && (reportSortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="w-1/3 text-left p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleReportSort('generated')}
                                    >
                                        Generated Test Name {reportSortConfig.key === 'generated' && (reportSortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="w-20 text-center p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleReportSort('status')}
                                    >
                                        Status {reportSortConfig.key === 'status' && (reportSortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="w-16 text-center p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleReportSort('questions')}
                                    >
                                        Qs {reportSortConfig.key === 'questions' && (reportSortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th
                                        className="w-16 text-center p-2 cursor-pointer hover:bg-gray-100"
                                        onClick={() => handleReportSort('time')}
                                    >
                                        Time {reportSortConfig.key === 'time' && (reportSortConfig.direction === 'asc' ? '↑' : '↓')}
                                    </th>
                                    <th className="w-16 text-center p-2">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedReportFiles.map((file, idx) => (
                                    <tr key={idx} className="border-t">
                                        <td className="p-2 align-top">
                                            <div className="font-mono text-xs text-gray-600 break-all whitespace-normal pr-2">
                                                {file.filename}
                                            </div>
                                            {file.error && (
                                                <div className="text-xs text-red-600 mt-1 break-words">
                                                    ❌ {file.error}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-2 align-top">
                                            <div className="text-xs font-medium text-gray-800 break-words whitespace-normal pr-2">
                                                {file.parsedInfo?.generatedName || '-'}
                                            </div>
                                        </td>
                                        <td className="p-2 text-center">
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadge(file.status)}`}>
                                                {file.status}
                                            </span>
                                        </td>
                                        <td className="p-2 text-center text-gray-600">
                                            {file.questionsCount || '-'}
                                        </td>
                                        <td className="p-2 text-center text-xs text-gray-500">
                                            {file.processingTime ? `${(file.processingTime / 1000).toFixed(1)}s` : '-'}
                                        </td>
                                        <td className="p-2 text-center">
                                            {file.testId && (
                                                <button
                                                    onClick={() => handleDeleteTest(file.testId!)}
                                                    className="text-xs text-red-600 hover:text-red-700 hover:underline"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t">
                        <button
                            onClick={handleDeleteBatch}
                            className="px-4 py-2 text-red-600 border border-red-300 rounded-lg hover:bg-red-50"
                        >
                            🗑️ Delete Entire Batch
                        </button>
                        <button
                            onClick={() => {
                                setMode('select')
                                setFiles([])
                                setBatchReport(null)
                            }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            Upload More Files
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
