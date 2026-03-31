'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';

export default function RRBPage() {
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

  const rrbExams = [
    {
      name: "RRB Officer Scale-I",
      fullName: "Regional Rural Bank Officer Scale-I",
      description: "Assistant Manager level position in Regional Rural Banks focusing on rural banking operations",
      posts: "Assistant Manager in Regional Rural Banks",
      eligibility: "Bachelor's Degree",
      ageLimit: "18-30 years",
      salary: "₹23,700 - ₹42,020",
      icon: "🌾",
      color: "from-green-500 to-green-600",
      bgColor: "from-green-50 to-green-100",
      difficulty: "High",
      popularity: "Very High",
      vacancies: "5,000+"
    },
    {
      name: "RRB Officer Scale-II",
      fullName: "Regional Rural Bank Officer Scale-II",
      description: "Manager level position with specialized roles in IT, Law, Marketing, Treasury, etc.",
      posts: "Manager (General Banking, IT, Law, Marketing)",
      eligibility: "Bachelor's Degree + 2 years experience",
      ageLimit: "21-32 years",
      salary: "₹31,705 - ₹45,950",
      icon: "👨‍💼",
      color: "from-blue-500 to-blue-600",
      bgColor: "from-blue-50 to-blue-100",
      difficulty: "Very High",
      popularity: "High",
      vacancies: "1,500+"
    },
    {
      name: "RRB Officer Scale-III",
      fullName: "Regional Rural Bank Officer Scale-III",
      description: "Senior Manager position with administrative and supervisory responsibilities",
      posts: "Senior Manager in Regional Rural Banks",
      eligibility: "Bachelor's Degree + 5 years experience",
      ageLimit: "21-40 years",
      salary: "₹42,020 - ₹51,490",
      icon: "🏛️",
      color: "from-purple-500 to-purple-600",
      bgColor: "from-purple-50 to-purple-100",
      difficulty: "Very High",
      popularity: "High",
      vacancies: "500+"
    },
    {
      name: "RRB Office Assistant",
      fullName: "Regional Rural Bank Office Assistant",
      description: "Clerical position supporting rural banking operations and customer service",
      posts: "Office Assistant (Multipurpose) in RRBs",
      eligibility: "12th Pass",
      ageLimit: "18-28 years",
      salary: "₹15,000 - ₹19,000",
      icon: "📋",
      color: "from-orange-500 to-orange-600",
      bgColor: "from-orange-50 to-orange-100",
      difficulty: "Medium",
      popularity: "Very High",
      vacancies: "8,000+"
    }
  ];

  const rrbBenefits = [
    {
      icon: "🌾",
      title: "Rural Development Focus",
      description: "Contribute to rural economic development and agricultural financing initiatives",
      color: "from-green-500 to-green-600"
    },
    {
      icon: "💰",
      title: "Competitive Salary",
      description: "Attractive salary packages with regular increments and rural area allowances",
      color: "from-blue-500 to-blue-600"
    },
    {
      icon: "🏠",
      title: "Housing Benefits",
      description: "Subsidized housing and accommodation facilities in rural postings",
      color: "from-purple-500 to-purple-600"
    },
    {
      icon: "🏥",
      title: "Medical Benefits",
      description: "Comprehensive healthcare coverage for employee and family members",
      color: "from-red-500 to-red-600"
    },
    {
      icon: "📈",
      title: "Career Growth",
      description: "Clear promotion pathways from Officer Scale-I to senior management roles",
      color: "from-orange-500 to-orange-600"
    },
    {
      icon: "🎓",
      title: "Training & Development",
      description: "Regular training programs on rural banking and agricultural finance",
      color: "from-indigo-500 to-indigo-600"
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />

      {/* Hero Section */}
      <section className="relative min-h-[70vh] flex items-center justify-center px-4 py-20 bg-gradient-to-br from-green-50 via-white to-yellow-50 overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 left-10 w-72 h-72 bg-green-200/30 rounded-full blur-3xl animate-pulse-glow"></div>
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-yellow-200/30 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1s' }}></div>
        </div>

        <div className="max-w-6xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full shadow-soft border border-green-200/50 mb-8">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            <span className="text-sm font-semibold text-gray-700">Regional Rural Banks Careers</span>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight mb-8">
            <span className="gradient-text-primary">RRB Careers</span>
            <br />
            <span className="text-gray-800">Rural Banking Excellence</span>
          </h1>

          <p className="text-lg md:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed mb-12">
            Join Regional Rural Banks and contribute to rural development while building a rewarding career in agricultural and rural finance.
          </p>

          {/* Take Test Button */}
          <div className="mb-12">
            <button className="px-8 py-4 bg-gradient-to-r from-green-600 to-yellow-600 text-white rounded-xl font-semibold shadow-medium hover:shadow-strong hover:scale-105 transition-all duration-200 text-lg">
              Take Test
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            {[
              { number: "56", label: "RRBs in India", icon: "🏦" },
              { number: "15K+", label: "Annual Vacancies", icon: "💼" },
              { number: "₹5L+", label: "Starting Package", icon: "💰" },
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

      {/* RRB Exams Grid */}
      <section className="py-20 px-4 bg-gradient-to-b from-white to-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-full text-sm font-semibold mb-6">
              <span>🌾</span>
              <span>RRB Career Opportunities</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-800">
              Choose Your <span className="gradient-text-primary">RRB Career Path</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Explore comprehensive information about RRB positions and find the perfect match for your career aspirations in rural banking.
            </p>
          </div>

          <div className="grid xl:grid-cols-2 gap-6 md:gap-8">
            {rrbExams.map((exam, index) => (
              <div key={index} className="group">
                <div className={`bg-gradient-to-br ${exam.bgColor} rounded-3xl p-6 md:p-8 border border-gray-200/50 hover:border-green-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-[1.02]`}>
                  <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
                    <div className={`w-16 h-16 bg-gradient-to-br ${exam.color} rounded-2xl flex items-center justify-center shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 flex-shrink-0 mx-auto sm:mx-0`}>
                      <span className="text-2xl">{exam.icon}</span>
                    </div>

                    <div className="flex-1 text-center sm:text-left">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3">
                        <h3 className="text-xl md:text-2xl font-bold text-gray-800 group-hover:text-green-700 transition-colors duration-300">
                          {exam.name}
                        </h3>
                        <div className="flex gap-2 justify-center sm:justify-start">
                          <span className={`px-2 py-1 text-xs font-semibold rounded-full ${exam.difficulty === 'Very High' ? 'bg-red-100 text-red-700' :
                              exam.difficulty === 'High' ? 'bg-orange-100 text-orange-700' :
                                exam.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-700' :
                                  'bg-green-100 text-green-700'
                            }`}>
                            {exam.difficulty}
                          </span>
                          <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700">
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
                        <button className="px-4 md:px-6 py-3 bg-white text-gray-700 border border-gray-300 rounded-xl font-semibold hover:border-green-300 hover:text-green-600 transition-all duration-200 text-sm md:text-base">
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

      {/* RRB Selection Process */}
      <section className="py-16 bg-gradient-to-br from-green-50 to-yellow-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              RRB Selection Process
            </h2>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              The RRB selection is conducted in multiple stages to assess candidates comprehensively for rural banking positions
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Prelims */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-green-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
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
                  <span className="text-green-600 font-semibold">45 minutes</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Questions</span>
                  <span className="text-green-600 font-semibold">80</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Marks</span>
                  <span className="text-green-600 font-semibold">80</span>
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
                    <span className="font-medium">Reasoning</span>
                    <div className="text-xs text-gray-600">40 Questions, 35 minutes</div>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Numerical Ability</span>
                    <div className="text-xs text-gray-600">40 Questions, 35 minutes</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mains */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-yellow-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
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
                  <span className="text-yellow-600 font-semibold">2 hours</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Questions</span>
                  <span className="text-yellow-600 font-semibold">200</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Marks</span>
                  <span className="text-yellow-600 font-semibold">200</span>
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
                    <span className="font-medium">Reasoning</span>
                    <div className="text-xs text-gray-600">40 Questions, 50 marks</div>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Numerical Ability</span>
                    <div className="text-xs text-gray-600">40 Questions, 50 marks</div>
                  </div>
                  <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">General Awareness</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-orange-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">English/Hindi Language</span>
                    <div className="text-xs text-gray-600">40 Questions, 40 marks</div>
                  </div>
                  <div className="bg-yellow-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Computer Knowledge</span>
                    <div className="text-xs text-gray-600">40 Questions, 20 marks</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interview */}
            <div className="bg-white rounded-2xl shadow-xl p-8 hover:shadow-2xl transition-all duration-300 border-l-4 border-orange-500">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                  3
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Interview</h3>
                  <p className="text-gray-600">Personal Interview</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Duration</span>
                  <span className="text-orange-600 font-semibold">15-20 minutes</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Type</span>
                  <span className="text-orange-600 font-semibold">Face-to-face</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="font-medium text-gray-700">Marks</span>
                  <span className="text-orange-600 font-semibold">100</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="font-medium text-gray-700">Qualifying Marks</span>
                  <span className="text-green-500 font-semibold">40% (35% for SC/ST/OBC/PWD)</span>
                </div>
              </div>

              <div className="mt-6">
                <h4 className="font-semibold text-gray-900 mb-3">Assessment Areas:</h4>
                <div className="space-y-2">
                  <div className="bg-blue-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Rural Banking Knowledge</span>
                  </div>
                  <div className="bg-green-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Agricultural Finance</span>
                  </div>
                  <div className="bg-purple-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Communication Skills</span>
                  </div>
                  <div className="bg-orange-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Leadership & Problem Solving</span>
                  </div>
                  <div className="bg-yellow-50 px-3 py-2 rounded-lg text-sm">
                    <span className="font-medium">Local Language Proficiency</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 text-center">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 inline-block">
              <p className="text-sm text-green-800">
                <strong>Final Selection:</strong> Based on Mains (80%) + Interview (20%) scores for Officer Scale positions
              </p>
            </div>
          </div>

          {/* Additional Process Info */}
          <div className="mt-8 grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-green-500">
              <h4 className="font-bold text-gray-900 mb-3 flex items-center">
                <span className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mr-3">
                  <span className="text-green-600 text-sm">📋</span>
                </span>
                Officer Scale Positions
              </h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Scale-I: Prelims → Mains → Interview</li>
                <li>• Scale-II: Single Exam → Interview</li>
                <li>• Scale-III: Single Exam → Interview</li>
                <li>• Local language test for all positions</li>
              </ul>
            </div>

            <div className="bg-white rounded-xl shadow-lg p-6 border-l-4 border-yellow-500">
              <h4 className="font-bold text-gray-900 mb-3 flex items-center">
                <span className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center mr-3">
                  <span className="text-yellow-600 text-sm">👥</span>
                </span>
                Office Assistant
              </h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li>• Single Phase Exam</li>
                <li>• 200 Questions in 2 hours</li>
                <li>• No interview for clerical positions</li>
                <li>• Local language proficiency test</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* RRB Benefits */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-100 text-yellow-700 rounded-full text-sm font-semibold mb-6">
              <span>🎁</span>
              <span>RRB Career Benefits</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-800">
              Why Choose <span className="gradient-text-primary">RRB Career?</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Discover the exceptional benefits and career advantages that make Regional Rural Banks an ideal choice for rural development enthusiasts.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {rrbBenefits.map((benefit, index) => (
              <div key={index} className="group">
                <div className="bg-gradient-to-br from-gray-50 to-white rounded-2xl p-6 border border-gray-200/50 hover:border-green-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-105 text-center">
                  <div className={`w-16 h-16 bg-gradient-to-br ${benefit.color} rounded-2xl flex items-center justify-center mb-4 shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 mx-auto`}>
                    <span className="text-2xl">{benefit.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-3 group-hover:text-green-700 transition-colors duration-300">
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
              Your <span className="gradient-text-primary">RRB Success Path</span>
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Follow our proven 3-phase preparation strategy designed by RRB experts to maximize your success rate in rural banking exams.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {[
              {
                phase: "Foundation Phase",
                duration: "3-4 Months",
                focus: "Basic Concepts & Rural Banking",
                activities: ["Rural Banking Basics", "Agricultural Finance", "Quantitative Aptitude", "English Language", "Reasoning Ability"],
                color: "from-green-500 to-green-600",
                bgColor: "from-green-50 to-green-100"
              },
              {
                phase: "Intensive Phase",
                duration: "4-5 Months",
                focus: "Advanced Topics & Practice",
                activities: ["RRB Previous Papers", "Mock Tests", "Computer Knowledge", "Financial Awareness", "Current Affairs"],
                color: "from-yellow-500 to-yellow-600",
                bgColor: "from-yellow-50 to-yellow-100"
              },
              {
                phase: "Final Phase",
                duration: "2-3 Months",
                focus: "Final Preparation & Interview",
                activities: ["Complete Revision", "Full-Length Tests", "Interview Practice", "Group Discussions", "Final Strategy"],
                color: "from-orange-500 to-orange-600",
                bgColor: "from-orange-50 to-orange-100"
              }
            ].map((phase, index) => (
              <div key={index} className="group relative">
                {/* Connecting Line */}
                {index < 2 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 w-8 h-0.5 bg-gradient-to-r from-gray-300 to-gray-200 z-0"></div>
                )}

                <div className={`bg-gradient-to-br ${phase.bgColor} rounded-3xl p-8 border border-gray-200/50 hover:border-green-300/50 transition-all duration-500 hover:shadow-strong transform hover:scale-105 relative z-10`}>
                  <div className="text-center mb-6">
                    <div className={`w-16 h-16 bg-gradient-to-br ${phase.color} rounded-2xl flex items-center justify-center mb-4 shadow-medium group-hover:shadow-strong transition-all duration-300 group-hover:scale-110 mx-auto`}>
                      <span className="text-white font-bold text-xl">{index + 1}</span>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-800 mb-2 group-hover:text-green-700 transition-colors duration-300">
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
      <section className="py-20 px-4 bg-gradient-to-r from-green-600 via-yellow-600 to-green-700 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Join <span className="text-yellow-300">Regional Rural Banks?</span>
          </h2>
          <p className="text-xl text-green-100 mb-8 leading-relaxed">
            Join thousands of RRB officers who are making a difference in rural India while building rewarding careers in agricultural finance.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={buttonConfig.href} className="px-8 py-4 bg-white text-green-600 rounded-xl font-semibold shadow-medium hover:shadow-strong hover:scale-105 transition-all duration-200 text-lg">
              {buttonConfig.text}
            </Link>
            <Link href="#" className="px-8 py-4 bg-transparent border-2 border-white text-white rounded-xl font-semibold hover:bg-white hover:text-green-600 transition-all duration-200 text-lg">
              Download Syllabus
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}