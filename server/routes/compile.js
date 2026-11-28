const express = require('express');
const axios = require('axios');
const { StatusCodes } = require('http-status-codes');

const router = express.Router();
const RAPIDAPI_HOST = 'judge0-ce.p.rapidapi.com';

router.post('/run', async (req, res) => {
  const { source_code, language_id, stdin } = req.body;

  if (!source_code || !language_id) {
    return res.status(StatusCodes.BAD_REQUEST).json({ msg: 'source_code and language_id are required' });
  }

  if (!process.env.JUDGE0_API_KEY) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ msg: 'Compiler API key not configured on server' });
  }

  try {
    const headers = {
      'Content-Type': 'application/json',
      'x-rapidapi-host': RAPIDAPI_HOST,
      'x-rapidapi-key': process.env.JUDGE0_API_KEY,
    };

    const submitRes = await axios.post(
      `https://${RAPIDAPI_HOST}/submissions?base64_encoded=true&wait=false`,
      {
        language_id: Number(language_id),
        source_code: Buffer.from(String(source_code)).toString('base64'),
        stdin: Buffer.from(String(stdin || '')).toString('base64'),
      },
      { headers }
    );

    const token = submitRes.data.token;

    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const resultRes = await axios.get(
        `https://${RAPIDAPI_HOST}/submissions/${token}?base64_encoded=true&fields=*`,
        { headers }
      );
      if (resultRes.data?.status?.id >= 3) {
        return res.status(StatusCodes.OK).json(resultRes.data);
      }
    }

    return res.status(StatusCodes.GATEWAY_TIMEOUT).json({ msg: 'Code execution timed out' });
  } catch (err) {
    const upstream = err.response?.data;
    const msg = upstream?.message || upstream?.error || err.message || 'Code execution failed';
    return res.status(StatusCodes.BAD_GATEWAY).json({ msg });
  }
});

module.exports = router;
