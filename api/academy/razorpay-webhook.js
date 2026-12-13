import { processRazorpayWebhook } from '../../server/razorpay.js';
import { readRawBody } from '../../server/academyRouter.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Method Not Allowed' }));
  }

  try {
    const rawBody = await readRawBody(req, 512 * 1024);
    const result = await processRazorpayWebhook({
      rawBody,
      signature: req.headers['x-razorpay-signature'],
      eventIdHeader: req.headers['x-razorpay-event-id'],
    });
    res.statusCode = result.statusCode;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(result.body));
  } catch (err) {
    res.statusCode = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Webhook processing failed.' }));
  }
}
