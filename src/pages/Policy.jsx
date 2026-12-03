import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { BRAND } from '../data/products';
import { SHIPPING } from '../config/store';

const INR = (n) => `₹${n.toLocaleString('en-IN')}`;
const CONTACT_LINE = `${BRAND.legalName}, ${BRAND.address}. Email: ${BRAND.email}. Phone/WhatsApp: ${BRAND.phone}.`;

const POLICY_DATA = {
  shipping: {
    title: 'SHIPPING POLICY',
    subtitle: 'India and international shipping',
    updated: 'November 2026',
    sections: [
      {
        h2: '1. Made to order',
        content:
          `Every item is printed to order at our studio in Nedumangad, Thiruvananthapuram, Kerala. Production starts after your design, sizes and payment are confirmed. We share the dispatch date with you by WhatsApp or email.`,
      },
      {
        h2: '2. Shipping within India',
        content:
          `We ship all over India through courier partners. A courier charge of ${INR(SHIPPING.domesticFee)} applies to every order (there is no free delivery). It is shown at checkout and included in the amount you pay. Tracking details are sent once the order is dispatched.`,
      },
      {
        h2: '3. International shipping',
        content:
          `We ship to selected countries (including UAE, Saudi Arabia, Qatar, Kuwait, Oman, Bahrain, Singapore, Malaysia, the UK, the USA, Canada, Australia and Germany). The international courier charge is not included in the checkout amount: after your order is packed, we tell you the courier charge (based on weight and destination) and send you a separate payment link. Your order is dispatched once the courier charge is paid. Prices are charged in Indian Rupees (INR); your bank converts the amount to your currency. Import duties or taxes charged by your country, if any, are paid by the customer on delivery.`,
      },
      {
        h2: '4. Wrong address or failed delivery',
        content:
          'Please check your address and phone number before paying. If a parcel is returned because of a wrong address or because nobody accepted it, we will contact you; re-shipping may be charged.',
      },
      { h2: '5. Contact', content: CONTACT_LINE },
    ],
  },
  refund: {
    title: 'CANCELLATION, RETURNS & REFUNDS',
    subtitle: 'Custom products',
    updated: 'November 2026',
    sections: [
      {
        h2: '1. Custom printed items',
        content:
          'Because every item is printed to your design, we do not accept returns for change of mind or wrong size chosen by the customer. Please check the design, text and sizes carefully before paying.',
      },
      {
        h2: '2. Cancellation',
        content:
          `You can cancel an order for a full refund before printing has started. Contact us at ${BRAND.email} or ${BRAND.phone}. Once printing has started, the order cannot be cancelled.`,
      },
      {
        h2: '3. Damaged, defective or wrong item',
        content:
          'If your order arrives damaged, with a print defect, or different from what you confirmed, message us on WhatsApp or email us with photos within 48 hours of delivery. We will replace the item free of charge or give you a full refund.',
      },
      {
        h2: '4. Refund timeline',
        content:
          `Approved refunds are processed within ${BRAND.refundDays} days to the original payment method (card, UPI, net banking or wallet). Your bank may take a few extra working days to show the amount in your account.`,
      },
      { h2: '5. Contact', content: CONTACT_LINE },
    ],
  },
  privacy: {
    title: 'PRIVACY POLICY',
    subtitle: 'How we use your details',
    updated: 'November 2026',
    sections: [
      {
        h2: '1. What we collect',
        content:
          'Your name, email, phone number, delivery address and any design or text you send us, only to process, print and deliver your order and to contact you about it.',
      },
      {
        h2: '2. Payments',
        content:
          'Online payments are processed by Cashfree Payments. Card, UPI and bank details are entered on Cashfree\'s secure payment window; we never see or store them.',
      },
      {
        h2: '3. Sharing',
        content:
          'We do not sell your personal information. It is shared only with our payment partner (Cashfree Payments) and delivery partners, as needed to complete your order, or when required by law.',
      },
      {
        h2: '4. Your choices',
        content:
          `You can ask us to show, correct or delete your personal data at any time by writing to ${BRAND.email}. We keep order records only as long as needed for delivery, support, accounting and legal requirements.`,
      },
      { h2: '5. Contact', content: CONTACT_LINE },
    ],
  },
  terms: {
    title: 'TERMS OF SERVICE',
    subtitle: 'Using this website',
    updated: 'November 2026',
    sections: [
      {
        h2: '1. About us',
        content: `This website is operated by ${BRAND.legalName} (brand: ${BRAND.name}), ${BRAND.address}.`,
      },
      {
        h2: '2. Orders and prices',
        content:
          'All prices are in Indian Rupees (INR). An order is confirmed when payment is successful, or when we confirm it with you on WhatsApp. We may contact you to confirm design details before printing.',
      },
      {
        h2: '3. Designs',
        content:
          'Please only send designs, photos, names or logos you have the right to use. We do not print brand logos, copyrighted characters or offensive content, and we may decline any design. If we decline an order you have paid for, you get a full refund.',
      },
      {
        h2: '4. Colours and sizes',
        content:
          'Printed colours can look slightly different from what you see on screen. Please check the size details on each product before ordering.',
      },
      {
        h2: '5. Cancellations and refunds',
        content: 'See our Cancellation, Returns & Refunds policy.',
      },
      {
        h2: '6. Governing law',
        content: 'These terms are governed by the laws of India. Courts in Thiruvananthapuram, Kerala have jurisdiction.',
      },
      { h2: '7. Contact', content: CONTACT_LINE },
    ],
  },
};

