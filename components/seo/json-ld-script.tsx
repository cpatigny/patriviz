/**
 * @fileoverview Safe JSON-LD script rendering for server-rendered SEO data.
 */

type JsonLdValue =
  | boolean
  | null
  | number
  | string
  | JsonLdValue[]
  | { [key: string]: JsonLdValue };

type JsonLdScriptProps = {
  data: JsonLdValue;
};

/**
 * Renders structured SEO data as JSON-LD while escaping HTML-sensitive tokens.
 *
 * @param props JSON-LD object or array to serialize into the script body.
 * @returns A JSON-LD script tag for crawlers.
 */
export function JsonLdScript({ data }: JsonLdScriptProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}

function serializeJsonLd(data: JsonLdValue) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
