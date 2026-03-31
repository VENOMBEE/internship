import React, { useEffect, useState } from 'react'

interface InstructionsPaneProps {
  showInstructionsPane: boolean
  setShowInstructionsPane: (show: boolean) => void
  testId: string
}

export default function InstructionsPane({
  showInstructionsPane,
  setShowInstructionsPane,
  testId,
}: InstructionsPaneProps) {
  const [instructionsHtml, setInstructionsHtml] = useState<string | null>(null)
  const [isLoadingInstructions, setIsLoadingInstructions] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!showInstructionsPane) return

    setIsLoadingInstructions(true)
    setError(null)

    fetch(`/instructions/${testId}`, { credentials: 'include', cache: 'no-store' })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load instructions: ${res.status}`)
        }
        return res.text()
      })
      .then((rawHtml) => {
        try {
          // Basic sanitization - remove script tags
          let sanitized = rawHtml.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
          sanitized = sanitized.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '')

          const baseTag = `<base href="${window.location.origin}/">`
          const overrideStyles = `
            <style>
              /* Hide right-side user panel and widen content when embedded */
              .student-profile{display:none!important}
              #bank-instructions{padding-right:0!important}
              .md\:pr-\[320px\]{padding-right:0!important}
              .md\:mr-\[260px\]{margin-right:0!important}
              .md\:mr-\[250px\]{margin-right:0!important}
              .mr-\[250px\]{margin-right:0!important}
              .md\:pr-\[250px\]{padding-right:0!important}
              .pr-\[250px\]{padding-right:0!important}
              /* Hide instructions page header and remove its top padding */
              .tb-main-header{display:none!important}
              .pt-\[52px\]{padding-top:0!important}
              /* Remove any gray backgrounds and right padding creating gutter */
              html,body{background:#fff!important}
              .bg-gray-50{background:#fff!important}
              .c-test-instructions{padding-right:0!important;margin-right:0!important;background:#fff!important;padding-top:0!important}
              .c-test-instructions>*:first-child{margin-top:0!important}
              .pt-4,.pt-5,.pt-6,.pt-8{padding-top:0!important}
              /* Nuke any residual top spacing/borders inside instructions */
              .actual-exam-ui, .actual-exam-ui * { --tw-ring-offset-shadow:none; --tw-ring-shadow:none; }
              .actual-exam-ui .mt-0, .actual-exam-ui [class^='mt-'], .actual-exam-ui [class*=' mt-'] { margin-top:0!important }
              .actual-exam-ui .pt-0, .actual-exam-ui [class^='pt-'], .actual-exam-ui [class*=' pt-'] { padding-top:0!important }
              .actual-exam-ui .border-t, .actual-exam-ui [class*='border-t'] { border-top:0!important }
              .actual-exam-ui .top-0 { top:0!important }
              /* Remove bottom gap completely */
              .actual-exam-ui .pb-0, .actual-exam-ui [class^='pb-'], .actual-exam-ui [class*=' pb-'] { padding-bottom:0!important }
              .actual-exam-ui .mb-0, .actual-exam-ui [class*=' mb-'], .actual-exam-ui [class*=' mb-'] { margin-bottom:0!important }
              #bank-instructions{height:100vh!important}
              .bg-white.rounded.border{border:0!important}
              .overflow-hidden{overflow:visible!important}
              /* Force full width containers */
              .w-full{max-width:100%!important;width:100%!important}
              .max-w-full{max-width:100%!important}
              .max-w-6xl{max-width:100%!important}
              .ml-6{margin-left:0!important}
              .mr-auto{margin-right:0!important}
              html,body{height:100%;margin:0;padding:0}
              .px-4{padding-left:16px!important;padding-right:0!important}
              [class*='mr-\\[']{margin-right:0!important}
              [class*='pr-\\[']{padding-right:0!important}
              /* Hide global sticky footer from instructions page */
              .fixed.bottom-0{display:none!important}
            </style>
          `
          sanitized = sanitized.replace(/<head(.*?)>/i, `<head$1>${baseTag}${overrideStyles}`)
          setInstructionsHtml(sanitized)
        } catch (err) {
          console.error('Error sanitizing instructions HTML:', err)
          setError('Failed to process instructions')
          setInstructionsHtml(null)
        }
      })
      .catch((err) => {
        console.error('Error fetching instructions:', err)
        setError(err instanceof Error ? err.message : 'Failed to load instructions')
        setInstructionsHtml(null)
      })
      .finally(() => setIsLoadingInstructions(false))
  }, [showInstructionsPane, testId])

  if (!showInstructionsPane) return null

  return (
    <div className="absolute inset-0 flex flex-col">
      {isLoadingInstructions ? (
        <div className="p-4 text-sm text-gray-600" role="status" aria-live="polite">
          Loading instructions…
        </div>
      ) : error ? (
        <div className="p-4 text-sm text-red-600" role="alert">
          {error}
          <button
            onClick={() => {
              setError(null)
              setShowInstructionsPane(true)
            }}
            className="ml-2 text-blue-600 hover:text-blue-800 underline"
          >
            Retry
          </button>
        </div>
      ) : instructionsHtml ? (
        <>
          <iframe
            title="Test Instructions"
            srcDoc={instructionsHtml}
            style={{ width: '100%', height: '100%', border: 'none' }}
            sandbox="allow-same-origin allow-scripts"
            aria-label="Test instructions"
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: '56px',
              background: '#ffffff',
              borderTop: '1px solid #e5e7eb',
              boxShadow: '0 -1px 2px rgba(0,0,0,.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 20,
            }}
          >
            <button
              onClick={() => setShowInstructionsPane(false)}
              className="btn btn-info-test btn-sm-test"
              aria-label="Back to questions"
            >
              Back to Questions
            </button>
          </div>
        </>
      ) : (
        <div className="p-4 text-sm text-red-600" role="alert">
          Unable to load instructions.
        </div>
      )}
    </div>
  )
}

