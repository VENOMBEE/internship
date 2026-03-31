'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import TestInterfaceModal, { TestInterfaceType } from '../../components/TestInterfaceModal';

// Utility function to extract base64 images from text and return cleaned text + images
function extractImagesFromText(text: string): { cleanText: string; images: string[] } {
  if (!text) {
    if (typeof window !== 'undefined') {
      // console.log('[IMAGE-EXTRACT] Text is empty/null, returning early');
    }
    return { cleanText: text || '', images: [] };
  }
  
  if (typeof window !== 'undefined') {
    // console.log('[IMAGE-EXTRACT] ===== STARTING EXTRACTION =====');
    // console.log('[IMAGE-EXTRACT] Text length:', text.length);
    // console.log('[IMAGE-EXTRACT] First 200 chars:', text.substring(0, 200));
    // console.log('[IMAGE-EXTRACT] Contains data:image?', text.includes('data:image/'));
  }
  
  const images: string[] = [];
  let cleanText = text;
  
  // Find all occurrences of "data:image/" in the text
  // Use a simpler approach: find all data:image/...;base64, patterns
  const dataImagePattern = /data:image\/[^;]+;base64,/g;
  const matches: Array<{ start: number; end: number; full: string }> = [];
  
  // First, let's try a simpler regex that matches the entire base64 string
  // Base64 strings can be very long, so we need to match until we find clear delimiters
  const simplePattern = /data:image\/[^;]+;base64,[A-Za-z0-9+/=\s]+(?=\s*[aA]\.\s|\s*[A-Z]\)\s|\s*[A-Z][a-z]|\s*$|data:image)/g;
  
  let match;
  let matchCount = 0;
  
  // Try the simple pattern first
  simplePattern.lastIndex = 0;
  while ((match = simplePattern.exec(text)) !== null) {
    matchCount++;
    const fullMatch = match[0];
    const cleaned = fullMatch.replace(/\s+/g, '');
    if (cleaned.length > 100) { // Only if substantial
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        full: cleaned
      });
      if (typeof window !== 'undefined') {
        // console.log(`[IMAGE-EXTRACT] Simple pattern found match ${matchCount} at ${match.index}, length: ${cleaned.length}`);
      }
    }
  }
  
  // If simple pattern didn't work, try character-by-character extraction
  if (matches.length === 0) {
    dataImagePattern.lastIndex = 0;
    matchCount = 0;
    
    // Find all starting positions of data:image/ URLs
    while ((match = dataImagePattern.exec(text)) !== null) {
    matchCount++;
    const startPos = match.index;
    const prefix = match[0]; // e.g., "data:image/jpeg;base64,"
    
    if (typeof window !== 'undefined') {
      // console.log(`[IMAGE-EXTRACT] Found match ${matchCount} at position ${startPos}, prefix: ${prefix}`);
    }
    
    // Now extract the base64 data that follows
    // Base64 data can contain: A-Z, a-z, 0-9, +, /, =, and whitespace
    // We'll extract until we find a character that's clearly not base64
    let base64Data = '';
    let pos = startPos + prefix.length;
    let consecutiveNonBase64 = 0;
    const maxConsecutiveNonBase64 = 5; // Allow a few non-base64 chars (might be formatting)
    
    // Extract base64 characters (including whitespace) until we hit a clear delimiter
    // Base64 strings for images can be very long (thousands of characters)
    while (pos < text.length) {
      const char = text[pos];
      // Base64 chars: A-Z, a-z, 0-9, +, /, =, and whitespace
      if (/[A-Za-z0-9+/=\s]/.test(char)) {
        base64Data += char;
        pos++;
        consecutiveNonBase64 = 0;
      } else {
        consecutiveNonBase64++;
        const cleanedBase64SoFar = base64Data.replace(/\s/g, '');
        
        // If we have substantial base64 data and hit multiple non-base64 chars, check for end
        if (cleanedBase64SoFar.length > 100 && consecutiveNonBase64 > maxConsecutiveNonBase64) {
          // Look ahead to see if this is the start of a new word/sentence
          const lookAhead = text.substring(pos, Math.min(pos + 30, text.length));
          if (typeof window !== 'undefined') {
            // console.log(`[IMAGE-EXTRACT] Lookahead at pos ${pos}:`, lookAhead.substring(0, 30));
          }
          
          // If we see patterns like "a. ", "A) ", or capital letter after whitespace,
          // it's probably new content
          if (lookAhead.match(/^\s*[aA]\.\s/) || 
              lookAhead.match(/^\s*[A-Z][a-z]+/) ||
              lookAhead.match(/^\s*[A-Z]\)\s/) ||
              lookAhead.match(/^\s*[0-9]+\.\s/)) {
            if (typeof window !== 'undefined') {
              // console.log(`[IMAGE-EXTRACT] Detected end marker, stopping at pos ${pos}`);
            }
            break;
          }
        }
        
        // If we have at least some base64 data and hit a non-base64 char,
        // and it's not whitespace, we might be at the end
        // But be lenient - continue if we haven't collected much yet
        if (cleanedBase64SoFar.length < 100) {
          // Not enough data yet, might be a false start, continue
          base64Data += char;
          pos++;
        } else if (consecutiveNonBase64 > maxConsecutiveNonBase64) {
          // We have substantial data and multiple non-base64 chars, this is probably the end
          if (typeof window !== 'undefined') {
            // console.log(`[IMAGE-EXTRACT] Stopping due to consecutive non-base64 chars at pos ${pos}`);
          }
          break;
        } else {
          // Include the char and continue
          base64Data += char;
          pos++;
        }
      }
    }
    
    // Clean up the base64 data (remove whitespace)
    const cleanedBase64 = base64Data.replace(/\s+/g, '');
    const fullDataUrl = prefix + cleanedBase64;
    
    if (typeof window !== 'undefined') {
      // console.log(`[IMAGE-EXTRACT] Extracted base64 length: ${cleanedBase64.length}, full URL length: ${fullDataUrl.length}`);
    }
    
    // Only add if we have substantial base64 data
    if (cleanedBase64.length > 50) {
      matches.push({
        start: startPos,
        end: pos,
        full: fullDataUrl
      });
      if (typeof window !== 'undefined') {
        // console.log(`[IMAGE-EXTRACT] Added image ${matches.length}, range: ${startPos}-${pos}`);
      }
    } else {
      if (typeof window !== 'undefined') {
        console.warn(`[IMAGE-EXTRACT] Skipped image - too short (${cleanedBase64.length} chars)`);
      }
    }
    } // Close while loop
  } // Close if (matches.length === 0)
  
  // console.log(`[IMAGE-EXTRACT] Total matches found: ${matches.length}`);
  
  // Extract images in reverse order to maintain correct indices when removing
  const foundImages = matches.map(m => m.full);
  
  // Remove matches from text (in reverse order to maintain indices)
  for (let i = matches.length - 1; i >= 0; i--) {
    const match = matches[i];
    cleanText = cleanText.substring(0, match.start) + cleanText.substring(match.end);
  }
  
  cleanText = cleanText.replace(/\s+/g, ' ').trim();
  
  if (typeof window !== 'undefined') {
    // console.log(`[IMAGE-EXTRACT] Final clean text length: ${cleanText.length}, images extracted: ${foundImages.length}`);
    // console.log(`[IMAGE-EXTRACT] Clean text preview: ${cleanText.substring(0, 100)}`);
  }
  
  return { cleanText, images: foundImages };
}

