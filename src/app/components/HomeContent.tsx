'use client';

import { useState } from "react";
import Header from "./Header";
import PromotionalBanner from "./PromotionalBanner";
import HeroSection from "./HeroSection";
import ExamCategories from "./ExamCategories";
import Features from "./Features";
import Footer from "./Footer";

export default function HomeContent() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header 
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />
      
      <PromotionalBanner />
      
      <main className="flex-1">
        <HeroSection />
        <ExamCategories />
        <Features />
      </main>
      
      <Footer />
    </div>
  );
}
