import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pageName, textContent, metaTitle, metaDescription, metaKeywords } = body;

    if (!textContent || textContent.trim().length === 0) {
      return NextResponse.json(
        { error: "No page content found. Make sure the page has text fields with content saved in Sitecore." },
        { status: 400 }
      );
    }

    const prompt = `You are an expert SEO specialist. Analyse the following webpage content and generate optimised SEO metadata.

PAGE DETAILS:
Page Name: ${pageName || "Unknown"}
Existing Meta Title: ${metaTitle || "None"}
Existing Meta Description: ${metaDescription || "None"}
Existing Meta Keywords: ${metaKeywords || "None"}

PAGE CONTENT:
${textContent.substring(0, 3000)}

IMPORTANT: Respond ONLY with a raw JSON object. No markdown. No code fences. No explanation. Just the JSON starting with { and ending with }.

{
  "metaTitle": "compelling keyword-rich title strictly between 50 and 60 characters",
  "metaDescription": "persuasive description strictly between 150 and 160 characters with primary keyword",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "primaryKeyword": "the single most important keyword phrase",
  "seoScore": 75,
  "suggestions": [
    "Specific actionable improvement 1",
    "Specific actionable improvement 2",
    "Specific actionable improvement 3"
  ]
}

Rules:
- metaTitle must be between 50 and 60 characters — count carefully
- metaDescription must be between 150 and 160 characters — count carefully
- keywords must be specific to actual page content, not generic words
- seoScore is 0–100 based on content quality and completeness
- suggestions must be specific to this page, not generic advice
- Return ONLY the JSON object, nothing else`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    });

    const responseText = completion.choices[0]?.message?.content ?? "";

    const cleanJson = responseText
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const seoData = JSON.parse(cleanJson);
    return NextResponse.json(seoData);

  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Failed to parse AI response. Please try again." },
        { status: 500 }
      );
    }

    if (error instanceof Error && error.message.includes("429")) {
      return NextResponse.json(
        { error: "Rate limit reached (free tier: 15 requests/minute). Please wait a moment and try again." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: `Failed to generate SEO suggestions: ${error instanceof Error ? error.message : String(error)}` },
      { status: 500 }
    );
  }
}
