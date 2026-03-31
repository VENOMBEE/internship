import { useState, useEffect } from 'react'
import { parsePYQFilename } from '@/lib/pyq-filename-parser'

interface MockTest {
    id: string
    title: string
    examNameId: string | null
    categoryId: string | null
    createdAt: string
    testMode: string
    questionsCount: number
    // Simplified for parser use
}

interface TestGroup {
    id: string
    key: string
    category: string
    examType: string
    date: string
    shift: string
    sections: {
        reasoning?: MockTest
        awareness?: MockTest
        quant?: MockTest
        english?: MockTest
        other: MockTest[]
    }
    isComplete: boolean
    generatedTitle: string
}

export default function SmartTestAssembler() {
    const [loading, setLoading] = useState(true)
    const [tests, setTests] = useState<MockTest[]>([])
    const [groups, setGroups] = useState<TestGroup[]>([])
    const [mergingId, setMergingId] = useState<string | null>(null)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    useEffect(() => {
        fetchTests()
    }, [])

    const fetchTests = async () => {
        try {
            setLoading(true)
            const res = await fetch('/api/admin/studio/tests?mode=sectional&type=pyq')
            if (!res.ok) {
                const errText = await res.text()
                throw new Error(`Failed to fetch tests: ${res.status} ${res.statusText} - ${errText}`)
            }
            const data = await res.json()
            setTests(data.tests)
            groupTests(data.tests)
        } catch (err: any) {
            setError(err.message || 'Error loading sectional tests')
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    const groupTests = (rawTests: MockTest[]) => {
        const buckets = new Map<string, TestGroup>()

        rawTests.forEach(test => {
            const parsed = parsePYQFilename(test.title)

            // Skip if crucial info is missing (Shift is optional now)
            if (!parsed.category || !parsed.examType || !parsed.date) return

            const shift = parsed.shift || 'Default Shift'

            // Create a unique key for grouping: "SSC_CGL_26 Sep 2023_Shift 1"
            const key = `${parsed.category}_${parsed.examType}_${parsed.date}_${shift}`

            if (!buckets.has(key)) {
                buckets.set(key, {
                    id: key,
                    key,
                    category: parsed.category,
                    examType: parsed.examType,
                    date: parsed.date,
                    shift: shift,
                    sections: { other: [] },
                    isComplete: false,
                    generatedTitle: `${parsed.category} ${parsed.examType} ${parsed.date} ${parsed.shift ? parsed.shift : ''}`.trim()
                })
            }

            const group = buckets.get(key)!

            // Normalize section name for matching
            const sectionName = parsed.section?.toLowerCase() || ''

            if (sectionName.includes('reasoning') || sectionName.includes('general intelligence')) {
                group.sections.reasoning = test
            } else if (sectionName.includes('awareness') || sectionName.includes('gk') || sectionName.includes('general knowledge')) {
                group.sections.awareness = test
            } else if (sectionName.includes('quant') || sectionName.includes('math') || sectionName.includes('aptitude')) {
                group.sections.quant = test
            } else if (sectionName.includes('english') || sectionName.includes('comprehension')) {
                group.sections.english = test
            } else {
                group.sections.other.push(test)
            }
        })

        // Check completeness
        const processedGroups = Array.from(buckets.values()).map(g => ({
            ...g,
            isComplete: !!(g.sections.reasoning && g.sections.awareness && g.sections.quant && g.sections.english)
        })).sort((a, b) => {
            // Sort complete first, then by date (not parsed date object, just string for now)
            if (a.isComplete === b.isComplete) return a.generatedTitle.localeCompare(b.generatedTitle)
            return a.isComplete ? -1 : 1
        })

        setGroups(processedGroups)
    }

    const handleMerge = async (group: TestGroup) => {
        const sectionCount = Object.values(group.sections).filter(v => v && !Array.isArray(v)).length
        if (!confirm(`Are you sure you want to merge ${sectionCount} sections into a Full Mock Test?\n\nTarget: ${group.generatedTitle}`)) {
            return
        }

        setMergingId(group.id)
        setError('')
        setSuccess('')

        try {
            const payload = {
                title: group.generatedTitle,
                categoryId: group.sections.reasoning?.categoryId || group.sections.quant?.categoryId, // Fallback
                examNameId: group.sections.reasoning?.examNameId || group.sections.quant?.examNameId,
                sections: {
                    reasoning: group.sections.reasoning?.id,
                    awareness: group.sections.awareness?.id,
                    quant: group.sections.quant?.id,
                    english: group.sections.english?.id
                }
            }

            const res = await fetch('/api/admin/test-assembler', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })

            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Merge failed')

            setSuccess(`Successfully merged: ${data.test.title}`)
            // Optionally remove group or mark as merged?
            // tailored user experience: maybe just show success notification
        } catch (err: any) {
            setError(err.message || 'Failed to merge tests')
        } finally {
            setMergingId(null)
        }
    }

    if (loading) return <div className="p-8 text-center text-gray-500">Loading sectional tests...</div>

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="mb-6">
                <h2 className="text-lg font-semibold">Smart Test Assembler</h2>
                <p className="text-sm text-gray-600 mt-1">
                    Automatically groups sectional PYQs into full mock tests.
                    Found {groups.length} potential groups from {tests.length} sectional tests.
                </p>
                {/* Legend */}
                <div className="flex gap-4 mt-3 text-xs">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span> Ready to Merge</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Partial</span>
                </div>
            </div>

            {error && (
                <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-200 flex justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError('')} className="text-red-400">✕</button>
                </div>
            )}

            {success && (
                <div className="mb-4 p-3 bg-green-50 text-green-600 rounded-lg text-sm border border-green-200 flex justify-between">
                    <span>{success}</span>
                    <button onClick={() => setSuccess('')} className="text-green-400">✕</button>
                </div>
            )}

            <div className="space-y-4">
                {groups.length === 0 && (
                    <div className="text-center py-10 bg-gray-50 rounded-lg text-gray-500">
                        No groupings found. Upload sectional PYQs with compliant names (e.g., "SSC CGL 26 Sept 2023 Shift 1 Reasoning").
                    </div>
                )}

                {groups.map(group => (
                    <div key={group.id} className={`border rounded-lg p-4 transition-all ${group.isComplete ? 'bg-green-50/30 border-green-200' : 'bg-white border-gray-200'}`}>
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${group.isComplete ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                    {Object.values(group.sections).filter(v => v && !Array.isArray(v)).length}/4
                                </span>
                                <div>
                                    <h3 className="font-medium text-gray-900">{group.generatedTitle}</h3>
                                    <div className="flex gap-2 text-xs text-gray-500">
                                        <span>{group.category}</span>
                                        <span>•</span>
                                        <span>{group.examType}</span>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => handleMerge(group)}
                                disabled={mergingId === group.id}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${group.isComplete
                                    ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                                    : 'bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-300'
                                    }`}
                            >
                                {mergingId === group.id ? 'Merging...' : group.isComplete ? 'Merge to Full Mock' : 'Merge Partial Test'}
                            </button>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-xs">
                            <SectionSlot name="Reasoning" test={group.sections.reasoning} />
                            <SectionSlot name="Gen Awareness" test={group.sections.awareness} />
                            <SectionSlot name="Quant Aptitude" test={group.sections.quant} />
                            <SectionSlot name="English" test={group.sections.english} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

function SectionSlot({ name, test }: { name: string, test?: MockTest }) {
    return (
        <div className={`p-2 rounded border ${test ? 'bg-white border-green-200' : 'bg-gray-50 border-gray-200 border-dashed'}`}>
            <div className="text-gray-500 font-medium mb-1">{name}</div>
            {test ? (
                <div className="" title={test.title}>
                    <div className="text-gray-900 truncate font-medium flex items-center gap-1">
                        <span className="text-green-600">✓</span>
                        {test.title}
                    </div>
                    <div className="text-gray-500 mt-0.5 ml-4">
                        {test.questionsCount} Qs
                    </div>
                </div>
            ) : (
                <div className="text-gray-400 italic">Missing</div>
            )}
        </div>
    )
}
