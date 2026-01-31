import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes';
import path from 'path';

const app = express();

// Middlewares
app.use(cors());
app.use(helmet({
    crossOriginResourcePolicy: false, // Allow loading images/files
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files (uploads)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api', routes);

// Health check
app.get('/', (req, res) => {
    res.json({ message: 'HR Platform API is running' });
});

export default app;
