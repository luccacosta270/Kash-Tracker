import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSignedInUser } from "@/lib/session-bearer";

type Category = "smart" | "stocks" | "savings" | "coach" | "summary" | "funny";

const CATEGORY_PROMPTS: Record<Category, string> = {
  smart: `Give a smart financial insight based on the user's snapshot. Focus on budget progress, spending trend, monthly surplus/deficit, or savings pace. Be specific to the numbers provided.`,
  stocks: `Share a brief stock market note (S&P 500, Nasdaq, or Dow Jones) or an investing reminder. Use general market wisdom — do NOT invent today's exact prices. Frame it as a tip or perspective.`,
  savings: `Give a short, encouraging message about saving money, consistency, or working toward goals. Reference their savings progress if shown.`,
  coach: `Act as an AI budget coach. Give one concrete recommendation based on their numbers — e.g. reduce dining out, invest the surplus, move money to savings, watch a category.`,
  summary: `Give a quick monthly expense summary highlight — top spending area, totals, or budget remaining. Be punchy.`,
  funny: `Make a playful, funny cat comment about money, spending, payday, or financial discipline. Heavy on cat puns and humor.`,
};

const isCategory = (value: string): value is Category => value in CATEGORY_PROMPTS;

const InputSchema = z.object({
  type: z.string().max(40).optional(),
  userName: z.string().max(100).optional(),
  totalIncome: z.number().finite().optional(),
  totalExpense: z.number().finite().optional(),
  netBalance: z.number().finite().optional(),
  savingsProgress: z.number().finite().optional(),
  savingsGoal: z.number().finite().nullish(),
  topCategories: z.string().max(500).optional(),
  category: z.string().max(40).optional(),
  length: z.string().max(20).optional(),
  humor: z.boolean().optional(),
});

export type KashGreetingInput = z.input<typeof InputSchema>;

export const kashGreeting = createServerFn({ method: "POST" })
  .middleware([requireSignedInUser])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<{ message: string }> => {
    const {
      userName,
      totalIncome,
      totalExpense,
      netBalance,
      savingsProgress,
      savingsGoal,
      topCategories,
      type,
      category = "smart",
      length = "short",
      humor = true,
    } = data;

    let systemPrompt: string;
    let userPrompt: string;

    if (type === "monthly-insight") {
      systemPrompt = `You are Kash the Cat, a sassy financial assistant cat mascot. You speak with cat puns (meow, paws, purr, hiss, fur-tunate, etc). You give brief, insightful monthly financial reviews. Keep it under 3 sentences. Be encouraging but honest about overspending. Use emojis sparingly (1-2 max).`;
      userPrompt = `Give a monthly review for ${userName || "my human"}. Income: $${totalIncome}, Expenses: $${totalExpense}, Net: $${netBalance}, Savings: $${savingsProgress}${savingsGoal ? ` of $${savingsGoal} goal` : ""}. Top spending categories: ${topCategories || "none"}. Was this a good or bad month?`;
    } else {
      const cat: Category = isCategory(category) ? category : "smart";
      const lengthRule =
        length === "detailed"
          ? "Use 3-4 sentences with concrete details."
          : "Keep it to 1-2 sentences max.";
      const humorRule = humor
        ? "Use cat puns (meow, paws, purr, hiss, fur-tunate) and a playful sassy tone."
        : "Be friendly and clear, minimal cat puns, more professional.";

      systemPrompt = `You are Kash the Cat, a financial assistant cat mascot. ${humorRule} ${lengthRule} Use emojis sparingly (1-2 max). Never repeat the same greeting.`;
      userPrompt = `${CATEGORY_PROMPTS[cat]}

User: ${userName || "my human"}
Income this month: $${totalIncome || 0}
Spent: $${totalExpense || 0}
Net balance: $${netBalance || 0}
Today: ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`;
    }

    const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
    const stream = await streamChatCompletion({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    let message = "";
    for await (const event of stream) {
      if ("choices" in event) message += event.choices[0]?.delta.content ?? "";
    }

    return { message };
  });
