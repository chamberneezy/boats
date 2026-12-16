// The frame of the site's plain text pages, Help and About (2026-12-16): the lakes overview's Deep
// Lake header (eyebrow, title, one line of intro), then a column of text in the guides' type.
// English only, like the search and the menu.
import type { ReactNode } from 'react';
import { useDocumentLang } from '../useDocumentLang';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';

export const INFO_BODY = 'm-0 font-body text-[16px] leading-[26px] text-deep-lake md:text-[17px] md:leading-[27px]';
export const INFO_H2 = 'm-0 mt-10 font-display text-[24px] font-semibold leading-[30px] text-deep-lake md:mt-14 md:text-[30px] md:leading-[36px]';
export const INFO_H3 = 'm-0 mt-6 font-display text-[18px] font-medium leading-[24px] text-deep-lake md:text-[19px]';
export const INFO_LINK = 'text-alpine-sky underline-offset-2';

export function InfoPage({
  eyebrow,
  title,
  intro,
  pageTitle,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  /** The browser tab's and search result's title. */
  pageTitle: string;
  description: string;
  children: ReactNode;
}) {
  useDocumentTitle(pageTitle);
  useMetaDescription(description);
  useDocumentLang('en');

  return (
    <main className="pb-16">
      <div className="bg-deep-lake text-chalk">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-10 md:px-16 md:pb-14 md:pt-[72px]">
          <span className="font-body text-[12px] uppercase tracking-[0.08em] text-alpine-sky md:text-[13px]">{eyebrow}</span>
          <h1 className="m-0 mt-3 font-display text-[34px] font-semibold leading-[40px] md:text-[56px] md:leading-[62px]">{title}</h1>
          <p className="m-0 mt-4 max-w-[640px] font-body text-[15px] leading-[22px] text-chalk/80 md:text-[18px] md:leading-[28px]">{intro}</p>
        </div>
      </div>
      <div className="mx-auto max-w-[1440px] px-5 md:px-16">
        <div className="max-w-[760px]">{children}</div>
      </div>
    </main>
  );
}
