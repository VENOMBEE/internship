'use client';

import { useState } from 'react';
import Link from 'next/link';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function PrivacyPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <Header isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} />
      
      {/* Hero Section */}
      <section className="relative py-16 px-4 bg-gradient-to-br from-blue-50 via-white to-indigo-50 border-b border-gray-200">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Privacy Policy
          </h1>
          <p className="text-lg text-gray-600">
            Your privacy is important to us. Please read this policy carefully.
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </section>

      {/* Privacy Content */}
      <section className="py-12 px-4 bg-white">
        <div className="max-w-4xl mx-auto prose prose-lg max-w-none">
          {/* General */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">General</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              By using, accessing or participating in the Service, you agree to the terms of this privacy policy (the &quot;Privacy Policy&quot;). Capitalized terms not defined in this Privacy Policy have the meanings set forth in the Terms and Conditions, located <Link href="/terms" className="text-blue-600 hover:text-blue-800 underline">here</Link>. We reserve the right to change our Privacy Policy at any time. If we do this, we will post a notice that we have made changes to this Privacy Policy on the Website for at least 7 days after the changes are posted and will indicate at the bottom of the Privacy Policy the date these terms were last revised. Any revisions to this Privacy Policy will become effective the earlier of (i) the end of the foregoing 7-day period or (ii) the first time you access or use the Service after any such changes. If you do not agree to abide by this Privacy Policy, you are not authorized to use, access or participate in the Service.
            </p>
          </div>

          {/* Information We Collect */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Information We Collect</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Sarkari Parcha Application uploads your Phone Number on it&apos;s API servers to help map your account and mobile number.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              When you use the Service you provide us with two types of information: (i) information you submit via the Service and (ii) information regarding your use of the Service collected by us as you interact with the Service.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              When you enter the Website, we collect your browser type and IP address. This information is gathered for all Website visitors. In addition, we store certain information from your browser using &quot;cookies.&quot; A cookie is a piece of data stored on the user&apos;s computer tied to information about the user. We use session ID cookies to confirm that users are logged in. If you do not want information collected through the use of cookies, there is a simple procedure in most browsers that allows you to deny or accept the cookie feature; however, you should note that cookies may be necessary to provide you certain features (e.g., customized delivery of information) available on the Website.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              Through the registration process you may provide us with your name, mobile number, email address, hometown, and other information that may be requested during the registration process. When you use the Service you may submit information and content to your profile, generate Activity Data through engaging in educational activities on the Service, or send messages and otherwise transmit information to other users. We store this information so that we can provide you the Service and offer personalized features.
            </p>
          </div>

          {/* Use Of Information Obtained by Sarkari Parcha */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Use Of Information Obtained by Sarkari Parcha</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              We may use your contact information to send you notifications regarding new services offered by Sarkari Parcha and its partners that we think you may find valuable. Sarkari Parcha may also send you service-related announcements from time to time through the general operation of the Service. Generally, you may opt out of such emails, although Sarkari Parcha reserves the right to send you notices about your account even if you opt out of all voluntary email notifications.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              Profile information is used by Sarkari Parcha primarily to be presented back to and edited by you when you access the Service and to be presented to other users. In some cases, other users may be able to supplement your profile, including by submitting comments.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              Sarkari Parcha may use aggregate or anonymous data collected through the Service, including Activity Data, for any purpose. This data may be used by Sarkari Parcha and shared with third parties in any manner.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4 font-semibold">
              Users can request deletion of their data by sending an email to <Link href="/contact" className="text-blue-600 hover:text-blue-800 underline">our contact page</Link>.
            </p>
          </div>

          {/* Sharing Your Personally-Identifiable Information with Third Parties */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Sharing Your Personally-Identifiable Information with Third Parties</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              Sarkari Parcha shares your personally-identifiable information only in limited circumstances where Sarkari Parcha believes such sharing is reasonably necessary to offer the Service, legally required or, permitted by you.
            </p>
            
            <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">For example:</h3>
            <p className="text-gray-700 leading-relaxed mb-4">
              We may provide personally-identifiable information to service providers who help us bring you the Service, such as hosting the Service at a co-location facility or sending email updates. In connection with these operations, our service providers may have access to personally-identifiable information for use for a limited time. Where we utilize service providers for the processing of any of personally-identifiable information, we implement reasonable contractual protections limiting the use of that personally-identifiable information to the provision of services to Sarkari Parcha.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              Notwithstanding anything else in this policy, we may work with partners who use mobile SDKs, including the OneSignal Messaging SDK, to passively collect information (collectively, &quot;SDK Information&quot;), which generally helps us deliver personalized notifications. This data may also be used to identify you in a unique manner across other devices or browsers for the purposes of customizing ads or content. Depending on the permissions granted to this application, this information may include personally identifiable information (PII) including your e-mail address. This information may also include precise location (i.e. GPS-level data) or WiFi information, apps you have installed and enabled, and your mobile identifier (e.g., Android Advertising ID).
            </p>

            <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">Consumer Control & Opt-Out Options</h3>
            <ol className="list-decimal pl-6 space-y-2 text-gray-700 leading-relaxed mb-4">
              <li>
                <strong>Opting-out of OneSignal Push Notifications</strong> - You may in most cases opt out of receiving push notifications by going to your device &quot;Settings&quot; and clicking on &quot;Notifications,&quot; and then changing those settings for some or all of the apps on your device. (Different device configurations, or updates to devices, may affect or change how these settings work.)
              </li>
              <li>
                <strong>Opting Out of &quot;Cross-App&quot; Advertising on Mobile Devices</strong> - You can opt out of having your mobile advertising identifiers used for certain types of interest-based (also called &quot;cross-app&quot;) mobile behavioral advertising, by accessing the &quot;settings&quot; on your Apple or Android mobile device, as follows: By opening the Google Settings app on your device, selecting Ads, and then selecting the option to opt-out of interest-based ads. (Different device configurations, or updates to devices, may affect or change how these settings work.)
              </li>
            </ol>

            <p className="text-gray-700 leading-relaxed mb-4">
              We may be required to disclose personally-identifiable information pursuant to lawful requests, such as subpoenas or court orders, or in compliance with applicable laws. Additionally, we may share account or other personally-identifiable information when we believe it is necessary to comply with law, to protect our interests or property, to prevent fraud or other illegal activity perpetrated through the Service or using the Sarkari Parcha name, or to prevent imminent harm. This may include sharing personally-identifiable information with other companies, lawyers, agents or government agencies.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              If the ownership of all or substantially all of the Sarkari Parcha business, or individual business units or assets owned by Sarkari Parcha that are related to the Service, were to change, your personally-identifiable information may be transferred to the new owner. In any such transfer of information, your personally-identifiable information would remain subject to this section.
            </p>
          </div>

          {/* Use of Intercom Services */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Use of Intercom Services</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              We use third-party analytics services to help understand your usage of our services. In particular, we provide a limited amount of your information (such as sign-up date and some personal information like your mobile number, email address) to Intercom, Inc. (&quot;Intercom&quot;) and utilize Intercom to collect data for analytics purposes when you visit our website or use our product. As a data processor acting on our behalf, Intercom analyzes your use of our website and/or product and tracks our relationship by way of cookies and similar technologies so that we can improve our service to you.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              We may also use Intercom as a medium for communications, either through email, or through messages within our product(s). The Intercom Messenger Apps and Apps in Inbox products may also provide you with access to other third party applications such as Stripe. You should consult these third parties&apos; privacy notices for further information on their use of your personal data. As part of our service agreements, Intercom collects publicly available contact and social information related to you, such as your mobile number, email address, gender, company, job title, photos, website URLs, social network handles and physical addresses, to enhance your user experience.
            </p>
          </div>

          {/* Links */}
          <div className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Links</h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              The Service may contain links to other websites. We are not responsible for the privacy practices of other websites. We encourage users to be aware when they leave the Service to read the privacy statements of other websites that collect personally identifiable information. This Privacy Policy applies solely to information collected by Sarkari Parcha via the Service. We may also integrate with third parties who will interact with you under their terms of service. One such third party is YouTube and by using the Sites or Services, you agree to be bound by the YouTube Terms of Service located <a href="https://www.youtube.com/static?template=terms" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 underline">here</a> and also by the privacy policies of Google located <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 underline">here</a>.
            </p>
            <p className="text-gray-700 leading-relaxed mb-4">
              We use YouTube APIs to show you the video views count and Embed YouTube videos on Free Videos page.
            </p>
          </div>

          {/* Contact Information */}
          <div className="mb-12 bg-gray-50 rounded-lg p-6 border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Contact</h2>
            <p className="text-gray-700 leading-relaxed mb-2">
              If you have any questions about this Privacy Policy, please contact us:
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














