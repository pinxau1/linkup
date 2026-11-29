import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { router as accountRouter } from './routes/account.js';
import { router as cardsRouter } from './routes/cards.js';
import { router as conversationsRouter } from './routes/conversations.js';
import { router as usersRouter } from './routes/users.js';

export const app = express();
app.use(cors({ origin: env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '32kb' }));

app.use('/api', accountRouter);
app.use('/api', cardsRouter);
app.use('/api', conversationsRouter);
app.use('/api', usersRouter);
app.use(errorHandler);
