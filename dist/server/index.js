import { handleConsultation } from './consultation.js';

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/consultation') return handleConsultation(request, env);
    if (env.ASSETS && (request.method === 'GET' || request.method === 'HEAD')) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  },
};
