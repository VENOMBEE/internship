'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import DOMPurify from 'dompurify';

interface Alert {
  id: string;
  type: 'signup' | 'error' | 'report';
  title: string;
  message: string;
  userId?: string;
  errorCode?: number;
  errorPath?: string;
  errorDetails?: string;
  testId?: string;
  testTitle?: string;
  questionNumber?: number;
  reportCategory?: string;
  questionData?: string; // JSON string with question text, options, images
  isRead: boolean;
  createdAt: string;
  user?: {
    id: string;
    name: string | null;
    email: string;
    createdAt: string;
  };
}

export default function AlertsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'signup' | 'error' | 'report'>('signup');

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    // @ts-expect-error - NextAuth session type
    const userRole = session.user?.role;

    // Only admin and owner can see alerts
    if (userRole !== 'admin' && userRole !== 'owner') {
      router.push('/admin/dashboard');
      return;
    }

    fetchAlerts();
  }, [session, status, router, activeTab]);

  const fetchAlerts = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/alerts?type=${activeTab}`);
      if (response.ok) {
        const data = await response.json();
        setAlerts(data.alerts || []);
      }
    } catch (error) {
      console.error('Error fetching alerts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (alertId: string) => {
    try {
      const response = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId })
      });

      if (response.ok) {
        // Remove the alert from the list since it's deleted
        setAlerts(alerts.filter(alert => alert.id !== alertId));
        // Refresh unread count in parent
        window.dispatchEvent(new Event('alerts-updated'));
      } else if (response.status !== 499) {
        // Don't log 499 (Client Closed Request) as it's expected when requests are cancelled
        const errorData = await response.json().catch(() => ({}));
        console.error('Error deleting alert:', errorData.error || 'Unknown error');
      }
    } catch (error: any) {
      // Ignore aborted errors (they're expected when component unmounts or navigation occurs)
      if (error?.name !== 'AbortError' && !error?.message?.includes('aborted')) {
        console.error('Error deleting alert:', error);
      }
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadAlerts = alerts.filter(a => !a.isRead);
      const results = await Promise.allSettled(
        unreadAlerts.map(alert =>
          fetch('/api/alerts', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ alertId: alert.id })
          })
        )
      );

      // Check if any requests failed (excluding aborted/cancelled ones)
      const failures = results.filter(result =>
        result.status === 'rejected' &&
        !(result.reason?.name === 'AbortError' || result.reason?.message?.includes('aborted'))
      );

      if (failures.length > 0) {
        console.warn(`${failures.length} requests failed while deleting alerts`);
      }

      // Remove all unread alerts from the list since they're deleted
      setAlerts(alerts.filter(alert => alert.isRead));
      window.dispatchEvent(new Event('alerts-updated'));
    } catch (error: any) {
      // Ignore aborted errors
      if (error?.name !== 'AbortError' && !error?.message?.includes('aborted')) {
        console.error('Error deleting all alerts:', error);
      }
    }
  };

  const signupAlerts = alerts.filter(a => a.type === 'signup');
  const errorAlerts = alerts.filter(a => a.type === 'error');
  const reportAlerts = alerts.filter(a => a.type === 'report');
  const unreadCount = alerts.filter(a => !a.isRead).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <div className="flex items-center gap-3">
                <Link
                  href="/admin/dashboard"
                  className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                  </svg>
                </Link>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Alerts</h1>
                  <p className="text-gray-600 mt-1">Monitor signups, errors, and user reports</p>
                </div>
              </div>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors duration-200 shadow-md hover:shadow-lg flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                Mark All as Read ({unreadCount})
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('signup')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'signup'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
              >
                New Signups
                {signupAlerts.filter(a => !a.isRead).length > 0 && (
                  <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full">
                    {signupAlerts.filter(a => !a.isRead).length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('error')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'error'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
              >
                System Errors
                {errorAlerts.filter(a => !a.isRead).length > 0 && (
                  <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full">
                    {errorAlerts.filter(a => !a.isRead).length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('report')}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${activeTab === 'report'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
              >
                Reports
                {reportAlerts.filter(a => !a.isRead).length > 0 && (
                  <span className="ml-2 px-2 py-0.5 bg-orange-500 text-white text-xs font-bold rounded-full">
                    {reportAlerts.filter(a => !a.isRead).length}
                  </span>
                )}
              </button>
            </nav>
          </div>
        </div>

        {/* Alerts List */}
        {isLoading ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading alerts...</p>
          </div>
        ) : alerts.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Alerts</h3>
            <p className="text-gray-600">
              {activeTab === 'signup'
                ? 'No new signups to display.'
                : activeTab === 'error'
                  ? 'No system errors to display.'
                  : 'No user reports to display.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="bg-white rounded-xl shadow-sm border-2 border-blue-200 bg-blue-50 transition-all"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        {alert.type === 'signup' ? (
                          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                            </svg>
                          </div>
                        ) : alert.type === 'report' ? (
                          <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                            <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                          </div>
                        ) : (
                          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-gray-900">{alert.title}</h3>
                          <p className="text-sm text-gray-600 mt-1">{alert.message}</p>
                        </div>
                      </div>

                      {alert.type === 'signup' && alert.user && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-700">Name:</span>
                              <span className="ml-2 text-gray-900">{alert.user.name || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Email:</span>
                              <span className="ml-2 text-gray-900">{alert.user.email}</span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Signed up:</span>
                              <span className="ml-2 text-gray-900">
                                {new Date(alert.user.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">User ID:</span>
                              <span className="ml-2 text-gray-900 font-mono text-xs">{alert.user.id}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {alert.type === 'error' && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-700">Error Code:</span>
                              {alert.errorCode != null ? (
                                <span className="ml-2 px-2 py-1 bg-red-100 text-red-800 rounded font-mono">
                                  {alert.errorCode}
                                </span>
                              ) : (
                                <span className="ml-2 px-2 py-1 bg-gray-100 text-gray-600 rounded font-mono">
                                  N/A
                                </span>
                              )}
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Path:</span>
                              <span className="ml-2 text-gray-900 font-mono text-xs">{alert.errorPath || 'N/A'}</span>
                            </div>
                            {alert.errorDetails && (
                              <div className="sm:col-span-2">
                                <span className="font-medium text-gray-700">Details:</span>
                                <pre className="mt-1 p-2 bg-white rounded text-xs text-gray-800 overflow-x-auto">
                                  {alert.errorDetails}
                                </pre>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {alert.type === 'report' && (
                        <div className="mt-4 p-4 bg-orange-50 rounded-lg">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-700">Test:</span>
                              <span className="ml-2 text-gray-900">{alert.testTitle || 'Unknown Test'}</span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Question:</span>
                              <span className="ml-2 px-2 py-1 bg-orange-100 text-orange-800 rounded font-medium">
                                Q{alert.questionNumber}
                              </span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Category:</span>
                              <span className="ml-2 px-2 py-1 bg-gray-100 text-gray-800 rounded">
                                {alert.reportCategory === 'wrong_answer' && 'Wrong Answer'}
                                {alert.reportCategory === 'unclear_question' && 'Unclear Question'}
                                {alert.reportCategory === 'image_issue' && 'Image Issue'}
                                {alert.reportCategory === 'language_issue' && 'Language Issue'}
                                {alert.reportCategory === 'other' && 'Other'}
                              </span>
                            </div>
                            {alert.user && (
                              <div>
                                <span className="font-medium text-gray-700">Reported by:</span>
                                <span className="ml-2 text-gray-900">{alert.user.email}</span>
                              </div>
                            )}
                            <div className="sm:col-span-2">
                              <span className="font-medium text-gray-700">Test ID:</span>
                              <span className="ml-2 text-gray-900 font-mono text-xs">{alert.testId}</span>
                            </div>
                          </div>

                          {/* Question Content Display */}
                          {alert.questionData && (() => {
                            try {
                              const qData = JSON.parse(alert.questionData);
                              return (
                                <div className="mt-4 p-4 bg-white rounded-lg border border-orange-200">
                                  <h4 className="font-semibold text-gray-900 mb-3">Question Content</h4>

                                  {/* Question Text */}
                                  {qData.questionText && (
                                    <div className="mb-3">
                                      <p className="text-gray-800" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(qData.questionText) }} />
                                    </div>
                                  )}

                                  {/* Question Image */}
                                  {qData.questionImage && (
                                    <div className="mb-3">
                                      <img src={qData.questionImage} alt="Question" className="max-w-full h-auto rounded border" />
                                    </div>
                                  )}

                                  {/* Options */}
                                  <div className="space-y-2">
                                    {['A', 'B', 'C', 'D'].map((opt) => {
                                      const optionText = qData[`option${opt}`];
                                      const optionImage = qData[`option${opt}Image`];
                                      const isCorrect = qData.correctOption === opt;
                                      if (!optionText && !optionImage) return null;
                                      return (
                                        <div key={opt} className={`p-2 rounded ${isCorrect ? 'bg-green-100 border border-green-300' : 'bg-gray-50'}`}>
                                          <span className={`font-medium ${isCorrect ? 'text-green-700' : 'text-gray-700'}`}>
                                            {opt}. {isCorrect && '✓ '}
                                          </span>
                                          {optionText && <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(optionText) }} />}
                                          {optionImage && (
                                            <img src={optionImage} alt={`Option ${opt}`} className="mt-1 max-w-xs h-auto rounded" />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            } catch {
                              return null;
                            }
                          })()}
                        </div>
                      )}

                      <div className="mt-4 flex items-center gap-4 text-xs text-gray-500">
                        <span>
                          {new Date(alert.createdAt).toLocaleString()}
                        </span>
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full font-medium">
                          New
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => markAsRead(alert.id)}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 shadow-md hover:shadow-lg transition-colors flex items-center gap-2 whitespace-nowrap"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      Mark as Read
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