export default function Policy() {
  const { type } = useParams();
  const key = type === 'returns' ? 'refund' : type; // old links used /policy/returns
  const currentKey = key && POLICY_DATA[key] ? key : 'shipping';
  const policy = POLICY_DATA[currentKey];

  return (
    <div className="bg-mist min-h-screen py-16 md:py-24">
      {/* Narrow Readable Column */}
      <div className="max-w-[760px] mx-auto px-4 sm:px-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-10 pb-4 border-b border-line">
          {[
            { key: 'shipping', label: 'Shipping' },
            { key: 'refund', label: 'Cancellation & Refunds' },
            { key: 'privacy', label: 'Privacy' },
            { key: 'terms', label: 'Terms' },
          ].map((tab) => (
            <Link
              key={tab.key}
              to={`/policy/${tab.key}`}
              className={`px-4 py-2 rounded-full text-[12px] font-bold uppercase tracking-wider transition-colors ${
                currentKey === tab.key
                  ? 'bg-ink text-white'
                  : 'bg-white text-ink border border-line hover:border-ink'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Content Header */}
        <div className="mb-12">
          <span className="inline-block bg-brand text-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.22em] mb-2">
            {policy.subtitle} · Last Updated {policy.updated}
          </span>
          <h1 className="font-display text-4xl sm:text-5xl text-ink leading-tight">
            {policy.title}
          </h1>
        </div>

        {/* H2 Sections */}
        <div className="space-y-8 bg-white p-8 sm:p-12 border border-line shadow-sm">
          {policy.sections.map((sec, i) => (
            <section key={i} className="space-y-3">
              <h2 className="font-display text-2xl text-ink">
                {sec.h2}
              </h2>
              <p className="text-[15px] text-muted leading-relaxed">
                {sec.content}
              </p>
            </section>
          ))}
        </div>

        {/* Bottom Help Card */}
        <div className="mt-10 p-6 bg-ink text-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="font-display text-lg block">
              Questions about an order?
            </span>
            <span className="text-[13px] text-white/70">
              WhatsApp {BRAND.phone} or email {BRAND.email}
            </span>
          </div>
          <a
            href={BRAND.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="px-6 py-2.5 rounded-full bg-whatsapp text-white font-bold text-[12px] uppercase tracking-wider hover:brightness-110 shrink-0"
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
