
const path = require('path');
const pdfParse =require('pdf-parse')
const mammoth = require('mammoth');
const Groq = require('groq-sdk');

const groq = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

const supportedExtensions = ['.pdf', '.doc', '.docx'];

async function extractTextFromFile(file) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!supportedExtensions.includes(extension)) {
    throw new Error(`Unsupported file type: ${extension}`);
  }

  // PDF
  if (extension === '.pdf') {
    try {
      const data = await pdfParse(file.buffer);
      return data.text || '';
    } catch (error) {
      console.error(`PDF extraction failed for ${file.originalname}:`, error);
      throw error;
    }
  }

  // DOCX
  if (extension === '.docx') {
    try {
      const result = await mammoth.extractRawText({
        buffer: file.buffer,
      });

      return result.value || '';
    } catch (error) {
      console.error(`DOCX extraction failed for ${file.originalname}:`, error);
      throw error;
    }
  }

  // DOC
  if (extension === '.doc') {
    throw new Error(
      'DOC format is not supported yet. Please upload PDF or DOCX files.'
    );
  }

  return '';
}

function buildPrompt(text) {
  return `
You are a helpful quiz generator.

Read the following document content carefully and create 5 multiple-choice questions.

Rules:
- Create exactly 5 questions
- Each question must have exactly 4 options
- Only one option should be correct
- Return ONLY valid JSON
- Do not add markdown
- Do not add explanations
- Do not add extra text

Return JSON in this format:

[
  {
    "question": "Question here",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0
  }
]

Document content:
${text}
`;
}

function parseGroqResponse(raw) {
  if (!raw) return null;

  try {
    // Remove markdown if model returns ```json
    const cleaned = raw
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    return JSON.parse(cleaned);
  } catch (error) {
    console.error('Failed to parse Groq response:', error);
    return null;
  }
}

function naiveQuestionGenerator(text) {
  const cleaned = text.replace(/\s+/g, ' ').trim();

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => sentence.length > 40);

  const questions = sentences.slice(0, 5).map((sentence) => {
    const words = sentence.match(/\b[A-Z][a-z]{3,}\b/g) || [];

    const answer = words[0] || sentence.split(' ')[0] || 'Answer';

    return {
      question: `Based on the document, what is correct about: "${sentence.slice(
        0,
        100
      )}..."`,
      options: [
        answer,
        'A related concept',
        'An unrelated idea',
        'A different topic',
      ],
      correctIndex: 0,
    };
  });

  return questions;
}

async function generateQuestionsFromText(text) {
  const trimmedText = text.substring(0, 20000);

  // Fallback if no API key
  if (!groq) {
    console.log('No GROQ_API_KEY found. Using fallback generator.');
    return naiveQuestionGenerator(trimmedText);
  }

  const prompt = buildPrompt(trimmedText);

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 2048,
    });

    const raw = completion.choices?.[0]?.message?.content || '';

    const parsed = parseGroqResponse(raw);

    if (!parsed || !Array.isArray(parsed)) {
      console.log('Invalid AI response. Using fallback questions.');
      return naiveQuestionGenerator(trimmedText);
    }

    return parsed.map((item) => ({
      question: item.question || '',
      options: Array.isArray(item.options)
        ? item.options.slice(0, 4)
        : ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex:
        typeof item.correctIndex === 'number'
          ? item.correctIndex
          : 0,
    }));
  } catch (error) {
    console.error('Groq API Error:', error.message);

    // Fallback questions if API fails
    return naiveQuestionGenerator(trimmedText);
  }
}

async function generateMcqFromDocuments(req, res) {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: 'No documents were uploaded.',
      });
    }

    const texts = [];

    for (const file of req.files) {
      const extension = path
        .extname(file.originalname)
        .toLowerCase();

      if (!supportedExtensions.includes(extension)) {
        return res.status(400).json({
          message: `Unsupported file type: ${file.originalname}. Only PDF and DOCX are supported.`,
        });
      }

      const text = await extractTextFromFile(file);

      if (!text || text.trim().length === 0) {
        return res.status(400).json({
          message: `Unable to extract readable text from ${file.originalname}.`,
        });
      }

      texts.push(
        `--- Document: ${file.originalname} ---\n${text}`
      );
    }

    const content = texts.join('\n\n');

    const questions = await generateQuestionsFromText(content);

    return res.status(200).json({
      success: true,
      questions,
    });
  } catch (error) {
    console.error('Document processing failed:', error);

    if (error?.stack) {
      console.error(error.stack);
    }

    return res.status(500).json({
      success: false,
      message:
        error.message ||
        'Failed to generate questions from documents.',
    });
  }
}

module.exports = {
  generateMcqFromDocuments,
};
