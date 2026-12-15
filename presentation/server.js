import { fileURLToPath } from 'node:url';
import express from 'express';

const app = express();
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 20359);
const directory = fileURLToPath(new URL('./dist/', import.meta.url));

app.disable('x-powered-by');
app.use(express.static(directory));

app.listen(port, host, () => {
  console.log(`LinkUp presentation listening at http://${host}:${port}`);
});
