import React from 'react';
import { CreditCard, ShieldCheck, Truck } from 'lucide-react';
import { PAYMENT_NUMBERS, UPAZILAS } from '../lib/constants';
import { formatBDT, t } from '../lib/i18n';
import { Language } from '../lib/types';

export const HelpView: React.FC<{ lang: Language }> = ({ lang }) => {
  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 py-5 space-y-5 pb-24 md:pb-12">
      <div className="bg-white rounded-xl p-5 shadow-sm space-y-4">
        <h1 className="text-xl font-bold text-[#0F172A]">
          {t(lang, 'সাহায্য ও ডেলিভারি তথ্য', 'Help & Delivery Information')}
        </h1>

        <div className="space-y-2">
          <h2 className="text-sm font-bold text-[#F85606] flex items-center gap-1.5">
            <Truck className="h-4 w-4" />
            {t(lang, 'মাদারীপুরের ৫টি উপজেলায় ডেলিভারি চার্জ', 'Delivery Charges (All 5 Upazilas)')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-2.5 font-bold">{t(lang, 'উপজেলা', 'Upazila')}</th>
                  <th className="p-2.5 font-bold">{t(lang, 'চার্জ', 'Fee')}</th>
                  <th className="p-2.5 font-bold">{t(lang, 'সময়', 'Estimated Time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {UPAZILAS.map((u) => (
                  <tr key={u.id}>
                    <td className="p-2.5 font-semibold text-[#0F172A]">{lang === 'bn' ? u.nameBn : u.nameEn}</td>
                    <td className="p-2.5 font-bold text-[#F85606] tabular-nums">{formatBDT(u.fee)}</td>
                    <td className="p-2.5 text-slate-600">{lang === 'bn' ? u.etaBn : u.etaEn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <CreditCard className="h-4 w-4 text-[#F85606]" />
            {t(lang, 'পেমেন্ট মাধ্যমসমূহ', 'Payment Methods')}
          </h2>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
            <li><strong>Cash on Delivery (COD)</strong> — {t(lang, 'পণ্য হাতে পেয়ে মূল্য পরিশোধ করুন।', 'Pay upon delivery.')}</li>
            <li><strong>bKash:</strong> <span className="font-mono">{PAYMENT_NUMBERS.bkash}</span></li>
            <li><strong>Nagad:</strong> <span className="font-mono">{PAYMENT_NUMBERS.nagad}</span></li>
            <li><strong>Rocket:</strong> <span className="font-mono">{PAYMENT_NUMBERS.rocket}</span></li>
          </ul>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            {t(lang, 'ম্যাপ ও গোপনীয়তা', 'Maps & Privacy Notice')}
          </h2>
          <p>
            {t(
              lang,
              'এই অ্যাপটি ডেলিভারি ও সেলারের লোকেশন প্রদর্শনে Google Maps Platform ব্যবহার করে এবং Google Maps End User Terms ও Privacy Policy অনুসরণ করে।',
              'This marketplace integrates Google Maps features for shop and delivery pinning, subject to Google Maps End User Additional Terms and Google Privacy Policy.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
