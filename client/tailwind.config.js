export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17202a',
        line: '#d8dee8',
        brand: '#246b68',
        accent: '#c24a3a',
        paper: '#f7f9fb'
      },
      boxShadow: {
        soft: '0 10px 30px rgba(23, 32, 42, 0.08)'
      }
    }
  },
  plugins: []
};
