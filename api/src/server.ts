/**
 * Node.js entry point for Fly.io deployment.
 * Wraps the Hono app with @hono/node-server.
 */
import { serve } from '@hono/node-server';
import app from './index.ts';

const port = parseInt(process.env.PORT ?? '3000', 10);

serve({ fetch: app.fetch, port }, () => {
  console.log(`Thirukkural API listening on port ${port}`);
});
