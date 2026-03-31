import { Suspense } from 'react';
import TestDeleteComponent from '../test-delete';

export default function TestDeletePage() {
  return (
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <TestDeleteComponent />
    </Suspense>
  );
} 