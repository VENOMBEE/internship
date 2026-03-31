'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';
import CreateExamForm from './components/CreateExamForm';
import Link from 'next/link';

interface ExamCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
}

interface ExamName {
  id: string;
  name: string;
  categoryId: string;
  isActive: boolean;
}

export default function CreateExamPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [examNames, setExamNames] = useState<ExamName[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const hasFetchedRef = useRef(false);
  const authCheckedRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    setIsLoading(true);
    try {
      const [categoriesRes, examNamesRes] = await Promise.all([
        fetch('/api/admin/exam-categories'),
        fetch('/api/admin/exam-names')
      ]);

      if (categoriesRes.ok) {
        const categoriesData = await categoriesRes.json();
        setCategories(categoriesData.categories || []);
      }

      if (examNamesRes.ok) {
        const examNamesData = await examNamesRes.json();
        setExamNames(examNamesData.examNames || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Check auth and fetch data in parallel
  useEffect(() => {
    if (authCheckedRef.current) return;

    if (status === 'loading') {
      // Start fetching data immediately, don't wait for session
      if (!hasFetchedRef.current) {
        fetchData();
      }
      return;
    }

    authCheckedRef.current = true;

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

    // Fetch data if not already fetched
    if (!hasFetchedRef.current) {
      fetchData();
    }
  }, [session, status, fetchData, router]);

  const handleSave = async (formData: any) => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/admin/exams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        const data = await response.json();
        const examId = data.exam?.id || data.id;
        const publicCode = data.exam?.publicCode;

        if (examId) {
          // Prefer numeric code for all types (mock/exam)
          const target = publicCode ? String(publicCode) : String(examId);
          router.push(`/admin/exam-builder/${target}`);
        } else {
          alert('Exam created successfully!');
          router.push('/admin/dashboard');
        }
      } else {
        const error = await response.json();
        alert(`Error: ${error.error}`);
      }
    } catch (error) {
      console.error('Error creating exam:', error);
      alert('Failed to create exam');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    router.push('/admin/dashboard');
  };

  // Show minimal loading only if session is still loading and we haven't checked auth yet
  // Otherwise, render the form immediately (it will show loading states for dropdowns)
  if (status === 'loading' && !authCheckedRef.current) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
          <div className="p-6 text-center">
            <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600 text-lg">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  // If session loaded and no session, redirect will happen, but show nothing briefly
  if (status !== 'loading' && !session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-3">
              <Link href="/admin/dashboard" className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700" aria-label="Back to Dashboard">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">Create New Exam</h1>
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CreateExamForm
          categories={categories}
          examNames={examNames}
          onSave={handleSave}
          isSaving={isSaving}
          onClose={handleClose}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
