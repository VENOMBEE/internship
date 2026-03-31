"use client"

import { useRouter, useParams, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useEffect, useMemo, useState } from 'react'
import { useExamSecurity } from '../../hooks/useExamSecurity'

interface SectionInfo { name: string; numQuestions: number; maxMarks: number }

export default function InstructionsPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const code = (params.code as string) || ''
  
  // Get interface parameter from URL
  const interfaceParam = searchParams.get('interface')

  // Apply exam security restrictions
  useExamSecurity()

  const [isProceeding, setIsProceeding] = useState(false)
  const [loading, setLoading] = useState(true)
  const [duration, setDuration] = useState<number | null>(null)
  const [totalQuestions, setTotalQuestions] = useState<number | null>(null)
  const [negativeMarking, setNegativeMarking] = useState<number | null>(null)
  const [sections, setSections] = useState<SectionInfo[]>([])
  const [testTitle, setTestTitle] = useState<string>('')

  useEffect(() => {
    if (!code) {
      router.push('/mock-tests')
      return
    }
    const load = async () => {
      try {
        // Use cache to speed up repeated loads
        const res = await fetch(`/api/mock-test/${code}`, {
          cache: 'default', // Use browser cache
          credentials: 'include'
        })
        const data = await res.json()
        if (res.ok) {
          const qs = data?.mockTest?.questions || []
          setTestTitle(data?.mockTest?.title || data?.mockTest?.name || '')
          setDuration(data?.mockTest?.duration ?? null)
          setTotalQuestions(qs.length || data?.mockTest?.totalMarks || null)
          setNegativeMarking(data?.mockTest?.negativeMarking ?? null)
          // Build sections from available data if present
          const built: SectionInfo[] = (data?.mockTest?.sections || []).map((s: any) => ({
            name: s.name,
            numQuestions: qs.filter((q: any) => q.sectionId === s.id).length,
            maxMarks: qs.filter((q: any) => q.sectionId === s.id).length
          }))
          setSections(built)
        }
      } catch (e) {
        // ignore and fall back to placeholders
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [code, router])

  const sectionCount = useMemo(() => (sections?.length || 0), [sections])

  const handleProceed = () => {
    if (!code || isProceeding) return
    setIsProceeding(true)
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
    
    const symbolsUrl = params.toString()
      ? `/instructions/${code}/symbols?${params.toString()}`
      : `/instructions/${code}/symbols`;
    router.push(symbolsUrl)
  }

  // If interface is not explicitly 'eduquity', render TCS-style instructions
  if (interfaceParam !== 'eduquity') {
    const { data: session } = useSession() as any
    return (
      <div className="min-h-screen bg-gray-50 actual-exam-ui">
        {/* Fixed header with logo and test title */}
        <div className="tb-main-header">
          <div className="w-full h-full flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/Sarkari Parcha.png" alt="Sarkari Parcha" className="h-8 w-auto ml-4 mr-3 my-1" />
            <div className="h-6 w-px bg-gray-300 mx-1" />
            <div className="text-[16px] text-gray-800 truncate">{testTitle || 'Test Instructions'}</div>
          </div>
        </div>
        <div className="w-full px-0 pt-[52px] pb-0">
          <div className="bg-white rounded border border-gray-300 p-0 relative md:mr-[250px] overflow-hidden">
            {/* Right-side student profile panel (hidden on mobile via CSS) */}
            <div className="student-profile">
              <div className="mx-auto mt-3 mb-4 w-[100px] h-[100px] rounded-full bg-[#1ebad5] flex items-center justify-center overflow-hidden shadow">
                {session?.user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={session.user.image} alt={session?.user?.name || 'User'} className="w-full h-full object-cover" />
                ) : (
                  <svg className="w-16 h-16 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                )}
              </div>
              <div className="text-[24px] font-medium text-[#333]">{session?.user?.name || 'User'}</div>
            </div>
            {/* Main instructions content (own scroll area) */}
            <div className="col-xs-12 c-test-instructions pl-4 pr-0 h-[calc(100vh-116px)] overflow-y-auto bg-white" id="bank-instructions">
              <h4 className="tcs-heading">General Instructions:</h4>
              <ol start={1}>
                <li>
                  <p>The clock will be set at the server. The countdown timer at the top right corner of screen will display the remaining time available for you to complete the examination. When the timer reaches zero, the examination will end by itself. You need not terminate the examination or submit your paper.</p>
                </li>
                <li>
                  <p>The Question Palette displayed on the right side of screen will show the status of each question using one of the following symbols:</p>
                  <ul className="que-ans-states hide-on-railway">
                    <li><span className="label" /> You have not visited the question yet.</li>
                    <li><span className="label skipped" /> You have not answered the question.</li>
                    <li><span className="label attempted" /> You have answered the question.</li>
                    <li><span className="label bookmarked" /> You have NOT answered the question, but have marked the question for review.</li>
                    <li><span className="label attempted bookmarked" /> You have answered the question, but marked it for review.</li>
                  </ul>
                  <ul className="railway-instructions-legend show-on-railway">
                    <li><span className="new-legend not-answered" /> You have not answered the question.</li>
                    <li><span className="new-legend answered" /> You have answered the question.</li>
                    <li><span className="new-legend reviewed" /> You have NOT answered the question, but have marked the question for review.</li>
                    <li><span className="new-legend reviewed-answered" /> You answered the question also marked the question for review.</li>
                  </ul>
                </li>
              </ol>
              <p>The <b>Mark For Review</b> status for a question simply indicates that you would like to look at that question again. If a question is answered, but marked for review, then the answer will be considered for evaluation unless the status is modified by the candidate.</p>
              <b>Navigating to a Question :</b>
              <ol start={3}>
                <li>
                  <p>To answer a question, do the following:</p>
                  <ol>
                    <li>Click on the question number in the Question Palette at the right of your screen to go to that numbered question directly. Note that using this option does NOT save your answer to the current question.</li>
                    <li>Click on <b>Save  Next</b> to save your answer for the current question and then go to the next question.</li>
                    <li>Click on <b>Mark for Review &amp; Next</b> to save your answer for the current question and also mark it for review , and then go to the next question.</li>
                  </ol>
                </li>
              </ol>
              <p>Note that your answer for the current question will not be saved, if you navigate to another question directly by clicking on a question number <span>without saving</span> the answer to the previous question.</p>
              <h4 className="tcs-heading">Answering a Question :</h4>
              <ol start={4}>
                <li>
                  <p>Procedure for answering a multiple choice (MCQ) type question:</p>
                  <ol>
                    <li>Choose one answer from the 4 options (A,B,C,D) given below the question, click on the bubble placed before the chosen option.</li>
                    <li>To deselect your chosen answer, click on the bubble of the chosen option again or click on the <b>Clear Response</b> button. </li>
                    <li>To change your chosen answer, click on the bubble of another option.</li>
                    <li>To save your answer, you MUST click on the <b>Save &amp; Next</b></li>
                  </ol>
                </li>
                <li>
                  <p>Procedure for answering a numerical answer type question :</p>
                  <ol>
                    <li>To enter a number as your answer, use the virtual numerical keypad.</li>
                    <li>A fraction (e.g. -0.3 or -.3) can be entered as an answer with or without "0" before the decimal point. <span style={{ color: 'red' }}>As many as four decimal points, e.g. 12.5435 or 0.003 or -932.6711 or 12.82 can be entered.</span></li>
                    <li>To clear your answer, click on the <b>Clear Response</b> button</li>
                    <li>To save your answer, you MUST click on the <b>Save &amp; Next</b></li>
                  </ol>
                </li>
                <li>
                  <p>To mark a question for review, click on the <b>Mark for Review &amp; Next</b> button. If an answer is selected (for MCQ/MCAQ) entered (for numerical answer type) for a question that is <b>Marked for Review</b> , that answer will be considered in the evaluation unless the status is modified by the candidate.</p>
                </li>
                <li>
                  <p>To change your answer to a question that has already been answered, first select that question for answering and then follow the procedure for answering that type of question.</p>
                </li>
                <li>
                  <p>Note that ONLY Questions for which answers are <b>saved</b> or <b>marked for review after answering</b> will be considered for evaluation.</p>
                </li>
                <li>
                  <p>Sections in this question paper are displayed on the top bar of the screen. Questions in a Section can be viewed by clicking on the name of that Section. The Section you are currently viewing will be highlighted.</p>
                </li>
                <li>
                  <p>After clicking the <b>Save &amp; Next</b> button for the last question in a Section, you will automatically be taken to the first question of the next Section in sequence.</p>
                </li>
                <li>
                  <p>You can move the mouse cursor over the name of a Section to view the answering status for that Section.</p>
                </li>
              </ol>
            </div>
          </div>
        </div>

        {/* Sticky bottom bar */}
        <div className="fixed bottom-0 inset-x-0 bg-white">
          <div className="w-full px-4 py-2 flex items-center justify-between md:pr-[250px]">
            <button
              onClick={() => router.push('/mock-tests')}
              className="px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-50"
            >
              Go to Tests
            </button>
            <button
              onClick={() => {
                if (isProceeding) return
                setIsProceeding(true)
                // Preserve live and examId query parameters from URL
                const live = searchParams.get('live')
                const examId = searchParams.get('examId')
                let testUrl = `/test/${code}`
                if (live || examId) {
                  const params = new URLSearchParams()
                  if (live) params.set('live', live)
                  if (examId) params.set('examId', examId)
                  testUrl += `?${params.toString()}`
                }
                router.push(testUrl)
              }}
              className="btn-primary px-3 py-1.5 rounded text-white text-sm font-semibold disabled:opacity-60 mr-3"
              disabled={isProceeding}
            >
              Start Exam
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Inline header as part of the content box */}

      <div className="max-w-6xl ml-6 mr-auto px-4 py-6 pb-28">
        <div className="bg-white rounded border border-gray-300">
          <div className="px-4 py-2.5 border-b border-[#b9a981] rounded-t flex items-center bg-[#e7dfcf]">
            <span className="text-sm font-semibold text-[#332b16]">Instructions, Terms & Conditions</span>
          </div>
          {/* 1. Exam Overview */}
          <div className="border-b border-gray-300">
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2.5 border-r-2 border-gray-300 font-semibold text-gray-900">1.</div>
              <div className="px-4 py-2.5">
                <div className="font-semibold text-gray-900">Exam Overview / परीक्षा का संक्षिप्त विवरण</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2.5">
                <li>
                  <div>
                    <span>Duration: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{loading ? '—' : (duration ?? '—')} minutes</span>
                  </div>
                  <div>
                    <span>समयावधि: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{loading ? '—' : (duration ?? '—')} मिनट</span>
                  </div>
                </li>
                <li>
                  <div>
                    <span>Total Questions: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{loading ? '—' : (totalQuestions ?? '—')}</span>
                  </div>
                  <div>
                    <span>कुल प्रश्न: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{loading ? '—' : (totalQuestions ?? '—')}</span>
                  </div>
                </li>
                <li>
                  <div>
                    <span>Negative Marking: </span>
                    <span>{negativeMarking ? `${negativeMarking}% marks deducted for each wrong answer.` : 'As applicable.'}</span>
                  </div>
                  <div>
                    <span>ऋणात्मक अंकन: </span>
                    <span>{negativeMarking ? `प्रत्येक गलत उत्तर पर ${negativeMarking}% अंक काटे जाएंगे।` : 'निर्देशानुसार।'}</span>
                  </div>
                </li>
                <li>
                  <div>
                    <span>Number of Sections displayed at any time: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{sectionCount || 4}</span>
                  </div>
                  <div>
                    <span>किसी भी समय पर प्रदर्शित अनुभागों की संख्या: </span>
                    <span className="text-blue-700 font-semibold underline underline-offset-2">{sectionCount || 4}</span>
                  </div>
                </li>
                </ul>
                <div className="mt-4">
                <div className="border-[3px] border-[#8c7b5a]">
                  <table className="w-full table-fixed border-collapse text-[15px]">
                    <colgroup>
                      <col className="w-[110px]" />
                      <col />
                      <col className="w-[200px]" />
                      <col className="w-[160px]" />
                    </colgroup>
                    <thead>
                      <tr className="bg-[#e7dfcf] text-gray-900">
                        <th className="text-left px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] font-semibold">Section</th>
                        <th className="text-left px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] font-semibold">Subject</th>
                        <th className="text-left px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] font-semibold">Number of Questions</th>
                        <th className="text-left px-3 py-2 border-b-2 border-[#8c7b5a] font-semibold">Maximum Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(sections.length ? sections : [
                        { name: 'English Comprehension', numQuestions: 25, maxMarks: 50 },
                        { name: 'General Intelligence and Reasoning', numQuestions: 25, maxMarks: 50 },
                        { name: 'Quantitative Aptitude', numQuestions: 25, maxMarks: 50 },
                        { name: 'General Awareness', numQuestions: 25, maxMarks: 50 },
                      ]).map((s, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] align-top">PART-{String.fromCharCode(65 + idx)}</td>
                          <td className="px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] align-top">{s.name}</td>
                          <td className="px-3 py-2 border-r-2 border-b-2 border-[#8c7b5a] align-top">{s.numQuestions}</td>
                          <td className="px-3 py-2 border-b-2 border-[#8c7b5a] align-top">{s.maxMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              </div>
            </div>
          </div>

          {/* 2. Timing & Submission */}
          <div className="border-b border-gray-300">
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2 border-r border-gray-300 font-semibold text-gray-900">2.</div>
              <div className="px-4 py-2">
                <div className="font-semibold text-gray-900">Timing & Submission / समय और उत्तर जमा करना</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2">
                <li>
                  <div>The timer (top right) is server-controlled; remaining time appears top right.</div>
                  <div>ऊपरी दाएँ कोने में टाइमर सर्वर-नियंत्रित है; शेष समय वहीं दिखेगा।</div>
                </li>
                <li>
                  <div>The exam auto-submits when time ends — no manual submission required.</div>
                  <div>समय समाप्त होने पर परीक्षा स्वतः सबमिट हो जाएगी — मैन्युअल सबमिशन आवश्यक नहीं है।</div>
                </li>
                <li>
                  <div>At the end, you may be asked to take a photo (ensure your face is aligned within the marked area). After seeing the "Thank you" message, raise your hand and on approval proceed for exit verification.</div>
                  <div>अंत में, आपसे एक फोटो लेने को कहा जा सकता है (सुनिश्चित करें कि आपका चेहरा चिन्हित क्षेत्र के भीतर हो)। "Thank you" संदेश दिखने के बाद, अपना हाथ उठाएँ और स्वीकृति मिलने के बाद ही बाहर निकलने की प्रक्रिया पूरी करें।</div>
                </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 3. Language */}
          <div className="border-b border-gray-300">
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2 border-r border-gray-300 font-semibold text-gray-900">3.</div>
              <div className="px-4 py-2">
                <div className="font-semibold text-gray-900">Language / भाषा</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2">
                <li>
                  <div>Only one comprehension section (Hindi or English) appears as per your initial choice; this cannot be changed during the exam.</div>
                  <div>केवल एक समझ-आधारित (कॉम्प्रिहेन्शन) अनुभाग आपकी प्रारंभिक भाषा चयन (हिंदी या अंग्रेज़ी) के अनुसार दिखाई देगा; इसे परीक्षा के दौरान नहीं बदला जा सकता।</div>
                </li>
                <li>
                  <div>Other MCQ sections may be displayed in English, Hindi, or both, based on your language selection.</div>
                  <div>अन्य MCQ अनुभाग अंग्रेज़ी, हिंदी, या दोनों में दिख सकते हैं — आपकी चुनी हुई भाषा के आधार पर।</div>
                </li>
                <li>
                  <div>If you select English and choose ENGLISH AND SELECTED LANGUAGE after start of exam, questions will appear only in English.</div>
                  <div>यदि आप English चुनें और परीक्षा शुरू होने के बाद "ENGLISH AND SELECTED LANGUAGE" चुनें, तो प्रश्न केवल अंग्रेज़ी में दिखेंगे।</div>
                </li>
                <li>
                  <div>If you select Hindi and choose ENGLISH AND SELECTED LANGUAGE after start of exam, questions will appear in both English and Hindi.</div>
                  <div>यदि आप Hindi चुनें और "ENGLISH AND SELECTED LANGUAGE" चुनें, तो प्रश्न हिंदी और अंग्रेज़ी दोनों में दिखेंगे।</div>
                </li>
                <li>
                  <div>You can change your selection during the examination (for MCQ sections).</div>
                  <div>MCQ अनुभागों के लिए आप परीक्षा के दौरान चयन बदल सकते हैं।</div>
                </li>
                <li>
                  <div>For language-oriented sections, questions will be displayed in the selected language only.</div>
                  <div>भाषा-आधारित अनुभागों में प्रश्न चयनित भाषा में ही प्रदर्शित होंगे।</div>
                </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 4. Navigation */}
          <div className="border-b border-gray-300">
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2 border-r border-gray-300 font-semibold text-gray-900">4.</div>
              <div className="px-4 py-2">
                <div className="font-semibold text-gray-900">Navigation / नेविगेशन (परीक्षा में चलना)</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2">
                <li>
                  <div>All sections are always visible; you can move freely between sections or questions in any order by clicking section names (top left) or question numbers.</div>
                  <div>सभी अनुभाग हमेशा दिखाई देते हैं; आप ऊपर बाएँ अनुभाग नामों या प्रश्न संख्याओं पर क्लिक कर किसी भी क्रम में जा सकते हैं।</div>
                </li>
                <li>
                  <div>Use Previous or Save & Next to move between questions.</div>
                  <div>प्रश्नों के बीच जाने के लिए Previous या Save & Next का उपयोग करें।</div>
                </li>
                <li>
                  <div>Use Mark for Review button to flag questions you wish to revisit later.</div>
                  <div>बाद में देखने के लिए Mark for Review बटन दबाएँ।</div>
                </li>
                <li>
                  <div>After the last question in a section, Save & Next takes you to the next section.</div>
                  <div>किसी अनुभाग के अंतिम प्रश्न के बाद Save & Next आपको अगले अनुभाग में ले जाएगा।</div>
                </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 5. Answering */}
          <div className="border-b border-gray-300">
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2 border-r border-gray-300 font-semibold text-gray-900">5.</div>
              <div className="px-4 py-2">
                <div className="font-semibold text-gray-900">Answering / उत्तर देना</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2">
                <li>
                  <div>Each question has four options, out of which only one is correct. Select or change your answer at any time before saving.</div>
                  <div>हर प्रश्न के चार विकल्प होते हैं; जिनमें से केवल एक सही होता है। सेव करने से पहले आप कभी भी उत्तर चुन/बदल सकते हैं।</div>
                </li>
                <li>
                  <div>Answers are saved only after clicking Save & Next.</div>
                  <div>उत्तर तभी सुरक्षित होते हैं जब आप Save & Next दबाते हैं।</div>
                </li>
                <li>
                  <div>To change a saved answer, reselect a new option and Save & Next again.</div>
                  <div>सुरक्षित उत्तर बदलने के लिए नया विकल्प चुनें और फिर से Save & Next करें।</div>
                </li>
                </ul>
              </div>
            </div>
          </div>

          {/* 6. Additional Notes */}
          <div>
            <div className="grid grid-cols-[40px,1fr]">
              <div className="pl-3 pr-0 py-2 border-r border-gray-300 font-semibold text-gray-900">6.</div>
              <div className="px-4 py-2">
                <div className="font-semibold text-gray-900">Additional Notes / अतिरिक्त निर्देश</div>
                <ul className="mt-2 list-disc pl-6 text-[15px] text-gray-800 space-y-2">
                <li>
                  <div>Maintain silence in the exam hall and do not engage in any communication with other candidates.</div>
                  <div>परीक्षा हाल में शांति बनाए रखें और अन्य उम्मीदवारों से बात न करें।</div>
                </li>
                <li>
                  <div>The system saves responses for each question and auto-submits when time ends.</div>
                  <div>हर उत्तर सुरक्षित होता है और समय समाप्ति पर स्वतः सबमिट हो जाता है।</div>
                </li>
                <li>
                  <div>If you have any queries regarding exam content, raise your hand and seek invigilator assistance without disturbing others.</div>
                  <div>परीक्षा सामग्री से संबंधित किसी भी प्रश्न हेतु, हाथ उठाकर निरीक्षक से सहायता लें; दूसरों को बाधित न करें।</div>
                </li>
                <li>
                  <div>In case of a technical issue (system hang, network loss, or power failure), immediately inform the invigilator without attempting to resolve it on your own.</div>
                  <div>किसी तकनीकी समस्या (सिस्टम हैंग, नेटवर्क बाधा, या बिजली कट) की स्थिति में, तुरंत निरीक्षक को सूचित करें; स्वयं हल करने का प्रयास न करें।</div>
                </li>
                <li>
                  <div>Bathroom breaks or leaving your seat are not allowed during the exam.</div>
                  <div>परीक्षा के दौरान बाथरूम ब्रेक या सीट छोड़ना अनुमति नहीं है।</div>
                </li>
                <li>
                  <div>All exam materials (rough sheets, pens) provided must be returned before exiting the exam hall.</div>
                  <div>सभी परीक्षा सामग्री (रफ शीट, पेन) बाहर जाने से पहले लौटाना अनिवार्य है।</div>
                </li>
                <li>
                  <div>Do not attempt to capture screenshots or take photos of the exam screen at any time.</div>
                  <div>किसी भी समय परीक्षा स्क्रीन की तस्वीरें या स्क्रीनशॉट लेने का प्रयास न करें।</div>
                </li>
                <li>
                  <div>Use only the designated computer and do not switch systems during the exam.</div>
                  <div>केवल नियत कंप्यूटर का उपयोग करें; परीक्षा के दौरान सिस्टम न बदलें।</div>
                </li>
                <li>
                  <div>Any attempt to use unfair means or malpractice will result in disqualification.</div>
                  <div>कोई भी अनुचित/अनैतिक प्रयास अयोग्यता का कारण बनेगा।</div>
                </li>
                <li>
                  <div>Remain seated until the invigilator announces the end of the exam and confirms completion of all formalities.</div>
                  <div>परीक्षा समाप्ति की घोषणा और औपचारिकताएँ पूरी होने की पुष्टि तक बैठे रहें।</div>
                </li>
                <li>
                  <div>Do not discuss or share any questions or answers with other candidates in the examination hall.</div>
                  <div>परीक्षा कक्ष में किसी भी प्रश्न/उत्तर पर चर्चा/साझा न करें।</div>
                </li>
                </ul>
                <div className="text-center text-sm text-gray-700 mt-6">Good Luck.</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky bottom bar */}
      <div className="fixed bottom-0 inset-x-0 bg-white">
        <div className="w-full px-4 py-2 flex items-center justify-between md:pr-[250px]">
          <button
            onClick={() => router.push('/mock-tests')}
            className="px-3 py-1.5 rounded border border-gray-300 bg-white text-gray-800 text-sm font-medium hover:bg-gray-50"
          >
            Go to Tests
          </button>
          <button
            onClick={handleProceed}
            className="btn-primary px-3 py-1.5 rounded text-white text-sm font-semibold disabled:opacity-60 mr-3"
            disabled={isProceeding}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}


