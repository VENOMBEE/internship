'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export type TestInterfaceType = 'eduquity' | 'tcs';

interface TestInterfaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (interfaceType: TestInterfaceType) => void;
  currentInterface?: TestInterfaceType;
}

export default function TestInterfaceModal({ isOpen, onClose, onSelect, currentInterface = 'tcs' }: TestInterfaceModalProps) {
  // Always default to TCS interface regardless of currentInterface prop
  const [selectedInterface, setSelectedInterface] = useState<TestInterfaceType>('tcs');

  const handleConfirm = () => {
    onSelect(selectedInterface);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-gray-500/50 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white rounded-lg shadow-lg max-w-md w-full relative"
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 relative">
            <h2 className="text-lg font-semibold text-gray-900">Test Interface</h2>
            {/* Close Button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 w-6 h-6 bg-gray-200 hover:bg-gray-300 rounded-full flex items-center justify-center transition-colors"
            >
              <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            {/* Question */}
            <p className="text-gray-700 text-center mb-6">
              Which Test Interface do you want to continue ?
            </p>

            {/* Interface Options - Horizontal Layout */}
            <div className="flex justify-center space-x-8 mb-6">
              {/* Eduquity Option */}
              <div
                className="flex items-center cursor-pointer"
                onClick={() => setSelectedInterface('eduquity')}
              >
                <input
                  type="radio"
                  name="interface"
                  value="eduquity"
                  checked={selectedInterface === 'eduquity'}
                  onChange={() => setSelectedInterface('eduquity')}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <label className="ml-2 text-gray-700 font-medium cursor-pointer">
                  New Pattern (Eduquity)
                </label>
              </div>

              {/* TCS Option */}
              <div
                className="flex items-center cursor-pointer"
                onClick={() => setSelectedInterface('tcs')}
              >
                <input
                  type="radio"
                  name="interface"
                  value="tcs"
                  checked={selectedInterface === 'tcs'}
                  onChange={() => setSelectedInterface('tcs')}
                  className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                />
                <label className="ml-2 text-gray-700 font-medium cursor-pointer">
                  Old Pattern (TCS)
                </label>
              </div>
            </div>

            {/* Confirm Button */}
            <div className="flex justify-center">
              <button
                onClick={handleConfirm}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg font-medium shadow-sm hover:bg-blue-700 transition-colors"
              >
                Confirm
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