// Component to render text with embedded images
function TextWithImages({ text, className = '' }: { text: string; className?: string }) {
  // ALWAYS log - this will help us see if component is rendering
  // console.log('[TEXT-WITH-IMAGES] ===== COMPONENT RENDERED =====', { 
  //   textLength: text?.length, 
  //   hasDataImage: text?.includes('data:image/'),
  //   firstChars: text?.substring(0, 50)
  // });
  
  // Force console logs that will definitely show
  if (typeof window !== 'undefined') {
    // console.log('[TEXT-WITH-IMAGES] Text type:', typeof text);
    // console.log('[TEXT-WITH-IMAGES] Text is null/undefined?', text == null);
    if (text) {
      // console.log('[TEXT-WITH-IMAGES] First 100 chars:', text.substring(0, 100));
      // console.log('[TEXT-WITH-IMAGES] Contains data:image/?', text.includes('data:image/'));
    }
  }
  
  const { cleanText, images } = extractImagesFromText(text || '');
  
  // Debug logging
  if (typeof window !== 'undefined') {
    // console.log('[TEXT-WITH-IMAGES] After extraction - cleanText length:', cleanText?.length, 'images count:', images.length);
    if (images.length > 0) {
      // console.log('[TEXT-WITH-IMAGES] First image preview:', images[0]?.substring(0, 100));
      // console.log('[TEXT-WITH-IMAGES] First image full length:', images[0]?.length);
    } else if (text && text.includes('data:image/')) {
      // console.warn('[TEXT-WITH-IMAGES] ⚠️ Text contains data:image/ but no images were extracted!');
      // console.warn('[TEXT-WITH-IMAGES] Text sample:', text.substring(0, 500));
    }
  }
  
  // Show visible debug info on page
  const showDebug = typeof window !== 'undefined' && process.env.NODE_ENV === 'development';
  
  return (
    <div className={className}>
      {showDebug && (
        <div className="text-xs bg-yellow-100 border border-yellow-300 p-1 mb-1 rounded">
          [DEBUG] Text length: {text?.length || 0} | Images found: {images.length} | Has data:image: {text?.includes('data:image/') ? 'YES' : 'NO'}
        </div>
      )}
      {cleanText && <span>{cleanText}</span>}
      {images.length === 0 && text && text.includes('data:image/') && (
        <div className="text-red-500 text-xs mt-2 p-2 bg-red-50 border border-red-200 rounded">
          [DEBUG] ⚠️ Warning: Text contains base64 image data but extraction failed. Raw text length: {text.length}
          <br />
          <details className="mt-1">
            <summary className="cursor-pointer">Show text sample</summary>
            <pre className="text-xs mt-1 overflow-auto max-h-32">{text.substring(0, 1000)}</pre>
          </details>
        </div>
      )}
      {images.map((imgSrc, idx) => {
        // Validate the image src before rendering
        if (!imgSrc || !imgSrc.startsWith('data:image/')) {
          if (typeof window !== 'undefined') {
            console.warn('[TEXT-WITH-IMAGES] Invalid image src:', imgSrc?.substring(0, 50));
          }
          return null;
        }
        if (typeof window !== 'undefined') {
          // console.log(`[TEXT-WITH-IMAGES] Rendering image ${idx + 1}, length: ${imgSrc.length}`);
        }
        return (
          <div key={idx} className="my-2">
            {showDebug && (
              <div className="text-xs bg-green-100 border border-green-300 p-1 mb-1 rounded">
                [DEBUG] Image {idx + 1} - Length: {imgSrc.length} chars
              </div>
            )}
            <img 
              src={imgSrc} 
              alt={`Embedded image ${idx + 1}`} 
              className="max-w-full h-auto rounded border"
              onLoad={() => {
                if (typeof window !== 'undefined') {
                  // console.log(`[TEXT-WITH-IMAGES] ✅ Image ${idx + 1} loaded successfully`);
                }
              }}
              onError={(e) => {
                if (typeof window !== 'undefined') {
                  console.error(`[TEXT-WITH-IMAGES] ❌ Image ${idx + 1} failed to load`);
                  console.error('[TEXT-WITH-IMAGES] Image src preview:', imgSrc?.substring(0, 200));
                }
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

interface Question {
  id: string;
  questionNumber: number;
  questionText: string;
  questionImage?: string;
  optionA: string;
  optionAImage?: string;
  optionB: string;
  optionBImage?: string;
  optionC: string;
  optionCImage?: string;
  optionD: string;
  optionDImage?: string;
  subject?: string;
  difficulty?: string;
  marks: number;
  debug?: string; // Debug information from the parser
}

interface MockTest {
  id: string;
  title: string;
  slug: string;
  description?: string;
  instructions?: string;
  duration: number;
  totalMarks: number;
  negativeMarking?: number;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  examName?: {
    id: string;
    name: string;
    slug: string;
  };
  questions: Question[];
}

interface QuestionResponse {
  questionId: string;
  selectedOption: string | null;
  timeTaken?: number;
}

export default function MockTestPage() {
  const { data: session } = useSession();
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  
  const [mockTest, setMockTest] = useState<MockTest | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [responses, setResponses] = useState<QuestionResponse[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showInstructions, setShowInstructions] = useState(true);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());
  const [showInterfaceModal, setShowInterfaceModal] = useState(false);
  // Always default to TCS interface
  const [selectedInterface, setSelectedInterface] = useState<TestInterfaceType>('tcs');



  // Save interface preference to localStorage
  const handleInterfaceSelection = (interfaceType: TestInterfaceType) => {
    setSelectedInterface(interfaceType);
    localStorage.setItem('testInterface', interfaceType);
    setShowInterfaceModal(false);
    // Navigate to test page with interface parameter
    if (mockTest?.id) {
      // Only pass interface parameter if Eduquity is explicitly selected
      // Default to TCS by not passing the parameter
      const testUrl = interfaceType === 'eduquity'
        ? `/test/${mockTest.id}?interface=${interfaceType}`
        : `/test/${mockTest.id}`;
      router.push(testUrl);
    }
  };

  // Check authentication
  useEffect(() => {
    if (!session?.user?.email) {
      router.push('/auth/signin');
      return;
    }
  }, [session, router]);

  // Fetch mock test data
  useEffect(() => {
    if (slug) {
      fetchMockTest();
    }
  }, [slug]);

  // Timer effect
  useEffect(() => {
    if (isStarted && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isStarted, timeLeft]);

  // Prevent page refresh/close during exam
  useEffect(() => {
    if (isStarted) {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = 'Are you sure you want to leave? Your progress will be lost.';
        return e.returnValue;
      };
      
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [isStarted]);

  const fetchMockTest = async () => {
    try {
      const response = await fetch(`/api/mock-test/${slug}`);
      const data = await response.json();
      
      if (response.ok) {
        setMockTest(data.mockTest);
        setTimeLeft(data.mockTest.duration * 60); // Convert minutes to seconds
        
        // Initialize responses array
        const initialResponses: QuestionResponse[] = data.mockTest.questions.map((q: Question) => ({
          questionId: q.id,
          selectedOption: null,
          timeTaken: 0
        }));
        setResponses(initialResponses);
        
        // Check if user has already started this test
        checkExistingAttempt(data.mockTest.id);
      } else {
        router.push('/mock-tests');
      }
    } catch (error) {
      console.error('Error fetching mock test:', error);
      router.push('/mock-tests');
    } finally {
      setIsLoading(false);
    }
  };

  const checkExistingAttempt = async (mockTestId: string) => {
    try {
      const response = await fetch(`/api/test-attempt?mockTestId=${mockTestId}`);
      const data = await response.json();
      
      if (data.attempt) {
        if (data.attempt.isCompleted) {
          // User has already completed this test
          router.push(`/mock-test-results/${data.attempt.id}`);
        } else {
          // User has an active attempt - this shouldn't happen normally
          // but we'll handle it gracefully
          alert('You have an incomplete attempt. Please contact support.');
        }
      }
    } catch (error) {
      console.error('Error checking existing attempt:', error);
    }
  };

  const handleStartTest = async () => {
    if (!mockTest) return;
    
    try {
      const response = await fetch('/api/test-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mockTestId: mockTest.id,
          action: 'start'
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setAttemptId(data.attemptId);
        setIsStarted(true);
        setShowInstructions(false);
        setQuestionStartTime(Date.now());
      } else {
        alert(data.error || 'Failed to start test');
      }
    } catch (error) {
      console.error('Error starting test:', error);
      alert('Failed to start test. Please try again.');
    }
  };

  const handleOptionSelect = (questionId: string, option: string) => {
    const timeTaken = Math.round((Date.now() - questionStartTime) / 1000);
    
    setResponses(prev => 
      prev.map(response => 
        response.questionId === questionId 
          ? { ...response, selectedOption: option, timeTaken }
          : response
      )
    );
  };

  const handleQuestionNavigation = (questionIndex: number) => {
    if (questionIndex >= 0 && questionIndex < (mockTest?.questions.length || 0)) {
      setCurrentQuestion(questionIndex);
      setQuestionStartTime(Date.now());
    }
  };

  const handleSubmitTest = async () => {
    if (!attemptId || !mockTest) return;
    
    setIsSubmitting(true);
    
    try {
      // Capture the exact timer value before any state changes
      const currentTimeLeft = timeLeft;
      
      const response = await fetch('/api/test-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mockTestId: mockTest.id,
          action: 'submit',
          attemptId,
          responses,
          timeLeft: currentTimeLeft // Send the captured timer value
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        // Redirect to results page and replace history to prevent back to test
        router.replace(`/mock-test-results/${attemptId}`);
      } else {
        alert(data.error || 'Failed to submit test');
      }
    } catch (error) {
      console.error('Error submitting test:', error);
      alert('Failed to submit test. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAutoSubmit = useCallback(() => {
    if (attemptId && mockTest) {
      handleSubmitTest();
    }
  }, [attemptId, mockTest]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getQuestionStatus = (questionIndex: number) => {
    const response = responses[questionIndex];
    if (!response) return 'not-visited';
    if (response.selectedOption) return 'answered';
    return 'not-answered';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'answered': return 'bg-green-500 text-white';
      case 'not-answered': return 'bg-red-500 text-white';
      case 'not-visited': return 'bg-gray-200 text-gray-800';
      default: return 'bg-gray-200 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading mock test...</p>
        </div>
      </div>
    );
  }

  if (!mockTest) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Mock Test Not Found</h1>
          <Link href="/mock-tests" className="text-blue-600 hover:text-blue-800">
            ← Back to Mock Tests
          </Link>
        </div>
      </div>
    );
  }

  // Instructions Screen
  if (showInstructions && !isStarted) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-white rounded-lg shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200">
              <h1 className="text-2xl font-bold text-gray-900">{mockTest.title}</h1>
              <p className="text-gray-600 mt-1">{mockTest.category.name} {mockTest.examName?.name}</p>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{mockTest.questions.length}</div>
                  <div className="text-sm text-gray-600">Questions</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{mockTest.duration}</div>
                  <div className="text-sm text-gray-600">Minutes</div>
                </div>
                <div className="text-center p-4 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{mockTest.totalMarks}</div>
                  <div className="text-sm text-gray-600">Total Marks</div>
                </div>
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-yellow-800 mb-2">Important Instructions:</h3>
                <ul className="text-sm text-yellow-700 space-y-1">
                  <li>• This is a timed test. You have {mockTest.duration} minutes to complete all questions.</li>
                  <li>• Each question carries {mockTest.questions[0]?.marks || 1} mark(s).</li>
                  {mockTest.negativeMarking && (
                    <li>• Negative marking: {mockTest.negativeMarking} mark(s) will be deducted for each wrong answer.</li>
                  )}
                  <li>• You can navigate between questions using the question palette.</li>
                  <li>• Green indicates answered questions, Red indicates visited but not answered.</li>
                  <li>• The test will auto-submit when time expires.</li>
                  <li>• Do not refresh the page or close the browser during the test.</li>
                </ul>
              </div>

              {mockTest.instructions && (
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <h3 className="font-semibold text-gray-800 mb-2">Additional Instructions:</h3>
                  <p className="text-sm text-gray-700">{mockTest.instructions}</p>
                </div>
              )}

              <div className="flex justify-center space-x-4">
                <Link
                  href="/mock-tests"
                  className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </Link>
                <button
                  onClick={() => setShowInterfaceModal(true)}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Start Test
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Exam Interface
  const currentQuestionData = mockTest.questions[currentQuestion];
  const currentResponse = responses[currentQuestion];

  
  // Render TCS Interface
  if (selectedInterface === 'tcs') {
    return (
      <div className="min-h-screen bg-gray-100">
        {/* TCS Large Text Indicator */}
        <div className="fixed top-0 left-0 bg-red-500 text-white px-4 py-2 text-2xl font-bold z-50">
          TCS
        </div>
        {/* TCS Header */}
        <div className="bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-full mx-auto px-4 py-3">
            <div className="flex justify-between items-center">
              {/* Logo and Exam Title */}
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center">
                    <span className="text-white font-bold text-sm">T</span>
                  </div>
                  <span className="text-blue-600 font-semibold text-lg">Testbook</span>
                </div>
                <div className="text-gray-700">
                  <h1 className="text-lg font-semibold">{mockTest.title}</h1>
                  <p className="text-sm text-gray-500">{mockTest.category.name} {mockTest.examName?.name}</p>
                </div>
              </div>
              
              {/* Time and Action Buttons */}
              <div className="flex items-center space-x-4">
                <div className="text-center">
                  <div className="text-lg font-bold text-red-600">{formatTime(timeLeft)}</div>
                  <div className="text-xs text-gray-500">Time Left</div>
                </div>
                <div className="flex space-x-2">
                  <button className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 transition-colors">
                    Switch Full Screen
                  </button>
                  <button className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 transition-colors">
                    Pause
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex h-[calc(100vh-80px)]">
          {/* TCS Main Content Area */}
          <div className="flex-1 bg-white">
            {/* Sections Header */}
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-700">SECTIONS</span>
                  <button className="px-3 py-1 bg-blue-600 text-white rounded text-sm">Test</button>
                </div>
                <div className="flex items-center space-x-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <span className="text-green-600 font-semibold">+1</span>
                    <span className="text-red-600">-0.33</span>
                    <span className="text-gray-600">Marks</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-gray-600">Time</span>
                    <span className="font-semibold">00:09</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Question Content */}
            <div className="p-6">
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Question No. {currentQuestion + 1}
                </h2>
                <div className="text-gray-800 text-base leading-relaxed mb-6">
                  <TextWithImages text={currentQuestionData.questionText} />
                </div>
                {currentQuestionData.questionImage && (
                  <img 
                    src={currentQuestionData.questionImage} 
                    alt="Question" 
                    className="max-w-full h-auto mb-6 rounded border"
                  />
                )}
              </div>
              
              {/* Options */}
              <div className="space-y-3 mb-8">
                {['A', 'B', 'C', 'D'].map((option) => {
                  const optionKey = `option${option}` as keyof Question;
                  const optionImageKey = `option${option}Image` as keyof Question;
                  const optionText = currentQuestionData[optionKey] as string;
                  const optionImage = currentQuestionData[optionImageKey] as string;
                  
                  // Always log for debugging
                  // console.log(`[OPTION-${option}]`, {
                  //   hasText: !!optionText?.trim(),
                  //   textLength: optionText?.length || 0,
                  //   textPreview: optionText?.substring(0, 50) || 'EMPTY',
                  //   hasImage: !!optionImage,
                  //   imageUrl: optionImage || 'NO IMAGE',
                  //   rawData: {
                  //     optionKey,
                  //     optionImageKey,
                  //     optionTextRaw: optionText,
                  //     optionImageRaw: optionImage
                  //   }
                  // });
                  
                  return (
                    <label
                      key={option}
                      className={`flex items-start space-x-3 p-3 border rounded cursor-pointer transition-colors ${
                        currentResponse?.selectedOption === option
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${currentQuestion}`}
                        value={option}
                        checked={currentResponse?.selectedOption === option}
                        onChange={() => handleOptionSelect(currentQuestionData.id, option)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-h-[20px]">
                        {/* Always show debug info in development */}
                        {process.env.NODE_ENV === 'development' && (
                          <div className="text-xs bg-yellow-50 border border-yellow-200 p-1 mb-1 rounded">
                            Option {option}: Text={optionText ? `"${optionText.substring(0, 30)}..."` : 'NULL'} | 
                            Image={optionImage ? 'YES' : 'NO'} | 
                            ImageURL={optionImage?.substring(0, 50) || 'N/A'}
                          </div>
                        )}
                        {optionText && optionText.trim() ? (
                          <TextWithImages text={optionText} className="text-gray-800" />
                        ) : (
                          <span className="text-gray-500 text-sm">[No text]</span>
                        )}
                        {optionImage ? (
                          <img 
                            src={optionImage} 
                            alt={`Option ${option}`} 
                            className="mt-2 max-w-full h-auto rounded border"
                            onError={(e) => {
                              console.error(`[OPTION-IMAGE-ERROR] Option ${option} image failed to load:`, optionImage);
                              (e.target as HTMLImageElement).style.border = '2px solid red';
                            }}
                            onLoad={() => {
                              // console.log(`[OPTION-IMAGE-SUCCESS] Option ${option} image loaded:`, optionImage);
                            }}
                          />
                        ) : (
                          <span className="text-gray-500 text-sm block mt-2">[No image]</span>
                        )}
                        {!optionText?.trim() && !optionImage && (
                          <div className="text-red-500 text-sm font-semibold p-2 bg-red-50 border border-red-200 rounded">
                            ⚠️ Option {option} has NO content (no text, no image)
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="flex justify-between items-center">
                <div className="flex space-x-3">
                  <button className="px-4 py-2 text-blue-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors">
                    Mark for Review & Next
                  </button>
                  <button
                    onClick={() => handleOptionSelect(currentQuestionData.id, '')}
                    className="px-4 py-2 text-blue-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors"
                  >
                    Clear Response
                  </button>
                </div>
                <button
                  onClick={() => handleQuestionNavigation(currentQuestion + 1)}
                  disabled={currentQuestion === mockTest.questions.length - 1}
                  className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save & Next
                </button>
              </div>
            </div>
          </div>

          {/* TCS Sidebar */}
          <div className="w-80 bg-blue-50 border-l border-gray-200">
            {/* User Info */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-sm">M</span>
                </div>
                <span className="font-medium text-gray-800">Manvi</span>
              </div>
            </div>

            {/* Legend */}
            <div className="p-4 border-b border-gray-200">
              <div className="space-y-2 text-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span className="text-gray-700">1 Answered</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-purple-500 rounded"></div>
                  <span className="text-gray-700">2 Marked</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-gray-400 rounded"></div>
                  <span className="text-gray-700">3 Not Visited</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-green-500 rounded border-2 border-purple-500"></div>
                  <span className="text-gray-700">Marked and answered</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span className="text-gray-700">Not Answered</span>
                </div>
              </div>
            </div>

            {/* Question Palette */}
            <div className="p-4">
              <h3 className="font-semibold text-gray-900 mb-4">SECTION : Test</h3>
              <div className="grid grid-cols-5 gap-2 mb-6">
                {mockTest.questions.map((_, index) => {
                  const status = getQuestionStatus(index);
                  const isCurrent = index === currentQuestion;
                  const isAnswered = responses[index]?.selectedOption;
                  
                  let bgColor = 'bg-gray-400'; // Not visited
                  if (isCurrent) {
                    bgColor = 'bg-blue-600';
                  } else if (isAnswered) {
                    bgColor = 'bg-green-500';
                  } else if (status === 'not-answered') {
                    bgColor = 'bg-red-500';
                  }
                  
                  return (
                    <button
                      key={index}
                      onClick={() => handleQuestionNavigation(index)}
                      className={`w-10 h-10 rounded text-sm font-medium text-white transition-colors ${bgColor} hover:opacity-80`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              
              {/* Sidebar Action Buttons */}
              <div className="space-y-2">
                <button className="w-full px-4 py-2 text-blue-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors text-sm">
                  Question Paper
                </button>
                <button className="w-full px-4 py-2 text-blue-600 bg-gray-100 rounded hover:bg-gray-200 transition-colors text-sm">
                  Instructions
                </button>
                <button
                  onClick={handleSubmitTest}
                  disabled={isSubmitting}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Test'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default TCS Interface
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-full mx-auto px-4 py-3">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-lg font-semibold text-gray-900">{mockTest.title}</h1>
              <p className="text-sm text-gray-600">{mockTest.category.name} {mockTest.examName?.name}</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-center">
                <div className="text-lg font-bold text-red-600">{formatTime(timeLeft)}</div>
                <div className="text-xs text-gray-500">Time Left</div>
              </div>
              <button
                onClick={handleSubmitTest}
                disabled={isSubmitting}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Test'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Question Panel */}
        <div className="flex-1 p-6">
          <div className="bg-white rounded-lg shadow-sm h-full">
            <div className="p-6 border-b border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Question {currentQuestion + 1} of {mockTest.questions.length}
                </h2>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  {currentQuestionData.subject && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                      {currentQuestionData.subject}
                    </span>
                  )}
                  <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded">
                    {currentQuestionData.marks} mark(s)
                  </span>
                </div>
              </div>
              
              <div className="prose max-w-none">
                <div className="text-gray-800 mb-4">
                  <TextWithImages text={currentQuestionData.questionText} />
                </div>
                {currentQuestionData.questionImage && (
                  <img 
                    src={currentQuestionData.questionImage} 
                    alt="Question" 
                    className="max-w-full h-auto mb-4 rounded border"
                  />
                )}
                
                {/* Debug Panel - Only visible during development */}
                {process.env.NODE_ENV === 'development' && currentQuestionData.debug && (
                  <div className="mt-4 p-3 bg-gray-100 border border-gray-300 rounded-md">
                    <details>
                      <summary className="font-medium text-gray-700 cursor-pointer">Debug Info</summary>
                      <pre className="mt-2 text-xs whitespace-pre-wrap text-gray-600 overflow-auto max-h-40">
                        {currentQuestionData.debug}
                      </pre>
                    </details>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6">
              <div className="space-y-4">
                {['A', 'B', 'C', 'D'].map((option) => {
                  const optionKey = `option${option}` as keyof Question;
                  const optionImageKey = `option${option}Image` as keyof Question;
                  const optionText = currentQuestionData[optionKey] as string;
                  const optionImage = currentQuestionData[optionImageKey] as string;
                  
                  return (
                    <label
                      key={option}
                      className={`block p-4 border rounded-lg cursor-pointer transition-colors ${
                        currentResponse?.selectedOption === option
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <input
                          type="radio"
                          name={`question-${currentQuestion}`}
                          value={option}
                          checked={currentResponse?.selectedOption === option}
                          onChange={() => handleOptionSelect(currentQuestionData.id, option)}
                          className="mt-1"
                        />
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-gray-700">{option})</span>
                            {optionText && optionText.trim() && (
                              <TextWithImages text={optionText} className="text-gray-800" />
                            )}
                          </div>
                          {optionImage && (
                            <img 
                              src={optionImage} 
                              alt={`Option ${option}`} 
                              className="mt-2 max-w-full h-auto rounded border"
                              onError={(e) => {
                                console.error(`[OPTION-IMAGE] Failed to load option ${option} image:`, optionImage);
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                              onLoad={() => {
                                // console.log(`[OPTION-IMAGE] Successfully loaded option ${option} image:`, optionImage);
                              }}
                            />
                          )}
                          {!optionText?.trim() && !optionImage && (
                            <span className="text-gray-400 italic">No option content</span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-between items-center mt-8">
                <button
                  onClick={() => handleQuestionNavigation(currentQuestion - 1)}
                  disabled={currentQuestion === 0}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  ← Previous
                </button>
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleOptionSelect(currentQuestionData.id, '')}
                    className="px-4 py-2 bg-yellow-100 text-yellow-700 rounded-lg hover:bg-yellow-200 transition-colors"
                  >
                    Clear Response
                  </button>
                  <button
                    onClick={() => handleQuestionNavigation(currentQuestion + 1)}
                    disabled={currentQuestion === mockTest.questions.length - 1}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Save & Next →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Question Palette */}
        <div className="w-80 p-6">
          <div className="bg-white rounded-lg shadow-sm">
            <div className="p-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Question Palette</h3>
            </div>
            
            <div className="p-4">
              <div className="grid grid-cols-5 gap-2 mb-4">
                {mockTest.questions.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => handleQuestionNavigation(index)}
                    className={`w-10 h-10 rounded text-sm font-medium transition-colors ${
                      index === currentQuestion
                        ? 'bg-blue-600 text-white'
                        : getStatusColor(getQuestionStatus(index))
                    }`}
                  >
                    {index + 1}
                  </button>
                ))}
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span>Answered ({responses.filter(r => r.selectedOption).length})</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-red-500 rounded"></div>
                  <span>Not Answered ({responses.filter(r => !r.selectedOption).length})</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-blue-600 rounded"></div>
                  <span>Current Question</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Test Interface Selection Modal */}
      <TestInterfaceModal
        key={`modal-${selectedInterface}`}
        isOpen={showInterfaceModal}
        onClose={() => setShowInterfaceModal(false)}
        onSelect={handleInterfaceSelection}
        currentInterface={selectedInterface}
      />
    </div>
  );
}