import { ai } from "@workspace/integrations-gemini-ai";
import { ORDERS_CONTEXT } from "../data/orders.js";

export async function answerPolicyQuestion(question: string): Promise<string> {
  const prompt = `Ты — юридический и административный помощник директора казахстанской школы.
У тебя есть тексты следующих нормативных документов:

${ORDERS_CONTEXT}

Вопрос директора: "${question}"

Ответь на вопрос, используя ТОЛЬКО информацию из приведённых документов.
Если информации нет в документах, так и скажи.
Используй чёткий формат с bullet-points (•).
Ссылайся на конкретный приказ.
Отвечай на русском языке. Не используй markdown-символы (* # ** и т.д.).`;

  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { maxOutputTokens: 1024 },
  });

  return (result.text ?? "Не удалось получить ответ.").trim()
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/`([^`]+)`/g, "$1");
}
