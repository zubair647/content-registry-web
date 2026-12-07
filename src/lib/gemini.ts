import "server-only";
import { TYPES } from "./types";
import type { ParsedFilters } from "./types";

/**
 * Port of Apps Script parseWithGemini_(): asks Gemini ONLY to translate a
 * search query into structured filters ({type, semester, months[], keywords[]}).
 * It never fetches or invents records. Returns null on any error / missing key,
 * so the caller falls back to the deterministic local parser.
 *
 * Model: gemini-2.0-flash, temperature 0, JSON-schema response.
 */
export async function parseWithGemini(
  query: string,
  semesters: string[],
): Promise<ParsedFilters | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || !query.trim()) return null;

  const prompt =
    "You translate a search query about an internal content registry into structured filters. " +
    "Respond ONLY with JSON. Do not invent records.\n" +
    "Valid types: " +
    JSON.stringify(TYPES) +
    "\n" +
    "Valid semesters: " +
    JSON.stringify(semesters) +
    "\n" +
    "Months are 0-based (January=0 … December=11); return every month the query implies as a range or list.\n" +
    'Keywords: meaningful topic words only (no stopwords, no month names, no the word "sem").\n' +
    'Query: "' +
    query.replace(/"/g, "'") +
    '"';

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          type: { type: "STRING" },
          semester: { type: "STRING" },
          months: { type: "ARRAY", items: { type: "INTEGER" } },
          keywords: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
  };

  try {
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" +
      encodeURIComponent(key);
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (resp.status !== 200) return null;
    const data = await resp.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const g = JSON.parse(text);

    const f: ParsedFilters = {
      type: "",
      semester: "",
      months: [],
      keywords: [],
      chips: [],
    };
    if (g.type && TYPES.indexOf(g.type) !== -1) {
      f.type = g.type;
      f.chips.push(f.type);
    }
    if (g.semester) {
      const hit = semesters.filter(
        (s) => s.toLowerCase() === String(g.semester).toLowerCase(),
      )[0];
      if (hit) {
        f.semester = hit;
        f.chips.push(hit);
      }
    }
    if (Array.isArray(g.months)) {
      f.months = g.months
        .filter((m: number) => m >= 0 && m <= 11)
        .sort((a: number, b: number) => a - b);
      if (f.months.length) {
        const full = [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ];
        f.chips.push(f.months.map((i) => full[i].slice(0, 3)).join("–"));
      }
    }
    if (Array.isArray(g.keywords)) {
      f.keywords = g.keywords
        .map((k: unknown) => String(k).toLowerCase())
        .filter((k: string) => k.length > 1);
    }
    return f;
  } catch {
    return null; // any failure → caller falls back to the local parser
  }
}
