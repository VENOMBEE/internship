'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Header from '../../components/Header';

interface LeaderboardEntry {
  rank: number;
  userName: string;
  totalMarks: number;
  percentage: number;
  timeTaken: number;
  isCurrentUser: boolean;
}

interface LiveTest {
  id: string;
  title: string;
  examType: string;
  scheduledAt: string | null;
  examEndTime: string | null;
}

export default function LiveTestLeaderboardPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const examId = params.examId as string;
  
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [liveTest, setLiveTest] = useState<LiveTest | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [totalParticipants, setTotalParticipants] = useState(0);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    
    if (examId) {
      loadLeaderboard();
    }
  }, [examId, session, status, router]);

  const loadLeaderboard = async () => {
    try {
      const res = await fetch(`/api/live-test-leaderboard/${examId}`);
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data.leaderboard || []);
        setTotalParticipants(data.totalParticipants || 0);
        setLiveTest(data.exam);
      } else {
        const errorData = await res.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Failed to load leaderboard:', errorData.error || res.statusText);
        // Set empty state on error
        setLeaderboard([]);
        setTotalParticipants(0);
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error);
      // Set empty state on error
      setLeaderboard([]);
      setTotalParticipants(0);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Loading leaderboard...</p>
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
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">🏆 Live Test Leaderboard</h1>
              {liveTest && (
                <h2 className="text-xl text-gray-700">{liveTest.title}</h2>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>Total Participants: {totalParticipants}</span>
            </div>
          </div>
        </div>

        {/* Leaderboard Content */}
        {leaderboard.length > 0 ? (
          <div className="space-y-4">
            {/* Top 3 Podium */}
            {leaderboard.length >= 3 && (
              <div className="grid grid-cols-3 gap-4 mb-8">
                {/* 2nd Place */}
                <div className="bg-white rounded-xl shadow-md border-2 border-gray-300 p-6 text-center transform scale-95">
                  <div className="w-16 h-16 bg-gray-400 rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold">
                    2
                  </div>
                  <h3 className="font-bold text-lg text-gray-800 mb-1">
                    {leaderboard[1].userName}
                  </h3>
                  <p className="text-2xl font-bold text-gray-600 mb-1">
                    {leaderboard[1].totalMarks}
                  </p>
                  <p className="text-sm text-gray-500">
                    {leaderboard[1].percentage.toFixed(2)}%
                  </p>
                </div>

                {/* 1st Place */}
                <div className="bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-xl shadow-lg border-2 border-yellow-500 p-6 text-center transform scale-105 relative">
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="text-3xl">👑</span>
                  </div>
                  <div className="w-16 h-16 bg-yellow-500 rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold">
                    1
                  </div>
                  <h3 className="font-bold text-lg text-white mb-1">
                    {leaderboard[0].userName}
                  </h3>
                  <p className="text-3xl font-bold text-white mb-1">
                    {leaderboard[0].totalMarks}
                  </p>
                  <p className="text-sm text-yellow-100">
                    {leaderboard[0].percentage.toFixed(2)}%
                  </p>
                </div>

                {/* 3rd Place */}
                <div className="bg-white rounded-xl shadow-md border-2 border-orange-300 p-6 text-center transform scale-95">
                  <div className="w-16 h-16 bg-orange-400 rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold">
                    3
                  </div>
                  <h3 className="font-bold text-lg text-gray-800 mb-1">
                    {leaderboard[2].userName}
                  </h3>
                  <p className="text-2xl font-bold text-gray-600 mb-1">
                    {leaderboard[2].totalMarks}
                  </p>
                  <p className="text-sm text-gray-500">
                    {leaderboard[2].percentage.toFixed(2)}%
                  </p>
                </div>
              </div>
            )}

            {/* Rest of the Leaderboard */}
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Rank
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Score
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Percentage
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Time Taken
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {leaderboard.map((entry, index) => (
                      <tr
                        key={index}
                        className={entry.isCurrentUser ? 'bg-blue-50 font-semibold' : ''}
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {entry.rank}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {entry.userName}
                          {entry.isCurrentUser && (
                            <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                              You
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {entry.totalMarks}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {entry.percentage.toFixed(2)}%
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatTime(entry.timeTaken)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Leaderboard Data Yet</h3>
            <p className="text-gray-600">
              The leaderboard will appear here once participants complete the live test.
            </p>
          </div>
        )}

        {/* Back Button */}
        <div className="mt-6">
          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  if (!seconds) return 'N/A';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
}

