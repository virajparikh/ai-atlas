// "Ask the papers" and AI policy settings. Leave endpoint empty to run in free search-only mode.
// After the Worker is deployed, set it to the Worker's URL, e.g.
//   endpoint: 'https://ai-atlas-ask.<your-subdomain>.workers.dev'
window.ATLAS_ASK = {
  endpoint: 'https://ai-atlas-ask.virajparikh.workers.dev',
  libraryUrl: '../data/papers.json',
  policyUrl: '../data/policy.json',
};
