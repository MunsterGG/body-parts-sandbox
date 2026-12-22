// Cloud site worker: serves the static game files from the assets binding.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
