'use client';

import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import AddTestSection from './components/AddTestSection';
import CreateQuestions from './components/CreateQuestions';
import EditSectionModal from './components/EditSectionModal';
import QuestionsList from './components/QuestionsList';
import ImportQuestionsModal from './components/ImportQuestionsModal';

// Ensure this route is not statically generated
export const dynamic = 'force-dynamic';

export default function ExamBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [examData, setExamData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSection, setSelectedSection] = useState<any>(null);
  const [editingSection, setEditingSection] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const examIdParam = params.examId as string;
  const [resolvedExamId, setResolvedExamId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    // Check if user has admin/owner role
    // @ts-expect-error - NextAuth session type
    const userRole = session.user?.role;
    if (userRole !== 'admin' && userRole !== 'owner' && userRole !== 'intern') {
      router.push('/my-progress');
      return;
    }

    fetchExamData();
  }, [session, status, router, examIdParam]);

  const fetchExamData = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/studio/tests/${examIdParam}`);
      if (response.ok) {
        const data = await response.json();
        setExamData(data);
        setResolvedExamId(data?.id || null);

        // If URL has alphanumeric ID but exam has publicCode, redirect to numeric URL
        if (!/^\d{5}$/.test(examIdParam) && data?.publicCode) {
          router.replace(`/admin/exam-builder/${data.publicCode}`);
          return;
        }

        // Update selected section with fresh data if it exists
        if (selectedSection && data.sections) {
          const updatedSection = data.sections.find((s: any) => s.id === selectedSection.id);
          if (updatedSection) {
            setSelectedSection(updatedSection);
          }
        }

        // Auto-select first section if available and none is selected
        if (data.sections && data.sections.length > 0 && !selectedSection) {
          setSelectedSection(data.sections[0]);
        }
      }
    } catch (error) {

    } finally {
      setIsLoading(false);
    }
  };

  const saveTest = async (options?: { activate?: boolean }) => {
    try {
      setIsSaving(true);
      await fetch(`/api/admin/studio/tests`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: resolvedExamId || examIdParam,
          ...(options?.activate !== undefined ? { isActive: options.activate } : {})
        })
      });
      await fetchExamData();
    } catch (e) {

    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndExit = async () => {
    await saveTest({ activate: true });
    router.push('/admin/dashboard');
  };

  const handleSaveAndNext = async () => {
    await saveTest({ activate: true });
    try {
      const res = await fetch(`/api/mock-test/${resolvedExamId || examIdParam}`);
      if (res.ok) {
        const data = await res.json();
        const code = data?.mockTest?.publicCode;
        if (!code) {
          alert('This test does not have a numeric code yet. Please contact admin.');
          return;
        }
        router.push(`/test/${code}`);
      } else {
        alert('Unable to fetch test code.');
      }
    } catch {
      alert('Unable to fetch test code.');
    }
  };

  if (status === 'loading' || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Loading exam builder...</p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/admin/dashboard')}
                className="text-black hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <h1 className="text-xl font-semibold text-black">
                {examData?.title || 'Exam Builder'}
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleSaveAndExit}
                disabled={isSaving}
                className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:shadow transition-all font-medium disabled:opacity-60"
              >
                {isSaving ? 'Saving…' : 'Save & Exit'}
              </button>
              <button
                onClick={handleSaveAndNext}
                disabled={isSaving}
                className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:shadow-lg transition-all font-semibold disabled:opacity-60"
              >
                {isSaving ? 'Saving…' : 'Save & Next'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Two Column Layout */}
      <div className="flex h-[calc(100vh-64px)]">
        {/* Left Sidebar */}
        <div className="w-96 bg-gray-50 border-r border-gray-200 overflow-y-auto p-4 space-y-4">
          {/* Create Questions */}
          <CreateQuestions
            examId={resolvedExamId || examIdParam}
            examData={examData}
            onUpdate={async () => {

              // Follow the exact same pattern as QuestionsList: fetch latest section data directly
              if (selectedSection?.id) {
                try {
                  const response = await fetch(`/api/admin/studio/tests/${resolvedExamId || examIdParam}/sections/${selectedSection.id}?ts=${Date.now()}`, { cache: 'no-store' });
                  if (response.ok) {
                    const data = await response.json();
                    if (data?.section) {
                      setSelectedSection(data.section);
                    }
                  } else {

                  }
                } catch (error) {

                }
              } else {

              }

              // Also refresh exam data for consistency
              await fetchExamData();

            }}
            selectedSection={selectedSection}
          />

          {/* Add Test Section */}
          <AddTestSection
            examId={resolvedExamId || examIdParam}
            examData={examData}
            onUpdate={(data) => {
              fetchExamData();
              if (data?.section) {
                setSelectedSection(data.section);
              }
            }}
            onSectionSelect={setSelectedSection}
            selectedSection={selectedSection}
          />

          {/* Import Questions (separate button) - placed last */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="w-full flex items-center justify-between p-6 hover:bg-gradient-to-r hover:from-purple-50 hover:to-blue-50 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-lg flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </div>
                <span className="text-lg font-semibold text-black">Import Questions</span>
              </div>
              <svg
                className={`w-5 h-5 text-gray-500 transition-transform`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="flex-1 bg-white overflow-y-auto">
          {selectedSection ? (
            <div className="p-8">
              {/* Test Details */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold text-black">Test Details</h2>
                    {examData?.examType && (
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${examData.examType === 'mock'
                        ? 'bg-blue-100 text-blue-700'
                        : examData.examType === 'live'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-green-100 text-green-700'
                        }`}>
                        {examData.examType === 'mock' ? 'Mock Test' : examData.examType === 'live' ? 'Live Test' : 'PYQ'}
                      </span>
                    )}
                  </div>
                  <button className="text-purple-600 hover:text-purple-700 transition-colors">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                </div>
                <div className="flex items-center gap-6 text-sm text-black">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Test Duration: <strong>{examData?.duration || 30}mins</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    <span>Tags: <strong>{examData?.category?.name || 'SSC GD'}</strong></span>
                  </div>
                </div>
                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm text-black">Test Instructions: </span>
                  <span className="text-sm text-gray-400">Click here to add</span>
                </div>
              </div>

              {/* Section Box */}
              <div className="border-2 border-purple-400 rounded-lg p-6 bg-gradient-to-br from-purple-50 to-blue-50">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold text-black">
                      {selectedSection.name} - {selectedSection._count?.questions || 0} Questions
                    </h3>
                    <div className="flex items-center gap-2 mt-1 text-sm text-black">
                      <svg className="w-4 h-4 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                      </svg>
                      <span>Max. Section Marks: {selectedSection.totalMarks || 0}.00</span>
                    </div>
                  </div>
                  <button
                    className="text-purple-600 hover:text-purple-700 font-medium transition-colors"
                    onClick={() => setEditingSection(selectedSection)}
                  >
                    ✏ Edit Details
                  </button>
                </div>

                {/* Questions List */}
                <QuestionsList
                  examId={resolvedExamId || examIdParam}
                  section={selectedSection}
                  onUpdate={fetchExamData}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-black">
                <p className="text-lg">Select or create a section to get started</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Section Modal */}
      <EditSectionModal
        isOpen={!!editingSection}
        onClose={() => setEditingSection(null)}
        section={editingSection}
        examId={resolvedExamId || examIdParam}
        onSuccess={() => {
          // Clear selected section if it's the one being edited/deleted
          if (selectedSection?.id === editingSection?.id) {
            setSelectedSection(null);
          }
          setEditingSection(null);
          fetchExamData();
        }}
      />

      {/* Import Questions Modal */}
      <ImportQuestionsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        examId={resolvedExamId || examIdParam}
        sectionId={selectedSection?.id}
        onSuccess={async () => {
          await fetchExamData();
          setIsImportModalOpen(false);
        }}
      />
    </div>
  );
}

