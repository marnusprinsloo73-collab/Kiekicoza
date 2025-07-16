import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, FileText, Shield } from "lucide-react";
import { Link } from "wouter";

export default function LegalPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Legal Information</h1>
          <p className="text-gray-600">Terms & Conditions and Privacy Policy for Kieki</p>
        </div>

        {/* Legal Content Tabs */}
        <Tabs defaultValue="terms" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="terms" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Terms & Conditions
            </TabsTrigger>
            <TabsTrigger value="privacy" className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Privacy Policy
            </TabsTrigger>
          </TabsList>

          {/* Terms & Conditions */}
          <TabsContent value="terms">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Terms & Conditions
                </CardTitle>
                <p className="text-sm text-gray-600">
                  Last updated: {new Date().toLocaleDateString()}
                </p>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  <div className="space-y-6 text-sm leading-relaxed">
                    
                    <section>
                      <h3 className="text-lg font-semibold mb-3">1. Introduction</h3>
                      <p className="mb-4">
                        These Terms and Conditions ("Terms") govern your access to and use of the Kieki website, mobile services, and related platforms. By accessing or using any part of our services, you confirm that you have read, understood, and agreed to be bound by these Terms. If you do not agree with any part of these Terms, you must refrain from using our services.
                      </p>
                      <p>
                        These Terms form a binding agreement between you (the user) and Kieki (Pty) Ltd, the service provider. If you are accessing our services on behalf of a company or other legal entity, you represent that you have the authority to bind such entity to these Terms.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">2. Personal Use License</h3>
                      <p className="mb-4">
                        All photographs and digital media files purchased from Kieki are provided under a personal, non-commercial use license. This license is:
                      </p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Non-exclusive – others may also use the media under similar terms.</li>
                        <li>Perpetual – it does not expire.</li>
                        <li>Non-transferable – it cannot be sold, shared, or assigned to another person.</li>
                      </ul>
                      
                      <h4 className="font-semibold mb-2">You may:</h4>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Display the media on your personal devices.</li>
                        <li>Print copies for personal use.</li>
                        <li>Share the media on personal, non-commercial social media accounts, provided you do not remove any watermarks or credit attribution.</li>
                      </ul>
                      
                      <h4 className="font-semibold mb-2">You may not:</h4>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Use the media for commercial, advertising, resale, or promotional purposes.</li>
                        <li>Alter, crop, edit, or modify the media in any way that misrepresents the original work or infringes on the rights of the photographer.</li>
                        <li>Use the media in any AI or machine learning model training or similar application.</li>
                        <li>Reproduce, distribute, sublicense, or resell the media in any form.</li>
                        <li>Remove or obscure copyright notices or metadata.</li>
                      </ul>
                      
                      <p>
                        All intellectual property rights remain the sole property of the original content creator. To request commercial licensing, users must contact the photographer directly. Kieki may facilitate contact but is not a party to such transactions.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">3. Contributor Responsibilities and Intellectual Property Warranty</h3>
                      <p className="mb-4">Photographers and contributors who upload content to Kieki warrant the following:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>They are the original creators or hold valid licenses to the content they submit.</li>
                        <li>The content does not infringe any third-party copyrights, trademarks, or rights of privacy/publicity.</li>
                      </ul>
                      <p className="mb-4">
                        By submitting content to Kieki, contributors grant Kieki a non-exclusive license to display, promote, and sell their content under the stated licensing terms.
                      </p>
                      <p className="mb-4">
                        Contributors agree to indemnify and hold harmless Kieki from any claims or legal actions arising from copyright violations or misrepresentation of ownership.
                      </p>
                      <p>
                        Kieki reserves the right to remove any content that is suspected to violate laws, ethics, or these Terms without prior notice.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">4. Refund and Return Policy</h3>
                      <p className="mb-4">
                        Due to the nature of digital products, all purchases are considered final. However, we may consider refund requests in the following limited circumstances:
                      </p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Duplicate purchases.</li>
                        <li>Failed downloads due to technical issues not caused by the user.</li>
                        <li>Proven copyright infringement of the media sold.</li>
                      </ul>
                      <p>
                        Refund requests must be submitted within 7 days of purchase. Each request will be reviewed and resolved within 14 business days. We reserve the right to decline refunds if the claim is unsubstantiated.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">5. User-Generated Content</h3>
                      <p className="mb-4">Users may post comments, reviews, or tags on the platform. You must ensure that any such content:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Is lawful, respectful, and non-offensive</li>
                        <li>Does not infringe any copyright or third-party rights</li>
                        <li>Does not include spam, malware, or misleading claims</li>
                      </ul>
                      <p>
                        Kieki reserves the right (but not the obligation) to monitor, remove, or restrict access to any user-generated content.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">6. Account Misuse and Enforcement</h3>
                      <p className="mb-4">Kieki may monitor user accounts for violations of these Terms. We reserve the right to:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Issue warnings</li>
                        <li>Suspend or terminate accounts</li>
                        <li>Pursue legal action if necessary</li>
                      </ul>
                      <p>
                        Misuse includes, but is not limited to, abusive behaviour, fraud, intellectual property infringement, or unauthorised commercial use of content.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">7. Age Restrictions</h3>
                      <p>
                        You must be at least 16 years of age to create an account or purchase media on Kieki. If you are under 16, you may only use the platform under the supervision of a parent or legal guardian.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">8. Dispute Resolution</h3>
                      <p className="mb-4">If a dispute arises:</p>
                      <ol className="list-decimal ml-6 mb-4 space-y-1">
                        <li>Contact us at @kieki_official on Instagram within 14 days.</li>
                        <li>If unresolved, the matter may be referred to a certified mediator within South Africa.</li>
                        <li>If mediation fails, legal action may be initiated.</li>
                      </ol>
                      <p>
                        All parties agree to make reasonable efforts to resolve disputes amicably before pursuing legal proceedings.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">9. Jurisdiction and International Users</h3>
                      <p className="mb-4">
                        These Terms are governed by the laws of the Republic of South Africa. Any disputes shall be subject to the exclusive jurisdiction of South African courts, unless otherwise agreed in writing.
                      </p>
                      <p>
                        International users must ensure compliance with their local laws. Kieki is not responsible for violations of foreign legal systems by international users.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">10. Changes to Terms</h3>
                      <p>
                        Kieki may update these Terms at any time without prior notice. Updated Terms take immediate effect once published on our website. Your continued use of our services signifies your acceptance of the changes. Please review this page regularly.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">11. Contact Information</h3>
                      <p>
                        For questions, complaints, or feedback, contact us via Instagram: @kieki_official. We aim to respond within 48 hours.
                      </p>
                    </section>

                    <div className="mt-8 p-4 bg-orange-50 rounded-lg">
                      <p className="text-sm text-orange-800">
                        <strong>Thank you for choosing Kieki.</strong>
                      </p>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Privacy Policy */}
          <TabsContent value="privacy">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Privacy Policy
                </CardTitle>
                <p className="text-sm text-gray-600">
                  Last updated: {new Date().toLocaleDateString()}
                </p>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  <div className="space-y-6 text-sm leading-relaxed">
                    
                    <section>
                      <h3 className="text-lg font-semibold mb-3">1. Introduction</h3>
                      <p>
                        Kieki (Pty) Ltd ("we", "us", or "our") is committed to protecting your privacy and complies with the Protection of Personal Information Act (POPIA), the General Data Protection Regulation (GDPR), and other applicable data protection laws. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website, mobile services, and related platforms.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">2. Information We Collect</h3>
                      <p className="mb-4">We collect the following types of information:</p>
                      
                      <h4 className="font-semibold mb-2">Personal Information:</h4>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Identity information (name, ID number)</li>
                        <li>Contact details (email, phone number, physical address)</li>
                        <li>Login credentials (username, passwords)</li>
                        <li>Payment and transaction data (excluding sensitive card details)</li>
                        <li>User preferences and consent records</li>
                      </ul>
                      
                      <h4 className="font-semibold mb-2">Technical Information:</h4>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Browser and device metadata</li>
                        <li>IP address and location data</li>
                        <li>Cookies and tracking technologies</li>
                        <li>Usage patterns and website analytics</li>
                      </ul>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">3. How We Use Your Information</h3>
                      <p className="mb-4">We use your information for the following purposes:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>To fulfil orders and provide services</li>
                        <li>To manage and secure user accounts</li>
                        <li>To personalise and improve user experiences</li>
                        <li>To comply with legal and tax obligations</li>
                        <li>To send order updates and optional marketing messages</li>
                        <li>To prevent fraud and ensure platform security</li>
                        <li>To analyse user behaviour and improve our services</li>
                      </ul>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">4. Children's Data and Photos</h3>
                      <p className="mb-4">
                        Where photographs or data involve minors, the user uploading such material affirms they are a legally competent guardian or authorised person. This consent may be withdrawn in writing at any time.
                      </p>
                      <p className="mb-4">
                        Kieki does not publish images of minors without verifiable guardian consent. Such content is stored securely and removed immediately upon request.
                      </p>
                      <p>
                        We take special care to protect the privacy of children under 16 years of age and do not knowingly collect personal information from children without parental consent.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">5. Cookies and Tracking</h3>
                      <p className="mb-4">Kieki uses cookies and tracking technologies to:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Maintain session states (keeping you logged in)</li>
                        <li>Remember your preferences and cart contents</li>
                        <li>Analyse user behaviour and website performance</li>
                        <li>Support localisation and marketing efforts</li>
                      </ul>
                      <p>
                        You can manage cookie settings in your browser. However, disabling cookies may affect site functionality.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">6. Data Sharing and Disclosure</h3>
                      <p className="mb-4">We may share your information with:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Payment processors for transaction processing</li>
                        <li>Cloud storage providers for secure data hosting</li>
                        <li>Marketing partners for relevant advertising</li>
                        <li>Legal authorities when required by law</li>
                      </ul>
                      <p>
                        We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this policy.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">7. Data Security</h3>
                      <p className="mb-4">
                        We implement appropriate security measures to protect your personal information against unauthorised access, alteration, disclosure, or destruction. This includes:
                      </p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Encryption of data in transit and at rest</li>
                        <li>Regular security audits and updates</li>
                        <li>Access controls and authentication measures</li>
                        <li>Secure payment processing through certified gateways</li>
                      </ul>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">8. International Data Transfers</h3>
                      <p>
                        Our website may be hosted on servers outside South Africa. All data transfers comply with international data protection standards and are encrypted using industry best practices.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">9. Data Retention</h3>
                      <p className="mb-4">
                        We retain personal data only as long as necessary for business, legal, or regulatory reasons. Once the data is no longer needed, it is deleted or anonymised.
                      </p>
                      <p>
                        In the event of a data breach, users will be notified within 72 hours of discovery, including the type of data affected, potential risks, and steps taken to mitigate harm.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">10. Your Rights</h3>
                      <p className="mb-4">Under applicable data protection laws, you have the right to:</p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Access your personal information</li>
                        <li>Correct inaccurate or incomplete data</li>
                        <li>Delete your personal information</li>
                        <li>Restrict or object to processing</li>
                        <li>Data portability</li>
                        <li>Withdraw consent at any time</li>
                      </ul>
                      <p>
                        You may withdraw your consent for data collection at any time by messaging @kieki_official on Instagram. This may restrict your ability to access certain services.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">11. Changes to This Privacy Policy</h3>
                      <p>
                        We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
                      </p>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold mb-3">12. Contact Us</h3>
                      <p className="mb-4">
                        If you have any questions about this Privacy Policy or our data practices, please contact us:
                      </p>
                      <ul className="list-disc ml-6 mb-4 space-y-1">
                        <li>Instagram: @kieki_official</li>
                        <li>Email: privacy@kieki.co.za</li>
                        <li>Response time: Within 48 hours</li>
                      </ul>
                    </section>

                    <div className="mt-8 p-4 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-800">
                        <strong>Your privacy is important to us.</strong> We are committed to protecting your personal information and being transparent about how we use it.
                      </p>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}