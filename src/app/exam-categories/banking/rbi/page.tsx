'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';

export default function RBIPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { data: session } = useSession();

  // Dynamic button logic
  // @ts-expect-error - NextAuth session type
  const isPremium = session?.user?.isPremium;

  const getButtonConfig = () => {
    if (!session) {
      return { text: "Get Started", href: "/auth/signup" };
    }
    if (isPremium) {
      return { text: "Explore Now", href: "/free-material" };
    }
    return { text: "Start Free Trial", href: "#" };
  };

  const buttonConfig = getButtonConfig();

  const rbiExams = [
    {
      name: "RBI Assistant",
      fullName: "Reserve Bank of India Assistant",
      description: "Entry-level position in India's central bank with excellent career prospects and prestige",
      posts: "Assistant in RBI Regional Offices",
      eligibility: "Bachelor's Degree (50% marks)",
      ageLimit: "20-28 years",
      salary: "₹14,650 - ₹25,750",
      icon: "🏛️",
      color: "from-red-500 to-red-600",
      bgColor: "from-red-50 to-red-100",
      difficulty: "High",
      popularity: "Very High",
      vacancies: "900+"
    },
    {
      name: "RBI Grade B Officer",
      fullName: "Reserve Bank of India Grade B Officer",
      description: "Direct recruitment to officer cadre in RBI with fast-track career progression",
      posts: "Officer in Grade B (DR) - General, DEPR, DSIM",
      eligibility: "Bachelor's Degree (60% marks)",
      ageLimit: "21-30 years",
      salary: "₹35,150 - ₹62,205",
      icon: "👨‍💼",
      color: "from-blue-500 to-blue-600",
      bgColor: "from-blue-50 to-blue-100",
      difficulty: "Very High",
      popularity: "Very High",
      vacancies: "200+"
    },
    {
      name: "RBI Security Guard",
      fullName: "Reserve Bank of India Security Guard",
      description: "Security personnel position in RBI with good benefits and job security",
      posts: "Security Guard in RBI Offices",
      eligibility: "10th Pass + Physical Standards",
      ageLimit: "18-25 years",
      salary: "₹16,000 - ₹35,000",
      icon: "🛡️",
      color: "from-green-500 to-green-600",
      bgColor: "from-green-50 to-green-100",
      difficulty: "Medium",
      popularity: "High",
      vacancies: "600+"
    },
    {
      name: "RBI Office Attendant",
      fullName: "Reserve Bank of India Office Attendant",
      description: "Support staff position in RBI with stable employment and benefits",
      posts: "Office Attendant in RBI Regional Offices",
      eligibility: "10th Pass",
      ageLimit: "18-25 years",
      salary: "₹10,000 - ₹25,000",
      icon: "👥",
      color: "from-purple-500 to-purple-600",
      bgColor: "from-purple-50 to-purple-100",
      difficulty: "Low",
      popularity: "High",
      vacancies: "400+"
    }
  ];

  const rbiBenefits = [
    {
      icon: "🏛️",
      title: "Central Bank Prestige",
      description: "Work with India's apex monetary authority and gain unmatched professional prestige",
      color: "from-red-500 to-red-600"
    },
    {
      icon: "💰",
      title: "Excellent Compensation",
      description: "Premium salary packages with regular DA, HRA, and performance-linked incentives",
      color: "from-green-500 to-green-600"
    },
    {
      icon: "🏠",
      title: "Housing & Accommodation",
      description: "Subsidized housing, HRA, and accommodation facilities in prime locations",
      color: "from-blue-500 to-blue-600"
    },
    {
      icon: "🏥",
      title: "Premium Healthcare",
      description: "Comprehensive medical coverage for self and family with cashless facilities",
      color: "from-purple-500 to-purple-600"
    },
    {
      icon: "📈",
      title: "Fast Career Growth",
      description: "Accelerated promotion opportunities and leadership roles in central banking",
      color: "from-orange-500 to-orange-600"
    },
    {
      icon: "🎓",
      title: "World-Class Training",
      description: "Training at RBI Academy and international exposure programs",
      color: "from-indigo-500 to-indigo-600"
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      {/* Hero Section */}
      <section className="relative min-h-[70vh] flex items-center justify-center px-4 py-20 bg-gradient-to-br from-blue-50 via-white to-green-50 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 left-10 w-72 h-72 bg-blue-200/30 rounded-full blur-3xl animate-pulse-glow"></div>
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-green-200/30 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1s' }}></div>
        </div>

        <div className="max-w-6xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full shadow-soft border border-blue-200/50 mb-8">
            <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
            <span className="text-sm font-semibold text-gray-700">Reserve Bank of India Careers</span>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight mb-8">
            <span className="gradient-text-primary">RBI Careers</span>
            <br />
            <span className="text-gray-800">Central Banking Excellence</span>
          </h1>

          <p className="text-lg md:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed mb-12">
            Join India's apex monetary authority with our specialized RBI exam preparation. Master central banking concepts and secure your prestigious career with the Reserve Bank of India.
          </p>

          {/* Take Test Button */}
          <div className="mb-12">
            <button className="px-8 py-4 bg-gradient-to-r from-blue-600 to-green-600 text-white rounded-xl font-semibold shadow-medium hover:shadow-strong hover:scale-105 transition-all duration-200 text-lg">
              Take Test
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            {[
              { number: "4+", label: "RBI Positions", icon: "🏛️" },
              { number: "2000+", label: "Annual Vacancies", icon: "💼" },
              { number: "₹8L+", label: "Starting Package", icon: "💰" },
              { number: "100%", label: "Job Security", icon: "🛡️" },
            ].map((stat, index) => (
              <div key={index} className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 shadow-soft hover:shadow-medium transition-all duration-300 border border-gray-200/50">
                <div className="text-3xl mb-2">{stat.icon}</div>
                <div className="text-2xl md:text-3xl font-bold gradient-text-primary mb-1">{stat.number}</div>
                <div className="text-sm text-gray-600 font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Banking Exams Grid */}
      <section className="py-20 px-4 bg-gradient-to-b from-white to-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold mb-6">
              <span>🏛️</span>
              <span>RBI Career Opportunities</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-800">
              Choose Your <span className="gradient-text-primary">RBI Career Path</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Explore comprehensive information about RBI recruitment opportunities and find the perfect match for your career aspirations in central banking.
            </p>
          </div>

          <div className="grid xl:grid-cols-2 gap-6 md:gap-8">
            {rbiExams.map((exam, index) => (
              <div key={index} className="group">
                <div className={`bg-gradient-to-br ${exam.bgColor} rounded-3xl p-6 md:p-8 border border-gray-200/50 hover:border-blue-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-[1.02]`}>
                  <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
                    <div className={`w-16 h-16 bg-gradient-to-br ${exam.color} rounded-2xl flex items-center justify-center shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 flex-shrink-0 mx-auto sm:mx-0`}>
                      <span className="text-2xl">{exam.icon}</span>
                    </div>

                    <div className="flex-1 text-center sm:text-left">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                        <h3 className="text-xl md:text-2xl font-bold text-gray-800 group-hover:text-blue-700 transition-colors duration-300">
                          {exam.name}
                        </h3>
                        <div className="flex gap-2 justify-center sm:justify-start">
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${exam.difficulty === 'High' ? 'bg-red-100 text-red-700' :
                              exam.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-green-100 text-green-700'
                            }`}>
                            {exam.difficulty}
                          </span>
                          <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-700">
                            {exam.vacancies}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm font-semibold text-gray-600 mb-3">{exam.fullName}</p>
                      <p className="text-gray-600 leading-relaxed mb-4 text-sm md:text-base">{exam.description}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 text-sm mb-4">
                        <div>
                          <span className="font-semibold text-gray-700">Eligibility:</span>
                          <span className="text-gray-600 ml-1">{exam.eligibility}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-gray-700">Age Limit:</span>
                          <span className="text-gray-600 ml-1">{exam.ageLimit}</span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="font-semibold text-gray-700">Salary Range:</span>
                          <span className="text-green-600 ml-1 font-semibold">{exam.salary}</span>
                        </div>
                      </div>

                      <div className="p-3 bg-white/70 rounded-xl border border-white/50 mb-6">
                        <span className="font-semibold text-gray-700 text-sm">Key Posts: </span>
                        <span className="text-gray-600 text-sm">{exam.posts}</span>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <Link href="#" className={`px-4 md:px-6 py-3 bg-gradient-to-r ${exam.color} text-white rounded-xl font-semibold shadow-medium hover:shadow-strong transform hover:scale-105 transition-all duration-200 text-sm md:text-base text-center`}>
                          Start Preparation
                        </Link>
                        <button className="px-4 md:px-6 py-3 bg-white text-gray-700 border border-gray-300 rounded-xl font-semibold hover:border-blue-300 hover:text-blue-600 transition-all duration-200 text-sm md:text-base">
                          View Syllabus
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RBI Selection Process */}
      <section className="py-16 bg-gradient-to-br from-red-50 to-blue-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              RBI Selection Process
            </h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              The RBI selection is conducted in multiple rigorous stages to select the best candidates for India's central bank
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Prelims */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-red-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                  1
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Preliminary Exam</h3>
                  <p className="text-gray-600">Computer Based Test</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Duration</span>
                  <span className="text-red-600 font-semibold">60 minutes</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Questions</span>
                  <span className="text-red-600 font-semibold">100</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Marks</span>
                  <span className="text-red-600 font-semibold">100</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-medium text-gray-700">Negative Marking</span>
                  <span className="text-red-500 font-semibold">0.25 marks</span>
                </div>
              </div>

              <div className="mt-6">
                <h4 className="font-semibold text-gray-900 mb-3">Subjects:</h4>
                <div className="space-y-2">
                  <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">English Language</span>
                    <div className="text-xs text-gray-600">30 Questions, 20 minutes</div>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Numerical Ability</span>
                    <div className="text-xs text-gray-600">35 Questions, 20 minutes</div>
                  </div>
                  <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Reasoning Ability</span>
                    <div className="text-xs text-gray-600">35 Questions, 20 minutes</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mains */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-blue-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                  2
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Mains Exam</h3>
                  <p className="text-gray-600">Computer Based Test</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Duration</span>
                  <span className="text-blue-600 font-semibold">2.5 hours</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Questions</span>
                  <span className="text-blue-600 font-semibold">200</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Marks</span>
                  <span className="text-blue-600 font-semibold">200</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-medium text-gray-700">Negative Marking</span>
                  <span className="text-red-500 font-semibold">0.25 marks</span>
                </div>
              </div>

              <div className="mt-6">
                <h4 className="font-semibold text-gray-900 mb-3">Sections:</h4>
                <div className="space-y-2">
                  <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">English Language</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Numerical Ability</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Reasoning Ability</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-orange-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">General Awareness</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-yellow-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Computer Knowledge</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Language Proficiency Test */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-purple-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                  3
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Language Proficiency Test</h3>
                  <p className="text-gray-600">Qualifying Test</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Duration</span>
                  <span className="text-purple-600 font-semibold">30 minutes</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Type</span>
                  <span className="text-purple-600 font-semibold">Descriptive</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Nature</span>
                  <span className="text-purple-600 font-semibold">Qualifying</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-medium text-gray-700">Languages</span>
                  <span className="text-green-500 font-semibold">Hindi & English</span>
                </div>
              </div>

              <div className="mt-6">
                <h4 className="font-semibold text-gray-900 mb-3">Test Components:</h4>
                <div className="space-y-2">
                  <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Hindi Passage</span>
                    <div className="text-xs text-gray-600">Translation to English</div>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">English Passage</span>
                    <div className="text-xs text-gray-600">Translation to Hindi</div>
                  </div>
                  <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Essay Writing</span>
                    <div className="text-xs text-gray-600">Hindi or English</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 text-center">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 inline-block">
              <p className="text-sm text-red-800">
                <strong>Final Selection:</strong> Based on Mains Exam scores only (Language Test is qualifying in nature)
              </p>
            </div>
          </div>

          {/* RBI Grade B Process */}
          <div className="mt-12">
            <h3 className="text-2xl font-bold text-gray-900 text-center mb-8">RBI Grade B Officer Process</h3>
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Phase I */}
              <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-indigo-500">
                <div className="flex items-center mb-6">
                  <div className="w-12 h-12 bg-indigo-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                    1
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-gray-900">Phase I</h4>
                    <p className="text-gray-600">Objective Test</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Duration</span>
                    <span className="text-indigo-600 font-semibold">2 hours</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Questions</span>
                    <span className="text-indigo-600 font-semibold">200</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="font-medium text-gray-700">Marks</span>
                    <span className="text-indigo-600 font-semibold">200</span>
                  </div>
                </div>

                <div className="mt-6">
                  <h5 className="font-semibold text-gray-900 mb-3">Subjects:</h5>
                  <div className="space-y-2">
                    <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">General Awareness</span>
                    </div>
                    <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">English Language</span>
                    </div>
                    <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Quantitative Aptitude</span>
                    </div>
                    <div className="bg-orange-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Reasoning</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Phase II */}
              <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-teal-500">
                <div className="flex items-center mb-6">
                  <div className="w-12 h-12 bg-teal-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                    2
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-gray-900">Phase II</h4>
                    <p className="text-gray-600">Descriptive Test</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Duration</span>
                    <span className="text-teal-600 font-semibold">3 hours</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Type</span>
                    <span className="text-teal-600 font-semibold">Descriptive</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="font-medium text-gray-700">Marks</span>
                    <span className="text-teal-600 font-semibold">300</span>
                  </div>
                </div>

                <div className="mt-6">
                  <h5 className="font-semibold text-gray-900 mb-3">Papers:</h5>
                  <div className="space-y-2">
                    <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Economic & Social Issues</span>
                      <div className="text-xs text-gray-600">100 marks</div>
                    </div>
                    <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Finance & Management</span>
                      <div className="text-xs text-gray-600">100 marks</div>
                    </div>
                    <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">English (Essay, Précis, Comprehension)</span>
                      <div className="text-xs text-gray-600">100 marks</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interview */}
              <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-pink-500">
                <div className="flex items-center mb-6">
                  <div className="w-12 h-12 bg-pink-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                    3
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-gray-900">Interview</h4>
                    <p className="text-gray-600">Personal Interview</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Duration</span>
                    <span className="text-pink-600 font-semibold">20-30 minutes</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-gray-100">
                    <span className="font-medium text-gray-700">Marks</span>
                    <span className="text-pink-600 font-semibold">50</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="font-medium text-gray-700">Qualifying</span>
                    <span className="text-green-500 font-semibold">33% marks</span>
                  </div>
                </div>

                <div className="mt-6">
                  <h5 className="font-semibold text-gray-900 mb-3">Focus Areas:</h5>
                  <div className="space-y-2">
                    <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Central Banking Knowledge</span>
                    </div>
                    <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Economic Policies</span>
                    </div>
                    <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                      <span className="font-medium">Leadership Qualities</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 text-center">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 inline-block">
                <p className="text-sm text-blue-800">
                  <strong>Grade B Final Selection:</strong> Phase I (Qualifying) + Phase II (70%) + Interview (30%)
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Banking Benefits */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-full text-sm font-semibold mb-6">
              <span>🎁</span>
              <span>RBI Career Benefits</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-800">
              Why Choose <span className="gradient-text-primary">RBI Career?</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Discover the exceptional benefits and career advantages that make RBI one of the most prestigious career destinations in India.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {rbiBenefits.map((benefit, index) => (
              <div key={index} className="group">
                <div className="bg-gradient-to-br from-gray-50 to-white rounded-2xl p-6 border border-gray-200/50 hover:border-blue-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-105 text-center">
                  <div className={`w-16 h-16 bg-gradient-to-br ${benefit.color} rounded-2xl flex items-center justify-center mb-4 shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 mx-auto`}>
                    <span className="text-2xl">{benefit.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-3 group-hover:text-blue-700 transition-colors duration-300">
                    {benefit.title}
                  </h3>
                  <p className="text-gray-600 leading-relaxed">
                    {benefit.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Success Roadmap */}
      <section className="py-20 px-4 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-100 text-orange-700 rounded-full text-sm font-semibold mb-6">
              <span>📚</span>
              <span>Success Roadmap</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-800">
              Your <span className="gradient-text-primary">RBI Success Path</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Follow our proven 3-phase preparation strategy designed by RBI experts to maximize your success rate in central banking exams.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {[
              {
                phase: "Foundation Phase",
                duration: "3-4 Months",
                focus: "Basic Concepts & RBI Awareness",
                activities: ["RBI Functions", "Monetary Policy", "Banking Regulations", "Quantitative Aptitude", "English Language"],
                color: "from-blue-500 to-blue-600",
                bgColor: "from-blue-50 to-blue-100"
              },
              {
                phase: "Intensive Phase",
                duration: "4-5 Months",
                focus: "Advanced Topics & RBI Specialization",
                activities: ["Central Banking", "Economic Policies", "RBI Previous Papers", "Mock Tests", "Financial Markets"],
                color: "from-green-500 to-green-600",
                bgColor: "from-green-50 to-green-100"
              },
              {
                phase: "Final Phase",
                duration: "2-3 Months",
                focus: "Final Preparation & Interview",
                activities: ["RBI Current Affairs", "Full-Length Tests", "Interview Practice", "Language Proficiency", "Final Strategy"],
                color: "from-orange-500 to-orange-600",
                bgColor: "from-orange-50 to-orange-100"
              }
            ].map((phase, index) => (
              <div key={index} className="group relative">
                {/* Connecting Line */}
                {index < 2 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 w-8 h-0.5 bg-gradient-to-r from-gray-300 to-gray-200 z-0"></div>
                )}

                <div className={`bg-gradient-to-br ${phase.bgColor} rounded-3xl p-8 border border-gray-200/50 hover:border-blue-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-105 relative z-10`}>
                  <div className="text-center mb-6">
                    <div className={`w-16 h-16 bg-gradient-to-br ${phase.color} rounded-2xl flex items-center justify-center mb-4 shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 mx-auto`}>
                      <span className="text-white font-bold text-xl">{index + 1}</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-800 mb-2 group-hover:text-blue-700 transition-colors duration-300">
                      {phase.phase}
                    </h3>
                    <p className="text-sm font-semibold text-gray-600">{phase.duration}</p>
                  </div>

                  <div className="text-center mb-6">
                    <h4 className="font-bold text-gray-800 mb-3">{phase.focus}</h4>
                    <div className="space-y-2">
                      {phase.activities.map((activity, actIndex) => (
                        <div key={actIndex} className="inline-block px-3 py-1 bg-white/70 rounded-full text-xs font-semibold text-gray-700 border border-white/50 mr-2 mb-2">
                          {activity}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-gradient-to-r from-blue-600 via-green-600 to-blue-700 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Join <span className="text-yellow-300">Reserve Bank of India?</span>
          </h2>
          <p className="text-xl text-blue-100 mb-8 leading-relaxed">
            Join the elite group of RBI officers who have built their careers through our comprehensive RBI exam preparation program.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={buttonConfig.href} className="px-8 py-4 bg-white text-blue-600 rounded-xl font-semibold shadow-medium hover:shadow-strong hover:scale-105 transition-all duration-200 text-lg">
              {buttonConfig.text}
            </Link>
            <Link href="#" className="px-8 py-4 bg-transparent border-2 border-white text-white rounded-xl font-semibold hover:bg-white hover:text-blue-600 transition-all duration-200 text-lg">
              Download Syllabus
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
} 