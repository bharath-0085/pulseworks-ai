import 'dotenv/config';
import { generateGeminiText } from "./geminiService.js";

async function main() {
    const response = await generateGeminiText("Why is the sky blue?");
    console.log(response);
}

main().catch((error) => {
    console.error("Gemini test failed:", error.message);
    process.exitCode = 1;
});