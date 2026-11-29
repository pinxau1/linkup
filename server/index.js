import { app } from './app.js';
import { env } from './config/env.js';

const port = Number(env.PORT || 3000);
app.listen(port, () => console.log(`LinkUp API listening on http://localhost:${port}`));
