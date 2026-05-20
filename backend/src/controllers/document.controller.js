const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const OpenAI = require('openai');

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const supportedExtensions = ['.pdf', '.doc', '.docx'];

async function extractTextFromFile(file) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!supportedExtensions.includes(extension)) {
    throw new Error(`Unsupported file type: ${extension}`);
  }

  if (extension === '.pdf') {
    const data = await pdfParse(file.buffer);
    return data.text || '';
  }

  if (extension === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value || '';
  }

  if (extension === '.doc') {
    // DOC extraction is limited in this environment. Use DOCX or PDF for the best results.
    throw new Error('DOC format is not supported yet. Please upload PDF or DOCX files.');
  }

  return '';
}

function buildPrompt(text) {
  return `You are a helpful quiz generator. Read the following document content and create multiple-choice questions.

Create 5 questions based on the content.
Each question should include exactly 4 answer options.
Mark one option as the correct answer.
Return only valid JSON using this exact structure:
[
  {"question":"...","options":["...","...","...","..."],"correctIndex":0},
  ...
]

Do not include any additional explanations or text outside the JSON.

Document content:
${text}`;
}

function parseOpenAIResponse(raw) {
  if (!raw) return null;
  const jsonString = raw.trim().replace(/^[^\[]*/, '').replace(/[^\]]*$/, '').trim();
  try {
    return JSON.parse(jsonString);
  } catch (error) {
    return null;
  }
}

function naiveQuestionGenerator(text) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => sentence.length > 40);

  const questions = sentences.slice(0, 5).map((sentence, index) => {
    const words = sentence.match(/\b[A-Z][a-z]{3,}\b/g) || [];
    const answer = words[0] || sentence.split(' ')[0] || 'answer';

    return {
      question: `Based on the following text, what is most likely correct? "${sentence.slice(0, 120)}..."`,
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
  const trimmedText = text.substring(0, 22000);
  const prompt = buildPrompt(trimmedText);

  if (!openai) {
    return naiveQuestionGenerator(trimmedText);
  }

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.2,
  });

  const raw = completion.choices?.[0]?.message?.content || '';
  const parsed = parseOpenAIResponse(raw);
  if (!parsed || !Array.isArray(parsed)) {
    return naiveQuestionGenerator(trimmedText);
  }

  return parsed.map((item) => ({
    question: item.question || '',
    options: Array.isArray(item.options) ? item.options.slice(0, 4) : [],
    correctIndex: typeof item.correctIndex === 'number' ? item.correctIndex : 0,
  }));
}

async function generateMcqFromDocuments(req, res) {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No documents were uploaded.' });
    }

    const texts = [];
    for (const file of req.files) {
      const extension = path.extname(file.originalname).toLowerCase();
      if (!supportedExtensions.includes(extension)) {
        return res.status(400).json({
          message: `Unsupported file type: ${file.originalname}. Only PDF and DOCX are supported.`,
        });
      }

      const text = await extractTextFromFile(file);
      if (text.trim().length === 0) {
        return res.status(400).json({
          message: `Unable to extract readable text from ${file.originalname}.`,
        });
      }
      texts.push(`--- Document: ${file.originalname} ---\n${text}`);
    }

    const content = texts.join('\n\n');
    const questions = await generateQuestionsFromText(content);

    return res.status(200).json({ questions });
  } catch (error) {
    console.error('Document processing failed:', error);
    return res.status(500).json({
      message: error.message || 'Failed to generate questions from documents.',
    });
  }
}

module.exports = { generateMcqFromDocuments };
