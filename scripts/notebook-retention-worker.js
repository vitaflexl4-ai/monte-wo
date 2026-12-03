// Notebook-only hourly retention. Read APIs also exclude expired rows immediately.
export default {async scheduled(_event,env,ctx){ctx.waitUntil(env.NOTEBOOK_DB.prepare("DELETE FROM notebook_views WHERE started_at < datetime('now','-90 days')").run());},async fetch(){return new Response('Not found',{status:404});}};
