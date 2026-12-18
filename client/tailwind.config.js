export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      opacity: { 6: '.06', 8: '.08', 12: '.12' },
      colors: { ink: '#0d0b09', char: '#171310', char2: '#221c17', cream: '#f6efe4', paper: '#fbf7f0', fire: '#ff5a1f', ember: '#ff8a3d', sage: '#6b7b4f' },
      fontFamily: { display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'], sans: ['"DM Sans"', 'system-ui', 'sans-serif'] },
      borderRadius: { xl2: '1.25rem', xl3: '1.75rem' },
      boxShadow: { soft: '0 20px 50px -20px rgba(40,20,5,.28)', glow: '0 20px 60px -15px rgba(255,90,31,.55)' },
    },
  },
  plugins: [],
};
