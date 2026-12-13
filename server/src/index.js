import app from './app.js';

const PORT = Number(process.env.PORT) || 5001;

app.listen(PORT, () => {
  console.log(`DukaanDost AI server running on http://localhost:${PORT}`);
});
