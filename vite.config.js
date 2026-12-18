export default { base: './', build: { target: 'esnext', chunkSizeWarningLimit: 2000, rollupOptions: { input: { main: 'index.html', editor: 'editor.html', campaigns: 'campaigns.html' } } } };
