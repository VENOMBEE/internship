"use client"

import Image from 'next/image'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useExamSecurity } from '../../../hooks/useExamSecurity'

export default function SymbolsPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const code = (params.code as string) || ''
  const [agreed, setAgreed] = useState(false)
  const [language, setLanguage] = useState('en')
  
  // Get interface parameter from URL
  const interfaceParam = searchParams.get('interface')

  // Apply exam security restrictions
  useExamSecurity()

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl ml-6 mr-auto px-4 py-6 pb-28">
        <div className="bg-white rounded border border-gray-300">
          <div className="px-4 py-2.5 border-b border-[#b9a981] rounded-t flex items-center bg-[#e7dfcf]">
            <span className="text-sm font-semibold text-[#332b16]">Symbols and Actions</span>
          </div>

          <div className="p-4 flex justify-center">
            <div className="border border-gray-300 bg-white">
              <Image
                src="/images/instructions-symbols.png"
                alt="Symbols Reference"
                width={900}
                height={520}
                className="object-contain"
                priority
              />
            </div>
          </div>

          {/* Controls moved to fixed footer */}
        </div>
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-white/95 border-t border-gray-200 backdrop-blur">
        <div className="w-full px-3 md:px-6 py-2 flex items-stretch justify-between gap-4 min-h-[72px]">
          {/* Left column: Language + Agreement + Back */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-sm font-semibold text-gray-900">Select Test Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded text-sm bg-white"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
            <label className="flex items-start gap-2 text-sm text-gray-800 leading-6">
              <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                I have read all the instructions carefully and have understood them. I agree not to cheat or use unfair means in this examination. I understand that using unfair means of any sort for my own or someone else’s advantage will lead to my immediate disqualification. The decision of Sarkari Parcha will be final in these matters and cannot be appealed.
              </span>
            </label>
            <div className="mt-3">
              <button
                onClick={() => router.back()}
                className="px-5 py-2 rounded bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600"
              >
                Back
              </button>
            </div>
          </div>
          {/* Right column: Start button aligned extreme right */}
          <div className="shrink-0 flex items-end justify-end self-stretch">
            <button
              onClick={() => {
                // Preserve live and examId query parameters from URL
                const live = searchParams.get('live')
                const examId = searchParams.get('examId')
                
                // Build query parameters
                const params = new URLSearchParams()
                if (live) params.set('live', live)
                if (examId) params.set('examId', examId)
                // Only pass interface parameter if it's explicitly set to 'eduquity'
                if (interfaceParam === 'eduquity') {
                  params.set('interface', interfaceParam)
                }
                
                const testUrl = params.toString()
                  ? `/test/${code}?${params.toString()}`
                  : `/test/${code}`;
                router.push(testUrl);
              }}
              className="px-5 py-2 rounded bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
              disabled={!agreed}
            >
              Start Test
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}


