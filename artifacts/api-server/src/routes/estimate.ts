import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";

const router = Router();

const client = new Anthropic({
  baseURL: process.env["AI_INTEGRATIONS_ANTHROPIC_BASE_URL"],
  apiKey: process.env["AI_INTEGRATIONS_ANTHROPIC_API_KEY"] ?? "placeholder",
});

function buildPrompt(body: Record<string, unknown>): string {
  const {
    category,
    name,
    description,
    purchase_date,
    purchase_price,
    location,
    notes,
    // Land-specific
    land_size_sqft,
    land_type,
    // Jewellery-specific
    metal_type,
    purity,
    weight_grams,
  } = body;

  const purchasedOn = purchase_date ? `purchased on ${purchase_date}` : "purchase date unknown";
  const pricePart = purchase_price ? `, originally paid ₹${purchase_price}` : "";
  const locPart = location ? `, located in ${location}` : "";
  const descPart = description ? `\nDescription: ${description}` : "";
  const notesPart = notes ? `\nNotes: ${notes}` : "";

  // Build category-specific extra info line
  let extraPart = "";
  const cat = String(category);

  if (cat === "land") {
    const sizePart = land_size_sqft ? `\nLand Size: ${land_size_sqft} sq. ft.` : "";
    const typePart = land_type ? `\nLand Type: ${land_type}` : "";
    extraPart = sizePart + typePart;
  } else if (cat === "jewellery") {
    const metalPart = metal_type ? `\nMetal Type: ${metal_type}` : "";
    const purityPart = purity ? `\nPurity: ${purity}` : "";
    const weightPart = weight_grams ? `\nWeight: ${weight_grams} grams` : "";
    extraPart = metalPart + purityPart + weightPart;
  }

  const categoryGuidance: Record<string, string> = {
    vehicle: `For vehicles: estimate current resale value in the Indian used car market considering:
- Typical depreciation rates (15-20% first year, 10-15% subsequent years)
- Brand reliability and popularity in India
- Fuel type (petrol, diesel, CNG, electric) if mentioned
- Current demand for the make/model
- Service costs and availability`,

    electronics: `For electronics: estimate current resale value in India considering:
- Rapid depreciation (30-40% first year, 20-30% subsequent)
- Current market price of same/similar products
- Brand value and after-sales support in India
- Whether replacement parts/repairs are available`,

    jewellery: `For jewellery: estimate current value in India considering:
- Current gold rate (~₹75,000-80,000 per 10g for 22K, ~₹82,000-88,000 for 24K) or silver rate (~₹90-100 per gram)
- If weight in grams is provided, calculate metal value = (weight × rate_per_gram × purity_factor)
  - 24K purity factor: 1.0, 22K: 0.916, 18K: 0.75, 14K: 0.583
- Making charges typically 10-25% of metal value
- Platinum: ~₹3,500-4,500 per gram; Diamond: highly variable by carat/quality
- Brand premium (Tanishq, Malabar, Kalyan etc.) if mentioned
- IMPORTANT: If weight is provided, base your calculation on actual weight × current metal price`,

    land: `For land/real estate: estimate current market value in India considering:
- Location-specific pricing (metro > tier-2 city > tier-3 > rural)
- If land size in sq. ft. is provided, use local per sq. ft. pricing for that area
- Land type premium: Commercial > Residential > Industrial > Agricultural
- Current real estate market trends in that region
- Infrastructure developments, connectivity, and growth potential
- IMPORTANT: If size is provided, calculate: estimated value = size (sq. ft.) × local rate per sq. ft.`,
  };

  const guidance = categoryGuidance[cat] ?? "Estimate the current market value based on all available information.";

  return `You are an Indian asset valuation expert. Estimate the current market value of the following asset in Indian Rupees (INR).

Asset: ${name} (${cat}), ${purchasedOn}${pricePart}${locPart}${descPart}${extraPart}${notesPart}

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
      (req as any).log?.error({ raw }, "Claude did not return valid JSON");
      res.status(500).json({ error: "AI returned an unexpected response" });
      return;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    res.json(parsed);
  } catch (err) {
    (req as any).log?.error({ err }, "Error calling Claude API");
    res.status(500).json({ error: "Failed to get estimate from AI" });
  }
});

export default router;
