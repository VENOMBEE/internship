'use client';

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { useUserPremium } from "../hooks/useUserPremium";
import { examCategories, getExamDisplayName } from "../constants";

const logo = "/images/Sarkari Parcha.png";

interface HeaderProps {
  isMobileMenuOpen?: boolean;
  setIsMobileMenuOpen?: (open: boolean) => void;
}

// Mapping exam categories to their respective routes
const categoryRoutes: { [key: string]: string } = {
  "SSC Exams": "/exam-categories/ssc",
  "Railways (RRB)": "/exam-categories/railways",
  "Banking": "/exam-categories/banking",
  "Defence": "/exam-categories/defence",
  "Teaching": "/exam-categories/teaching",
  "UPSC": "/exam-categories/upsc",
  "State-Level PSC Exams": "/exam-categories/state-psc",
  "Police Recruitment": "/exam-categories/police",
  "Other State Govt. Jobs": "#",
  "Insurance Exams": "#",
  "High Court & Judiciary Exams": "#",
  "Entrance Exams for Govt Colleges": "#"
};

function HeaderWithSession({ isMobileMenuOpen: propIsMobileMenuOpen, setIsMobileMenuOpen: propSetIsMobileMenuOpen }: HeaderProps) {
  const [internalIsMobileMenuOpen, setInternalIsMobileMenuOpen] = useState(false);

  const isMobileMenuOpen = propIsMobileMenuOpen ?? internalIsMobileMenuOpen;

  const setIsMobileMenuOpen = (open: boolean) => {
    if (propSetIsMobileMenuOpen) {
      propSetIsMobileMenuOpen(open);
    } else {
      setInternalIsMobileMenuOpen(open);
    }
  };
  const [isExploreExamsDropdownOpen, setIsExploreExamsDropdownOpen] = useState(false);
  const [isPYQDropdownOpen, setIsPYQDropdownOpen] = useState(false);
  const [isMockTestsDropdownOpen, setIsMockTestsDropdownOpen] = useState(false);
  // const [isTestsDropdownOpen, setIsTestsDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hoveredPyqCategory, setHoveredPyqCategory] = useState<{ name: string; slug: string } | null>(null);
  const [hoveredMockTestCategory, setHoveredMockTestCategory] = useState<{ name: string; slug: string } | null>(null);
  const [pyqCategoriesFromApi, setPyqCategoriesFromApi] = useState<Array<{ name: string; slug: string }>>([]);
  const [pyqExamNamesByCategory, setPyqExamNamesByCategory] = useState<Record<string, Array<{ name: string; slug: string }>>>({});
  const [pyqExamNamesLoadingByCategory, setPyqExamNamesLoadingByCategory] = useState<Record<string, boolean>>({});
  const [mockTestCategoriesFromApi, setMockTestCategoriesFromApi] = useState<Array<{ name: string; slug: string }>>([]);
  const [mockTestExamNamesByCategory, setMockTestExamNamesByCategory] = useState<Record<string, Array<{ name: string; slug: string }>>>({});
  const [mockTestExamNamesLoadingByCategory, setMockTestExamNamesLoadingByCategory] = useState<Record<string, boolean>>({});
  const exploreDropdownRef = useRef<HTMLDivElement>(null);
  // const testsDropdownRef = useRef<HTMLDivElement>(null);
  const pyqDropdownRef = useRef<HTMLDivElement>(null);
  const mockTestDropdownRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);
  const { data: session, status } = useSession();
  const { isPremium } = useUserPremium();

  // Simplified session state management
  const sessionState = {
    isLoading: status === 'loading',
    isAuthenticated: !!session,
    user: session?.user
  };

  const handleSignOut = async () => {
    await signOut({ callbackUrl: '/' });
  };

  // Close user dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isUserDropdownOpen) return;
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsUserDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserDropdownOpen]);

  // Close explore dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isExploreExamsDropdownOpen) return;
      if (exploreDropdownRef.current && !exploreDropdownRef.current.contains(event.target as Node)) {
        setIsExploreExamsDropdownOpen(false);
        setHoveredCategory(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isExploreExamsDropdownOpen]);

  // Close tests dropdown on outside click
  // useEffect(() => {
  //   const handleClickOutside = (event: MouseEvent) => {
  //     if (!isTestsDropdownOpen) return;
  //     if (testsDropdownRef.current && !testsDropdownRef.current.contains(event.target as Node)) {
  //       setIsTestsDropdownOpen(false);
  //     }
  //   };
  //   document.addEventListener('mousedown', handleClickOutside);
  //   return () => document.removeEventListener('mousedown', handleClickOutside);
  // }, [isTestsDropdownOpen]);

  // Close PYQ dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isPYQDropdownOpen) return;
      if (pyqDropdownRef.current && !pyqDropdownRef.current.contains(event.target as Node)) {
        setIsPYQDropdownOpen(false);
        setHoveredPyqCategory(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isPYQDropdownOpen]);

  // Close Mock Tests dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isMockTestsDropdownOpen) return;
      if (mockTestDropdownRef.current && !mockTestDropdownRef.current.contains(event.target as Node)) {
        setIsMockTestsDropdownOpen(false);
        setHoveredMockTestCategory(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMockTestsDropdownOpen]);

  // Fetch PYQ categories for header dropdown
  useEffect(() => {
    let cancelled = false;

    const fetchPyqCategories = async () => {
      try {
        const response = await fetch('/api/pyq/categories');
        if (!response.ok) return;
        const data = (await response.json()) as { categories?: Array<{ name: string; slug: string }> };
        const categories = Array.isArray(data?.categories)
          ? data.categories.map(c => ({ name: c.name, slug: c.slug }))
          : [];
        if (!cancelled) setPyqCategoriesFromApi(categories);
      } catch {
        // silent fallback to static categories
      }
    };

    fetchPyqCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  // PYQ categories mapping
  const pyqCategories = [
    { name: "SSC Exams", slug: "ssc" },
    { name: "Railways (RRB)", slug: "railways" },
    { name: "Banking", slug: "banking" },
    { name: "Defence", slug: "defence" },
    { name: "Teaching", slug: "teaching" },
    { name: "UPSC", slug: "upsc" },
    { name: "State PSC", slug: "state-psc" },
    { name: "Police", slug: "police" }
  ];

  const effectivePyqCategories = pyqCategoriesFromApi.length > 0 ? pyqCategoriesFromApi : pyqCategories;

  const ensurePyqExamNames = async (categorySlug: string) => {
    if (!categorySlug) return;
    if (pyqExamNamesByCategory[categorySlug]) return;
    if (pyqExamNamesLoadingByCategory[categorySlug]) return;

    setPyqExamNamesLoadingByCategory(prev => ({ ...prev, [categorySlug]: true }));
    try {
      const response = await fetch(`/api/pyq/${categorySlug}/exam-names`);
      if (!response.ok) return;
      const data = (await response.json()) as { examNames?: Array<{ name: string; slug: string }> };
      const examNames = Array.isArray(data?.examNames)
        ? data.examNames.map(e => ({ name: e.name, slug: e.slug }))
        : [];
      setPyqExamNamesByCategory(prev => ({ ...prev, [categorySlug]: examNames }));
    } catch {
      // ignore
    } finally {
      setPyqExamNamesLoadingByCategory(prev => ({ ...prev, [categorySlug]: false }));
    }
  };

  // Mock Test categories mapping (same as PYQ for now)
  const mockTestCategories = [
    { name: "SSC Exams", slug: "ssc" },
    { name: "Railways (RRB)", slug: "railways" },
    { name: "Banking", slug: "banking" },
    { name: "Defence", slug: "defence" },
    { name: "Teaching", slug: "teaching" },
    { name: "UPSC", slug: "upsc" },
    { name: "State PSC", slug: "state-psc" },
    { name: "Police", slug: "police" }
  ];

  const effectiveMockTestCategories = mockTestCategoriesFromApi.length > 0 ? mockTestCategoriesFromApi : mockTestCategories;

  const ensureMockTestExamNames = async (categorySlug: string) => {
    if (!categorySlug) return;
    if (mockTestExamNamesByCategory[categorySlug]) return;
    if (mockTestExamNamesLoadingByCategory[categorySlug]) return;

    setMockTestExamNamesLoadingByCategory(prev => ({ ...prev, [categorySlug]: true }));
    try {
      const response = await fetch(`/api/mock-tests/${categorySlug}/exam-names`);
      if (!response.ok) return;
      const data = (await response.json()) as { examNames?: Array<{ name: string; slug: string }> };
      const examNames = Array.isArray(data?.examNames)
        ? data.examNames.map(e => ({ name: e.name, slug: e.slug }))
        : [];
      setMockTestExamNamesByCategory(prev => ({ ...prev, [categorySlug]: examNames }));
    } catch {
      // ignore
    } finally {
      setMockTestExamNamesLoadingByCategory(prev => ({ ...prev, [categorySlug]: false }));
    }
  };

  // Category exams mapping
  const getCategoryExams = (category: string) => {
    const examMap: Record<string, Array<{ name: string, route: string }>> = {
      "SSC Exams": [
        { name: "SSC CGL", route: "/exam-categories/ssc/cgl" },
        { name: "SSC CHSL", route: "/exam-categories/ssc/chsl" },
        { name: "SSC MTS", route: "/exam-categories/ssc/mts" },
        { name: "SSC GD", route: "/exam-categories/ssc/gd" },
        { name: "SSC CPO", route: "/exam-categories/ssc/cpo" },
        { name: "SSC JE", route: "/exam-categories/ssc/je" },
      ],
      "Railways (RRB)": [
        { name: "RRB NTPC", route: "/exam-categories/railways/ntpc" },
        { name: "RRB Group D", route: "/exam-categories/railways/group-d" },
        { name: "RRB ALP", route: "/exam-categories/railways/alp" },
        { name: "RRB JE", route: "/exam-categories/railways/je" },
      ],
      "Banking": [
        { name: "IBPS PO", route: "/exam-categories/banking/ibps-po" },
        { name: "IBPS Clerk", route: "/exam-categories/banking/ibps-clerk" },
        { name: "SBI PO", route: "/exam-categories/banking/sbi-po" },
        { name: "SBI Clerk", route: "/exam-categories/banking/sbi-clerk" },
        { name: "RBI Grade B", route: "/exam-categories/banking/rbi" },
        { name: "RRB PO", route: "/exam-categories/banking/rrb" },
      ],
      "Defence": [
        { name: "NDA", route: "/exam-categories/defence/nda" },
        { name: "CDS", route: "/exam-categories/defence/cds" },
        { name: "AFCAT", route: "/exam-categories/defence/afcat" },
      ],
      "Teaching": [
        { name: "CTET", route: "/exam-categories/teaching/ctet" },
        { name: "KVS", route: "/exam-categories/teaching/kvs" },
        { name: "DSSSB", route: "/exam-categories/teaching/dsssb" },
      ],
      "UPSC": [
        { name: "UPSC CSE", route: "/exam-categories/upsc/cse" },
        { name: "UPSC CDS", route: "/exam-categories/upsc/cds" },
      ],
      "State-Level PSC Exams": [
        { name: "BPSC", route: "/exam-categories/state-psc/bpsc" },
        { name: "UPPSC", route: "/exam-categories/state-psc/uppsc" },
        { name: "MPSC", route: "/exam-categories/state-psc/mpsc" },
      ],
      "Police Recruitment": [
        { name: "SSC CPO", route: "/exam-categories/police/ssc-cpo" },
        { name: "Delhi Police", route: "/exam-categories/police/delhi" },
        { name: "UP Police", route: "/exam-categories/police/up" },
      ],
    };
    return examMap[category] || [];
  };

  return (
    <>
      {/* Header */}
      <header className="w-full py-3 bg-white/95 backdrop-blur-xl sticky top-0 z-30 border-b border-gray-200/50 shadow-soft">
        <div className="max-w-7xl mx-auto flex items-center px-4 md:px-6 lg:px-8">
          {/* Left side: Hamburger (mobile) + Logo + Site Title */}
          <div className="flex items-center gap-4">
            <button
              className="lg:hidden text-gray-700 hover:text-blue-600 p-2 rounded-lg hover:bg-gray-100 transition-all duration-200"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle mobile menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative">
                <Image
                  src={logo}
                  alt="Sarkari Parcha Logo"
                  width={40}
                  height={40}
                  className="md:w-12 md:h-12 rounded-xl shadow-medium group-hover:shadow-strong transition-all duration-300"
                />
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-lg md:text-2xl font-bold gradient-text-primary tracking-tight">
                  Sarkari Parcha
                </span>
                <span className="text-xs md:text-sm text-gray-500 font-medium">
                  Exam Preparation
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Navigation Links (desktop) */}
          <nav className="flex-grow hidden lg:flex justify-center gap-4 text-sm font-semibold text-gray-700">
            {/* Free PYQ Dropdown */}
            <div
              className="relative"
              ref={pyqDropdownRef}
            >
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-lg hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 focus:outline-none"
                onClick={() => {
                  setIsPYQDropdownOpen(!isPYQDropdownOpen);
                  if (!isPYQDropdownOpen) {
                    setHoveredPyqCategory(null);
                  }
                }}
                aria-haspopup="true"
                aria-expanded={isPYQDropdownOpen}
              >
                <span>Free PYQs</span>
                <svg
                  className={`w-4 h-4 transform transition-transform duration-200 ${isPYQDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isPYQDropdownOpen && (
                <div className="absolute top-full left-0 bg-white rounded-xl shadow-strong border border-gray-200/50 animate-fadeInScale flex mt-1 z-20">
                  {/* Left Column - PYQ Categories */}
                  <div className="w-64 border-r border-gray-200">
                    <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                      PYQ Categories
                    </div>
                    {effectivePyqCategories.map((category, index) => (
                      <div
                        key={`${category.slug}-${index}`}
                        onMouseEnter={() => {
                          setHoveredPyqCategory(category);
                          void ensurePyqExamNames(category.slug);
                        }}
                        className={`px-4 py-3 text-sm cursor-pointer transition-colors duration-150 flex justify-between items-center ${hoveredPyqCategory?.slug === category.slug
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700 hover:bg-gray-50'
                          }`}
                      >
                        <Link
                          href={`/pyq/${category.slug}`}
                          className="flex-1"
                          onClick={() => {
                            setIsPYQDropdownOpen(false);
                            setHoveredPyqCategory(null);
                          }}
                        >
                          {category.name}
                        </Link>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    ))}
                    <div className="px-4 py-2 border-t border-gray-100">
                      <Link
                        href="/pyq"
                        className="text-sm text-blue-600 hover:text-blue-700 font-semibold"
                        onClick={() => {
                          setIsPYQDropdownOpen(false);
                          setHoveredPyqCategory(null);
                        }}
                      >
                        View All PYQs →
                      </Link>
                    </div>
                  </div>

                  {/* Right Column - Exam Types */}
                  <div className="w-[22rem] bg-gray-50/50 rounded-r-xl">
                    {hoveredPyqCategory ? (
                      (() => {
                        const isLoading = !!pyqExamNamesLoadingByCategory[hoveredPyqCategory.slug];
                        const examTypes = pyqExamNamesByCategory[hoveredPyqCategory.slug] || [];

                        if (isLoading) {
                          return (
                            <div className="flex items-center justify-center h-full text-gray-500 text-sm px-4 py-8 text-center">
                              Loading exam types...
                            </div>
                          );
                        }

                        if (examTypes.length === 0) {
                          return (
                            <div className="flex items-center justify-center h-full text-gray-400 text-sm px-4 py-8 text-center">
                              No exam types available for this category yet
                            </div>
                          );
                        }

                        return (
                          <>
                            <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                              {hoveredPyqCategory.name} Exam Types
                            </div>
                            <div className="grid grid-cols-2 gap-2 p-4">
                              {examTypes.map((exam, idx) => {
                                const displayNames = getExamDisplayName(exam.slug);
                                return (
                                  <Link
                                    key={`${hoveredPyqCategory.slug}-${exam.slug}-${idx}`}
                                    href={`/pyq/${hoveredPyqCategory.slug}/${exam.slug}`}
                                    className="px-3 py-2 bg-white rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors border border-gray-200 hover:border-blue-300 hover:shadow-sm group"
                                    onClick={() => {
                                      setIsPYQDropdownOpen(false);
                                      setHoveredPyqCategory(null);
                                    }}
                                    title={displayNames.fullName}
                                  >
                                    <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">{displayNames.shortName}</div>
                                    <div className="text-xs text-gray-400 truncate">{displayNames.fullName}</div>
                                  </Link>
                                );
                              })}
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-400 text-sm px-4 py-8 text-center">
                        Hover over a category to see exam types
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Mock Tests Dropdown */}
            <div
              className="relative"
              ref={mockTestDropdownRef}
            >
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-lg hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 focus:outline-none"
                onClick={() => {
                  setIsMockTestsDropdownOpen(!isMockTestsDropdownOpen);
                  if (!isMockTestsDropdownOpen) {
                    setHoveredMockTestCategory(null);
                  }
                }}
                aria-haspopup="true"
                aria-expanded={isMockTestsDropdownOpen}
              >
                <span>Mock Tests</span>
                <svg
                  className={`w-4 h-4 transform transition-transform duration-200 ${isMockTestsDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isMockTestsDropdownOpen && (
                <div className="absolute top-full left-0 bg-white rounded-xl shadow-strong border border-gray-200/50 animate-fadeInScale flex mt-1 z-20">
                  {/* Left Column - Mock Test Categories */}
                  <div className="w-64 border-r border-gray-200">
                    <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                      Mock Test Categories
                    </div>
                    {effectiveMockTestCategories.map((category, index) => (
                      <div
                        key={`${category.slug}-${index}`}
                        onMouseEnter={() => {
                          setHoveredMockTestCategory(category);
                          void ensureMockTestExamNames(category.slug);
                        }}
                        className={`px-4 py-3 text-sm cursor-pointer transition-colors duration-150 flex justify-between items-center ${hoveredMockTestCategory?.slug === category.slug
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700 hover:bg-gray-50'
                          }`}
                      >
                        <Link
                          href={`/mock-tests/${category.slug}`}
                          className="flex-1"
                          onClick={() => {
                            setIsMockTestsDropdownOpen(false);
                            setHoveredMockTestCategory(null);
                          }}
                        >
                          {category.name}
                        </Link>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    ))}
                    <div className="px-4 py-2 border-t border-gray-100">
                      <Link
                        href="/mock-tests"
                        className="text-sm text-blue-600 hover:text-blue-700 font-semibold"
                        onClick={() => {
                          setIsMockTestsDropdownOpen(false);
                          setHoveredMockTestCategory(null);
                        }}
                      >
                        View All Mock Tests →
                      </Link>
                    </div>
                  </div>

                  {/* Right Column - Exam Types */}
                  <div className="w-[22rem] bg-gray-50/50 rounded-r-xl">
                    {hoveredMockTestCategory ? (
                      (() => {
                        const isLoading = !!mockTestExamNamesLoadingByCategory[hoveredMockTestCategory.slug];
                        const examTypes = mockTestExamNamesByCategory[hoveredMockTestCategory.slug] || [];

                        if (isLoading) {
                          return (
                            <div className="flex items-center justify-center h-full text-gray-500 text-sm px-4 py-8 text-center">
                              Loading exam types...
                            </div>
                          );
                        }

                        if (examTypes.length === 0) {
                          return (
                            <div className="flex items-center justify-center h-full text-gray-400 text-sm px-4 py-8 text-center">
                              No exam types available for this category yet
                            </div>
                          );
                        }

                        return (
                          <>
                            <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                              {hoveredMockTestCategory.name} Exam Types
                            </div>
                            <div className="grid grid-cols-2 gap-2 p-4">
                              {examTypes.map((exam, idx) => {
                                const displayNames = getExamDisplayName(exam.slug);
                                return (
                                  <Link
                                    key={`${hoveredMockTestCategory.slug}-${exam.slug}-${idx}`}
                                    href={`/mock-tests/${hoveredMockTestCategory.slug}/${exam.slug}`}
                                    className="px-3 py-2 bg-white rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors border border-gray-200 hover:border-blue-300 hover:shadow-sm group"
                                    onClick={() => {
                                      setIsMockTestsDropdownOpen(false);
                                      setHoveredMockTestCategory(null);
                                    }}
                                    title={displayNames.fullName}
                                  >
                                    <div className="text-sm font-medium text-gray-700 group-hover:text-blue-700">{displayNames.shortName}</div>
                                    <div className="text-xs text-gray-400 truncate">{displayNames.fullName}</div>
                                  </Link>
                                );
                              })}
                            </div>
                          </>
                        );
                      })()
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-400 text-sm px-4 py-8 text-center">
                        Hover over a category to see exam types
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/free-material"
              className="px-4 py-2 rounded-lg bg-yellow-200 text-gray-700 hover:text-blue-600 hover:bg-blue-50 transition-all duration-200"
            >
              Free Material
            </Link>

            <Link href="/live-tests" className="px-4 py-2 rounded-lg hover:text-blue-600 hover:bg-blue-50 transition-all duration-200">Live Tests</Link>

            {/* Explore Exams Dropdown */}
            <div
              className="relative"
              ref={exploreDropdownRef}
            >
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-lg hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 focus:outline-none"
                onClick={() => {
                  setIsExploreExamsDropdownOpen(!isExploreExamsDropdownOpen);
                  if (!isExploreExamsDropdownOpen) {
                    setHoveredCategory(null);
                  }
                }}
                aria-haspopup="true"
                aria-expanded={isExploreExamsDropdownOpen}
              >
                <span>Explore Exams</span>
                <svg
                  className={`w-4 h-4 transform transition-transform duration-200 ${isExploreExamsDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isExploreExamsDropdownOpen && (
                <div className="absolute top-full left-0 bg-white rounded-xl shadow-strong border border-gray-200/50 animate-fadeInScale flex mt-1 z-20">
                  {/* Left Column - Categories */}
                  <div className="w-64 border-r border-gray-200">
                    <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                      Popular Categories
                    </div>
                    {examCategories.slice(0, 8).map((category, index) => {
                      const categoryExams = getCategoryExams(category);
                      return (
                        <div
                          key={index}
                          onMouseEnter={() => setHoveredCategory(category)}
                          className={`px-4 py-3 text-sm cursor-pointer transition-colors duration-150 flex justify-between items-center ${hoveredCategory === category
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                          <Link
                            href={categoryRoutes[category] || "#"}
                            className="flex-1"
                            onClick={() => {
                              setIsExploreExamsDropdownOpen(false);
                              setHoveredCategory(null);
                            }}
                          >
                            {category}
                          </Link>
                          {categoryExams.length > 0 && (
                            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                            </svg>
                          )}
                        </div>
                      );
                    })}
                    <div className="px-4 py-2 border-t border-gray-100">
                      <Link
                        href="/exam-categories"
                        className="text-sm text-blue-600 hover:text-blue-700 font-semibold"
                        onClick={() => {
                          setIsExploreExamsDropdownOpen(false);
                          setHoveredCategory(null);
                        }}
                      >
                        View All Categories →
                      </Link>
                    </div>
                  </div>

                  {/* Right Column - Specific Exams */}
                  <div className="w-[22rem] bg-gray-50/50 rounded-r-xl">
                    {hoveredCategory && getCategoryExams(hoveredCategory).length > 0 ? (
                      <>
                        <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                          {hoveredCategory} Exams
                        </div>
                        <div className="grid grid-cols-2 gap-2 p-4">
                          {getCategoryExams(hoveredCategory).map((exam, idx) => (
                            <Link
                              key={idx}
                              href={exam.route}
                              className="px-3 py-2 text-sm text-gray-700 bg-white rounded-lg hover:bg-blue-50 hover:text-blue-700 transition-colors border border-gray-200 hover:border-blue-300 hover:shadow-sm"
                              onClick={() => {
                                setIsExploreExamsDropdownOpen(false);
                                setHoveredCategory(null);
                              }}
                            >
                              {exam.name}
                            </Link>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-400 text-sm px-4 py-8 text-center">
                        Hover over a category to see specific exams
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tests Dropdown - COMMENTED OUT */}
            {/* <div
              className="relative"
              ref={testsDropdownRef}
            >
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-lg hover:text-blue-600 hover:bg-blue-50 transition-all duration-200 focus:outline-none"
                onClick={() => setIsTestsDropdownOpen(!isTestsDropdownOpen)}
                aria-haspopup="true"
                aria-expanded={isTestsDropdownOpen}
              >
                <span>Tests</span>
                <svg
                  className={`w-4 h-4 transform transition-transform duration-200 ${isTestsDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {isTestsDropdownOpen && (
                <div className="absolute top-full left-0 w-48 bg-white rounded-xl shadow-strong py-2 z-20 border border-gray-200/50 animate-fadeInScale">
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                    Practice Tests
                  </div>
                  <Link
                    href="/mock-tests"
                    className="block px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors duration-150 border-l-2 border-transparent hover:border-blue-500"
                  >
                    Mock Tests
                  </Link>
                  <Link
                    href="/test-series"
                    className="block px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors duration-150 border-l-2 border-transparent hover:border-blue-500"
                  >
                    Test Series
                  </Link>
                </div>
              )}
            </div> */}
          </nav>

          {/* Right side: Authentication (desktop) + Get App (mobile) */}
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <div className="hidden lg:flex items-center gap-3">
              {sessionState.isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-sm text-gray-500">Loading...</span>
                </div>
              ) : sessionState.isAuthenticated ? (
                /* User is logged in */
                <div className="relative" ref={userDropdownRef}>
                  <button
                    onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 transition-all duration-200"
                  >
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                      <span className="text-white text-sm font-semibold">
                        {sessionState.user?.name?.charAt(0).toUpperCase() || 'U'}
                      </span>
                    </div>
                    <div className="hidden xl:flex flex-col items-start ml-0.5">
                      <span className="text-gray-700 font-semibold text-sm leading-tight">{sessionState.user?.name}</span>
                      {isPremium && (
                        <span className="inline-flex items-center px-1 rounded-[3px] text-[8px] font-bold bg-gradient-to-r from-amber-200 to-yellow-400 text-yellow-900 border border-yellow-400/50 shadow-sm leading-none tracking-wider mt-0.5 uppercase">
                          Premium
                        </span>
                      )}
                    </div>
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {isUserDropdownOpen && (
                    <div className="absolute top-full right-0 w-48 bg-white rounded-xl shadow-strong py-2 z-20 border border-gray-200/50">
                      <div className="px-4 py-2 border-b border-gray-100">
                        <p className="text-sm font-semibold text-gray-800">{sessionState.user?.name}</p>
                        <p className="text-xs text-gray-500">{sessionState.user?.email}</p>
                      </div>
                      {/* @ts-expect-error - NextAuth session type */}
                      {(sessionState.user?.role === 'admin' || sessionState.user?.role === 'owner' || sessionState.user?.role === 'intern') ? (
                        <Link href="/admin/dashboard" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                          {/* @ts-expect-error - NextAuth session type */}
                          {sessionState.user?.role === 'intern' ? 'Intern Tools' : 'Admin Panel'}
                        </Link>
                      ) : (
                        <Link href="/exam-categories" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                          Browse Exams
                        </Link>
                      )}
                      {/* Show Current Affairs only for admin/owner */}
                      {/* @ts-expect-error - NextAuth session type */}
                      {(sessionState.user?.role === 'admin' || sessionState.user?.role === 'owner' || sessionState.user?.role === 'intern') && (
                        <Link href="/current-affairs" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                          Current Affairs
                        </Link>
                      )}
                      <Link href="/my-progress" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                        My Progress
                      </Link>
                      <Link href="/profile" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                        My Profile
                      </Link>
                      <Link href="/subscription" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                        My Subscription
                      </Link>
                      <Link href="/saved-questions" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                        Saved Questions
                      </Link>
                      <Link href="/contact" className="block px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700">
                        Help & Support
                      </Link>
                      <div className="border-t border-gray-100 mt-2 pt-2">
                        <button
                          onClick={handleSignOut}
                          className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* User is not logged in or session timed out */
                <>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-1">
                    <Link
                      href="/auth/signin"
                      className="px-4 xl:px-5 py-1 text-gray-700 hover:text-blue-600 font-semibold rounded-md hover:bg-white transition-all duration-200 text-sm xl:text-base"
                    >
                      Login
                    </Link>
                  </div>
                  <Link
                    href="/auth/signup"
                    className="px-4 xl:px-6 py-2 xl:py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg font-semibold shadow-medium hover:shadow-strong hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 text-sm xl:text-base"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
            {/* Get App button - only show on mobile, hide on larger screens */}
            {/* <a 
              href="https://play.google.com/store/apps/details?id=co.tarly.vewsy" 
              className="lg:hidden px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold shadow-medium hover:bg-blue-700 hover:shadow-strong transition-all duration-200 text-xs sm:text-sm whitespace-nowrap"
            >
              Get App
            </a> */}
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 xl:hidden transition-all duration-300 ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        onClick={() => setIsMobileMenuOpen(false)}
      >
        {/* Mobile Menu */}
        <div
          className={`bg-white h-full w-80 max-w-[85vw] p-6 shadow-strong transform transition-transform ease-out duration-300 overflow-y-auto ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top section: User Info and Close Button */}
          <div className="pb-6 mb-6 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl px-4 py-5 -mx-2">
            <div className="flex justify-between items-center">
              {/* User Info */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-medium">
                  {sessionState.isAuthenticated ? (
                    <span className="text-white text-lg font-semibold">
                      {sessionState.user?.name?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="white" viewBox="0 0 24 24" className="w-6 h-6">
                      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                    </svg>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-gray-800">
                      {sessionState.isAuthenticated ? `Hi, ${sessionState.user?.name?.split(' ')[0]}!` : 'Welcome!'}
                    </span>
                    {sessionState.isAuthenticated && isPremium && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-gradient-to-r from-amber-200 to-yellow-400 text-yellow-900 border border-yellow-400/50 shadow-sm uppercase tracking-wide">
                        Premium
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600">
                    {sessionState.isAuthenticated ? 'Ready to practice?' : 'Start your exam prep journey'}
                  </p>
                </div>
              </div>
              <button
                className="text-gray-500 hover:text-gray-700 p-2 rounded-lg hover:bg-white/50 transition-all duration-200"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close mobile menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Login/Register Buttons or User Actions */}
            {sessionState.isAuthenticated ? (
              <div className="space-y-3 mt-6">
                {/* @ts-expect-error - NextAuth session type */}
                {(sessionState.user?.role === 'admin' || sessionState.user?.role === 'owner' || sessionState.user?.role === 'intern') ? (
                  <Link
                    href="/admin/dashboard"
                    className="block text-center px-4 py-1.5 bg-white text-blue-600 rounded-lg font-semibold shadow-soft hover:shadow-medium transition-all duration-200 border border-blue-200 text-sm"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {/* @ts-expect-error - NextAuth session type */}
                    {sessionState.user?.role === 'intern' ? 'Intern Panel' : 'Admin Panel'}
                  </Link>
                ) : (
                  <Link
                    href="/exam-categories"
                    className="block text-center px-4 py-1.5 bg-white text-blue-600 rounded-lg font-semibold shadow-soft hover:shadow-medium transition-all duration-200 border border-blue-200 text-sm"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Browse Exams
                  </Link>
                )}
                <button
                  onClick={handleSignOut}
                  className="w-full text-center px-4 py-1.5 bg-red-50 text-red-600 rounded-lg font-semibold hover:bg-red-100 transition-all duration-200 border border-red-200 text-sm"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex gap-3 mt-6">
                <Link
                  href="/auth/signin"
                  className="flex-1 text-center px-4 py-2.5 bg-white text-blue-600 rounded-lg font-semibold shadow-soft hover:shadow-medium transition-all duration-200 border border-blue-200"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Login
                </Link>
                <Link
                  href="/auth/signup"
                  className="flex-1 text-center px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg font-semibold shadow-medium hover:shadow-strong transition-all duration-200"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* My Dashboard Section (only if authenticated) */}
          {sessionState.isAuthenticated && (
            <>
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">My Dashboard</h3>
                <div className="space-y-2">
                  <Link
                    href="/my-progress"
                    className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    My Progress
                  </Link>
                  <Link
                    href="/saved-questions"
                    className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    Saved Questions
                  </Link>
                  <Link
                    href="/subscription"
                    className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    My Subscription
                  </Link>
                  <Link
                    href="/profile"
                    className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    My Profile
                  </Link>
                </div>
              </div>

              {/* Horizontal Line */}
              <div className="border-t border-gray-200 mb-6"></div>
            </>
          )}

          {/* Start Practicing Section */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Start Practicing</h3>
            <div className="space-y-2">
              {/* <Link
                href="/exam-categories"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Explore Exams
              </Link> */}
              <Link
                href="/pyq"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Free PYQs
              </Link>
              <Link
                href="/mock-tests"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Mock Tests
              </Link>
              {/* <Link
                href="/test-series"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Test Series
              </Link> */}
              <Link
                href="/live-tests"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Live Tests
              </Link>
              <Link
                href="/free-material"
                className="block px-4 py-2.5 bg-yellow-100 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Free Material
              </Link>

              {/* Horizontal Line */}
              <div className="border-t border-gray-200 my-2"></div>

              {/* All Exam Categories */}
              <div>
                <div className="px-4 py-2 mb-2">
                  <span className="text-sm font-medium text-gray-700">All Exam Categories</span>
                </div>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-2">
                  {examCategories.map((category, index) => (
                    <Link
                      key={index}
                      href={categoryRoutes[category] || "#"}
                      className="block px-4 py-2 ml-4 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {category}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Horizontal Line */}
              <div className="border-t border-gray-200 my-2"></div>

              {/* Additional Links */}
              <Link
                href="/about"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                About Us
              </Link>
              <Link
                href="/contact"
                className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-all duration-150 border-l-2 border-transparent hover:border-blue-500"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Help & Support
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function Header({ isMobileMenuOpen, setIsMobileMenuOpen }: HeaderProps) {
  return (
    <HeaderWithSession isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />
  );
} 