const express = require('express');
const axios = require('axios');
const { isAuthenticatedUser } = require('../middlewares/auth');

const router = express.Router();

router.post('/chat', isAuthenticatedUser, async (req, res) => {
  const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 2000) {
    return res.status(400).json({
      success: false,
      message: 'Enter a message up to 2,000 characters.',
    });
  }

  if (!process.env.GROQ_API_KEY) {
    console.error('Piperbot is unavailable: GROQ_API_KEY is not configured.');
    return res.status(503).json({
      success: false,
      message: 'Piperbot is not configured on the server.',
    });
  }

  try {
    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'openai/gpt-oss-120b',
        messages: [
          {
            role: 'system',
            content: 'You are PiperSmart Assistant, an expert in black pepper farming and disease detection. Provide concise, practical advice on cultivation, diseases, weather, and harvest readiness. Keep answers under 150 words and professional. Format every answer using sentences, paragraphs, or bullet points only; do not use tables, code blocks, or other formats.',
          },
          { role: 'user', content: message },
        ],
        temperature: 0.7,
        max_tokens: 200,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      },
    );

    const reply = response.data.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      console.error('Piperbot received an empty response from Groq.');
      return res.status(502).json({ success: false, message: 'Piperbot could not generate a response.' });
    }

    return res.status(200).json({ success: true, reply: reply.trim() });
  } catch (error) {
    const upstreamStatus = error.response?.status;
    const upstreamMessage = error.response?.data?.error?.message
      || error.response?.data?.message
      || error.response?.data?.error
      || error.code
      || 'request error';
    console.error('Piperbot Groq request failed:', {
      status: upstreamStatus || null,
      message: String(upstreamMessage).slice(0, 500),
    });

    if (upstreamStatus === 401 || upstreamStatus === 403) {
      return res.status(502).json({
        success: false,
        message: upstreamStatus === 401
          ? 'Groq rejected the API key. Check that GROQ_API_KEY is valid and active on the backend.'
          : 'Groq denied access. Check that the key is active and the Groq account can use openai/gpt-oss-120b.',
      });
    }

    return res.status(502).json({
      success: false,
      message: 'Piperbot could not reach the AI service. Please try again.',
    });
  }
});

module.exports = router;
