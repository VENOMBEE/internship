'use client';

import { useState } from 'react';
import Link from 'next/link';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function TermsPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />
      
      {/* Hero Section */}
      <section className="relative py-16 px-4 bg-gradient-to-br from-blue-50 via-white to-indigo-50 border-b border-gray-200">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Terms of Service
          </h1>
          <p className="text-lg text-gray-600">
            Please read these terms carefully before using our platform
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </section>

      {/* Terms Content */}
      <section className="py-12 px-4 bg-white">
        <div className="max-w-4xl mx-auto prose prose-lg max-w-none">
          {/* Introduction */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Website and Service Terms and Conditions - General</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              The Sarkari Parcha website ("Website") and related services (together with the Website, the "Service") are operated by Sarkari Parcha ("us" or "we"). Access and use of the Service is subject to the following Terms and Conditions of Service ("Terms and Conditions"). By accessing or using any part of the Service, you represent that you have read, understood, and agree to be bound by these Terms and Conditions including any future modifications.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              Sarkari Parcha may amend, update or change these Terms and Conditions. If we do this, we will post a notice that we have made changes to these Terms and Conditions on the Website for at least 7 days after the changes are posted and will indicate at the bottom of the Terms and Conditions the date these terms were last revised. Any revisions to these Terms and Conditions will become effective the earlier of (i) the end of such 7-day period or (ii) the first time you access or use the Service after such changes. If you do not agree to abide by these Terms and Conditions, you are not authorized to use, access or participate in the Service.
            </p>
          </div>

          {/* Description of Website and Service */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Description of Website and Service</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              The Service allows users to prepare for government examinations online by offering (a) Previous Year Question Papers (PYQ) e-module (b) Mock Test Series e-module (c) Live Test Series e-module and (d) evaluation services as opted/selected by Users. Users interested in learning or practicing are presented with different types of educational activities. Sarkari Parcha may, in its sole discretion and at any time, update, change, suspend, make improvements to or discontinue any aspect of the Service, temporarily or permanently.
            </p>
          </div>

          {/* Registration */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Registration</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              In connection with registering for and using the Service, you agree:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-gray-700 leading-relaxed">
              <li>to provide accurate, current and complete information about you and/or your organization as requested by Sarkari Parcha;</li>
              <li>to maintain the confidentiality of your password and other information related to the security of your account;</li>
              <li>to maintain and promptly update any registration information you provide to Sarkari Parcha while registering or during your usage of Sarkari Parcha&apos;s services, to keep such information accurate, current and complete;</li>
              <li>to be fully responsible for all use of your account and for any actions that take place through your account;</li>
              <li>By signing up on Sarkari Parcha you deemed to have given your consent to be contacted by us via phone calls and/or SMS notifications and offer you our services, imparting product knowledge, offer promotional, offers running on website/app, offers offered by the associated third parties and also order/shipment/delivery related updates, irrespective of the fact if also you have registered yourself under DND or DNC or NCPR service, you still authorize Sarkari Parcha to give you a call for the above mentioned purposes.</li>
              <li>You are required to provide your examination registration information for the purpose of our internal estimation of successful candidates. If you do not provide the information, your partial or full access to the website content and/or other Sarkari Parcha services may be blocked. No refund will be provided in such scenario. We assure you that we will not use this information for any other purpose or share this information with any third party.</li>
            </ul>
          </div>

          {/* Subscriptions */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Subscriptions</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              You may choose to purchase a monthly or annual subscription and download the Application through a third party platform. Alternatively, you may subscribe to our Services through our website and then download the related Application through a third party platform.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              When you purchase a subscription, payment may be processed by third parties who act on our behalf or directly by the third party platform (e.g. Apple or Google). Rates for services are listed in the Application and on the applicable app store. Sarkari Parcha reserves the right to modify its rates at any time and/or to offer special promotions. All payments are non-refundable. Subscription payments will auto-renew unless cancelled in accordance with the Terms of Service. If you purchased the Application through a third party platform and have a billing dispute, you must contact the respective third party platform to seek a remedy. If you purchased a subscription to our Services through our Online Services, please Contact Us.
            </p>
            
            <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">Free Trial</h3>
            <p className="text-gray-700 leading-relaxed mb-4">
              We may provide a free trial period during which you can use all features of the Services for a limited period of time. You acknowledge and agree that your free-trial subscription will automatically renew as a paid subscription unless you cancel before the end of the trial period in accordance with the Cancellation section of the Terms of Service.
            </p>

            <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">Automatic Renewal</h3>
            <p className="text-gray-700 leading-relaxed mb-4">
              Paid subscriptions to our Services are auto-renewing. You will be charged the stated subscription amount for the subscription period upon completion of your registration and submission of your payment information or, if applicable, at the end of your free trial period if you have not canceled at least 24 hours in advance of the expiration of the trial period. You hereby agree to and authorize automatic (recurring) billing, and you agree to pay the charges made to your account in connection therewith. You will be billed at the then-current applicable subscription price plus any applicable taxes. Payments for renewal subscriptions are processed using the same billing cycle as your current subscription. Subscription fees may change at any time, to the fullest extent permitted under applicable law. Your subscription, and monthly billing of your account, will continue indefinitely until cancelled by you in accordance with the Cancellation section of the Terms of Service.
            </p>
          </div>

          {/* Your Representations and Warranties */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Your Representations and Warranties</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              You represent and warrant to Sarkari Parcha that your access and use of the Service will be in accordance with these Terms and Conditions and with all applicable laws, rules and regulations of Constitution of India and any other relevant jurisdiction, including those regarding online conduct or acceptable content, and those regarding the transmission of data or information exported from India and/or the jurisdiction in which you reside. You further represent and warrant that you have created or own any material you submit to Sarkari Parcha and that you have the right to grant us a license to use that material.
            </p>
          </div>

          {/* Inappropriate Use */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Inappropriate Use</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              You will not upload, display or otherwise provide on or through the Service any content that: (i) is libelous, defamatory, abusive, threatening, harassing, hateful, offensive or otherwise violates any law or infringes upon the right of any third party (including copyright, trademark, privacy, publicity or other personal or proprietary rights); or (ii) in Sarkari Parcha&apos;s sole judgment, is objectionable or which restricts or inhibits any other person from using the Service or which may expose Sarkari Parcha or its users to any harm or liability of any kind.
            </p>
          </div>

          {/* Indemnification */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Indemnification of Sarkari Parcha</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              You agree to defend, indemnify and hold harmless Sarkari Parcha and its directors, officers, employees, contractors, agents, suppliers, licensors, successors and assigns, from and against any and all losses, claims, causes of action, obligations, liabilities and damages whatsoever, including attorneys&apos; fees, arising out of or relating to your access or use of the Service, any false representation made to us (as part of these Terms and Conditions or otherwise), your breach of any of these Terms and Conditions, or any claim that any service we provide to you is inaccurate, inappropriate or defective in any way whatsoever.
            </p>
          </div>

          {/* No Representations or Warranties */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">No Representations or Warranties</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              The service, including all images, audio files and other content therein, and any other information, property and rights granted or provided to you by Sarkari Parcha are provided to you on an &quot;as is&quot; basis. Sarkari Parcha and its suppliers make no representations or warranties of any kind with respect to the service, either express or implied, and all such representations and warranties, including warranties of merchantability, fitness for a particular purpose or non-infringement, are expressly disclaimed. Without limiting the generality of the foregoing, Sarkari Parcha does not make any representation or warranty of any kind relating to accuracy, service availability, completeness, informational content, error-free operation, results to be obtained from use, or non-infringement. Access and use of the service may be unavailable during periods of peak demand, system upgrades, malfunctions or scheduled or unscheduled maintenance or for other reasons. Some jurisdictions do not allow the exclusion of implied warranties, so the above exclusion may not apply to you.
            </p>
          </div>

          {/* Limitation on types of Damages/Limitation of Liability */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Limitation on types of Damages/Limitation of Liability</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              In no event will Sarkari Parcha be liable to you or any third party claiming through you (whether based in contract, tort, strict liability or other theory) for indirect, incidental, special, consequential or exemplary damages arising out of or relating to the access or use of, or the inability to access or use, the service or any portion thereof, including but not limited to the loss of use of the service, inaccurate results, loss of profits, business interruption, or damages stemming from loss or corruption of data or data being rendered inaccurate, the cost of recovering any data, the cost of substitute services or claims by third parties for any damage to computers, software, modems, telephones or other property, even if Sarkari Parcha has been advised of the possibility of such damages. Sarkari Parcha&apos;s liability to you or any third party claiming through you for any cause whatsoever, and regardless of the form of the action, is limited to the amount paid, if any, by you to Sarkari Parcha for the service in the 12 months prior to the action giving rise to liability.
            </p>
          </div>

          {/* Termination */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Termination</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Sarkari Parcha may terminate your access to all or any part of the Service at any time, with or without cause, with or without notice, effective immediately. If you wish to terminate your account, you may simply discontinue using the Service. All provisions of these Terms and Conditions which by their nature should survive termination shall survive termination, including, without limitation, ownership provisions, warranty disclaimers, indemnity and limitations of liability.
            </p>
          </div>

          {/* Governing Law */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Governing Law</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              These Terms and Conditions shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law provisions. Any disputes arising under or in connection with these Terms and Conditions shall be subject to the exclusive jurisdiction of the courts located in India.
            </p>
          </div>

          {/* Contact Information */}
          <div className="mb-12 bg-gray-50 rounded-lg p-6 border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Contact</h2>
            <p className="text-gray-700 leading-relaxed mb-2">
              If you have any questions about these Terms and Conditions, please contact us:
            </p>
            <p className="text-gray-700 leading-relaxed">
              <Link href="/contact" className="text-blue-600 hover:text-blue-800 underline">
                Contact Us
              </Link>
            </p>
          </div>

          {/* Disclaimer */}
          <div className="mb-12 bg-yellow-50 rounded-lg p-6 border border-yellow-200">
            <p className="text-sm text-gray-600 leading-relaxed">
              <strong>Disclaimer:</strong> We are an independent Ed-Tech Company involved in offering exam preparation services, wherein exam aspirants can prepare for various Union & State Government exams. However, we categorically state that we do not represent any Central/State Govt department or any other private organisations as such.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

