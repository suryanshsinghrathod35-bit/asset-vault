import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";

const router = Router();

const client = new Anthropic({
  baseURL: process.env["AI_INTEGRATIONS_ANTHROPIC_BASE_URL"],
  apiKey: process.env["AI_INTEGRATIONS_ANTHROPIC_API_KEY"] ?? "placeholder",
});

function buildPrompt(body: Record<string, unknown>): string {
  const { category, name, description, purchase_date, purchase_price, location, notes } = body;

  const purchasedOn = purchase_date ? `purchased on ${purchase_date}` : "purchase date unknown";
  const pricePart = purchase_price ? `, originally paid ₹${purchase_price}` : "";
  const locPart = location ? `, located in ${location}` : "";
  const descPart = description ? `\nDescription: ${description}` : "";
  const notesPart = notes ? `\nNotes: ${notes}` : "";

  const categoryGuidance: Record<string, string> = {
    vehicle: `For vehicles: estimate current resale value in the Indian used car market considering:
- Typical depreciation rates (15-20% first year, 10-15% subsequent years)
- Brand reliability and popularity in India
- Fuel type (petrol, diesel, CNG, electric)
- Current demand for the make/model
- Service costs and availability`,
    electronics: `For electronics: estimate current resale value in India considering:
- Rapid depreciation of electronics (30-40% first year, 20-30% subsequent)
- Current market price of same/similar products
- Brand value and after-sales support in India
- Whether replacement parts/repairs are available`,
    jewellery: `For jewellery: estimate current value in India considering:
- Current gold rate (~₹70,000-75,000 per 10g for 22K) or silver rate (~₹85-90 per gram)
- If weight is mentioned, calculate accordingly
- Making charges (typically 10-25% of metal value)
- Gemstone value if mentioned
- Brand premium (Tanishq, Malabar etc.)`,
    land: `For land/real estate: estimate current market value in India considering:
- Location-specific pricing (tier 1 city vs tier 2 vs rural)
- Current real estate trends in that region
- Land type (residential plot, agricultural, commercial)
- If area is mentioned, use per sq ft / per acre pricing for the region`,
  };

  const cat = String(category);
  const guidance = categoryGuidance[cat] ?? "Estimate the current market value based on all available information.";

  return `You are an Indian asset valuation expert. Estimate the current market value of the following asset in Indian Rupees (INR).

Asset: ${name} (${cat}), ${purchasedOn}${pricePart}${locPart}${descPart}${notesPart}

${guidance}

Respond ONLY with a valid JSON object (no markdown, no explanation outside the JSON) in exactly this format:
{
  "estimated_value": <number in INR>,
  "range_low": <conservative estimate, number>,
  "range_high": <optimistic estimate, number>,
  "reasoning": "<2-3 sentence explanation of the estimate>",
  "confidence": "<high|medium|low>",
  "factors": ["<factor 1>", "<factor 2>", "<factor 3>"]
}`;
}

router.post("/estimate-value", async (req, res) => {
  const body = req.body as Record<string, unknown>;

  if (!body.category || !body.name) {
    res.status(400).json({ error: "category and name are required" });
    return;
  }

  try {
    const message = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 8192,
      messages: [{ role: "user", content: buildPrompt(body) }],
    });

    const raw = message.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("");

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      req.log.error({ raw }, "Claude did not return valid JSON");
      res.status(500).json({ error: "AI returned an unexpected response" });
      return;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    res.json(parsed);
  } catch (err) {
    req.log.error({ err }, "Error calling Claude API");
    res.status(500).json({ error: "Failed to get estimate from AI" });
  }
});

export default router;
