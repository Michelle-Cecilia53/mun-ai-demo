"use client";
import { Fragment } from "react";
import { useLocale } from "@/lib/i18n";

/** Translatable sentence order with a single, safe emphasis tag. No HTML injection. */
export function LocalizedText({ source }: { source: string }) {
  const { tx } = useLocale();
  return tx(source)
    .split(/(<em>[\s\S]*?<\/em>)/g)
    .map((part, index) => (
      <Fragment key={index}>
        {part.startsWith("<em>") ? <em>{part.slice(4, -5)}</em> : part}
      </Fragment>
    ));
}
